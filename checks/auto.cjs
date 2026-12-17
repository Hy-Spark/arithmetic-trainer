const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
;(async () => {
  const browser = await chromium.launch({ channel: 'msedge' })
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
      reducedMotion: 'no-preference',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(3500)
    await page.clock.install()
    await page.goto(pathToFileURL(resolve('index.html')).href)
    const coverage = await page.evaluate(() => {
      let count = 0
      for (const family of MathKit.families) {
        for (const p of MathKit.problems(family.id)) {
          if (!MathKit.trainable(p)) continue
          const html = practiceSolution(p)
          if (!html.includes('class="scene"') || /undefined|NaN/.test(html))
            throw Error('Missing solution for ' + expression(p))
          count++
        }
      }
      return count
    })
    console.log('Practice problems with a solution player:', coverage)
    const click = (action) =>
      page
        .locator('[data-go="' + action + '"]')
        .first()
        .click()
    const delay = page.locator('#solve-delay')
    const scene = page.locator('#help .scene')
    const wait = (ms) => page.clock.fastForward(ms)
    const solve = async () =>
      page.keyboard.type(String(await page.evaluate(() => run.item.answer)))
    const rates = () =>
      scene.evaluate((el) => [
        ...new Set(
          el.getAnimations({ subtree: true }).map((a) => a.playbackRate),
        ),
      ])
    await click('practice:add-facts')
    await wait(6100)
    assert.equal(await scene.locator('.recall-scene').count(), 1)
    assert.equal(
      await page.evaluate(() => run.item.autoHint && run.item.hint),
      true,
    )
    await solve()
    assert.equal(await scene.count(), 0)
    await page.keyboard.press('Escape')
    await click('op:0')
    await click('lesson:add-bridge')
    await click('practice:add-bridge')
    await wait(4000)
    const n = String(await page.evaluate(() => run.item.answer))
    await page.keyboard.type(n[0])
    await wait(3000)
    assert.equal(await scene.count(), 0)
    await wait(3100)
    assert.equal(await scene.count(), 1)
    assert.deepEqual(await rates(), [0.65])
    await click('pause')
    assert.equal(await page.locator('[data-go=pause]').innerText(), 'Resume')
    await click('pause')
    await page.locator('.play-position').fill('500')
    assert.equal(await page.locator('[data-go=pause]').innerText(), 'Resume')
    const mid = await scene.evaluate((el) =>
      el.getAnimations({ subtree: true }).map((a) => a.currentTime),
    )
    assert.ok(mid.every((t) => t > 0 && Math.abs(t - mid[0]) < 2))
    await click('pause')
    await page.selectOption('.play-rate', '0.4')
    await click('replay')
    assert.deepEqual(await rates(), [0.4])
    assert.equal(await page.locator('#answer').inputValue(), n[0])
    await page.keyboard.type(n.slice(1))
    assert.equal(await scene.count(), 0)
    await delay.selectOption('0')
    await wait(20000)
    assert.equal(await scene.count(), 0)
    await delay.selectOption('3')
    await wait(3100)
    assert.equal(await scene.count(), 1)
    await solve()
    for (let i = 2; i < 12; i++) {
      await wait(3100)
      assert.equal(await scene.count(), 1)
      await solve()
    }
    assert.equal(
      await page.evaluate(() =>
        state.history.at(-1).items.every((i) => i.autoHint && i.hint),
      ),
      true,
    )
    await click('home')
    await click('mixed')
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await wait(10000)
    assert.equal(await scene.count(), 0)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await wait(3100)
    assert.equal(await scene.count(), 1)
    await page.keyboard.press('Escape')
    await page.evaluate(() => start('review', 'add-bridge'))
    await wait(20000)
    assert.equal(await scene.count(), 0)
    assert.equal(await delay.count(), 0)
    await page.keyboard.press('?')
    assert.equal(await scene.count(), 1)
    assert.equal(await page.evaluate(() => !!run.item.autoHint), false)
    await page.keyboard.press('Escape')
    await click('sprint')
    await wait(20000)
    assert.equal(await scene.count(), 0)
    assert.equal(await delay.count(), 0)
    await page.keyboard.press('Escape')
    await page.reload()
    await click('methods')
    await click('learn:subtract-bridge:3')
    await click('guide')
    await page.evaluate(() => {
      for (const s of study.level.steps(study.guided)) {
        document.querySelector('#step-answer').value = s.answer
        document.querySelector('.step-form').requestSubmit()
        document.querySelector('[data-go=advance]').click()
      }
    })
    for (let i = 0; i < 3; i++) {
      await page
        .locator('#step-answer')
        .fill(
          String(await page.evaluate(() => study.checks[study.part].answer)),
        )
      await page.keyboard.press('Enter')
      await click('advance')
    }
    await click('methodset:subtract-bridge:3')
    assert.ok(
      await page.evaluate(() =>
        run.queue.every((p) => Lessons.match(p) === study.level),
      ),
    )
    assert.equal(await delay.inputValue(), '3')
    await wait(3100)
    assert.deepEqual(await rates(), [0.4])
    assert.deepEqual(errors, [])
    console.log(
      'Automatic solutions, timer reset, speed, replay, full set, sprint isolation and targeted practice passed.',
    )
  } finally {
    await browser.close()
  }
})()
