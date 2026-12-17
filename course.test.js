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
  assert.equal(checks, 21)
  assert.equal(build(s).next, undefined)
  assert.equal(build(s).count, 13)
  assert.equal(build(s).retained, 0)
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
