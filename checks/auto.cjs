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
    await click('practice:add-bridge')
    await wait(4000)
    const n = String(await page.evaluate(() => run.item.answer))
    await page.keyboard.type(n[0])
    await wait(3000)
    assert.equal(await scene.count(), 0)
    await wait(3100)
    assert.equal(await scene.count(), 1)
    const part = () => page.locator('#help .motion').getAttribute('data-part')
    assert.equal(await part(), '0')
    await wait(15000)
    assert.equal(await part(), '0')
    const atStop = () =>
      scene.evaluate((el) => {
        const box = el.closest('.motion')
        const t = timelines.get(box)
        const end = t.bounds[Number(box.dataset.part)]
        return t.animations.every((a) => Math.abs(a.currentTime - end) < 1)
      })
    await wait(100)
    assert.ok(await atStop(), 'all tracks hold on the first step')
    await click('next-step')
    assert.equal(await part(), '1')
    await wait(6000)
    assert.ok(await atStop(), 'the next step also stops')
    await click('replay')
    assert.equal(await part(), '1')
    assert.equal(await atStop(), false, 'replay starts the current step over')
    assert.equal(
      await page.locator('.play-rate,.play-position,[data-go=pause]').count(),
      0,
    )
    assert.equal(await page.locator('#answer').inputValue(), n[0])
    await page.keyboard.type(n.slice(1))
    assert.equal(await scene.count(), 0)
    await wait(6100)
    assert.equal(await scene.count(), 1)
    await solve()
    for (let i = 2; i < 12; i++) {
      await wait(6100)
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
    await click('progress')
    await delay.selectOption('0')
    await click('home')
    await click('mixed')
    await wait(20000)
    assert.equal(await scene.count(), 0)
    await page.keyboard.press('Escape')
    await click('progress')
    await delay.selectOption('3')
    await click('home')
    await click('mixed')
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await wait(10000)
    assert.equal(await scene.count(), 0)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await wait(3100)
    assert.equal(await scene.count(), 1)
    await page.keyboard.press('Escape')
    await page.locator('.card').first().waitFor()
    await page.evaluate(() => Navigation.visit('review:add-bridge'))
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
    await click('learn:subtract-bridge:1')
    while (await page.locator('[data-go=next-step]').count())
      await click('next-step')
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
    await click('methodset:subtract-bridge:1')
    assert.ok(
      await page.evaluate(() =>
        run.queue.every((p) => Lessons.match(p) === study.level),
      ),
    )
    assert.equal(await page.evaluate(() => state.delay), 3)
    await wait(3100)
    assert.equal(await part(), '0')
    assert.deepEqual(errors, [])
    console.log(
      'Automatic solutions, timer reset, step control, replay, full set, sprint isolation and targeted practice passed.',
    )
  } finally {
    await browser.close()
  }
})()
