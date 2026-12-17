// Step bounds for all 21 lessons, measured on the real CSS animations in Edge. Every problem of a
// lesson is checked up to 400, then an even spread of 400; the node tests cover every mark.
// For each bound: the right count, increasing, ending at the full duration; no animation from the
// columns, multiplication and division diagrams runs across a step end; jumps and shifts may only
// let the current step's last fade finish into the next step. A sample per lesson also inspects
// the paused frames: every step reveals something new, the answer stays hidden until the last
// step and shows by its end. Reduced motion with .play-once gives the same bounds.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')

async function open(browser, reducedMotion) {
  const page = await browser.newPage({ viewport: { width: 420, height: 900 }, reducedMotion })
  page.on('pageerror', (e) => {
    console.error(e)
    process.exitCode = 1
  })
  await page.goto(pathToFileURL(resolve('index.html')).href)
  if (!(await page.evaluate(() => 'StepTiming' in globalThis))) await page.addScriptTag({ path: resolve('timing.js') })
  await page.evaluate(() => {
    // A host outside <main>, so the app's own player never attaches to these scenes.
    const host = document.createElement('div')
    host.id = 'timing-host'
    document.body.append(host)
    globalThis.lessonsForTiming = () =>
      Object.entries(Lessons.levels).flatMap(([id, levels]) => levels.map((level, index) => ({ id, index, level })))
    globalThis.mountForTiming = (p, level, reduce) => {
      host.innerHTML = visual(p, level)
      const scene = host.querySelector('.scene')
      if (scene && reduce) {
        scene.classList.add('play-once')
        scene.querySelector('.qc')?.classList.add('play-once')
      }
      return scene
    }
  })
  return page
}

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge' })
  try {
    const page = await open(browser, 'no-preference')
    const report = await page.evaluate(() => {
      const failures = []
      const rows = []
      const fail = (...m) => failures.length < 30 && failures.push(m.join(' '))
      for (const { id, index, level } of lessonsForTiming()) {
        const row = { lesson: `${id}[${index}] ${level.title}`, problems: 0, kind: '', tail: 0 }
        rows.push(row)
        const pool = MathKit.problems(id).filter(level.accepts)
        const stride = Math.ceil(pool.length / 400)
        row.of = pool.length
        for (const p of pool.filter((_, i) => i % stride === 0)) {
          const scene = mountForTiming(p, level)
          const name = `${row.lesson} ${expression(p)}`
          if (!scene) {
            fail('no diagram for', name)
            continue
          }
          row.kind = scene.querySelector('.qc,.qd,.mx,.jump-scene,.shift-scene').classList[0]
          const steps = level.steps(p)
          const animations = scene.getAnimations({ subtree: true })
          const spans = animations.map((a) => {
            const t = a.effect.getComputedTiming()
            return { start: t.delay, end: t.endTime, length: t.activeDuration }
          })
          const total = Math.max(...spans.map((s) => s.end))
          const bounds = StepTiming.bounds(p, level, scene)
          row.problems++
          if (bounds.length !== steps.length) fail(name, 'has', bounds.length, 'bounds for', steps.length, 'steps')
          if (!bounds.every((b, i) => Number.isFinite(b) && b > (bounds[i - 1] ?? 0))) fail(name, 'bounds not increasing', bounds)
          if (bounds.at(-1) !== total) fail(name, 'ends at', bounds.at(-1), 'not', total)
          const marked = !!scene.querySelector('[data-step-ends]')
          if (!marked && !scene.querySelector('.jump-scene,.shift-scene')) fail(name, 'has no step marks')
          for (const b of bounds.slice(0, -1))
            for (const s of spans) {
              if (!(s.start < b - 1 && s.end > b + 1)) continue
              const done = (b - s.start) / s.length
              // Unmarked motion.js scenes: only a nearly finished fade from the current step may run on.
              if (marked || done < 0.6) fail(name, `animation ${s.start}–${s.end}ms crosses bound ${b} at ${Math.round(done * 100)}%`)
              else row.tail = Math.max(row.tail, Math.round(s.end - b))
            }
        }
      }
      return { failures, rows }
    })
    console.table(report.rows)
    assert.deepEqual(report.failures, [])
    assert.equal(report.rows.length, 21)
    assert.ok(report.rows.every((r) => r.problems > 0))

    // Paused frames at each bound for each lesson's example and a spread of other problems.
    const frames = await page.evaluate(() => {
      const failures = []
      const fail = (...m) => failures.length < 30 && failures.push(m.join(' '))
      let checked = 0
      const visibleTexts = (scene) => {
        const out = []
        // Text, plus the highlights that mark a finished answer.
        for (const el of scene.querySelectorAll('svg text, .qc-result, .qd-pill, .mx-answer rect, .motion-total, .shift-pair b, .shift-increase span')) {
          if (el.closest('figcaption')) continue
          let opacity = 1
          let shown = true
          for (let n = el; n && n !== scene; n = n.parentElement) {
            const style = getComputedStyle(n)
            opacity *= Number(style.opacity)
            if (style.display === 'none' || style.visibility === 'hidden') shown = false
          }
          if (!shown || opacity < 0.75) continue
          const box = el.getBoundingClientRect()
          if (!box.width) continue
          if (el.matches('text, div, b, span')) out.push({ el, text: el.textContent.trim(), x: box.left + box.width / 2, y: Math.round(box.bottom) })
          else out.push({ el, text: '', x: 0, y: -1 })
        }
        return out
      }
      // Whole answers drawn as one element, or written as digits along one row.
      const readings = (texts) => {
        const rows = new Map()
        for (const t of texts) rows.set(t.y, [...(rows.get(t.y) ?? []), t])
        const joined = [...rows.values()].map((r) => r.sort((a, b) => a.x - b.x).map((t) => t.text).join(''))
        return [...texts.map((t) => t.text), ...joined]
      }
      const shows = (list, answer) =>
        list.some((s) => s === String(answer) || s.endsWith('= ' + answer) || s.endsWith('· ' + answer) || s.endsWith('=' + answer))
      for (const { level } of lessonsForTiming()) {
        const pool = MathKit.problems(Object.keys(Lessons.levels).find((id) => Lessons.levels[id].includes(level))).filter(level.accepts)
        const [ea, eb] = level.example
        const sample = [pool.find((p) => p.a === ea && p.b === eb), ...pool.filter((_, i) => i % Math.ceil(pool.length / 12) === 0)].filter(Boolean)
        for (const p of sample) {
          const scene = mountForTiming(p, level)
          const animations = scene.getAnimations({ subtree: true })
          const bounds = StepTiming.bounds(p, level, scene)
          for (const a of animations) a.pause()
          const at = (t) => {
            for (const a of animations) a.currentTime = t
            return visibleTexts(scene)
          }
          const name = `${level.title} ${expression(p)}`
          const start = at(0)
          const startShows = shows(readings(start), p.answer)
          let before = new Set(start.map((t) => t.el))
          bounds.forEach((b, k) => {
            const now = at(b)
            const added = now.filter((t) => !before.has(t.el))
            if (!added.length) fail(name, 'step', k + 1, 'reveals nothing new')
            const final = shows(readings(now), p.answer)
            if (k === bounds.length - 1 && !final) fail(name, 'does not show', p.answer, 'at the end')
            // Column digits are the answer as they are written. Their last step highlights the row.
            if (k < bounds.length - 1 && final && !startShows && !scene.querySelector('.qc')) {
              // Some earlier step answers equal the final answer, e.g. 11 × b = 10b + b reads as one row.
              const earlier = level.steps(p).slice(0, k + 1).some((s) => s.answer === p.answer)
              if (!earlier) fail(name, 'shows the answer', p.answer, 'after step', k + 1)
            }
            before = new Set(now.map((t) => t.el))
          })
          checked++
        }
      }
      return { failures, checked }
    })
    assert.deepEqual(frames.failures, [])

    // Reduced motion with the scene replayed once must give identical bounds.
    const reduced = await open(browser, 'reduce')
    const compare = async (pg, reduce) =>
      pg.evaluate((reduce) => {
        const out = []
        for (const { id, level } of lessonsForTiming())
          for (const p of MathKit.problems(id).filter(level.accepts).filter((_, i) => i % 25 === 0)) {
            const scene = mountForTiming(p, level, reduce)
            out.push([expression(p), StepTiming.bounds(p, level, scene)])
          }
        return out
      }, reduce)
    const plain = await compare(page, false)
    assert.deepEqual(await compare(reduced, true), plain)
    console.log(
      `Step bounds checked for ${report.rows.reduce((n, r) => n + r.problems, 0)} lesson problems, ` +
        `${frames.checked} paused-frame samples and ${plain.length} reduced-motion replays.`,
    )
  } finally {
    await browser.close()
  }
})()
