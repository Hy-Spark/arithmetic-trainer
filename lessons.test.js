const { test } = require('node:test')
const assert = require('node:assert/strict')
require('./math.js')
require('./sums.js')
require('./products.js')
require('./lessons.js')
require('./columns.js')
const { families, problems, key } = MathKit
const { levels, build } = Lessons

test('only procedural skills have lessons and all levels have valid steps', () => {
  assert.deepEqual(Object.keys(levels).sort(), families.map((f) => f.id).sort())
  for (const { id } of families) {
    const recall = ['add-facts', 'multiply-facts', 'divide-facts'].includes(id)
    assert.equal(levels[id].length === 0, recall)
    assert.equal(
      new Set(levels[id].map((l) => l.title)).size,
      levels[id].length,
    )
    for (const level of levels[id]) {
      assert.ok(level.title && level.why)
      const pool = problems(id).filter((p) => level.accepts(p))
      assert.ok(new Set(pool.map(key)).size >= 6, level.title)
      for (const p of pool) {
        const steps = level.steps(p)
        assert.ok(steps.length >= 2 && steps.length <= 4, key(p))
        for (const step of steps) {
          assert.ok(Number.isInteger(step.answer) && step.answer >= 0, key(p))
          assert.ok(
            step.prompt &&
              step.explanation &&
              !/undefined|NaN/.test(step.prompt + step.explanation),
            key(p),
          )
        }
        assert.equal(steps.at(-1).answer, p.answer, key(p))
      }
    }
  }
})
test('example, guided question and checks are distinct, in-level and fresh on retry when possible', () => {
  for (const { id } of families)
    for (const [n, level] of levels[id].entries()) {
      const { sample, guided, checks } = build(id, n)
      const seen = [sample, guided, ...checks].map(key)
      const extra = Lessons.another({ id, level, sample, guided, checks })
      assert.ok(level.accepts(extra))
      assert.ok(!seen.includes(key(extra)))
      assert.deepEqual([sample.a, sample.b], level.example)
      assert.equal(new Set(seen).size, 5)
      const retry = build(id, n, seen)
      const set = [retry.guided, ...retry.checks]
      assert.ok(set.every((p) => p.family === id && level.accepts(p)))
      const available =
        new Set(
          problems(id)
            .filter((p) => level.accepts(p))
            .map(key),
        ).size - 5
      assert.equal(
        set.filter((p) => !seen.includes(key(p))).length,
        Math.min(available, 4),
      )
    }
})
test('practice help uses the lesson route and falls back for one-step problems', () => {
  for (const f of families)
    for (const p of problems(f.id)) {
      const method = Lessons.match(p)
      const text = Lessons.explain(p)
      assert.ok(text.match(/\d+/g).includes(String(p.answer)), key(p))
      if (method) assert.ok(text.startsWith(method.steps(p)[0].explanation))
    }
})
test('guided feedback distinguishes a kept digit from a missing carry', () => {
  const { sample, level } = build('add-bridge', 1)
  assert.match(Lessons.correction(sample, level, 0, 7), /full ones total/)
  assert.match(Lessons.correction(sample, level, 1, 9), /1 ten from 17/)
  assert.match(Lessons.correction(sample, level, 2, 97), /worth ten/)
})
test('subtraction hints match the animation and flag a forgotten borrow', () => {
  const { sample, level } = build('subtract-bridge', 0)
  assert.equal(Lessons.match(sample), level)
  assert.match(Lessons.correction(sample, level, 0, 4), /Keep 2 on top/)
  assert.match(Lessons.correction(sample, level, 1, 4), /borrowed/)
  const single = problems('subtract-bridge').find((p) => p.a === 23 && p.b === 7)
  assert.match(Lessons.correction(single, level, 1, 2), /borrowed/)
  // Every expression in the family has a lesson, including exactly 100.
  for (const p of problems('subtract-bridge')) assert.ok(Lessons.match(p), key(p))
  const hundred = problems('subtract-bridge').find(
    (p) => p.a === 100 && p.b === 2,
  )
  assert.equal(Lessons.match(hundred), levels['subtract-bridge'][1])
  assert.equal(
    Lessons.explain(hundred),
    '2 + 98 = 100. So 100 − 2 = 98.',
  )
})
test('borrow steps line up with the column diagram, one step per column plus the total', () => {
  const level = levels['subtract-bridge'][0]
  for (const p of problems('subtract-bridge').filter(level.accepts)) {
    const plan = Columns.plan(p)
    const steps = level.steps(p)
    assert.equal(plan.steps.length, steps.length, key(p))
    assert.ok(plan.steps[0].includes(steps[0].explanation.slice('Borrow 1 ten. '.length)), key(p))
  }
})
test('count-up feedback catches stopping at the next ten and making each digit up to 10', () => {
  const { sample, level } = build('subtract-bridge', 1)
  assert.deepEqual([sample.a, sample.b], [144, 67])
  assert.match(Lessons.correction(sample, level, 0, 3), /only reaches 70/)
  assert.match(Lessons.correction(sample, level, 0, 43), /tens only need to make 9/)
  assert.match(Lessons.correction(sample, level, 1, 45), /^Try again\./)
  const round = problems('subtract-bridge').find((p) => p.a === 130 && p.b === 40)
  assert.match(Lessons.correction(round, level, 0, 70), /^Try again\./)
})

