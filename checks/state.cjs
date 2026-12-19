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

// One active tab per origin, handover, refusal mid-set and takeover on close.
async function tabs(browser, url) {
  const c = await context(browser)
  const a = await open(c, url)
  assert.equal(await a.active(), true)
  const b = await open(c, url)
  await inactive(b)
  await tryWrites(b)
  // A writes after B read, so B must read again when it takes over.
  await a.go('sound')
  assert.equal(JSON.parse(await a.raw()).sound, true)
  await tryWrites(b)
  await b.go('use-here')
  await active(b)
  await inactive(a)
  assert.equal(await b.evaluate(() => state.sound), true)
  assert.equal(await b.locator('.sound').getAttribute('title'), 'Mute sound')
  await tryWrites(a)
  await b.go('sound')
  assert.equal(JSON.parse(await b.raw()).sound, false)
  await tryWrites(a)

  // Mid-set, the active tab refuses and keeps its set.
  await b.go('mixed')
  await b.solve(2)
  const stored = await b.raw()
  await a.go('use-here')
  await a
    .locator('#handover', { hasText: 'Finish or end the set' })
    .waitFor()
  assert.equal(await a.active(), false)
  assert.equal(await b.active(), true)
  await b.solve(10)
  await b.locator('.sheet').waitFor()
  const saved = JSON.parse(await b.raw())
  assert.notEqual(JSON.stringify(saved), stored)
  assert.equal(saved.history.length, 1)
  assert.equal(saved.version, 2)

  // Closing the active tab hands over to the waiting one, which reads again.
  await b.close()
  await active(a)
  assert.equal(await a.evaluate(() => state.history.length), 1)
  await a.locator('.cards').waitFor()
  await a.go('sound')
  assert.equal(JSON.parse(await a.raw()).sound, true)
  assert.deepEqual([...a.errors, ...b.errors], [])
  await c.close()
}

// An active tab that never answers keeps the lock: no steal, no second writer.
async function silent(browser, url) {
  const c = await context(browser, () => {
    if (location.search === '?mute')
      Object.defineProperty(BroadcastChannel.prototype, 'onmessage', {
        set() {},
      })
  })
  const a = await open(c, url + '?mute')
  assert.equal(await a.active(), true)
  const b = await open(c, url)
  await inactive(b)
  await b.go('use-here')
  await b
    .locator('#handover', { hasText: 'isn’t responding' })
    .waitFor({ timeout: 5000 })
  assert.equal(await a.active(), true)
  assert.equal(await b.active(), false)
  await tryWrites(b)
  // A keeps saving; B takes over, reading A's data, only once A closes.
  await a.go('sound')
  assert.equal(JSON.parse(await a.raw()).sound, true)
  await a.close()
  await active(b)
  assert.equal(await b.evaluate(() => state.sound), true)
  assert.deepEqual([...a.errors, ...b.errors], [])
  await c.close()
}

// Without Web Locks, tabs still find each other over BroadcastChannel.
async function fallback(browser) {
  const c = await context(browser, () =>
    Object.defineProperty(Navigator.prototype, 'locks', { get: () => undefined }),
  )
  const a = await open(c, httpsUrl)
  assert.equal(await a.evaluate(() => navigator.locks), undefined)
  assert.equal(await a.active(), true)
  const b = await open(c, httpsUrl)
  await inactive(b)
  await tryWrites(b)
  await b.go('use-here')
  await active(b)
  await inactive(a)
  await b.close()
  await active(a)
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
    await silent(browser, fileUrl)
    await silent(browser, httpsUrl)
    await fallback(browser)
    await quota(browser)
    await versions(browser)
    console.log(
      'Focus keeps place, one active tab on file:// and https, handover, refusal mid-set, no steal from a silent tab, takeover on close, lock fallback, full storage and versions passed.',
    )
  } finally {
    await browser.close()
  }
})()
