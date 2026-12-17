const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright-core')

function answer(expression) {
  const [a, op, b] = expression.split(' ')
  return { '+': Number(a) + Number(b), '−': a - b, '×': a * b, '÷': a / b }[op]
}

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true })
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 800 },
      reducedMotion: 'no-preference',
    })
    page.setDefaultTimeout(3000)
    const pageErrors = []
    page.on('pageerror', (error) => pageErrors.push(error))

    const button = (action) => page.locator(`[data-go="${action}"]`).first()
    const click = (action) => button(action).click()
    const nextStep = page.locator('.path-hero .primary')
    const pathNav = page.locator('nav [data-go="path"]')
    const skill = (id) => page.locator(`.path-skill[data-skill="${id}"]`)
    const scene = page.locator('.blackboard .scene')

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
    const enter = async (n) => {
      await page.locator('#step-answer').fill(String(n))
      await page.keyboard.press('Enter')
    }
    const completeLesson = async ({
      firstTime = true,
      missFirst = false,
    } = {}) => {
      assert.equal(await scene.count(), 1)
      assert.ok(
        (await page.locator('.teaching-copy').innerText()).trim().length > 0,
      )
      assert.equal(await page.locator('#step-answer').count(), 0)
      if (firstTime) {
        assert.equal(await page.locator('[data-go="apply"]').count(), 0)
      }
      await expectPhoneFit()

      for (let s = 0; s < 10 && (await button('guide').count()) === 0; s++) {
        await click('next-step')
      }
      await expectPhoneFit()
      await click('guide')
      const expected = await page.evaluate(() =>
        study.level.steps(study.guided).map((s) => s.answer),
      )
      for (const part of expected) {
        await enter(part)
        await click('advance')
      }

      for (let j = 0; j < 3; j++) {
        const question = await page.locator('.exercise h1').innerText()
        const result = answer(question)
        await enter(missFirst && j === 0 ? result + 1 : result)
        await click('advance')
      }
      assert.equal(
        await page.locator('h1').innerText(),
        `${missFirst ? 2 : 3} of 3 correct`,
      )
      await expectPhoneFit()
    }

    await page.goto(pathToFileURL(path.resolve('index.html')).href)
    await expectPhoneFit()
    await expectStep('practice:add-facts')
    await pathNav.click()
    await expectPhoneFit()
    const methodRows = page.locator('.path-method')
    assert.equal(await methodRows.count(), 19)
    assert.equal(await methodRows.locator('[data-go^="learn:"]').count(), 19)
    assert.equal(
      await methodRows.locator('[data-go^="methodset:"]').count(),
      19,
    )
    const direct = skill('subtract-bridge')
      .locator('.path-method')
      .filter({ hasText: '144 − 67' })
    await direct.locator('[data-go="learn:subtract-bridge:1"]').click()
    assert.deepEqual(
      await page.locator('.jump-scene .delta').allTextContents(),
      ['+33', '+44'],
    )
    assert.deepEqual(
      await page.locator('.jump-scene .landing text').allTextContents(),
      ['100', '144'],
    )
    await click('next-step')
    await click('next-step')
    assert.equal(
      await page.locator('.motion-total').textContent(),
      '33 + 44 = 77',
    )
    await click('back')
    await direct.locator('[data-go="methodset:subtract-bridge:1"]').click()
    assert.ok(
      await page.evaluate(
        () =>
          run.queue.length === 12 &&
          run.queue.every(
            (p) =>
              p.a >= 100 &&
              p.b < 100 &&
              Lessons.match(p) === Lessons.levels['subtract-bridge'][1],
          ),
      ),
    )
    await click('exit')
    await direct.waitFor()
    assert.equal(
      await skill('add-place').locator('.skill-open').getAttribute('data-go'),
      'practice:add-place',
    )
    assert.equal(
      await skill('add-place')
        .locator('.skill-actions [data-go="practice:add-place"]')
        .count(),
      1,
    )
    await skill('add-place').locator('.skill-open').click()
    assert.equal(await page.locator('#count').innerText(), '1 / 12')
    await page.keyboard.press('Escape')
    await pathNav.click()
    await skill('add-place').locator('[data-go="learn:add-place:0"]').click()
    assert.equal(await scene.count(), 1)
    await click('methods')
    const methods = page.locator('.method-choice')
    const actions = await methods.evaluateAll((items) =>
      items.map((b) => b.dataset.go),
    )
    assert.equal(actions.length, 19)
    for (const [i, action] of actions.entries()) {
      await click(action)
      await completeLesson()
      if (i === 0) {
        await pathNav.click()
        assert.equal(
          await skill('add-bridge')
            .locator('[data-go="learn:add-bridge:1"]')
            .count(),
          1,
        )
      }
      await click('methods')
    }
    await click(actions[0])
    await completeLesson({ firstTime: false, missFirst: true })
    await page.reload()
    await pathNav.click()
    await expectPhoneFit()
    assert.match(await skill('add-bridge').innerText(), /2\/2 lessons/)
    assert.equal(
      await skill('add-bridge')
        .locator('[data-go="learn:add-bridge:0"]')
        .count(),
      1,
    )
    await click('methods')
    assert.equal(await methods.filter({ hasText: 'Passed' }).count(), 19)
    assert.deepEqual(pageErrors, [])
    console.log('All 19 methods teach first and retain passed checks at 360px.')
  } finally {
    await browser.close()
  }
})()
