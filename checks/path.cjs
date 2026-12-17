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
    const pathLessons = page.locator('.path-lesson')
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
    const runningAnimation = () =>
      scene.evaluate((el) =>
        el
          .getAnimations({ subtree: true })
          .some((a) => a.playState === 'running'),
      )
    const enter = async (n) => {
      await page.locator('#step-answer').fill(String(n))
      await page.keyboard.press('Enter')
    }
    const completeLesson = async ({
      firstTime = true,
      missFirst = false,
    } = {}) => {
      assert.equal(await scene.count(), 1)
      assert.ok(await runningAnimation())
      assert.ok(
        (await page.locator('.teaching-copy').innerText()).trim().length > 0,
      )
      assert.equal(await page.locator('input').count(), 0)
      if (firstTime) {
        assert.equal(await page.locator('[data-go="apply"]').count(), 0)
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
    await expectStep('learn:add-bridge:0')
    await nextStep.click()
    await completeLesson({ firstTime: true })

    await click('home')
    await expectStep('learn:add-bridge:1')
    await page.reload()
    await expectStep('learn:add-bridge:1')

    await click('progress')
    page.once('dialog', (dialog) => dialog.accept())
    await click('reset')
    await page.reload()
    await expectStep('learn:add-bridge:0')

    await pathNav.click()
    await expectPhoneFit()
    assert.equal(await pathLessons.count(), 21)
    const lessonActions = await pathLessons.evaluateAll((items) =>
      items.map((item) => item.getAttribute('data-go')),
    )
    assert.ok(lessonActions.every((a) => /^learn:[a-z-]+:\d+$/.test(a)))
    assert.ok(
      !lessonActions.some((a) =>
        /:(add|subtract|multiply|divide)-facts:/.test(a),
      ),
    )
    assert.equal(lessonActions[0], 'learn:add-bridge:0')
    assert.equal(lessonActions[1], 'learn:add-bridge:1')

    await click('home')
    await expectStep('learn:add-bridge:0')
    await nextStep.click()
    const resultsPrimary = page.locator('main .primary').first()
    for (let i = 0; i < 21; i++) {
      await completeLesson({ firstTime: true })
      if (i < 20) {
        assert.equal(
          await resultsPrimary.getAttribute('data-go'),
          lessonActions[i + 1],
        )
        await resultsPrimary.click()
      } else {
        assert.equal(await resultsPrimary.getAttribute('data-go'), 'sprint')
        await resultsPrimary.click()
      }
    }

    assert.equal(await page.locator('.bar b').innerText(), 'Two-minute sprint')
    await page.keyboard.press('Escape')
    await page.reload()
    await expectStep('sprint')

    await pathNav.click()
    await pathLessons.first().click()
    await completeLesson({ firstTime: false, missFirst: true })
    await page.reload()
    await expectStep('sprint')

    assert.deepEqual(pageErrors, [])
    console.log(
      'Teaching-first 21-lesson path, replay, best preservation, reload and reset passed at 360px.',
    )
  } finally {
    await browser.close()
  }
})()
