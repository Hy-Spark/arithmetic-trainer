const test = require('node:test')
const assert = require('node:assert/strict')
require('./math.js')
require('./plan.js')
const { schedule, day, setFor, suggest } = Planner
const { key, random, families, problems } = MathKit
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
test('practice and review stay within the selected skill for all 12 problems', () => {
  const state = { history: [], reviews: {} }
  for (const f of families) {
    shape(setFor(f.id, false, state), f.id)
    shape(setFor(f.id, true, state), f.id)
  }
})
test('focused sets exhaust fresh keys before revisiting recent problems', () => {
  const focus = 'multiply-facts'
  const catalog = problems(focus)
  const fresh = [...new Set(catalog.map(key))].slice(0, 3)
  const history = [{ items: catalog.filter((p) => !fresh.includes(key(p))) }]
  const set = setFor(focus, false, { history, reviews: {} })
  shape(set, focus)
  assert.deepEqual(set.slice(0, fresh.length).map(key).sort(), fresh.sort())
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
const fact = (a, b, extra = {}) => ({
  a,
  b,
  op: '×',
  answer: a * b,
  family: 'multiply-facts',
  ms: 1000,
  edits: 0,
  cue: false,
  ...extra,
})
// Five timed fillers per sprint set the family median at 1000 ms.
const sprint = (items, extra = {}) => ({
  mode: 'sprint',
  items: [2, 3, 4, 5, 6].map((b) => fact(2, b)).concat(items),
  ...extra,
})
test('stalls need repeated corrections or slowness across sprints', () => {
  const history = [
    sprint([fact(7, 8, { error: true }), fact(6, 9, { edits: 1 })]),
    sprint([fact(8, 7, { ms: 2600 }), fact(9, 9, { ms: 1400 })]),
    sprint([fact(9, 9, { ms: 1400 }), fact(6, 9, { timeout: true, ms: 9000 })]),
  ]
  assert.deepEqual(Planner.stalls(history, 'multiply-facts').map(key), ['7×8'])
  const [p] = Planner.stalls(history, 'multiply-facts')
  assert.deepEqual(p, { a: 8, b: 7, op: '×', answer: 56, family: 'multiply-facts' })
  assert.deepEqual(Planner.stalls(history, 'multiply-place'), [])
  assert.deepEqual(Planner.stalls(history, 'divide-facts'), [])
  // Same stall in two interrupted sprints is ignored.
  const broken = [
    sprint([fact(6, 9, { edits: 1 })], { interrupted: true }),
    sprint([fact(6, 9, { edits: 1 })], { interrupted: true }),
  ]
  assert.deepEqual(Planner.stalls(broken, 'multiply-facts'), [])
})
test('stalls favour majority trouble and return at most three distinct facts', () => {
  const trouble = [fact(3, 7, { error: true }), fact(4, 7, { error: true }), fact(6, 7, { ms: 4000 }), fact(8, 9, { edits: 2 })]
  const history = [
    sprint([...trouble, fact(11, 12, { error: true })]),
    sprint([...trouble, fact(11, 12), fact(11, 12)]),
    sprint([fact(3, 7, { edits: 1 }), fact(11, 12, { error: true })]),
  ]
  const found = Planner.stalls(history, 'multiply-facts')
  assert.equal(found.length, 3)
  assert.equal(key(found[0]), '3×7')
  assert.equal(new Set(found.map(key)).size, 3)
  assert.ok(!found.map(key).includes('11×12'))
})
test('clean unguided practice makes earlier stall evidence stale', () => {
  const history = [
    sprint([fact(7, 8, { error: true })]),
    sprint([fact(7, 8, { error: true })]),
  ]
  const practise = (extra) => ({
    mode: 'practice',
    focus: 'multiply-facts',
    items: [fact(7, 8, extra)],
  })
  assert.equal(Planner.stalls(history, 'multiply-facts').length, 1)
  assert.equal(Planner.stalls([...history, practise({ cue: true })], 'multiply-facts').length, 1)
  assert.equal(Planner.stalls([...history, practise({ hint: true })], 'multiply-facts').length, 1)
  assert.equal(Planner.stalls([...history, { ...practise({}), interrupted: true }], 'multiply-facts').length, 1)
  const after = [...history, practise({})]
  assert.deepEqual(Planner.stalls(after, 'multiply-facts'), [])
  after.push(sprint([fact(7, 8, { error: true })]))
  assert.deepEqual(Planner.stalls(after, 'multiply-facts'), [])
  after.push(sprint([fact(8, 7, { error: true })]))
  assert.equal(Planner.stalls(after, 'multiply-facts').length, 1)
})
test('evidence older than the recent sprint window is ignored', () => {
  const history = [
    sprint([fact(7, 8, { error: true })]),
    sprint([fact(7, 8, { error: true })]),
  ]
  for (let n = 0; n < Planner.stallRule.sprints - 1; n++) history.push(sprint([]))
  assert.deepEqual(Planner.stalls(history, 'multiply-facts'), [])
})
const shape = (set, focus) => {
  assert.equal(set.length, 12)
  assert.equal(new Set(set.map(key)).size, 12)
  assert.ok(set.every((i) => i.family === focus))
  for (const i of set) {
    assert.deepEqual(
      Object.keys(i).sort(),
      ['a', 'answer', 'b', 'family', 'op', ...(i.targeted ? ['targeted'] : [])].sort(),
    )
  }
}
test('focused fact practice places stalls at unguided positions', () => {
  const history = [
    sprint([fact(7, 8, { error: true }), fact(6, 9, { ms: 4000 })]),
    sprint([fact(7, 8, { edits: 1 }), fact(9, 6, { error: true })]),
  ]
  const set = setFor('multiply-facts', false, { history, reviews: {} })
  shape(set, 'multiply-facts')
  assert.deepEqual(set.slice(2, 4).map(key).sort(), ['6×9', '7×8'])
  assert.deepEqual(set.map((i, n) => (i.targeted ? n : -1)).filter((n) => n >= 0), [2, 3])
  const other = setFor('multiply-place', false, { history, reviews: {} })
  shape(other, 'multiply-place')
  assert.ok(other.every((i) => !i.targeted))
})
test('a pinned matching fact seen once leads the unguided part', () => {
  const pinned = fact(7, 6, { ms: 5000, error: true, hint: true, first: 300 })
  const history = [
    sprint([fact(3, 4, { error: true }), pinned]),
    sprint([fact(4, 3, { error: true })]),
  ]
  const set = setFor('multiply-facts', false, { history, reviews: {} }, pinned)
  shape(set, 'multiply-facts')
  assert.deepEqual(set[2], { a: 7, b: 6, op: '×', answer: 42, family: 'multiply-facts', targeted: true })
  assert.equal(key(set[3]), '3×4')
  assert.ok(set[3].targeted)
  // Duplicate pin and stall only appears once.
  const again = setFor('multiply-facts', false, { history, reviews: {} }, fact(4, 3))
  shape(again, 'multiply-facts')
  assert.equal(key(again[2]), '3×4')
  assert.equal(again.filter((i) => i.targeted).length, 1)
})
test('pinned procedures and mismatched pins stay out so examples are fresh', () => {
  const state = { history: [], reviews: {} }
  for (let n = 0; n < 40; n++) {
    const p = random('multiply-place')
    const set = setFor('multiply-place', false, state, { ...p, ms: 9000 })
    shape(set, 'multiply-place')
    assert.ok(!set.map(key).includes(key(p)))
    const q = random('divide-facts')
    const focused = setFor('multiply-facts', false, state, q)
    shape(focused, 'multiply-facts')
    assert.ok(!focused.map(key).includes(key(q)))
    assert.ok(focused.every((i) => !i.targeted))
  }
  const broken = setFor('multiply-facts', false, state, { a: 7, b: 8, op: '×', answer: 55, family: 'multiply-facts' })
  assert.ok(broken.every((i) => !i.targeted))
  const free = setFor(null, false, state, fact(7, 8))
  assert.equal(new Set(free.map(key)).size, 12)
  assert.ok(free.every((i) => !i.targeted))
})
test('review facts keep priority around a pinned fact', () => {
  const facts = [fact(3, 4, { error: true }), fact(5, 6, { hint: true }), fact(7, 7, { edits: 1, targeted: true }), fact(8, 9, { error: true }), fact(9, 12, { error: true })]
  const state = { history: [], reviews: { 'multiply-facts': { level: 0, due: 0, facts } } }
  const plainReview = setFor('multiply-facts', true, state)
  shape(plainReview, 'multiply-facts')
  assert.deepEqual(plainReview.slice(0, 5).map(key), facts.map(key))
  assert.deepEqual(plainReview.map((i, n) => (i.targeted ? n : -1)).filter((n) => n >= 0), [2])
  const set = setFor('multiply-facts', true, state, fact(6, 7))
  shape(set, 'multiply-facts')
  assert.equal(key(set[2]), '6×7')
  assert.deepEqual([0, 1, 3, 4, 6].map((n) => key(set[n])), facts.map(key))
  const dup = setFor('multiply-facts', true, state, fact(4, 3))
  assert.equal(key(dup[2]), '3×4')
  assert.equal(dup.filter((i) => key(i) === '3×4').length, 1)
})
test('a saved fact from a different skill cannot enter a focused review', () => {
  const focus = 'multiply-facts'
  const facts = [random('divide-facts'), fact(7, 8, { error: true })]
  const state = { history: [], reviews: { [focus]: { level: 0, due: 0, facts } } }
  const set = setFor(focus, true, state)
  shape(set, focus)
  assert.equal(key(set[0]), key(facts[1]))
})
test('practised targets get a next-day check without losing interval progress', () => {
  const focus = 'multiply-facts'
  const reviews = { [focus]: { level: 2, due: day(when(0)) + 5, facts: [] }, 'divide-chunks': { level: 3, due: 99999, facts: [] } }
  const items = setFor(focus, false, { history: [], reviews: {} }).map((p, n) => ({ ...p, cue: n < 2, edits: 0, ms: 900 }))
  items[2].targeted = true
  schedule(reviews, { mode: 'practice', focus, time: when(0), items })
  assert.equal(reviews[focus].level, 2)
  assert.equal(reviews[focus].due, day(when(1)))
  assert.deepEqual(reviews[focus].facts.map(key), [key(items[2])])
  assert.deepEqual(reviews['divide-chunks'], { level: 3, due: 99999, facts: [] })
  // The next-day check returns it as targeted and does not count as a 7-day pass.
  const review = setFor(focus, true, { history: [], reviews }).map((p) => ({ ...p, edits: 0, ms: 900 }))
  assert.equal(key(review[0]), key(items[2]))
  assert.equal(review[0].targeted, true)
  schedule(reviews, { mode: 'review', focus, time: when(1), items: review })
  assert.deepEqual(reviews[focus], { level: 2, due: day(when(1)) + 7, facts: [] })
  // A later full-interval review promotes as before.
  schedule(reviews, { mode: 'review', focus, time: when(8), items: review })
  assert.equal(reviews[focus].level, 3)
})
test('a targeted fact that still stalls in practice resets to tomorrow', () => {
  const focus = 'multiply-facts'
  const reviews = { [focus]: { level: 2, due: 0, facts: [] } }
  const items = setFor(focus, false, { history: [], reviews: {} }).map((p) => ({ ...p, edits: 0 }))
  items[2].targeted = true
  items[2].error = true
  items[3].targeted = true
  schedule(reviews, { mode: 'practice', focus, time: when(0), items })
  assert.equal(reviews[focus].level, 0)
  assert.equal(reviews[focus].due, day(when(1)))
  assert.deepEqual(reviews[focus].facts.map(key), [key(items[2]), key(items[3])])
  // An earlier miss is not overwritten by a clean targeted repeat in practice.
  const repeat = items.map((i) => ({ ...i, error: false }))
  schedule(reviews, { mode: 'practice', focus, time: when(0), items: repeat })
  assert.equal(reviews[focus].facts[0].error, true)
  assert.equal(reviews[focus].level, 0)
})
test('missed facts take priority over targeted checks when capping at five', () => {
  const focus = 'multiply-facts'
  const reviews = {}
  const items = setFor(focus, false, { history: [], reviews: {} }).map((p) => ({ ...p, edits: 0 }))
  const focusItems = items.filter((i) => i.family === focus)
  focusItems.slice(0, 4).forEach((i) => (i.targeted = true))
  focusItems.slice(4, 8).forEach((i) => (i.error = true))
  schedule(reviews, { mode: 'practice', focus, time: when(0), items })
  assert.equal(reviews[focus].facts.length, 5)
  assert.equal(reviews[focus].facts.filter((i) => i.error).length, 4)
})
test('single-digit subtraction is sprint-only, even with old review data', () => {
  const focus = 'subtract-facts'
  const old = {a:9,b:4,op:'−',answer:5,family:focus,error:true,ms:2200}
  const history = [sprint([old,old]),sprint([old,old])]
  const reviews = {[focus]:{level:0, due:0, facts:[old]}}
  assert.deepEqual(Planner.stalls(history,focus),[])
  assert.equal(suggest(history),undefined)
  for (const review of [true,false]) {
    const set=setFor(focus,review,{history,reviews},old)
    assert.equal(set.length,12)
    assert.ok(set.every(p=>p.a>10 && p.family===focus))
  }
  assert.ok(MathKit.problems(focus).some(p=>key(p)===key(old)))
})
