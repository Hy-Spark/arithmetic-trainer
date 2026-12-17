const { test } = require('node:test')
const assert = require('node:assert/strict')
require('./math.js')
require('./products.js')
require('./columns.js')
require('./multiplication.js')

test('every multiplication visual agrees with the guided route and sprint answer', () => {
  for (const { id } of MathKit.families.filter((f) => f.op === '×')) {
    for (const p of MathKit.problems(id)) {
      const markup = ProductMotion.render(p)
      if (p.b <= 12) {
        assert.equal(markup, '')
        continue
      }
      const q = ProductMotion.plan(p)
      const lesson = ProductLessons[id].find((l) => l.accepts(p))
      const steps = lesson?.steps(p).map((s) => s.answer)
      assert.ok(markup.includes(p.a + ' × ' + p.b + ' = ' + p.answer))
      assert.doesNotMatch(markup, /NaN|undefined|Infinity/)
      if (q.kind === 'columns') {
        assert.equal(Columns.plan(p).answerDigits, String(p.answer))
        assert.equal(lesson.title, 'Multiply from the ones')
      } else if (q.kind === 'scale') {
        assert.equal(q.base * 10 ** q.zeros, p.answer)
        if (steps) assert.equal(q.base, steps[0])
      } else {
        assert.equal(q.anchor + q.delta, q.part)
        assert.equal(q.factor * q.part, p.answer)
        assert.equal(q.left + Math.sign(q.delta) * q.right, p.answer)
        assert.equal(steps[0], q.left)
        if (steps.length === 3) assert.equal(steps[1], q.right)
        assert.ok(
          markup.includes(
            q.left +
              ' ' +
              (q.delta < 0 ? '−' : '+') +
              ' ' +
              q.right +
              ' = ' +
              p.answer,
          ),
        )
      }
    }
  }
})

test('every split or scaled product gets one mark per lesson step and no animation runs across a mark', () => {
  // Durations from multiplication.css.
  const length = { 'mx-in': 0.38, 'mx-slide': 0.76, 'mx-shift': 0.76, 'mx-answer': 0.53 }
  let checked = 0
  for (const { id } of MathKit.families.filter((f) => f.op === '×'))
    for (const level of ProductLessons[id] ?? [])
      for (const p of MathKit.problems(id).filter(level.accepts)) {
        const q = ProductMotion.plan(p)
        if (!q || q.kind === 'columns') continue
        const html = ProductMotion.render(p)
        const marks = html.match(/data-step-ends="([\d,]+)"/)[1].split(',').map(Number)
        const label = `${level.title}: ${MathKit.key(p)}`
        assert.equal(marks.length, level.steps(p).length, label)
        assert.deepEqual(marks, [...marks].sort((x, y) => x - y))
        assert.equal(marks.at(-1), +html.match(/data-duration="(\d+)"/)[1])
        const spans = [...html.matchAll(/class="([^"]*)" style="[^"]*--at:([\d.]+)s/g)].flatMap(([, cls, at]) =>
          cls.split(' ').filter((c) => length[c]).map((c) => [+at, +at + length[c]]))
        assert.ok(spans.length > 5, label)
        assert.ok(Math.max(...spans.map(([, e]) => e)) * 1000 <= marks.at(-1) + 1, label)
        for (const m of marks.slice(0, -1))
          for (const [s, e] of spans) assert.ok(!(s * 1000 < m - 1 && e * 1000 > m + 1), `${label}: ${s}–${e}s crosses ${m}ms`)
        // The first step ends with the first product shown and the second product still hidden.
        if (q.kind === 'split') {
          const at = (value) => +html.match(new RegExp(`--at:([0-9.]+)s"><text[^>]*class="mx-product"[^>]*>${value}</text>`))[1]
          assert.ok(at(q.left) * 1000 < marks[0] && at(q.right) * 1000 >= marks[0], label)
        }
        checked++
      }
  assert.ok(checked > 500, checked)
})
