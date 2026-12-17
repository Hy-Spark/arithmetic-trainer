const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright-core')

const skillOrder = [
  'add-facts',
  'subtract-facts',
  'multiply-facts',
  'divide-facts',
  'add-place',
  'add-bridge',
  'subtract-place',
  'subtract-bridge',
  'multiply-place',
  'multiply-round',
  'multiply-by-ten',
  'divide-by-five-ten',
  'divide-chunks',
]

function answer(expression) {
  const [a, op, b] = expression.split(' ')
  return { '+': Number(a) + Number(b), '−': a - b, '×': a * b, '÷': a / b }[op]
}

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true })
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 800 },
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(3000)
    const pageErrors = []
    page.on('pageerror', (error) => pageErrors.push(error))

    const button = (action) => page.locator(`[data-go="${action}"]`).first()
    const click = (action) => button(action).click()
    const nextStep = page.locator('.path-hero .primary')
    const pathNav = page.locator('nav [data-go="path"]')
    const rows = page.locator('.path-skill')
    const skill = (id) => page.locator(`.path-skill[data-skill="${id}"]`)
    const expectStep = async (action) => {
      assert.equal(await nextStep.getAttribute('data-go'), action)
    }
    const expectPhoneFit = async () => {
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      )
    }
    const solvePractice = async () => {
      const expression = await page.locator('.sum label').innerText()
      await page.keyboard.type(String(answer(expression)))
    }
    const practice = async (useHelp = false) => {
      for (let n = 1; n <= 12; n++) {
        assert.equal(await page.locator('#count').innerText(), `${n} / 12`)
        if (useHelp) await click('hint')
        await solvePractice()
      }
      assert.equal(await page.locator('h1').innerText(), 'Practice complete')
    }
    const advanceExample = async () => {
      assert.equal(await page.locator('.blackboard .scene').count(), 1)
      for (let i = 0; i < 10 && (await button('guide').count()) === 0; i++) {
        await click('next-step')
      }
      await click('guide')
    }
    const checkLesson = async (missFirst = false) => {
      await advanceExample()
      const steps = await page.evaluate(() =>
        study.level.steps(study.guided).map((s) => s.answer),
      )
      for (const value of steps) {
        await page.locator('#step-answer').fill(String(value))
        await page.keyboard.press('Enter')
        await click('advance')
      }
      for (let n = 0; n < 3; n++) {
        const expression = await page.locator('.exercise h1').innerText()
        const result = answer(expression) + Number(missFirst && n === 0)
        await page.locator('#step-answer').fill(String(result))
        await page.keyboard.press('Enter')
        await click('advance')
      }
      assert.equal(
        await page.locator('h1').innerText(),
        `${missFirst ? 2 : 3} of 3 correct`,
      )
    }

    await page.goto(pathToFileURL(path.resolve('index.html')).href)
    await expectPhoneFit()
    await expectStep('practice:add-facts')
    await nextStep.click()
    await solvePractice()
    await page.keyboard.press('Escape')
    await expectStep('practice:add-facts')
    await nextStep.click()
    await practice(true)
    await click('home')
    await expectStep('practice:add-facts')
    await nextStep.click()
    await practice()
    await click('home')
    await expectStep('learn:subtract-facts:0')
    await page.reload()
    await expectStep('learn:subtract-facts:0')

    await pathNav.click()
    assert.deepEqual(
      await rows.evaluateAll((items) =>
        items.map((item) => item.dataset.skill),
      ),
      skillOrder,
    )
    assert.equal(
      await skill('add-facts').getAttribute('data-status'),
      'complete',
    )
    assert.equal(
      await skill('subtract-facts').getAttribute('data-status'),
      'current',
    )
    await expectPhoneFit()
    assert.equal(
      await skill('add-facts').locator('[data-go^="learn:"]').count(),
      0,
    )
    assert.equal(
      await skill('add-place').locator('[data-go="learn:add-place:0"]').count(),
      1,
    )
    await skill('subtract-facts').locator('.skill-open').click()
    assert.equal(await page.locator('#count').innerText(), '1 / 12')
    await page.keyboard.press('Escape')
    await pathNav.click()
    await skill('subtract-facts')
      .locator('.skill-actions [data-go="practice:subtract-facts"]')
      .click()
    assert.equal(await page.locator('#count').innerText(), '1 / 12')
    await page.keyboard.press('Escape')
    await pathNav.click()
    await skill('add-facts').locator('.skill-open').click()
    assert.equal(await page.locator('#count').innerText(), '1 / 12')
    await page.keyboard.press('Escape')
    await pathNav.click()
    await skill('add-facts')
      .locator('.skill-actions [data-go="practice:add-facts"]')
      .click()
    await practice(true)

    await click('home')
    await expectStep('learn:subtract-facts:0')
    await nextStep.click()
    await checkLesson(true)
    await click('home')
    await expectStep('learn:subtract-facts:0')
    await nextStep.click()
    await checkLesson()
    await click('home')
    await expectStep('practice:subtract-facts')
    await nextStep.click()
    await practice()
    await click('home')
    await expectStep('practice:multiply-facts')

    await pathNav.click()
    assert.equal(
      await skill('subtract-facts').getAttribute('data-status'),
      'complete',
    )
    await skill('subtract-facts')
      .locator('[data-go="learn:subtract-facts:0"]')
      .click()
    await checkLesson(true)
    await page.reload()
    await expectStep('practice:multiply-facts')

    await click('progress')
    page.once('dialog', (dialog) => dialog.accept())
    await click('reset')
    await page.reload()
    await expectStep('practice:add-facts')
    await pathNav.click()
    assert.equal(
      await skill('add-facts').getAttribute('data-status'),
      'current',
    )
    assert.equal(
      await page.locator('.path-skill[data-status="complete"]').count(),
      0,
    )
    // From a clean profile, follow the primary action through the entire course.
    await click('home')
    const primary = page.locator('main .primary').first()
    const sets = []
    let lessons = 0
    const lessonCount = 19
    for (let step = 0; step < skillOrder.length + lessonCount; step++) {
      const action = await primary.getAttribute('data-go')
      await primary.click()
      if (action.startsWith('learn:')) {
        await checkLesson()
        lessons++
      } else {
        assert.match(action, /^practice:/)
        sets.push(action.split(':')[1])
        await practice()
      }
    }
    assert.deepEqual(sets, skillOrder)
    assert.equal(lessons, lessonCount)
    assert.equal(await primary.getAttribute('data-go'), 'sprint')
    await primary.click()
    assert.equal(await page.locator('.bar b').innerText(), 'Two-minute sprint')
    await page.keyboard.press('Escape')
    await page.reload()
    await expectStep('sprint')
    await pathNav.click()
    assert.equal(await page.locator('[data-status="complete"]').count(), 13)
    // A delayed review earns a second, separate milestone.
    await page.clock.install({ time: new Date(Date.now() + 86400000) })
    await page.reload()
    await pathNav.click()
    await expectPhoneFit()
    assert.equal(
      await skill('add-facts').locator('.skill-open').getAttribute('data-go'),
      'practice:add-facts',
    )
    await skill('add-facts').locator('[data-go="review:add-facts"]').click()
    for (let i = 0; i < 12; i++) await solvePractice()
    await pathNav.click()
    assert.match(await skill('add-facts').innerText(), /Review passed/)
    assert.match(
      await page.locator('.course-summary').innerText(),
      /1 confirmed in review/,
    )
    assert.deepEqual(pageErrors, [])
    console.log(
      'Guided path progression, revisit, persistence and reset passed at 360px.',
    )
  } finally {
    await browser.close()
  }
})()
