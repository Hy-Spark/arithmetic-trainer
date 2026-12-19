const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const { readFileSync } = require('node:fs')
const { resolve, extname } = require('node:path')

const fileUrl = pathToFileURL(resolve('index.html')).href
const httpsUrl = 'https://quickstudy.test/index.html'
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
const answer = (q) => {
  const [a, op, b] = q.replace(' =', '').split(' ')
  return { '+': +a + +b, '−': a - b, '×': a * b, '÷': a / b }[op]
}
const sprint = (time, score) => ({
  mode: 'sprint',
  time,
  score,
  items: [{ a: 7, b: 8, op: '×', answer: 56, family: 'multiply-facts', ms: 900 }],
})
async function context(browser, init) {
  const c = await browser.newContext({ viewport: { width: 360, height: 640 } })
  await c.route('https://quickstudy.test/**', (route) => {
    const path = new URL(route.request().url()).pathname.slice(1)
    route.fulfill({
      body: readFileSync(resolve(path)),
      contentType: types[extname(path)] || 'application/octet-stream',
    })
  })
  if (init) await c.addInitScript(init)
  return c
}
async function open(c, url) {
  const page = await c.newPage()
  page.setDefaultTimeout(4000)
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  await page.goto(url)
  await page.waitForFunction(() => Tabs.active !== null)
  page.go = (go) => page.locator(`[data-go="${go}"]`).first().click()
  page.solve = async (n) => {
    for (let i = 0; i < n; i++)
      await page.keyboard.type(
        String(answer(await page.locator('.sum label').innerText())),
      )
  }
  page.raw = () => page.evaluate(() => localStorage.getItem('quickstudy.1'))
  page.active = () => page.evaluate(() => Tabs.active)
  return page
}
const seed = (page, data) =>
  page.evaluate(
    (data) => localStorage.setItem('quickstudy.1', JSON.stringify(data)),
    data,
  )
const inactive = async (page) => {
  await page.waitForFunction(() => Tabs.active === false)
  assert.equal(
    await page.locator('#elsewhere h1').innerText(),
    'Quickstudy is open in another tab',
  )
  assert.equal(await page.locator('main').isVisible(), false)
}
const active = async (page) => {
  await page.waitForFunction(() => Tabs.active === true)
  assert.equal(await page.locator('#elsewhere').innerHTML(), '')
  assert.equal(await page.locator('main').isVisible(), true)
}
// An inactive tab ignores clicks, keys and direct saves.
async function tryWrites(page) {
  const before = await page.raw()
  await page.locator('.brand').click()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Enter')
  await page.evaluate(() => {
    document.querySelector('.sound').click()
    document.querySelector('[data-go="mixed"]')?.click()
    state.sound = !state.sound
    save()
    state.sound = !state.sound
  })
  assert.equal(await page.raw(), before)
}

// Focus redraws Home, Path and Progress only when the data or day changed,
// and keeps scroll, open sections and focus either way.
async function focus(browser) {
  const c = await context(browser)
  const page = await open(c, fileUrl)
  await page.go('path')
  const how = page.locator('details.how')
  await how.locator('summary').click()
  await how.locator('summary').focus()
  await page.evaluate(() => window.scrollTo(0, 400))
  const y = await page.evaluate(() => scrollY)
  assert.ok(y > 200)
  const same = async () => {
    assert.equal(await page.evaluate(() => scrollY), y)
    assert.equal(await how.evaluate((d) => d.open), true)
    assert.equal(
      await page.evaluate(() => document.activeElement.matches('.how summary')),
      true,
    )
  }
  const refocus = () =>
    page.evaluate(() => {
      window.dispatchEvent(new Event('blur'))
      window.dispatchEvent(new Event('focus'))
    })
  await page.evaluate(() => (main.firstElementChild.marked = true))
  await refocus()
  await same()
  assert.equal(
    await page.evaluate(() => main.firstElementChild.marked),
    true,
    'no redraw without a change',
  )
  // A tab running old code saved meanwhile.
  await seed(page, { history: [sprint(Date.now(), 31)], reviews: {} })
  await refocus()
  await same()
  assert.equal(await page.evaluate(() => main.firstElementChild.marked), undefined)
  assert.equal(await page.evaluate(() => state.history[0].score), 31)
  assert.deepEqual(page.errors, [])
  await c.close()
}