test('column multiplication moves the actual carry and keeps the units digit', () => {
  for (const p of problems('multiply-place').filter(
    levels['multiply-place'][1].accepts,
  )) {
    const plan = Columns.plan(p)
    const [ones, high] = Lessons.match(p).steps(p)
    assert.equal(plan.answerDigits, String(p.answer))
    assert.equal(
      Number(plan.notes[1][0]?.text ?? 0),
      Math.floor(ones.answer / 10),
    )
    assert.ok(plan.steps[1].includes('= ' + high.answer + '.'))
  }
})
test('feedback identifies the missing carry or omitted quotient tens', () => {
  const m = build('multiply-place', 1)
  assert.match(
    Lessons.correction(m.sample, m.level, 1, 28),
    /4 carried from 42/,
  )
  const d = build('divide-chunks', 1)
  assert.match(Lessons.correction(d.sample, d.level, 2, 6), /40 groups/)
})

test('adjustment feedback distinguishes one unit, a whole group and a reversed sign', () => {
  const up = build('multiply-round', 0)
  const down = build('multiply-round', 1)
  assert.match(Lessons.correction(up.sample, up.level, 1, 349), /each of the 7/)
  assert.match(
    Lessons.correction(up.sample, up.level, 1, 357),
    /Subtract one group/,
  )
  assert.match(
    Lessons.correction(down.sample, down.level, 1, 234),
    /Add one group/,
  )
  const odd = build('divide-by-five-ten', 0)
  const even = build('divide-by-five-ten', 1)
  assert.match(
    Lessons.correction(odd.sample, odd.level, 1, 370),
    /Drop the final zero/,
  )
  assert.match(Lessons.correction(even.sample, even.level, 1, 24), /two fives/)
})

const ownPool = (id, level) =>
  problems(id).filter((p) => Lessons.match(p) === level)

test('optional practice returns 12 distinct problems owned by that lesson', () => {
  let smallest = Infinity
  for (const { id } of families)
    for (const [n, level] of levels[id].entries()) {
      const size = new Set(ownPool(id, level).map(key)).size
      smallest = Math.min(smallest, size)
      const set = Lessons.practice(id, n)
      assert.equal(set.length, 12, level.title)
      assert.equal(new Set(set.map(key)).size, 12, level.title)
      for (const p of set) {
        assert.equal(p.family, id)
        assert.ok(level.accepts(p), key(p))
        assert.equal(Lessons.match(p), level, key(p))
      }
    }
  // Every lesson has room for a fixed set of 12 plus a fully fresh second set.
  assert.ok(smallest >= 24, String(smallest))
})

test('practice avoids recent problems and reuses the oldest only when it must', () => {
  for (const { id } of families)
    for (const n of levels[id].keys()) {
      const first = Lessons.practice(id, n).map(key)
      const second = Lessons.practice(id, n, first).map(key)
      assert.equal(second.filter((k) => first.includes(k)).length, 0)
    }
  const level = levels['subtract-facts'][0]
  const all = [...new Set(ownPool('subtract-facts', level).map(key))]
  const left = all.slice(0, 5)
  const recent = all.slice(5) // oldest first
  const set = Lessons.practice('subtract-facts', 0, recent).map(key)
  assert.equal(set.length, 12)
  assert.deepEqual(set.slice(0, 5).sort(), left.sort())
  assert.deepEqual(set.slice(5), recent.slice(0, 7))
})

test('practice rejects lessons that do not exist', () => {
  assert.throws(() => Lessons.practice('add-facts', 0), RangeError)
  assert.throws(() => Lessons.practice('add-bridge', 9), RangeError)
  assert.throws(() => Lessons.practice('nope', 0), RangeError)
})
