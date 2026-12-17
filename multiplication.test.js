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
