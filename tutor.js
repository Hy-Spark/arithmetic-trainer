// Shared lesson player for the four operations. The only saved state is the
// last independent check per level and the keys to avoid on the next attempt.
let study
const levelKey = (id, n) => id + ':' + n
const levelResult = (id, n) => state.lessons?.[levelKey(id, n)]
function methodList(id) {
  return Lessons.levels[id]
    .map((level, n) => {
      const result = levelResult(id, n)
      const [a, b] = level.example
      return button(
        'learn:' + levelKey(id, n),
        `<div><span class="eyebrow">Level ${n + 1}${result ? ' · Last check ' + result.score + '/3' : ''}</span>
      <h3>${level.title}</h3><p>${a} ${family(id).op} ${b}</p></div>${arrow}`,
        'choice method-choice',
      )
    })
    .join('')
}
function methods() {
  page(
    `<h1>Methods</h1><p>Choose a level to see an example, work through the steps and solve three new problems on your own.</p>
    <div class="jump-links">${names.map((name, n) => button('jump:' + n, name, 'outline')).join('')}</div>
    <div class="method-index">${ops
      .map(
        (
          op,
          n,
        ) => `<section id="operation-${n}" tabindex="-1"><h2><span class="glyph g${n}">${op}</span>${names[n]}</h2>
    ${families
      .filter((f) => f.op === op)
      .map(
        (f) => `<h3>${f.name}</h3><div class="list">${methodList(f.id)}</div>`,
      )
      .join('')}</section>`,
      )
      .join('')}</div>`,
    'methods',
  )
}
function lesson(id) {
  const f = family(id)
  page(`<div class="lesson-wrap">
    ${button('op:' + ops.indexOf(f.op), back + names[ops.indexOf(f.op)], 'link')}
    <h1>${f.name}</h1><p>Pick a lesson or go straight to focused practice.</p>
    <div class="list">${methodList(id)}</div>
    <div class="practice-strip"><div><h3>Practice this skill</h3><p>12 questions · One skill · No timer</p></div>
    ${button('practice:' + id, 'Start practice ' + arrow, 'primary')}</div></div>`)
}
function workedSteps(steps, offset = 0) {
  return `<ol class="equations" style="counter-reset:steps ${offset}">${steps.map((s) => `<li>${s.explanation}</li>`).join('')}</ol>`
}
function diagram(p, steps) {
  if (p.family === 'multiply-round') {
    const round = Math.round(p.b / 10) * 10
    const remove = round > p.b
    const delta = remove ? '−1' : '+1'
    const groups = Array.from(
      { length: p.a },
      () => `<div><span>${round}</span><b>${delta}</b></div>`,
    ).join('')
    return `<div class="groups" aria-hidden="true">${groups}</div>
      <p class="group-caption">${remove ? 'Remove' : 'Add'} one per group. That’s ${remove ? '−' : '+'}${p.a} in total.</p>`
  }
  if (!['subtract-bridge', 'subtract-facts'].includes(p.family)) return ''
  const jumps = steps.slice(0, -1).map((s) => s.answer)
  let value = p.b
  const stops = [value, ...jumps.map((d) => (value += d))]
  // Equal-width arrows represent individual steps, not a scaled number line.
  return `<div class="jumps" aria-label="Count up from ${p.b} to ${p.a}">${stops
    .map(
      (v, i) =>
        `<b>${v}</b>` +
        (i < jumps.length
          ? `<span>+${jumps[i]}<svg viewBox="0 0 60 12" aria-hidden="true"><path d="M1 6h56m-6-5 6 5-6 5" fill="none" stroke="currentColor" stroke-width="2"/></svg></span>`
          : ''),
    )
    .join('')}</div>`
}
function beginLesson(id, n) {
  const recent = levelResult(id, n)?.seen || []
  study = {
    ...Lessons.build(id, n, recent),
    stage: 0,
    part: 0,
    results: [],
    assisted: false,
  }
  renderLesson()
}
function lessonFrame(body) {
  const { id, index, stage } = study
  const stages = ['Example', 'Guided practice', 'Your turn']
  page(
    `<div class="lesson-wrap">
    ${button('lesson:' + id, back + family(id).name, 'link')}
    <section class="sheet tutor">
    <div class="eyebrow">Level ${index + 1} · ${stages[stage]}</div>
    <div class="segments" aria-hidden="true">${stages.map((_, i) => `<i class="${i <= stage ? 'filled' : ''}"></i>`).join('')}</div>
    ${body}</section></div>`,
    'tutor',
  )
}
function renderLesson() {
  const { level, sample, stage, guided, checks, part } = study
  if (stage === 0) {
    lessonFrame(`<h1>${level.title}</h1><p>${level.why}</p>
      <div class="blackboard"><h2>${expression(sample)}</h2>${diagram(sample, level.steps(sample))}${workedSteps(level.steps(sample))}</div>
      <div class="actions">${button('guide', 'Try the steps ' + arrow, 'primary')}${button('apply', 'Skip to check', 'link')}</div>`)
    return
  }
  const guiding = stage === 1
  const p = guiding ? guided : checks[part]
  const steps = level.steps(p)
  const step = guiding ? steps[part] : steps.at(-1)
  const prefix = guiding ? workedSteps(steps.slice(0, part)) : ''
  const label = guiding ? step.prompt : 'Solve without a hint.'
  lessonFrame(`<div class="row exercise"><h1>${expression(p)}</h1><small>${guiding ? 'Step' : 'Question'} ${part + 1} of ${guiding ? steps.length : 3}</small></div>
    ${prefix}
    <form class="step-form"><label for="step-answer">${label}</label>
    <div class="entry"><input id="step-answer" type="text" maxlength="6" pattern="[0-9]+" inputmode="numeric" required autocomplete="off" aria-describedby="step-feedback">
    <button class="primary" type="submit">Check ${arrow}</button></div></form>
    <div id="step-feedback" aria-live="polite"></div>
    ${guiding ? button('reveal', 'Show this step', 'link') : ''}`)
  const input = main.querySelector('#step-answer')
  input.focus()
  main.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    const answer = Number(input.value)
    const correct = answer === step.answer
    if (guiding && !correct) {
      study.assisted = true
      main.querySelector('#step-feedback').textContent =
        'Try again. ' + level.why
      input.select()
      return
    }
    if (!guiding) study.results.push({ p, answer, correct })
    if (correct) beep()
    const feedback = guiding
      ? workedSteps([step], part)
      : correct
        ? ''
        : workedSteps(steps)
    const last = part + 1 === (guiding ? steps.length : 3)
    const next = last
      ? guiding
        ? 'Start the check'
        : 'See results'
      : guiding
        ? 'Next step'
        : 'Next question'
    const outcome = correct
      ? study.assisted
        ? 'Step complete'
        : 'Correct'
      : `You entered ${answer}. The answer is ${p.answer}.`
    main.querySelector('.step-form').remove()
    main.querySelector('[data-go="reveal"]')?.remove()
    main.querySelector('#step-feedback').innerHTML =
      `<b class="${correct ? 'right' : 'retry'}">${outcome}</b>
      ${!guiding && correct ? `<h2>${expression(p)} = ${p.answer}</h2>` : ''}
      ${feedback}${button('advance', next + ' ' + arrow, 'primary')}`
    main.querySelector('[data-go="advance"]').focus()
  }
}
function revealStep() {
  const step = study.level.steps(study.guided)[study.part]
  study.assisted = true
  main.querySelector('#step-feedback').innerHTML = workedSteps(
    [step],
    study.part,
  )
  main.querySelector('#step-answer').focus()
}
function advanceLesson() {
  study.assisted = false
  study.part++
  if (
    study.stage === 1 &&
    study.part === study.level.steps(study.guided).length
  ) {
    study.stage = 2
    study.part = 0
  }
  if (study.stage !== 2 || study.part < 3) return renderLesson()
  const { results, id, index, guided, checks, level } = study
  const score = results.filter((r) => r.correct).length
  state.lessons ||= {}
  state.lessons[levelKey(id, index)] = {
    score,
    seen: [guided, ...checks].map(key),
  }
  save()
  const retry = button(
    'apply',
    'Try new problems ' + arrow,
    score === 3 ? 'outline' : 'primary',
  )
  const next =
    index === 0
      ? button('learn:' + id + ':1', 'Go to level 2 ' + arrow, 'primary')
      : button('practice:' + id, 'Practice this skill ' + arrow, 'primary')
  lessonFrame(`<h1>${score} of 3 correct</h1><p>${level.title} · First answers only</p>
    <div class="list">${results
      .map(
        ({
          p,
          answer,
          correct,
        }) => `<details ${correct ? '' : 'open'}><summary>${expression(p)} = ${p.answer}<small class="${correct ? 'right' : 'retry'}">${correct ? 'Correct' : 'You entered ' + answer}</small></summary>
    <div class="method">${workedSteps(level.steps(p))}</div></details>`,
      )
      .join('')}</div>
    <div class="actions">${score === 3 ? next + retry : retry + button('learn:' + levelKey(id, index), 'Review method', 'outline')}</div>`)
}
function startCheck() {
  if (study.results.length) {
    const { id, index } = study
    study = {
      ...Lessons.build(id, index, levelResult(id, index).seen),
      results: [],
    }
  }
  study.stage = 2
  study.part = 0
  study.assisted = false
  renderLesson()
}
