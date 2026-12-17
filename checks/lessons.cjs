const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
;(async () => {
  const browser = await chromium.launch({ channel: 'msedge' })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(3000)
    page.on('pageerror', (e) => {
      console.error(e)
      process.exitCode = 1
    })
    const click = (action) =>
      page
        .locator('[data-go="' + action + '"]')
        .first()
        .click()
    const enter = async (n) => {
      await page.locator('#step-answer').fill(String(n))
      await page.keyboard.press('Enter')
    }
    await page.goto(pathToFileURL(path.resolve('index.html')).href)
    await click('methods')
    const levels = await page
      .locator('.method-choice')
      .evaluateAll((btns) => btns.map((b) => b.dataset.go))
    assert.equal(levels.length, 21)
    assert.ok(
      !levels.some((action) => /:(add|multiply|divide)-facts:/.test(action)),
    )
    assert.equal(levels[0], 'learn:add-bridge:0')
    for (const [i, action] of levels.entries()) {
      const [_, id, n] = action.split(':')
      await page.setViewportSize({ width: i % 2 ? 360 : 1280, height: 810 })
      await click(action)
      assert.ok((await page.locator('.equations li').count()) >= 2)
      const example = page.locator('.blackboard h2')
      const original = await example.innerText()
      if (action === 'learn:add-bridge:1') {
        assert.equal(original, '68 + 39')
        const written = await page.locator('.equations').textContent()
        assert.ok(written.includes('8 + 9 = 17'))
        assert.match(written, /6 \+ 3 \+ 1 = 10/)
      }
      if (/:(add|subtract)-/.test(action)) {
        const scene = page.locator('.scene')
        const prior = await scene.innerHTML()
        assert.ok(
          await scene.evaluate(
            (el) => el.getAnimations({ subtree: true }).length > 0,
          ),
          action,
        )
        await click('replay')
        assert.equal(await scene.innerHTML(), prior)
        await click('another')
        assert.notEqual(await example.innerText(), original)
        assert.notEqual(await scene.innerHTML(), prior)
      }
      await click('guide')
      const expected = await page.evaluate(() =>
        study.level.steps(study.guided).map((s) => s.answer),
      )
      if (i === 0) {
        await enter(99999)
        assert.match(
          await page.locator('#step-feedback').innerText(),
          /Try again/,
        )
        await click('reveal')
        assert.ok(await page.locator('#step-feedback li').count())
      }
      for (const answer of expected) {
        await enter(answer)
        await page.keyboard.press('Enter')
      }
      for (let j = 0; j < 3; j++) {
        assert.equal(await page.locator('.motion').count(), 0)
        const question = await page.locator('.exercise h1').innerText()
        const [a, op, b] = question.split(' ')
        const result = {
          '+': Number(a) + Number(b),
          '−': a - b,
          '×': a * b,
          '÷': a / b,
        }[op]
        await enter(i === 0 && j === 0 ? result + 1 : result)
        await page.keyboard.press('Enter')
      }
      assert.equal(
        await page.locator('h1').innerText(),
        (i ? 3 : 2) + ' of 3 correct',
      )
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        action,
      )
      if (!i) {
        assert.equal(await page.locator('details[open]').count(), 1)
        await click('apply')
        assert.match(await page.locator('label').innerText(), /without a hint/)
        await page.keyboard.press('Escape')
        assert.equal(await page.locator('.method-choice').count(), 2)
      }
      await click('methods')
      assert.match(
        await page.locator('[data-go="' + action + '"]').innerText(),
        new RegExp((i ? 3 : 2) + '/3'),
      )
    }
    await page.reload()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await click('methods')
    await click('learn:add-bridge:1')
    assert.equal(
      await page
        .locator('.scene')
        .evaluate((el) => el.getAnimations({ subtree: true }).length),
      0,
    )
    assert.equal(await page.locator('.replay').innerText(), 'Play animation')
    await click('replay')
    assert.ok(
      await page
        .locator('.scene')
        .evaluate((el) => el.getAnimations({ subtree: true }).length > 0),
    )
    await click('another')
    assert.equal(
      await page
        .locator('.scene')
        .evaluate((el) => el.getAnimations({ subtree: true }).length),
      0,
    )
    await click('methods')
    assert.equal(
      await page
        .locator('.method-choice')
        .filter({ hasText: 'Last check' })
        .count(),
      levels.length,
    )
    await click('progress')
    assert.equal(await page.locator('[data-go^="report:"]').count(), 0)
    page.once('dialog', (d) => d.accept())
    await click('reset')
    await click('methods')
    assert.equal(
      await page
        .locator('.method-choice')
        .filter({ hasText: 'Last check' })
        .count(),
      0,
    )
    console.log(
      '21 lesson paths passed in Edge, including retry, scores and reset.',
    )
  } finally {
    await browser.close()
  }
})()
