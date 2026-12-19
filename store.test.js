const { test } = require('node:test')
const assert = require('node:assert/strict')
for (const file of ['math', 'sums', 'products', 'lessons', 'course', 'store'])
  require('./' + file)

const memory = (fail) => {
  const data = {}
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      if (fail) throw fail
      data[k] = v
    },
  }
}
const bridge = (method, extra) => ({
  mode: 'practice',
  focus: 'subtract-bridge',
  method,
  time: 1,
  items: [],
  ...extra,
})

test('nothing stored starts an empty record at the current version', () => {
  assert.deepEqual(Store.parse(null).state, {
    version: Store.version,
    history: [],
    reviews: {},
    sound: false,
  })
  assert.throws(() => Store.parse('{oops'))
})

test('unversioned data is version 1 and gets the subtraction fix', () => {
  const { state, newer } = Store.parse(
    JSON.stringify({
      history: [bridge(3), bridge(1), bridge(1, { methodKey: 'kept' })],
      reviews: { 'add-facts': { level: 2 } },
      lessons: { 'add-place:0': { score: 3 } },
      sound: true,
    }),
  )
  assert.equal(newer, undefined)
  assert.equal(state.version, 2)
  assert.equal(state.history[0].method, 0)
  assert.equal(
    state.history[0].methodKey,
    Course.levelKey('subtract-bridge', 0),
  )
  assert.equal('method' in state.history[1], false)
  assert.equal(state.history[2].method, 1)
  assert.deepEqual(state.reviews, { 'add-facts': { level: 2 } })
  assert.deepEqual(state.lessons, { 'add-place:0': { score: 3 } })
  assert.equal(state.sound, true)
})

test('migrated data is not migrated again', () => {
  const raw = JSON.stringify({ version: 2, history: [bridge(3)], reviews: {} })
  assert.equal(Store.parse(raw).state.history[0].method, 3)
  const once = Store.parse(JSON.stringify({ history: [bridge(3)] })).state
  assert.deepEqual(Store.parse(JSON.stringify(once)).state, once)
})

test('data from a newer version comes back untouched and flagged', () => {
  const data = { version: Store.version + 1, history: [bridge(3)], extra: 1 }
  const { state, newer } = Store.parse(JSON.stringify(data))
  assert.equal(newer, true)
  assert.deepEqual(state, data)
})

test('saves write the one record and report a full store', () => {
  const s = memory()
  const raw = Store.save(s, { version: 2, history: [] })
  assert.deepEqual(Object.keys(s.data), ['quickstudy.1'])
  assert.equal(s.data['quickstudy.1'], raw)
  const quota = new Error('full')
  quota.name = 'QuotaExceededError'
  assert.throws(() => Store.save(memory(quota), {}), quota)
  assert.equal(Store.full(quota), true)
  assert.equal(Store.full({ code: 22 }), true)
  assert.equal(Store.full(new Error('denied')), false)
})

test('recorded problems use the current classification for walkthroughs', () => {
  // Older releases called differences of exactly 100 matching columns.
  const old = { a: 150, b: 50, op: '−', answer: 100, family: 'subtract-place' }
  assert.deepEqual(Store.current(old), { ...old, family: 'subtract-bridge' })
  assert.equal(old.family, 'subtract-place')
  const same = { a: 7, b: 8, op: '×', answer: 56, family: 'multiply-facts' }
  assert.equal(Store.current(same), same)
  assert.equal(Store.current(undefined), undefined)
  for (const f of MathKit.families)
    for (const p of MathKit.problems(f.id).slice(0, 50))
      assert.equal(MathKit.classify(p), f.id)
})
