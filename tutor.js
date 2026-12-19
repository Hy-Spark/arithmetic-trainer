let study
const { levelKey } = Course
const recallOnly = (id) => Lessons.levels[id].length === 0
function skillOrder(op) {
  return families
    .filter((f) => f.op === op)
    .sort((a, b) => Number(recallOnly(a.id)) - Number(recallOnly(b.id)))
}
const levelResult = (id, n) => state.lessons?.[levelKey(id, n)]
function methodList(id) {
  return Lessons.levels[id]
    .map((level, n) => {
      const result = levelResult(id, n)
      const [a, b] = level.example
      return button(
        'learn:' + id + ':' + n,
        `<div><span class="eyebrow">Level ${n + 1}${result ? ' · Last check ' + result.score + '/3' + ((result.best ?? result.score) === 3 ? ' · Passed' : '') : ''}</span>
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
    ${skillOrder(op)
      .filter((f) => !recallOnly(f.id))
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
  const skill = skillById(id)
  const first = skill.levels.find((l) => !l.passed) ?? skill.levels[0]
  page(`<div class="lesson-wrap">
    ${Navigation.backButton()}
    <div class="row skill-top"><div class="eyebrow">${skill.chapter}</div>${button('path', 'View path', 'link')}</div>
    <h1>${f.name}</h1>${recallOnly(id) ? '<p>Recall each answer from memory. Use Show answer if you get stuck.</p>' : '<p>Start with a worked example, then try it with guidance.</p><div class="list">' + methodList(id) + '</div>'}
    <div class="practice-strip"><div><h3>Practice this skill</h3><p>12 questions · ${skill.practiced ? 'Practice passed' : recallOnly(id) ? 'Direct recall' : 'After the lessons'}</p></div>
    ${button('practice:' + id, 'Start practice ' + arrow, first ? 'outline' : 'primary')}</div></div>`)
}
function workedSteps(steps, offset = 0) {
  return `<ol class="equations" style="counter-reset:steps ${offset}">${steps.map((s) => `<li>${s.explanation}</li>`).join('')}</ol>`
}
function beginLesson(id, n, selected) {
  const recent = levelResult(id, n)?.seen || []
  study = {
    ...Lessons.build(id, n, recent, selected),
    stage: 0,
    part: 0,
    results: [],
    assisted: false,
  }
  renderLesson()
}
function lessonFrame(body) {
  const { id, index, stage } = study
  const stages = ['Watch the method', 'Try it together', 'Solve on your own']
  page(
    `<div class="lesson-wrap">
    ${Navigation.backButton()}
    <section class="sheet tutor">
    <div class="teaching-stages">${stages.map((s, i) => `<span class="${stage === i ? 'active-step' : ''}">${i + 1}. ${s}</span>`).join('')}</div>
    <div class="segments" aria-hidden="true">${stages.map((_, i) => `<i class="${i <= stage ? 'filled' : ''}"></i>`).join('')}</div>
    ${body}</section></div>`,
    'tutor',
  )
}
function renderLesson() {
  const { level, sample, stage, guided, checks, part } = study
  const reminder = (p) =>
    study.id === 'subtract-bridge' && level.visual === 'jumps'
      ? Teaching.intro(p, level).rule
      : level.why
  if (stage === 0) {
    const scene = visual(sample, level, { mode: 'example' })
    lessonFrame(`<h1>${level.title}</h1><div class="worked-example"><div class="teaching-copy"><h3 class="step-question">${level.steps(sample)[0].prompt}</h3><p class="method-purpose">${reminder(sample)}</p>
      <div class="actions">${levelResult(study.id, study.index) ? button('apply', 'Retry check', 'link') : ''}</div></div>
      <div class="blackboard"><div class="row"><h2>${expression(sample)}</h2>${button('another', 'New example', 'link')}</div>
      ${scene}</div></div>`)
    return
  }
  const guiding = stage === 1
  const p = guiding ? guided : checks[part]
  const steps = level.steps(p)
  const step = guiding ? steps[part] : steps.at(-1)
  const prefix = guiding ? workedSteps(steps.slice(0, part)) : ''
  const label = guiding ? step.prompt : 'Your turn · Solve without a hint.'
  lessonFrame(`<div class="row exercise"><h1>${expression(p)}</h1><small>${guiding ? 'Step' : 'Question'} ${part + 1} of ${guiding ? steps.length : 3}</small></div>
    ${guiding ? `<p class="method-reminder">${reminder(p)}</p>` : ''}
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
      const feedback = main.querySelector('#step-feedback')
      const correction =
        feedback.querySelector('.correction') || document.createElement('p')
      correction.className = 'correction'
      feedback.prepend(correction)
      correction.textContent = Lessons.correction(p, level, part, answer)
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
      ${!guiding && !correct ? visual(p, level) : ''}${feedback}${button('advance', next + ' ' + arrow, 'primary')}${guiding && last ? button('guide-again', 'Try another with guidance', 'link') : ''}`
    main.querySelector('[data-go="advance"]').focus()
  }
}
function revealStep() {
  const { guided, level, part } = study
  study.assisted = true
  main.querySelector('#step-feedback').innerHTML = visual(guided, level, {
    mode: 'guided',
    part,
  })
  main.querySelector('.method-reminder')?.remove()
  main.querySelector('.tutor > .equations')?.remove()
  main.querySelector('[data-go=reveal]')?.remove()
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
  Course.record(state, id, index, score, [guided, ...checks].map(key))
  save()
  renderLessonResults()
}
function renderLessonResults() {
  const { results, id, index, level } = study
  const score = results.filter((r) => r.correct).length
  const course = Course.build(state)
  const skill = course.skills.find((f) => f.id === id)
  const target = skill.complete ? course.next : skill
  const retry = button('apply', 'Try new problems ' + arrow, 'link')
  const next = target
    ? button(
        target.action,
        (target.action.startsWith('learn:')
          ? 'Next lesson'
          : 'Practice this skill') + arrow,
        'primary',
      )
    : button('sprint', 'Start sprint ' + arrow, 'primary')
  lessonFrame(`<h1>${score} of 3 correct</h1><p>${level.title} · First answers only</p>
    ${score === 3 ? pathResult(skill, course) : ' <p>Get 3 of 3 to pass this check. Earlier passes are saved.</p>'}
    <div class="list">${results
      .map(
        ({
          p,
          answer,
          correct,
        }) => `<details ${correct ? '' : 'open'}><summary>${expression(p)} = ${p.answer}<small class="${correct ? 'right' : 'retry'}">${correct ? 'Correct' : 'You entered ' + answer}</small></summary>
    <div class="method"><div class="solution-visual">${correct ? '' : visual(p, level)}</div>${workedSteps(level.steps(p))}</div></details>`,
      )
      .join('')}</div>
    <div class="actions">${score === 3 ? next : button('learn:' + id + ':' + index, 'Review method', 'primary')}${button('methodset:' + id + ':' + index, '12 more like this', 'outline')}${retry}</div>`)
  main.querySelectorAll('.list details').forEach((row, i) => {
    const target = row.querySelector('.solution-visual')
    row.ontoggle = () => {
      if (!row.open) target.replaceChildren()
      else if (!target.firstChild)
        target.innerHTML = visual(results[i].p, level)
    }
  })
}
function startCheck() {
  if (study.results.length) {
    const { id, index } = study
    study = {
      ...Lessons.build(id, index, levelResult(id, index)?.seen ?? []),
      results: [],
    }
  }
  study.stage = 2
  study.part = 0
  study.assisted = false
  renderLesson()
}
