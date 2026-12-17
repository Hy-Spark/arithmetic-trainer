// Scheduling is by local calendar day. Only a due check can promote a review.
;(function () {
  const { families, random, key, problems, trainable } = MathKit
  const gaps = [1, 3, 7, 14, 30]
  // Stall evidence: last 10 uninterrupted sprints. Slow means at least 1.5×
  // and 500 ms over the family's own sprint median (needs 5 timed samples).
  const stallRule = { sprints: 10, ratio: 1.5, gap: 500, paced: 5, max: 3 }
  const prioritySlots = [0, 1, 2, 3, 4, 6, 9, 11]
  const solve = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b }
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
  const plain = ({ a, b, op, answer, family }) => ({ a, b, op, answer, family })
  const isFact = (id) => !!families.find((f) => f.id === id)?.fact
  const unassisted = (i) => !i.error && !i.edits && !i.hint && !i.cue && !i.timeout
  function suggest(history, op) {
    const samples = history
      .filter((r) => r.mode === 'sprint' && !r.interrupted)
      .slice(-5)
      .flatMap((r) => r.items.filter((i) => !i.timeout && trainable(i)))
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
  // Small facts that stalled (correction or meaningfully slow for the family)
  // in at least two recent sprints, more often than they went smoothly, with
  // no clean unguided practice since. Practice wipes earlier evidence.
  function stalls(history, familyId) {
    if (!isFact(familyId)) return []
    const sprints = []
    history.forEach((r, at) => {
      if (r.mode === 'sprint' && !r.interrupted) sprints.push(at)
    })
    const recent = sprints.slice(-stallRule.sprints)
    if (!recent.length) return []
    const timed = recent
      .flatMap((at) => history[at].items || [])
      .filter((i) => i.family === familyId && trainable(i) && !i.timeout && Number.isFinite(i.ms))
      .map((i) => i.ms)
    const typical = timed.length >= stallRule.paced ? median(timed) : Infinity
    const slow = (i) =>
      Number.isFinite(i.ms) &&
      i.ms >= typical * stallRule.ratio &&
      i.ms - typical >= stallRule.gap
    const facts = new Map()
    for (let at = recent[0]; at < history.length; at++) {
      const r = history[at]
      if (r.interrupted) continue
      for (const i of r.items || []) {
        if (i.family !== familyId || !trainable(i) || i.timeout) continue
        const k = key(i)
        if (r.mode !== 'sprint') {
          if (unassisted(i)) facts.delete(k)
          continue
        }
        const f = facts.get(k) || { sprints: new Set(), struggles: 0, smooth: 0 }
        if (i.error || i.edits || slow(i)) {
          f.struggles++
          f.sprints.add(at)
          f.last = at
          f.p = i
        } else f.smooth++
        facts.set(k, f)
      }
    }
    return [...facts.values()]
      .filter((f) => f.sprints.size >= 2 && f.struggles > f.smooth)
      .sort(
        (x, y) =>
          y.sprints.size - x.sprints.size ||
          y.struggles - x.struggles ||
          y.last - x.last,
      )
      .slice(0, stallRule.max)
      .map((f) => plain(f.p))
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
    // A next-day check of clean targeted facts is not a full interval.
    const early = level > 0 && prev.facts?.length && prev.facts.every(clean)
    if (run.mode === 'review' && prev?.due <= today && strong && !early) level++
    if (!strong) level--
    level = Math.max(0, Math.min(gaps.length - 1, level))
    let due = today + gaps[level]
    const facts = new Map((prev?.facts || []).filter(trainable).map((i) => [key(i), i]))
    if (isFact(id)) {
      for (const i of focus) {
        const k = key(i)
        if (!clean(i)) facts.set(k, i)
        else if (run.mode === 'review') facts.delete(k)
        else if (i.targeted && !i.cue && !facts.has(k)) facts.set(k, i)
      }
    }
    const pending = [...facts.values()]
    const missed = pending.filter((i) => !clean(i)).slice(-5)
    const kept = [...missed, ...pending.filter(clean)].slice(0, 5)
    if (missed.length) level = 0
    if (kept.length) due = today + 1
    reviews[id] = { level, due, facts: kept }
  }
  function usable(p) {
    return (
      p && trainable(p) &&
      [p.a, p.b, p.answer].every(Number.isInteger) &&
      solve[p.op]?.(p.a, p.b) === p.answer &&
      families.some((f) => f.id === p.family && f.op === p.op)
    )
  }
  function setFor(focus, review, state, pinned) {
    const pool = new Array(12)
    const used = new Set()
    const previous = new Set(
      state.history.slice(-15).flatMap((r) => r.items.map(key)),
    )
    const place = (n, p) => {
      pool[n] = p
      used.add(key(p))
    }
    const open = (from) => prioritySlots.find((n) => n >= from && !pool[n])
    if (focus && usable(pinned)) {
      if (isFact(focus) && pinned.family === focus)
        place(2, { ...plain(pinned), targeted: true })
      else used.add(key(pinned))
    }
    if (focus && review) {
      for (const f of (state.reviews[focus]?.facts || []).slice(0, 5)) {
        if (f?.family !== focus || !usable(f) || used.has(key(f))) continue
        place(open(0), { ...plain(f), ...(f.targeted ? { targeted: true } : {}) })
      }
    } else if (focus && isFact(focus)) {
      for (const s of stalls(state.history, focus)) {
        if (!used.has(key(s))) place(open(2), { ...s, targeted: true })
      }
    }
    if (focus) {
      const fresh = []
      const recent = []
      for (const p of problems(focus)) {
        if (!trainable(p)) continue
        const k = key(p)
        if (used.has(k)) continue
        const candidates = previous.has(k) ? recent : fresh
        candidates.push(p)
      }
      let n = 0
      for (const candidates of [fresh, recent]) {
        while (candidates.length) {
          while (pool[n]) n++
          if (n === pool.length) return pool
          const index = Math.floor(Math.random() * candidates.length)
          const [p] = candidates.splice(index, 1)
          if (!used.has(key(p))) place(n, p)
        }
      }
    } else {
      for (let n = 0; n < pool.length; n++) {
        let p
        for (let j = 0; j < 150; j++) {
          do { p = random() } while (!trainable(p))
          if (!used.has(key(p)) && (j >= 80 || !previous.has(key(p)))) break
        }
        place(n, p)
      }
    }
    return pool
  }
  globalThis.Planner = {
    day,
    median,
    suggest,
    stalls,
    schedule,
    setFor,
    gaps,
    stallRule,
  }
})()
