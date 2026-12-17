// Progress evidence from completed focused sets. Sprints and mixed sets never
// count. Credit is sticky: a weaker replay never removes what a run earned.
//
// practiced: one uninterrupted focused set (practice or review) where the
//   learner solved the skill mostly on their own.
// retained: one uninterrupted review on a later calendar day than the last
//   exposure to the skill, meeting the scheduler's 80% clean bar.
;(function () {
  const rules = {
    // Unguided focus answers needed. Practice has 10 (two cued), review 12.
    minimum: 8,
    // Share of unguided focus answers without hint, wrong prefix or deletion.
    practiced: 70,
    // Matches Planner.schedule's "strong" bar, which lengthens the interval.
    retained: 80,
    // Share of unguided focus answers that may have used Show hint/answer.
    hints: 10,
  }
  const focused = (r) =>
    !!r && !!r.focus && (r.mode === 'practice' || r.mode === 'review')
  // Local calendar day, matching Planner.day so reviews line up with due dates.
  function day(time) {
    if (globalThis.Planner?.day) return globalThis.Planner.day(time)
    const d = new Date(time)
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
  }
  // Counts for the unguided answers in the run's own skill. Cued answers had
  // the method on screen and are teaching, not evidence.
  function tally(run) {
    const items = (run?.items || []).filter(
      (i) => i && i.family === run.focus && !i.cue && !i.timeout,
    )
    const hinted = items.filter((i) => i.hint).length
    const corrected = items.filter((i) => !i.hint && (i.error || i.edits)).length
    return {
      checks: items.length,
      clean: items.length - hinted - corrected,
      corrected,
      hinted,
    }
  }
  // Integer percentages avoid 0.7 * 10 rounding up to 8.
  function meets(t, percent) {
    return (
      t.checks >= rules.minimum &&
      t.clean * 100 >= percent * t.checks &&
      t.hinted * 100 <= rules.hints * t.checks
    )
  }
  // A review is a spaced check only if the skill was last met on an earlier
  // day. Same-day practice (even interrupted) or a same-day attempt that
  // showed hints primes the answer. An interrupted, hint-free review attempt
  // was itself a delayed retrieval, so retaking it keeps the spacing.
  function spaced(run, before) {
    const today = day(run.time)
    let earlier = false
    for (const r of before) {
      if (!focused(r) || r.focus !== run.focus || !Number.isFinite(r.time))
        continue
      const d = day(r.time)
      if (d < today) {
        if (!r.interrupted) earlier = true
      } else if (d === today) {
        if (r.mode === 'practice' || !r.interrupted || tally(r).hinted)
          return false
      }
    }
    return earlier
  }
  // Evidence from one completed run. Pass the session history to confirm the
  // spacing of a review; without it, review mode is trusted because the app
  // only offers a review once the skill is due on a later day.
  function forRun(run, history) {
    const none = { practiced: false, retained: false }
    if (!focused(run) || run.interrupted) return none
    const t = tally(run)
    const practiced = meets(t, rules.practiced)
    let retained = practiced && run.mode === 'review' && meets(t, rules.retained)
    if (retained && Array.isArray(history)) {
      const at = history.indexOf(run)
      retained = spaced(run, at < 0 ? history : history.slice(0, at))
    }
    return { practiced, retained }
  }
  // Earned credit for one skill across the whole history.
  function forSkill(state, id) {
    const history = Array.isArray(state?.history) ? state.history : []
    let practiced = false
    let retained = false
    history.forEach((r, at) => {
      if (retained || !focused(r) || r.focus !== id) return
      const e = forRun(r, history.slice(0, at))
      practiced ||= e.practiced
      retained ||= e.retained
    })
    return { practiced, retained }
  }
  globalThis.Evidence = { forSkill, forRun, tally, spaced, rules }
})()
