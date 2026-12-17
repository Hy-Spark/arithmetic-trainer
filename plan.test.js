const test = require('node:test')
const assert = require('node:assert/strict')
require('./math.js')
require('./plan.js')
const { schedule, day, setFor, suggest } = Planner
const { key, random, families } = MathKit
const when = (n) => new Date(2026, 2, 7 + n, 15).getTime()
test('calendar schedule survives daylight saving and rewards only delayed checks', () => {
  const reviews = {},
    focus = 'multiply-place'
  const check = (n, mode, misses = 0, interrupted = false) =>
    schedule(reviews, {
      mode,
      time: when(n),
      focus,
      interrupted,
      items: Array.from({ length: 8 }, (_, i) => ({
        ...random(focus),
        error: i < misses,
      })),
    })
  check(0, 'practice')
  assert.equal(reviews[focus].due, day(when(1)))
  check(0, 'practice')
  assert.equal(reviews[focus].level, 0)
  check(1, 'review', 0, true)
  assert.equal(reviews[focus].level, 0)
  check(1, 'review')
  assert.equal(reviews[focus].due, day(when(4)))
  check(4, 'review', 3)
  assert.equal(reviews[focus].due, day(when(5)))
})
test('each skill has a varied set and a mixed finish', () => {
  for (const f of families) {
    const set = setFor(f.id, false, { history: [], reviews: {} })
    assert.equal(new Set(set.map(key)).size, 12)
    assert.equal(set.filter((i) => i.family === f.id).length, 8)
    assert.ok(set.slice(0, 5).every((i) => i.family === f.id))
  }
})
test('assisted facts return in review, without previous answer metadata', () => {
  const focus = 'divide-facts',
    state = { history: [], reviews: {} }
  const items = setFor(focus, false, state)
  items[0].hint = true
  schedule(state.reviews, { mode: 'practice', focus, time: when(0), items })
  state.history.push({ items })
  const review = setFor(focus, true, state)
  assert.equal(key(review[0]), key(items[0]))
  assert.equal(review[0].hint, undefined)
  review[0].error = true
  schedule(state.reviews, {
    mode: 'review',
    focus,
    time: when(1),
    items: review,
  })
  assert.equal(state.reviews[focus].due, day(when(2)))
  delete review[0].error
  schedule(state.reviews, {
    mode: 'review',
    focus,
    time: when(2),
    items: review,
  })
  assert.deepEqual(state.reviews[focus].facts, [])
})
test('suggestions exclude interruptions, timeouts, practice and isolated stalls', () => {
  const batch = (family, ms, n) =>
    Array.from({ length: n }, () => ({ family, ms }))
  const items = [
    ...batch('add-place', 1000, 12),
    ...batch('divide-chunks', 4000, 3),
  ]
  const history = [
    { mode: 'sprint', items },
    { mode: 'sprint', interrupted: true, items },
    { mode: 'practice', items },
  ]
  items.push({ family: 'divide-chunks', ms: 5000, timeout: true })
  assert.equal(suggest(history), undefined)
  items.push({ family: 'divide-chunks', ms: 3000 })
  assert.equal(suggest(history).f.id, 'divide-chunks')
})
