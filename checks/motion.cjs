const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ channel: 'msedge' })
  try {
    const page = await b.newPage({
      viewport: { width: 375, height: 812 },
      reducedMotion: 'no-preference',
    })
    await page.goto(pathToFileURL(resolve('index.html')).href)
    await page.evaluate(() => document.fonts.ready)
    const results = await page.evaluate(() => {
      const cases = [
        [68, '+', 39],
        [47, '+', 35],
        [72, '−', 36],
        [103, '−', 47],
        [7, '×', 46],
        [7, '×', 49],
        [12, '×', 100],
        [2, '×', 47],
        [185, '÷', 5],
        [240, '÷', 5],
        [322, '÷', 7],
        [1200, '÷', 12],
      ]
      const failures = [],
        frames = []
      for (const [a, op, b] of cases) {
        const p = {
          a,
          b,
          op,
          answer: { '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[op],
        }
        const render =
          op === '÷' ? DivisionMotion : op === '×' ? ProductMotion : Columns
        p.family =
          op === '×'
            ? MathKit.families
                .filter((f) => f.op === op)
                .find((f) =>
                  MathKit.problems(f.id).some((q) => q.a === a && q.b === b),
                ).id
            : ''
        main.innerHTML = player(p, render.render(p))
        const scene = main.querySelector('.scene')
        const animations = scene.getAnimations({ subtree: true })
        const end = Math.max(
          ...animations.map((a) => a.effect.getComputedTiming().endTime),
        )
        if (!animations.length || !Number.isFinite(end) || end < 1000)
          throw Error('No timed animation for ' + expression(p))
        const digits = [...scene.querySelectorAll('svg text')].filter((el) =>
          /^\d+$/.test(el.textContent),
        )
        if (!digits.length) throw Error('No digits for ' + expression(p))
        for (const anim of animations) anim.pause()
        let bad = 0
        for (let t = 0; t <= end; t += 90) {
          for (const anim of animations) anim.currentTime = t
          const visible = []
          for (const el of digits) {
            let opacity = 1
            for (let n = el; n !== scene; n = n.parentElement)
              opacity *= Number(getComputedStyle(n).opacity)
            if (opacity < 0.17) continue
            const r = el.getBoundingClientRect()
            if (!r.width || !r.height) continue
            for (const [other, o] of visible) {
              const overlapX =
                Math.min(o.right, r.right) - Math.max(o.left, r.left)
              const overlapY =
                Math.min(o.bottom, r.bottom) - Math.max(o.top, r.top)
              if (
                overlapX > Math.min(o.width, r.width) * 0.25 &&
                overlapY > Math.min(o.height, r.height) * 0.28
              ) {
                if (!bad++)
                  failures.push([
                    expression(p),
                    t,
                    el.textContent,
                    other.textContent,
                  ])
              }
            }
            visible.push([el, r])
          }
        }
        frames.push([expression(p), bad])
      }
      return { failures, frames }
    })
    console.log(results)
    assert.deepEqual(results.failures, [])
  } finally {
    await b.close()
  }
})()
