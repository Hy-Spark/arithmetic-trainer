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
  const PRACTICE_SIZE = 12
  // Optional practice after a lesson: only problems this lesson owns (match
  // picks it), so the help shown for each one is the method just taught.
  // Later entries in recent count as more recent; repeats fill in only when
  // the fresh pool runs out, oldest first.
  function practice(id, index, recent = []) {
    const level = levels[id]?.[index]
    if (!level) throw new RangeError(`Unknown lesson: ${id} ${index}`)
    const pool = problems(id).filter((p) => match(p) === level)
    const age = new Map(recent.map((k, at) => [k, at]))
    const used = new Set()
    const fresh = [],
      repeats = []
    for (let end = pool.length; end > 0; end--) {
      const at = Math.floor(Math.random() * end)
      const p = pool[at]
      pool[at] = pool[end - 1]
      const k = key(p)
      if (used.has(k)) continue
      used.add(k)
      ;(age.has(k) ? repeats : fresh).push(p)
      if (fresh.length === PRACTICE_SIZE) break
    }
    repeats.sort((x, y) => age.get(key(x)) - age.get(key(y)))
    return fresh.concat(repeats).slice(0, PRACTICE_SIZE)
  }
  function match(p) {
    // Prefer the more specific shortcut when the subtrahend is nearly round.
    return levels[p.family].findLast((level) => level.accepts(p))
  }
  function explain(p) {
    const method = match(p)
    if (!method && p.family === 'subtract-bridge' && globalThis.Columns)
      return Columns.plan(p).steps.join(' ')
    if (!method) return MathKit.hint(p)
    return method
      .steps(p)
      .map((step) => step.explanation)
      .join(' ')
  }
  function correction(p, level, part, value) {
    const { a, b, answer } = p
    if (p.family === 'multiply-round' && part === 1) {
      const rounded = Math.round(b / 10) * 10
      const adjustment = b - rounded
      if (value === rounded * a + adjustment)
        return `You adjusted just one group. ${adjustment > 0 ? 'Add' : 'Remove'} 1 for each of the ${a} groups.`
      if (value === (rounded - adjustment) * a)
        return `${rounded} is ${adjustment > 0 ? 'below' : 'above'} ${b}. ${adjustment > 0 ? 'Add' : 'Subtract'} one group of ${a}.`
    }
    if (p.family === 'divide-by-five-ten' && b === 5 && part === 1) {
      if (value === a / 10)
        return 'You found the number of tens. Each ten holds two fives.'
      if (value === 2 * a)
        return 'That’s the double. Drop the final zero to divide it by ten.'
    }
    if (p.family === 'multiply-place' && a !== 2 && b % 10) {
      const product = a * (b % 10)
      const carry = Math.floor(product / 10)
      if (carry && part === 0 && value === product % 10)
        return 'That’s the digit to keep. Enter the full product of the ones first.'
      if (carry && part === 1 && value === a * Math.floor(b / 10))
        return `Include the ${carry} carried from ${product} after you multiply the tens.`
    }
    if (p.family === 'divide-chunks' && answer % 10) {
      const tens = Math.floor(answer / 10) * 10
      if (part === 0 && value === tens)
        return `That’s the number of groups of ${b}. How many groups of ${10 * b} fit?`
      if (part === 2 && value === answer % 10)
        return `That gives the ones. Include the ${tens} groups you already found.`
    }
    if (p.family === 'add-bridge') {
      const ones = (a % 10) + (b % 10)
      if (part === 0 && value === ones % 10)
        return 'That’s the digit to keep. Enter the full ones total before you carry.'
      if (part === 1 && value === Math.floor(a / 10) + Math.floor(b / 10))
        return `Include the 1 ten from ${ones} when you add the tens digits.`
      if (part === 2 && value === answer - 10)
        return 'The carried 1 is worth ten. Include it in the tens column.'
    }
    if (
      p.family === 'subtract-bridge' &&
      level.visual === 'columns' &&
      part === 1 &&
      value === Math.floor(a / 10) - Math.floor(b / 10)
    )
      return 'You borrowed a ten for the ones. Take 1 off the top tens digit first.'
    if (level.visual === 'shift' && part === 1 && value === a)
      return `You rounded ${b} up by ${10 - (b % 10)}. Shift ${a} up by that much too.`
    return 'Try again. ' + level.why
  }
  globalThis.Lessons = {
    levels,
    build,
    practice,
    match,
    explain,
    another,
    correction,
  }
})()