// One active tab per origin. Others wait, never write, and take over when it
// closes, reading what it saved. A set in the active tab is never interrupted.
async function tabs(browser, url) {
  const c = await context(browser)
  const a = await open(c, url)
  assert.equal(await a.active(), true)
  const b = await open(c, url)
  const d = await open(c, url)
  await inactive(b)
  await inactive(d)
  assert.equal(await b.locator('[data-go="use-here"]').count(), 0)
  await tryWrites(b)
  // A keeps working, including a full set, while B and D wait.
  await a.go('sound')
  assert.equal(JSON.parse(await a.raw()).sound, true)
  await a.go('mixed')
  await a.solve(12)
  await a.locator('.sheet').waitFor()
  const saved = JSON.parse(await a.raw())
  assert.equal(saved.history.length, 1)
  assert.equal(saved.version, 2)
  await tryWrites(b)
  await tryWrites(d)
  assert.equal(await a.active(), true)
  // Closing A hands over to exactly one waiting tab, which reads again.
  await a.close()
  await b.waitForFunction(() => Tabs.active === true)
  await active(b)
  assert.equal(await d.active(), false)
  assert.equal(await b.evaluate(() => state.history.length), 1)
  assert.equal(await b.evaluate(() => state.sound), true)
  assert.equal(await b.locator('.sound').getAttribute('title'), 'Mute sound')
  await tryWrites(d)
  await b.go('sound')
  assert.equal(JSON.parse(await b.raw()).sound, false)
  await b.close()
  await active(d)
  assert.equal(await d.evaluate(() => state.sound), false)
  assert.deepEqual([...a.errors, ...b.errors, ...d.errors], [])
  await c.close()
}

// Without Web Locks every tab is active.
async function fallback(browser) {
  const c = await context(browser, () =>
    Object.defineProperty(Navigator.prototype, 'locks', { get: () => undefined }),
  )
  const a = await open(c, httpsUrl)
  assert.equal(await a.evaluate(() => navigator.locks), undefined)
  await active(a)
  await a.go('sound')
  assert.equal(JSON.parse(await a.raw()).sound, true)
  assert.deepEqual(a.errors, [])
  await c.close()
}

// A full store keeps the session in memory, offers export and retries.
async function quota(browser) {
  const c = await context(browser)
  const page = await open(c, httpsUrl)
  await page.evaluate(() => {
    window.realSetItem = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await page.go('mixed')
  await page.solve(12)
  await page.locator('.sheet').waitFor()
  assert.match(await page.locator('#warning').innerText(), /storage is full/)
  assert.equal(await page.raw(), null)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#warning [data-go="export"]').click(),
  ])
  const exported = JSON.parse(readFileSync(await download.path(), 'utf8'))
  assert.equal(exported.history.length, 1)
  assert.equal(exported.history[0].items.length, 12)
  // Another failed save keeps the banner. The next good one clears it.
  await page.go('sound')
  assert.match(await page.locator('#warning').innerText(), /storage is full/)
  await page.evaluate(() => (Storage.prototype.setItem = window.realSetItem))
  await page.go('sound')
  assert.equal(await page.locator('#warning').innerText(), '')
  const saved = JSON.parse(await page.raw())
  assert.equal(saved.history.length, 1)
  assert.deepEqual(page.errors, [])
  await c.close()
}

// Unversioned data loads and upgrades on the next save. Newer data is
// shown but never written.
async function versions(browser) {
  const c = await context(browser)
  let page = await open(c, fileUrl)
  const old = {
    history: [
      sprint(Date.parse('2026-03-01T10:00:00'), 27),
      {
        mode: 'practice',
        focus: 'subtract-bridge',
        method: 3,
        time: Date.parse('2026-03-02T10:00:00'),
        score: 0,
        items: [],
      },
    ],
    reviews: {},
    sound: false,
    delay: 10,
  }
  await seed(page, old)
  await page.reload()
  await page.waitForFunction(() => Tabs.active)
  assert.equal(await page.raw(), JSON.stringify(old))
  await page.go('progress')
  assert.match(await page.locator('main').innerText(), /27 solved/)
  await page.go('sound')
  const saved = JSON.parse(await page.raw())
  assert.equal(saved.version, 2)
  assert.equal(saved.history.length, 2)
  assert.equal(saved.history[1].method, 0)
  assert.equal(saved.delay, 10)

  const newer = { ...old, version: 99, future: true }
  await seed(page, newer)
  await page.reload()
  await page.waitForFunction(() => Tabs.active)
  assert.match(
    await page.locator('#warning').innerText(),
    /Reload to use the latest version/,
  )
  await page.go('sound')
  await page.go('progress')
  await page.locator('#solve-delay').selectOption('3')
  assert.equal(await page.raw(), JSON.stringify(newer))
  assert.deepEqual(page.errors, [])
  await c.close()
}

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true })
  try {
    await focus(browser)
    await tabs(browser, fileUrl)
    await tabs(browser, httpsUrl)
    await fallback(browser)
    await quota(browser)
    await versions(browser)
    console.log(
      'Focus keeps place, one active tab on file:// and https, waiting tabs never write, takeover on close, no-locks fallback, full storage and versions passed.',
    )
  } finally {
    await browser.close()
  }
})()
