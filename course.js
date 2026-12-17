// This order is a recommendation. Any lesson or practice set can earn credit.
;(() => {
  const chapters = [
    [
      'Foundations',
      ['add-facts', 'subtract-facts', 'multiply-facts', 'divide-facts'],
    ],
    [
      'Addition & subtraction',
      ['add-place', 'add-bridge', 'subtract-place', 'subtract-bridge'],
    ],
    ['Multiplication', ['multiply-place', 'multiply-round', 'multiply-by-ten']],
    ['Division', ['divide-by-five-ten', 'divide-chunks']],
  ]
  // Only count checks from the current version of a method.
  function levelKey(id, n) {
    if (id === 'subtract-facts') return 'subtract-facts:1'
    // Borrowing used to be the fourth lesson. The old count-up checks
    // included extra jumps, so they don't certify the new direct method.
    if (id === 'subtract-bridge')
      return n === 0 ? 'subtract-bridge:3' : 'direct-100:subtract-bridge'
    if (
      (id === 'multiply-place' && n === 1) ||
      id.startsWith('add-') ||
      id === 'subtract-place'
    )
      return 'columns:' + id + ':' + n
    return id + ':' + n
  }
  function record(state, id, n, score, seen) {
    state.lessons ||= {}
    const key = levelKey(id, n)
    const old = state.lessons[key]
    state.lessons[key] = {
      score,
      best: Math.max(score, old?.best ?? old?.score ?? 0),
      seen,
    }
  }
  function build(state, evidence = globalThis.Evidence) {
    const skills = []
    const stages = chapters.map(([name, ids], i) => {
      const rows = ids.map((id) => {
        const f = MathKit.families.find((f) => f.id === id)
        const levels = Lessons.levels[id].map((lesson, n) => {
          const prior = state.lessons?.[levelKey(id, n)]
          return {
            title: lesson.title,
            action: 'learn:' + id + ':' + n,
            passed: (prior?.best ?? prior?.score) === 3,
            tried: !!prior,
          }
        })
        const practice = evidence.forSkill(state, id)
        const missing = levels.find((l) => !l.passed)
        const complete = !missing && practice.practiced
        const started =
          levels.some((l) => l.tried) ||
          practice.practiced ||
          !!state.reviews[id]
        const skill = {
          ...f,
          ...practice,
          levels,
          chapter: name,
          stage: i + 1,
          number: skills.length + 1,
          complete,
          started,
          passed: levels.filter((l) => l.passed).length,
          action: missing?.action ?? 'practice:' + id,
          task:
            missing?.title ??
            (levels.length ? 'Focused practice' : 'Direct recall'),
        }
        skills.push(skill)
        return skill
      })
      return { name, rows, count: rows.filter((s) => s.complete).length }
    })
    return {
      skills,
      stages,
      next: skills.find((s) => !s.complete),
      count: skills.filter((s) => s.complete).length,
      retained: skills.filter((s) => s.complete && s.retained).length,
    }
  }
  globalThis.Course = { build, levelKey, record }
})()
