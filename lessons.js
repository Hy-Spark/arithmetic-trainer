// Lesson checks are separate from sprints and from the calendar review schedule.
;(() => {
  const levels = { ...SumLessons, ...ProductLessons }
  const { problems, key } = MathKit

  function build(id, index, recent = [], selected) {
    const level = levels[id][index]
    const eligible = problems(id).filter((p) => level.accepts(p))
    const [a, b] = level.example
    const sample =
      (selected &&
        eligible.find((p) => p.a === selected.a && p.b === selected.b)) ||
      eligible.find((p) => p.a === a && p.b === b)
    const used = new Set([key(sample)])
    const last = new Set(recent)
    const fresh = [],
      repeats = []
    // Shuffle before deduplication so either order of a sum can be shown.
    for (let end = eligible.length; end > 0; end--) {
      const at = Math.floor(Math.random() * end)
      const p = eligible[at]
      eligible[at] = eligible[end - 1]
      const k = key(p)
      if (used.has(k)) continue
      used.add(k)
      ;(last.has(k) ? repeats : fresh).push(p)
      if (fresh.length === 4) break
    }
    const [guided, ...checks] = fresh.concat(repeats).slice(0, 4)
    if (checks.length !== 3)
      throw new Error('Not enough distinct examples for ' + level.title)
    return { id, index, level, sample, guided, checks }
  }

  function another({ id, level, sample, guided, checks }) {
    const reserved = new Set([sample, guided, ...checks].map(key))
    const choices = problems(id).filter(
      (p) => level.accepts(p) && !reserved.has(key(p)),
    )
    return choices[Math.floor(Math.random() * choices.length)]
  }
  function match(p) {
    // Prefer the more specific shortcut when the subtrahend is nearly round.
    return levels[p.family].findLast((level) => level.accepts(p))
  }
  function explain(p) {
    const method = match(p)
    if (!method) return MathKit.hint(p)
    return method
      .steps(p)
      .map((step) => step.explanation)
      .join(' ')
  }
  globalThis.Lessons = { levels, build, match, explain, another }
})()
