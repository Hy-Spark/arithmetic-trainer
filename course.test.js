const { test } = require('node:test')
const assert = require('node:assert/strict')
for (const file of ['math', 'sums', 'products', 'lessons', 'course'])
  require('./' + file)
const empty = () => ({ lessons: {}, history: [], reviews: {} })
const evidence = {
  forSkill: (state, id) => ({
    practiced: !!state.reviews[id],
    retained: state.reviews[id]?.level > 0,
  }),
}
const build = (s) => Course.build(s, evidence)

test('every subtraction straddling 100 uses the two direct distances, even when the answer is 100', () => {
  let count = 0
  for (const f of MathKit.families.filter((f) => f.op === '−')) {
    for (const p of MathKit.problems(f.id)) {
      if (p.a <= 100 || p.b >= 100) continue
      const method = Lessons.match(p)
      assert.equal(method, Lessons.levels['subtract-bridge'][1])
      assert.deepEqual(
        method.steps(p).map((s) => s.answer),
        [100 - p.b, p.a - 100, p.answer],
      )
      count++
    }
  }
  assert.equal(count, 4949)
})

test('all 13 skills appear once, with each method followed by focused practice', () => {
  const s = empty()
  const { skills } = build(s)
  assert.deepEqual(
    skills.map((f) => f.id).sort(),
    MathKit.families.map((f) => f.id).sort(),
  )
  let checks = 0
  for (const { id, levels } of skills) {
    for (const [n] of levels.entries()) {
      assert.equal(build(s).next.action, 'learn:' + id + ':' + n)
      Course.record(s, id, n, 2, [])
      assert.equal(build(s).next.action, 'learn:' + id + ':' + n)
      Course.record(s, id, n, 3, [])
      checks++
    }
    assert.equal(build(s).next.action, 'practice:' + id)
    s.reviews[id] = { level: 0 }
  }
  assert.equal(checks, 19)
  assert.equal(build(s).next, undefined)
  assert.equal(build(s).count, 13)
  assert.equal(build(s).retained, 0)
})
test('old subtraction results only carry over to the unchanged borrowing lesson', () => {
  const s = empty()
  const skill = () => build(s).skills.find((f) => f.id === 'subtract-bridge')
  for (const n of [0, 1, 2]) s.lessons['subtract-bridge:' + n] = { score: 3 }
  assert.equal(skill().passed, 0)
  s.lessons['subtract-bridge:3'] = { score: 3 }
  assert.equal(skill().action, 'learn:subtract-bridge:1')
  Course.record(s, 'subtract-bridge', 1, 3, [])
  assert.equal(skill().action, 'practice:subtract-bridge')
})
test('earlier scores survive replays and out-of-order completions count', () => {
  const s = empty()
  s.lessons['subtract-facts:1'] = { score: 3 }
  s.lessons['multiply-place:1'] = { score: 3 }
  s.reviews['divide-facts'] = { level: 1 }
  Course.record(s, 'subtract-facts', 0, 1, ['new'])
  assert.deepEqual(s.lessons['subtract-facts:1'], {
    score: 1,
    best: 3,
    seen: ['new'],
  })
  const c = build(s)
  assert.equal(c.next.id, 'add-facts')
  assert.equal(c.skills[1].action, 'practice:subtract-facts')
  assert.equal(c.skills.find((f) => f.id === 'multiply-place').passed, 0)
  assert.equal(c.count, 1)
  assert.equal(c.retained, 1)
})
