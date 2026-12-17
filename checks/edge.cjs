const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true })
  try {
    const page = await b.newPage({ viewport: { width: 1280, height: 900 } })
    page.setDefaultTimeout(2500)
    page.on('pageerror', (e) => {
      console.error(e)
      process.exitCode = 1
    })
    await page.clock.install({ time: new Date('2026-04-01T10:00:00') })
    await page.goto(
      require('url').pathToFileURL(process.cwd() + '/index.html').href,
    )
    const click = (go) =>
      page
        .locator('[data-go="' + go + '"]')
        .first()
        .click()
    const solve = async () => {
      const q = await page.locator('label').innerText()
      const [a, o, c] = q.split(' ')
      const answer = { '+': +a + +c, '−': a - c, '×': a * c, '÷': a / c }[o]
      await page.keyboard.type(String(answer))
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await click('op:2')
    await click('lesson:multiply-facts')
    await page.locator('.primary').click()
    assert.equal(await page.locator('#help').innerText(), 'Show answer')
    await click('hint')
    await page.keyboard.type('0')
    await page.keyboard.press('Backspace')
    for (let i = 0; i < 12; i++) await solve()
    assert.equal((await page.locator('details').count()) >= 12, true)
    await page.reload()
    await page.clock.fastForward(86400000)
    await page.reload()
    await page.locator('.notice').first().click()
    for (let i = 0; i < 12; i++) await solve()
    assert.match(await page.locator('.sheet').innerText(), /In 3 days/)
    assert.match(await page.locator('.sheet').innerText(), /Previous set/)
    await click('sprint')
    for (let i = 0; i < 14; i++) await solve()
    await page.clock.fastForward(120001)
    assert.equal((await page.locator('details').count()) >= 12, true)
    assert.match(await page.locator('h1').innerText(), /14 solved/)
    await click('progress')
    await page.reload()
    await click('progress')
    assert.match(await page.locator('main').innerText(), /14 solved/)
    await click('home')
    await click('mixed')
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('.card').count(), 4)

    // A known sprint in this disposable profile lets us exercise both kinds
    // of follow-up without changing the actual sprint generator.
    const fact = {
      a: 7,
      b: 8,
      op: '×',
      answer: 56,
      family: 'multiply-facts',
      ms: 4100,
      error: true,
    }
    const product = {
      a: 7,
      b: 59,
      op: '×',
      answer: 413,
      family: 'multiply-round',
      ms: 3500,
    }
    const sprint = {
      mode: 'sprint',
      time: Date.parse('2026-04-01T10:00:00'),
      score: 2,
      items: [fact, product, { ...product, timeout: true }],
    }
    const seed = async (history) => {
      await page.evaluate(
        (history) =>
          localStorage.setItem(
            'quickstudy.1',
            JSON.stringify({ history, reviews: {}, sound: false }),
          ),
        history,
      )
      await page.reload()
    }
    await seed([sprint])
    await click('progress')
    await click('report:0')
    const rows = page.locator('details')
    assert.equal(await rows.last().locator('[data-go^="drill:"]').count(), 0)
    await rows.nth(1).locator('summary').click()
    await click('learn:multiply-round:0:0:1')
    assert.equal(await page.locator('.blackboard h2').innerText(), '7 × 59')
    await click('progress')
    await click('report:0')
    await rows.nth(1).locator('summary').click()
    await click('drill:0:1')
    for (let n = 0; n < 12; n++) {
      assert.notEqual(await page.locator('label').innerText(), '7 × 59 =')
      await solve()
    }
    assert.equal(await page.locator('.targets').count(), 0)
    await click('progress')
    await click('report:0')
    await rows.first().locator('summary').click()
    await click('drill:0:0')
    for (let n = 0; n < 12; n++) {
      const q = await page.locator('label').innerText()
      assert.equal(/^(7 × 8|8 × 7) =$/.test(q), n === 2)
      await solve()
    }
    assert.match(await page.locator('.targets').innerText(), /Clean/)
    await page.clock.fastForward(86400000)
    await page.reload()
    // Both practice sets are due. Progress lists all reviews, home shows one.
    await click('progress')
    await click('review:multiply-facts')
    assert.match(await page.locator('label').innerText(), /^(7 × 8|8 × 7) =$/)
    for (let n = 0; n < 12; n++) await solve()
    assert.match(await page.locator('.targets').innerText(), /Previously Clean/)
    await page.keyboard.press('Enter')
    assert.equal(await page.locator('.bar b').innerText(), 'Review')
    assert.match(await page.locator('label').innerText(), /× [1-9][19] =$/)
    await page.keyboard.press('Escape')

    await seed([sprint, { ...sprint, time: sprint.time + 600000 }])
    assert.match(await page.locator('.notice').innerText(), /7 × 8/)
    await click('lesson:multiply-facts')
    await click('practice:multiply-facts')
    for (let n = 0; n < 12; n++) await solve()
    assert.match(await page.locator('.targets').innerText(), /7 × 8/)

    // Reuse the user's sprint expression for the animation and worked example.
    const carry = {
      a: 68,
      b: 39,
      op: '+',
      answer: 107,
      family: 'add-bridge',
      ms: 2400,
    }
    const simple = {
      a: 9,
      b: 4,
      op: '−',
      answer: 5,
      family: 'subtract-facts',
      ms: 800,
    }
    await seed([{ ...sprint, items: [carry, simple] }])
    await click('progress')
    await click('report:0')
    assert.equal(await rows.last().locator('button').count(), 0)
    await rows.first().locator('summary').click()
    assert.equal(await rows.first().locator('.motion').count(), 1)
    await click('learn:add-bridge:1:0:0')
    assert.equal(await page.locator('.blackboard h2').innerText(), '68 + 39')
    await click('lesson:add-bridge')
    await click('practice:add-bridge')
    await page.keyboard.press('?')
    assert.equal(await page.locator('#help .scene').count(), 1)
    await click('replay')
    assert.ok(
      await page
        .locator('#answer')
        .evaluate((el) => document.activeElement === el),
    )
    await solve()
    assert.equal(await page.locator('#help .scene').count(), 0)
    await page.keyboard.press('Escape')
  } finally {
    await b.close()
  }
})()
