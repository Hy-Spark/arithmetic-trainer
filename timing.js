// Lesson step boundaries for a mounted worked-solution diagram.
//
// StepTiming.bounds(p, level, scene) returns one end time per level.steps(p), in milliseconds of
// animation time at native speed (the currentTime of the scene's animations, whatever their
// playbackRate). The last entry is the end of the longest animation. Playing from the previous
// bound (or 0) to bound i shows exactly step i: nothing of step i + 1 has started by bound i.
//
// scene is the mounted .scene element with its animations enabled, so getAnimations() sees them.
//
// - Columns, multiplication and division figures carry data-step-ends, written by their
//   generators from the same timeline as the CSS delays and laid out so that no animation runs
//   across a step end.
// - Jumps and shifts (motion.js) have no marks. Each jump arc, the shift arrows, the shifted pair
//   and the total are one step each, read from the DOM. Where a step's last fade overlaps the
//   next step's first animation, the bound goes where the next one starts.
// - Anything else is split into equal parts, so the result always has the right length.
;(() => {
  const endOf = (a) => a.effect.getComputedTiming().endTime
  const startOf = (a) => a.effect.getComputedTiming().delay
  const finite = (v) => Number.isFinite(v)

  // Each group is the elements of one step, in order.
  function fromGroups(groups, animations) {
    const spans = groups.map((els) => {
      const own = animations.filter((a) => {
        const target = a.effect?.target
        return target && els.some((el) => el.contains(target))
      })
      return own.length ? { start: Math.min(...own.map(startOf)), end: Math.max(...own.map(endOf)) } : null
    })
    if (spans.some((s) => !s)) return null
    return spans.map((s, i) => (i + 1 < spans.length ? Math.min(s.end, spans[i + 1].start) : s.end))
  }

  function jumps(scene, n, animations) {
    const svg = scene.querySelector('.jump-scene')
    const total = scene.querySelector('.motion-total')
    if (!svg || !total) return null
    const arcs = [...svg.children].filter((el) => el.matches('g') && el.querySelector('.arc'))
    if (arcs.length !== n - 1) return null
    return fromGroups([...arcs.map((g) => [g]), [total]], animations)
  }

  function shift(scene, n, animations) {
    const box = scene.querySelector('.shift-scene')
    if (!box || n !== 3) return null
    const groups = ['.shift-increase', '.shift-new', '.motion-total'].map((s) => [...box.querySelectorAll(s)])
    if (groups.some((g) => !g.length)) return null
    return fromGroups(groups, animations)
  }

  function marked(scene, n) {
    const figure = scene.querySelector('[data-step-ends]')
    if (!figure) return null
    const marks = figure.dataset.stepEnds.split(',').map(Number)
    return marks.length === n && marks.every(finite) ? marks : null
  }

  function bounds(p, level, scene) {
    if (!scene || typeof scene.getAnimations !== 'function') throw new TypeError('StepTiming.bounds needs a mounted scene element')
    const animations = scene.getAnimations({ subtree: true }).filter((a) => a.effect && finite(endOf(a)))
    const fallback = Number(scene.querySelector('[data-duration]')?.dataset.duration)
    const total = animations.length ? Math.max(...animations.map(endOf)) : finite(fallback) ? fallback : 0
    const n = level?.steps?.(p)?.length ?? 0
    if (n < 2) return [total]
    const raw =
      marked(scene, n) ??
      jumps(scene, n, animations) ??
      shift(scene, n, animations) ??
      Array.from({ length: n }, (_, i) => (total * (i + 1)) / n)
    // Keep the bounds in order inside the timeline, ending at the full duration.
    const out = []
    for (let i = 0; i < n; i++) {
      const prev = out[i - 1] ?? 0
      out.push(i === n - 1 ? total : Math.min(Math.max(raw[i], prev), total))
    }
    return out
  }

  globalThis.StepTiming = { bounds }
})()
