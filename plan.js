// Scheduling is by local calendar day. Only a due check can promote a review.
;(function () {
  const { families, random, key } = MathKit
  const gaps = [1, 3, 7, 14, 30]
  function day(time = Date.now()) {
    const d = new Date(time)
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
  }
  function median(values) {
    const a = values.slice().sort((x, y) => x - y)
    return a.length
      ? (a[Math.floor(a.length / 2)] + a[Math.floor((a.length - 1) / 2)]) / 2
      : 0
  }
  function suggest(history, op) {
    const samples = history
      .filter((r) => r.mode === 'sprint' && !r.interrupted)
      .slice(-5)
      .flatMap((r) => r.items.filter((i) => !i.timeout))
    const typical = median(samples.map((i) => i.ms))
    const ranks = families
      .filter((f) => !op || f.op === op)
      .map((f) => {
        const items = samples.filter((i) => i.family === f.id)
        const pace = median(items.map((i) => i.ms))
        return {
          f,
          count: items.length,
          pace,
          weight: items.length * (pace - typical),
        }
      })
    return ranks
      .filter((r) => r.count >= 4 && r.weight > 0)
      .sort((a, b) => b.weight - a.weight)[0]
  }
  function schedule(reviews, run) {
    if (!run.focus || run.interrupted) return
    const id = run.focus
    const prev = reviews[id]
    const today = day(run.time)
    const focus = run.items.filter((i) => i.family === id)
    const checks = focus.filter((i) => !i.cue)
    const clean = (i) => !i.error && !i.hint && !i.edits
    const strong =
      checks.length >= 3 && checks.filter(clean).length >= 0.8 * checks.length
    let level = prev?.level || 0
    if (run.mode === 'review' && prev?.due <= today && strong) level++
    if (!strong) level--
    level = Math.max(0, Math.min(gaps.length - 1, level))
    const facts = new Map((prev?.facts || []).map((i) => [key(i), i]))
    if (families.find((f) => f.id === id).fact) {
      for (const i of focus) {
        if (!clean(i)) facts.set(key(i), i)
        else if (run.mode === 'review') facts.delete(key(i))
      }
      if (facts.size) level = 0
    }
    reviews[id] = {
      level,
      due: today + gaps[level],
      facts: [...facts.values()].slice(-5),
    }
  }
  function setFor(focus, review, state) {
    const pool = []
    const used = new Set()
    const previous = new Set(
      state.history.slice(-15).flatMap((r) => r.items.map(key)),
    )
    const facts = review ? [...(state.reviews[focus]?.facts || [])] : []
    for (let n = 0; n < 12; n++) {
      const target = focus && (n < 5 || [6, 9, 11].includes(n))
      let p
      if (target && n < 5 && facts.length) {
        const { a, b, op, answer, family } = facts.shift()
        p = { a, b, op, answer, family }
      } else {
        for (let j = 0; j < 150; j++) {
          p = random(target ? focus : null)
          if (!target && p.family === focus) continue
          if (!used.has(key(p)) && (j >= 80 || !previous.has(key(p)))) break
        }
      }
      used.add(key(p))
      pool.push(p)
    }
    return pool
  }
  globalThis.Planner = { day, median, suggest, schedule, setFor, gaps }
})()
