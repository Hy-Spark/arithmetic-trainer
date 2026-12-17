const test = require('node:test')
const assert = require('node:assert/strict')
require('./math.js')
require('./plan.js')
require('./evidence.js')
const { forRun, forSkill, tally, rules } = Evidence
const { random } = MathKit
const { schedule, setFor } = Planner
const focus = 'multiply-place'
const when = (n, hour = 15) => new Date(2026, 2, 7 + n, hour).getTime()
const none = { practiced: false, retained: false }
// A completed 12-problem set shaped like app.js records it: practice cues the
// first two problems (except recall-only skills), reviews cue nothing.
function run(mode, n, marks = {}, extra = {}) {
  const items = Array.from({ length: 12 }, (_, i) => ({
    ...random(extra.focus || focus),
    cue: mode === 'practice' && i < 2,
    edits: 0,
    ms: 2000,
  }))
  const unguided = items.filter((i) => !i.cue)
  for (const [flag, count] of Object.entries(marks))
    for (const i of unguided.splice(0, count)) i[flag] = flag === 'edits' ? 1 : true
  return { mode, focus, time: when(n), items, score: 12, interrupted: false, ...extra }
}
test('sprints, mixed sets and interrupted runs are never evidence', () => {
  assert.deepEqual(forRun({ ...run('practice', 0), mode: 'sprint' }), none)
  assert.deepEqual(forRun({ ...run('practice', 0), mode: 'mixed', focus: undefined }), none)
  assert.deepEqual(forRun(run('review', 1, {}, { interrupted: true })), none)
  assert.deepEqual(forRun(null), none)
})
test('practice credit allows typos and one hint but needs mostly clean work', () => {
  // Practice: 10 unguided answers, so 7 clean and at most 1 hint.
  assert.equal(forRun(run('practice', 0)).practiced, true)
  assert.equal(forRun(run('practice', 0, { error: 2, edits: 1 })).practiced, true)
  assert.equal(forRun(run('practice', 0, { error: 2, hint: 1 })).practiced, true)
  assert.equal(forRun(run('practice', 0, { error: 4 })).practiced, false)
  assert.equal(forRun(run('practice', 0, { hint: 2 })).practiced, false)
  assert.deepEqual(tally(run('practice', 0, { error: 2, hint: 1 })), {
    checks: 10, clean: 7, corrected: 2, hinted: 1,
  })
})
test('cued answers and other skills do not count toward the minimum', () => {
  const r = run('practice', 0)
  // Hints on cued problems are part of the guided start, not a lapse.
  r.items[0].hint = r.items[1].hint = true
  assert.equal(forRun(r).practiced, true)
  const short = run('practice', 0)
  short.items = short.items.slice(0, 2 + rules.minimum - 1)
  assert.equal(forRun(short).practiced, false)
  const off = run('practice', 0)
  for (const i of off.items.slice(4)) Object.assign(i, random('add-bridge'))
  assert.equal(tally(off).checks, 2)
  assert.equal(forRun(off).practiced, false)
})
test('recall-only practice has no cues, so all 12 answers count', () => {
  const r = run('practice', 0, {}, { focus: 'multiply-facts' })
  for (const i of r.items) i.cue = false
  r.items[0].hint = true
  r.items[1].error = r.items[2].error = true
  assert.deepEqual(tally(r), { checks: 12, clean: 9, corrected: 2, hinted: 1 })
  assert.equal(forRun(r).practiced, true)
})
test('only a review meeting the scheduler bar shows retention', () => {
  assert.deepEqual(forRun(run('review', 1)), { practiced: true, retained: true })
  // Practice is never a spaced check, however clean.
  assert.deepEqual(forRun(run('practice', 1)), { practiced: true, retained: false })
  // Review: 12 unguided answers, so 10 clean for retained, 9 for practiced.
  assert.deepEqual(forRun(run('review', 1, { error: 2 })), { practiced: true, retained: true })
  assert.deepEqual(forRun(run('review', 1, { error: 3 })), { practiced: true, retained: false })
  assert.deepEqual(forRun(run('review', 1, { error: 1, hint: 1 })), { practiced: true, retained: true })
  assert.deepEqual(forRun(run('review', 1, { hint: 2 })), none)
})
test('retention matches the review that lengthens the interval', () => {
  for (const errors of [0, 1, 2, 3, 4]) {
    const reviews = {}
    schedule(reviews, run('practice', 0))
    const r = run('review', 1, { error: errors })
    schedule(reviews, r)
    assert.equal(forRun(r).retained, reviews[focus].level === 1, `${errors} errors`)
  }
})
test('credit is kept after weaker replays', () => {
  const state = { history: [run('practice', 0), run('review', 1)] }
  assert.deepEqual(forSkill(state, focus), { practiced: true, retained: true })
  state.history.push(run('practice', 2, { hint: 5 }), run('review', 4, { error: 8 }))
  state.history.push(run('review', 5, {}, { interrupted: true }))
  assert.deepEqual(forSkill(state, focus), { practiced: true, retained: true })
  assert.deepEqual(forSkill(state, 'add-bridge'), none)
  assert.deepEqual(forSkill({}, focus), none)
})
test('a weak first set can still lead to practiced and retained later', () => {
  const state = { history: [run('practice', 0, { hint: 4 })] }
  assert.deepEqual(forSkill(state, focus), none)
  state.history.push(run('review', 1))
  assert.deepEqual(forSkill(state, focus), { practiced: true, retained: true })
})
test('a review needs exposure on an earlier day and none earlier that day', () => {
  // No earlier session for this skill: nothing to have retained.
  assert.equal(forSkill({ history: [run('review', 1)] }, focus).retained, false)
  // Same-day interrupted practice right before the due review primes it.
  const primed = [
    run('practice', 0),
    run('practice', 1, {}, { interrupted: true, time: when(1, 9) }),
    run('review', 1),
  ]
  assert.deepEqual(forSkill({ history: primed }, focus), { practiced: true, retained: false })
  assert.equal(forRun(primed[2], primed).retained, false)
  // Without history, forRun trusts that the app offered the review when due.
  assert.equal(forRun(primed[2]).retained, true)
  // Only interrupted earlier-day sessions: the scheduler never saw them.
  const lost = [run('practice', 0, {}, { interrupted: true }), run('review', 1)]
  assert.equal(forSkill({ history: lost }, focus).retained, false)
})
test('an interrupted hint-free review can be retaken the same day', () => {
  const retake = [
    run('practice', 0),
    run('review', 1, {}, { interrupted: true, time: when(1, 9) }),
    run('review', 1),
  ]
  assert.equal(forSkill({ history: retake }, focus).retained, true)
  // Hints in the abandoned attempt showed the method; the retake is primed.
  retake[1] = run('review', 1, { hint: 1 }, { interrupted: true, time: when(1, 9) })
  assert.equal(forSkill({ history: retake }, focus).retained, false)
  assert.equal(forRun(retake[2], retake).retained, false)
})
test('spacing follows local calendar days like the scheduler', () => {
  const history = [
    { ...run('practice', 0), time: when(0, 22) },
    { ...run('review', 1), time: when(1, 7) },
  ]
  assert.equal(forSkill({ history }, focus).retained, true)
  const sameDay = [run('practice', 1, {}, { time: when(1, 7) }), run('review', 1)]
  assert.equal(forSkill({ history: sameDay }, focus).retained, false)
})
test('real focused sets from the planner earn credit when answered cleanly', () => {
  const state = { history: [], reviews: {} }
  const record = (mode, n) => {
    const items = setFor(focus, mode === 'review', state).map((p, i) => ({
      ...p,
      cue: mode === 'practice' && i < 2,
      edits: 0,
      ms: 1500,
    }))
    const r = { mode, focus, time: when(n), items, score: 12, interrupted: false }
    schedule(state.reviews, r)
    state.history.push(r)
    return r
  }
  assert.deepEqual(forRun(record('practice', 0)), { practiced: true, retained: false })
  assert.equal(state.reviews[focus].due, Planner.day(when(1)))
  assert.deepEqual(forRun(record('review', 1), state.history), { practiced: true, retained: true })
  assert.deepEqual(forSkill(state, focus), { practiced: true, retained: true })
})
