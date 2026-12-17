const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge' })
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(3500)
    await page.goto(pathToFileURL(resolve('index.html')).href)
    const action = (go) => page.locator(`[data-go="${go}"]`).first()
    const click = (go) => action(go).click()
    const checkReturn = async (origin, learn, label) => {
      await click(origin)
      await action(learn).evaluate((el) =>
        el.scrollIntoView({ block: 'center' }),
      )
      const y = await page.evaluate(() => scrollY)
      await click(learn)
      assert.equal((await action('back').innerText()).trim(), label)
      await click('next-step')
      await click('back')
      await action(learn).waitFor()
      assert.ok(Math.abs((await page.evaluate(() => scrollY)) - y) < 3, origin)
      assert.equal(
        await page.evaluate(() => document.activeElement.dataset.go),
        learn,
      )
      await click(learn)
      await page.goBack()
      await action(learn).waitFor()
      await page.goForward()
      await page.locator('.blackboard').waitFor()
      await page.keyboard.press('Escape')
      await action(learn).waitFor()
    }
    await checkReturn('path', 'learn:divide-chunks:0', 'Learning path')
    await checkReturn('methods', 'learn:multiply-place:1', 'Methods')
    await click('home')
    await checkReturn('op:0', 'learn:add-bridge:0', 'Addition')
    await click('practice:add-bridge')
    await click('exit')
    await action('practice:add-bridge').waitFor()
    await click('back')
    await page.locator('.path-hero').waitFor()
    await click('path')
    await click('stage:1')
    assert.equal(
      await page.evaluate(() => document.activeElement.id),
      'stage-1',
    )
    await page.evaluate(() => {
      state.history.push({
        mode: 'practice',
        focus: 'add-facts',
        time: Date.now(),
        items: Array.from({ length: 12 }, () => ({
          family: 'add-facts',
          a: 3,
          b: 4,
          op: '+',
          answer: 7,
          ms: 700,
        })),
      })
    })
    await click('home')
    await click('learn:subtract-facts:0')
    await click('back')
    await page.locator('.path-hero').waitFor()
    await page.evaluate(() => {
      const p = {
        a: 144,
        b: 67,
        answer: 77,
        op: '−',
        family: 'subtract-bridge',
        ms: 2600,
      }
      state.history = [
        { mode: 'sprint', time: Date.now(), score: 1, items: [p] },
      ]
    })
    await click('progress')
    await click('report:0')
    await page.locator('details summary').first().click()
    await click('learn:subtract-bridge:1:0:0')
    assert.equal(await page.locator('.blackboard h2').innerText(), '144 − 67')
    await click('back')
    await page.locator('details[open] .scene').waitFor()
    await click('back')
    await action('report:0').waitFor()
    assert.deepEqual(errors, [])
    console.log(
      'Back, forward, Escape, scroll, focus and open result rows restored.',
    )
  } finally {
    await browser.close()
  }
})()
