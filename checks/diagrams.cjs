// Exercise the actual browser text metrics, including the narrowest lesson card.
// Use reduced motion to inspect the completed SVG instead of moving copies.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge' })
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 700 },
      reducedMotion: 'reduce',
    })
    await page.goto(pathToFileURL(resolve('index.html')).href)
    await page.evaluate(() => document.fonts.ready)
    const counts = await page.evaluate(() => {
      beginLesson('multiply-place', 1)
      const board = document.querySelector('.blackboard')
      const counts = { '×': 0, '÷': 0 }
      for (const family of MathKit.families.filter((f) => f.op in counts)) {
        for (const p of MathKit.problems(family.id)) {
          const scene = visual(p, Lessons.match(p))
          if (family.fact) {
            if (scene) throw Error('Unexpected animation for ' + expression(p))
            continue
          }
          board.innerHTML = scene
          const svg = board.querySelector('svg')
          if (!svg || document.documentElement.scrollWidth > innerWidth)
            throw Error('Missing or overflowing diagram for ' + expression(p))
          const width = svg.viewBox.baseVal.width
          for (const el of svg.querySelectorAll('text')) {
            if (el.closest('.qc-tmp,.mx-merge,.qd-tmp')) continue
            const bounds = el.getBBox()
            if (bounds.x < -1 || bounds.x + bounds.width > width + 1)
              throw Error('Clipped ' + el.textContent + ' in ' + expression(p))
          }
          counts[p.op]++
        }
      }
      return counts
    })
    assert.deepEqual(counts, { '×': 968, '÷': 968 })
    console.log('All 1,936 larger products and quotients fit at 320px.')
  } finally {
    await browser.close()
  }
})()
