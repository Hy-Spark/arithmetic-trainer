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
    await page.locator('.choice').first().click()
    await page.locator('.primary').click()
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
  } finally {
    await b.close()
  }
})()
