const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
;(async () => {
  const browser = await chromium.launch({ channel: 'msedge' })
  try {
    const page = await browser.newPage({ reducedMotion: 'no-preference' })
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
    const scene = page.locator('.blackboard .scene')
    const timeline = () =>
      scene.evaluate((el) => {
        const box = el.closest('.motion')
        const t = timelines.get(box)
        return {
          part: Number(box.dataset.part),
          time: t.animations[0].currentTime,
          bounds: t.bounds,
        }
      })
    const wrongFirst = [
      'learn:add-bridge:0',
      'learn:multiply-round:0',
      'learn:divide-chunks:1',
    ]
    await page.goto(pathToFileURL(path.resolve('index.html')).href)
    await click('methods')
    const levels = await page
      .locator('.method-choice')
      .evaluateAll((btns) => btns.map((b) => b.dataset.go))
    assert.equal(levels.length, 19)
    assert.ok(
      !levels.some((action) => /:(add|multiply|divide)-facts:/.test(action)),
    )
    assert.equal(levels[0], 'learn:add-bridge:0')
    for (const [i, action] of levels.entries()) {
      await page.setViewportSize({ width: i % 2 ? 360 : 1280, height: 810 })
      await click(action)
      assert.equal(await scene.count(), 1, action)
      const example = page.locator('.blackboard h2')
      const original = await example.innerText()
      const note = page.locator('.instruction')
      assert.equal(await note.count(), 1)
      const first = await timeline()
      assert.equal(first.part, 0)
      assert.ok(first.bounds.length > 1)
      assert.equal(await page.locator('[data-go=guide]').count(), 0)
      if (action === 'learn:add-bridge:1') {
        assert.equal(original, '68 + 39')
        assert.match(await note.innerText(), /8 \+ 9 = 17/)
        assert.doesNotMatch(await note.innerText(), /6 \+ 3 \+ 1/)
        await page.keyboard.press('ArrowRight')
        assert.match(await note.innerText(), /6 \+ 3 \+ 1 = 10/)
      }
      await click('another')
      assert.notEqual(await example.innerText(), original)
      const expectedSteps = await page.evaluate(() =>
        study.level.steps(study.sample),
      )
      for (const [part, s] of expectedSteps.entries()) {
        if (part) await click('next-step')
        assert.ok((await note.innerText()).includes(s.explanation), action)
        const t = await timeline()
        assert.equal(t.part, part)
        assert.ok(
          t.time >= (t.bounds[part - 1] ?? 0) - 1 &&
            t.time <= t.bounds[part] + 1,
          action,
        )
      }
      await click('replay')
      assert.equal((await timeline()).part, expectedSteps.length - 1)
      await click('guide')
      assert.equal(await page.locator('.motion').count(), 0)
      assert.equal(await page.locator('.equations li').count(), 0)
      const expected = await page.evaluate(() =>
        study.level.steps(study.guided).map((s) => s.answer),
      )
      if (i === 0) {
        await enter(99999)
        assert.match(
          await page.locator('#step-feedback').innerText(),
          /Try again/,
        )
      }
      for (const [part, answer] of expected.entries()) {
        await click('reveal')
        const guided = await page.evaluate(() => {
          const box = document.querySelector('#step-feedback .motion')
          const t = timelines.get(box)
          const i = study.part
          return {
            part: Number(box.dataset.part),
            text: box.innerText,
            expected: study.level.steps(study.guided)[i].explanation,
            times: t.animations.map((a) => a.currentTime),
            start: t.bounds[i - 1] ?? 0,
            end: t.bounds[i],
          }
        })
        assert.equal(guided.part, part)
        assert.ok(guided.text.includes(guided.expected))
        assert.ok(
          guided.times.length &&
            guided.times.every(
              (t) => t >= guided.start - 1 && t <= guided.end + 1,
            ),
        )
        assert.equal(await page.locator('[data-go=next-step]').count(), 0)
        assert.ok(
          await page
            .locator('#step-answer')
            .evaluate((el) => el === document.activeElement),
        )
        if (i === 0 && part === 0) {
          await click('advance')
          assert.equal(await page.evaluate(() => study.part), 1)
          continue
        }
        await enter(answer)
        assert.equal(
          await page.locator('#step-feedback .scene').count(),
          0,
          action,
        )
        await page.keyboard.press('Enter')
      }
      const missFirst = wrongFirst.includes(action)
      const score = missFirst ? 2 : 3
      for (let j = 0; j < 3; j++) {
        assert.equal(await page.locator('.motion').count(), 0)
        assert.equal(await page.locator('.equations li').count(), 0)
        const question = await page.locator('.exercise h1').innerText()
        const [a, op, b] = question.split(' ')
        const result = {
          '+': Number(a) + Number(b),
          '−': a - b,
          '×': a * b,
          '÷': a / b,
        }[op]
        const missed = missFirst && j === 0
        await enter(missed ? result + 1 : result)
        assert.equal(
          await page.locator('#step-feedback .scene').count(),
          missed ? 1 : 0,
          action,
        )
        await page.keyboard.press('Enter')
      }
      assert.equal(
        await page.locator('h1').innerText(),
        score + ' of 3 correct',
      )
      assert.equal(
        await page.locator('details[open]').count(),
        missFirst ? 1 : 0,
      )
      assert.equal(
        await page.locator('details[open] .scene').count(),
        missFirst ? 1 : 0,
      )
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        action,
      )
      if (!i) {
        await click('apply')
        assert.match(await page.locator('label').innerText(), /without a hint/)
        await page.keyboard.press('Escape')
        await page.locator('.method-choice').first().waitFor()
        assert.equal(
          await page.locator('.method-choice').count(),
          levels.length,
        )
      }
      await click('methods')
      assert.match(
        await page.locator('[data-go="' + action + '"]').innerText(),
        new RegExp(score + '/3'),
      )
    }
    await page.reload()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    // Check the actual guided player, including its stop before the next
    // column and the final highlight when the digits are read together.
    await page.clock.install()
    await click('methods')
    await click('learn:add-bridge:1')
    await page.evaluate(() => {
      study.guided = study.sample
    })
    await click('next-step')
    await click('next-step')
    await click('guide')
    for (let part = 0; part < 3; part++) {
      await click('reveal')
      await page.clock.fastForward(6000)
      await page.clock.fastForward(100)
      const stop = await page.evaluate(() => {
        const box = document.querySelector('#step-feedback .motion')
        const t = timelines.get(box)
        const atEnd = t.animations.every(
          (a) => Math.abs(a.currentTime - t.bounds[study.part]) < 1,
        )
        const visible = (el) => {
          for (let n = el; n !== box; n = n.parentElement)
            if (+getComputedStyle(n).opacity < 0.5) return false
          return true
        }
        return {
          atEnd,
          highlighted: visible(box.querySelector('.qc-result')),
          explanation: box.querySelector('.instruction').innerText,
        }
      })
      assert.ok(stop.atEnd)
      assert.equal(stop.highlighted, part === 2)
      assert.ok(
        stop.explanation.includes(
          ['8 + 9 = 17', '6 + 3 + 1 = 10', '68 + 39 = 100 + 7 = 107'][part],
        ),
      )
      await click('advance')
    }
    for (const action of wrongFirst) {
      await click('methods')
      await click(action)
      assert.equal((await timeline()).part, 0)
      assert.equal(await page.getByText('Play animation').count(), 0)
      await page.waitForFunction(
        () =>
          timelines.get(document.querySelector('.motion')).animations[0]
            .currentTime > 70,
      )
      await click('next-step')
      assert.equal((await timeline()).part, 1)
      await click('another')
      assert.equal((await timeline()).part, 0)
    }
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
      '19 lesson paths passed in Edge, including animation, retry, scores and reset.',
    )
  } finally {
    await browser.close()
  }
})()
