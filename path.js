const checkmark = () => icon('M5 12l4 4L19 6', 16)
const methodCheck = () => icon('M5 12l4 4L19 6', 13)
const taskName = (f) => (f.name === f.task ? 'Lesson check' : f.task)
const skillById = (id) => Course.build(state).skills.find((f) => f.id === id)
function methodExample(f, level, index) {
  const ex =
    level?.example ?? globalThis.Lessons?.levels?.[f.id]?.[index]?.example
  if (Array.isArray(ex)) return `${ex[0]} ${f.op} ${ex[1]}`
  return ex || ''
}
function nextExample(f) {
  if (!f?.action.startsWith('learn:')) return ''
  const index = Number(f.action.split(':')[2])
  return methodExample(f, f.levels[index], index)
}
function requirement(f) {
  return f.levels.some((l) => !l.passed)
    ? 'Step through the example, try each step with help, then solve three on your own.'
    : `12 problems · Get ${f.levels.length ? '7 of 10 unguided' : '9 of 12'} right without corrections or help. Use at most one hint.`
}
function stepLabel(f) {
  return f.action.startsWith('learn:')
    ? f.levels.find((l) => !l.passed)?.tried
      ? 'Retry lesson'
      : 'Start lesson'
    : 'Start practice'
}
function pathArt(course) {
  const dots = [
    [24, 199],
    [69, 195],
    [108, 174],
    [133, 137],
    [128, 94],
    [91, 75],
    [54, 92],
    [58, 132],
    [99, 146],
    [157, 137],
    [197, 105],
    [234, 71],
    [282, 60],
  ]
  return `<svg class="route" aria-hidden="true" viewBox="0 0 326 230" fill="none">
  <path d="M2 221C60 222 111 204 138 171S200 169 236 131S278 92 339 94V247H0Z" fill="#594ce3"/>
  <path d="M26 244Q118 238 192 183T336 130V242" fill="#6c5ff0"/>
  <path d="M24 199C106 201 133 156 133 124C133 50 44 66 51 111C57 158 148 159 197 105Q238 58 282 60" stroke="#b1aaff" stroke-width="4" stroke-dasharray="3 9" stroke-linecap="round"/>
  <path d="M282 58V9" stroke="white" stroke-width="4" stroke-linecap="round"/><path d="M284 10l34 11-34 12" fill="#e1fd82"/>
  <path d="M178 26v25m-12-12h24m83 122v28m-14-14h28M24 38v14m-7-7h14" stroke="#a8a0ff" stroke-width="3" stroke-linecap="round"/>
  ${dots
    .map(([x, y], i) => {
      const skill = course.skills[i]
      if (!skill) return ''
      const active = skill === course.next
      return `<g transform="translate(${x} ${y})">${active ? '<circle r="21" fill="#ffffff30"/>' : ''}
      <circle r="${active ? 14 : skill.complete ? 11 : 7}" fill="${skill.complete || active ? '#e1fd82' : '#5344d5'}" stroke="${active ? '#e1fd82' : 'white'}" stroke-width="3"/>
      ${active ? '<circle r="5" fill="#4534bd"/>' : skill.complete ? '<path d="M-5 0l3 3 7-7" stroke="#342594" stroke-width="2.5"/>' : ''}</g>`
    })
    .join('')}</svg>`
}
function pathHero(c) {
  const f = c.next
  const nextEx = nextExample(f)
  return `<section class="path-hero">${pathArt(c)}
   <div><div class="eyebrow">${f ? 'Stage ' + f.stage + ' · ' + f.chapter : 'All four stages complete'}</div>
   <h1>${f?.name ?? 'All skills complete'}</h1>
   <p>${f ? `<b>${taskName(f)}</b>${nextEx ? ` <span class="hero-example">${nextEx}</span>` : ''} · ${requirement(f)}` : 'Keep up with reviews and put your speed to the test.'}</p>
   ${f && !f.levels.length ? '<p class="foundation-note">Recall these facts from memory. For step-by-step lessons, choose a method on the path.</p>' : ''}
   <div class="actions">${button(f?.action ?? 'sprint', (f ? stepLabel(f) : 'Start sprint') + arrow, 'primary lime')}
   ${button('path', 'View path · ' + c.count + ' / ' + c.skills.length, 'path-link')}</div></div></section>`
}
function pathSummary(c) {
  const methodsTotal = c.skills.reduce((n, f) => n + f.levels.length, 0)
  const methodsPassed = c.skills.reduce((n, f) => n + f.passed, 0)
  return `<div class="course-summary"><div class="row"><b>${c.count} of ${c.skills.length} skills complete</b><small>${methodsPassed}/${methodsTotal} methods · ${c.retained} confirmed in review</small></div>
 <div class="course-meter" aria-hidden="true">${c.skills.map((f) => `<i class="${f.complete ? 'earned' : f === c.next ? 'now' : ''}"></i>`).join('')}</div></div>`
}
function pathNext(c) {
  const dueSkills = c.skills.filter((s) => state.reviews[s.id]?.due <= day())
  const f = c.next
  const nextEx = nextExample(f)
  const nextText = f
    ? f.action.startsWith('learn:')
      ? `<strong>${f.name}</strong> · ${f.task}${nextEx ? ` <span class="method-example">${nextEx}</span>` : ''}`
      : `<strong>${f.name}</strong> · ${f.levels.length ? 'Whole-skill practice (12 problems)' : 'Direct recall (12 problems)'}`
    : `<strong>All ${c.skills.length} skills complete</strong> · Put your speed to the test.`
  const nextBtn = f
    ? button(f.action, stepLabel(f) + arrow, 'primary')
    : button('sprint', 'Start sprint' + arrow, 'primary')
  const dueStrip = dueSkills.length
    ? `<div class="path-due"><span class="due-label">Review due</span><div class="due-links">${dueSkills.map((s) => button('review:' + s.id, s.name + arrow, 'due-chip')).join('')}</div></div>`
    : ''
  return `<div class="path-next"><div class="path-next-main"><div><div class="eyebrow">${f ? 'Up next · Stage ' + f.stage : 'Course complete'}</div><p>${nextText}</p></div>${nextBtn}</div>${dueStrip}</div>`
}
function pathMethods(f, current) {
  if (!f.levels.length) return ''
  return `<ul class="skill-methods">${f.levels
    .map((l, n) => {
      const isNext = current && f.action === l.action
      const mStatus = l.passed
        ? 'passed'
        : isNext
          ? 'current'
          : l.tried
            ? 'tried'
            : 'pending'
      const ex = methodExample(f, l, n)
      const dot = l.passed
        ? `<span class="method-dot done" aria-hidden="true">${methodCheck()}</span>`
        : `<span class="method-dot ${isNext ? 'now' : l.tried ? 'tried' : ''}" aria-hidden="true"></span>`
      const tag = l.passed
        ? '<span class="method-tag done">Passed</span>'
        : isNext
          ? '<span class="method-tag now">Up next</span>'
          : l.tried
            ? '<span class="method-tag tried">Tried</span>'
            : ''
      const learnBtn = `<button class="${isNext ? 'primary ' : ''}method-learn" data-go="${l.action}" aria-label="Learn ${l.title}">Learn${isNext ? arrow : ''}</button>`
      const methodPracticeBtn = `<button class="method-practice" data-go="methodset:${f.id}:${n}" title="Practice 12 problems using ${l.title}" aria-label="Practice 12 problems using ${l.title}">12 like this</button>`
      return `<li class="path-method" data-method-status="${mStatus}">
   <div class="method-info">${dot}<div class="method-title-line"><span class="method-title">${l.title}</span>${ex ? `<span class="method-example">${ex}</span>` : ''}${tag}</div></div>
   <div class="method-cta">${learnBtn}${methodPracticeBtn}</div>
  </li>`
    })
    .join('')}</ul>`
}
function pathRow(f, current, byOperation = false) {
  const dueNow = state.reviews[f.id]?.due <= day()
  const status = f.complete
    ? 'complete'
    : current
      ? 'current'
      : f.started
        ? 'started'
        : 'available'
  const learn = f.levels.find((l) => !l.passed) ?? f.levels[0]
  const mainAction = dueNow
    ? button('review:' + f.id, 'Review' + arrow, 'primary')
    : button(
        'practice:' + f.id,
        'Practice' + arrow,
        current && (!f.action.startsWith('learn:') || byOperation)
          ? 'primary'
          : 'outline',
      )
  if (byOperation) {
    const learnAction = learn
      ? button(learn.action, 'Learn', 'link skill-learn')
      : ''
    return `<div class="path-skill path-skill-compact" data-skill="${f.id}" data-status="${status}">
 ${button('practice:' + f.id, `<span><strong>${f.name}</strong><small>${f.example}</small></span>`, 'skill-open')}
 <div class="skill-actions">${learnAction}${mainAction}</div>
 </div>`
  }
  const parts = f.levels.length
    ? [
        `${f.passed}/${f.levels.length} ${f.levels.length === 1 ? 'lesson' : 'lessons'}`,
      ]
    : ['Direct recall', f.example]
  if (f.complete) parts.push(f.retained ? 'Review passed' : 'Complete')
  else
    parts.push(
      f.practiced
        ? 'Practice passed'
        : f.levels.length
          ? 'Whole skill (12)'
          : '12 problems',
    )
  if (dueNow) parts.push('Review due')
  const skillTag =
    current && f.action.startsWith('practice:')
      ? '<span class="skill-badge">Up next</span>'
      : ''
  return `<div class="path-skill" data-skill="${f.id}" data-status="${status}">
 <div class="skill-head">
 <span class="number">${f.complete ? checkmark() : f.number}</span>
 ${button('practice:' + f.id, `<span><span class="skill-title-row"><strong>${f.name}</strong>${skillTag}</span><small>${parts.join(' · ')}</small></span>`, 'skill-open')}
 <div class="skill-actions">${mainAction}</div>
 </div>
 ${pathMethods(f, current)}
 </div>`
}
function pathPage() {
  const c = Course.build(state)
  page(
    `<div class="path-page"><h1>Learning path</h1>
 <p><b>Learn</b> walks you through the example. <b>12 like this</b> practices just that method.</p>
 ${pathSummary(c)}
 ${pathNext(c)}
 <div class="stage-links" role="group" aria-label="Jump to a stage">${c.stages.map(({ name }, i) => `<button data-go="stage:${i}" aria-label="${name}">${['Foundations', '+ and −', '×', '÷'][i]}</button>`).join('')}</div>
 <details class="how"><summary>How to complete a skill</summary><p>Get 3 out of 3 on each lesson check. Pass a focused set with 7 of 10 unguided answers clean. Direct recall skips lessons and needs 9 of 12. A clean answer uses no hint, wrong digit or deletion. Use at most one hint on counted questions. Confirm a skill on a later day with 10 of 12 clean in review.</p></details>
 ${c.stages
   .map(
     (
       { name, rows, count },
       i,
     ) => `<section id="stage-${i}" tabindex="-1"><div class="row chapter"><div><div class="eyebrow">Stage ${i + 1}</div><h2>${name}</h2></div><b>${count} / ${rows.length}</b></div>
 <div class="list">${rows.map((f) => pathRow(f, f === c.next)).join('')}</div></section>`,
   )
   .join('')}
 <div class="practice-strip"><div><h3>Two-minute sprint</h3><p>Put all four operations together.</p></div>${button('sprint', 'Start sprint ' + arrow, 'outline')}</div></div>`,
    'path',
  )
}
function pathResult(f, c, run) {
  const next = f.complete ? c.next : f
  const evidence = run && Evidence.forRun(run, state.history)
  const heading = evidence?.retained
    ? 'Review passed'
    : f.complete
      ? 'Skill complete'
      : evidence?.practiced
        ? 'Practice passed'
        : 'Next step'
  const detail =
    next === f
      ? f.action.startsWith('learn:')
        ? 'Next lesson · ' + next.task
        : requirement(f)
      : next
        ? 'Up next · ' +
          next.name +
          (next.name === next.task ? '' : ' · ' + next.task)
        : 'All skills complete. Keep them fresh with spaced reviews.'
  const note =
    run &&
    !run.interrupted &&
    !evidence.practiced &&
    Evidence.tally(run).hinted > 1
      ? 'You used more than one hint on counted problems. '
      : ''
  return `<div class="path-result"><b>${heading} · ${f.name}</b>
 <p>${note}${detail}</p>
 ${button('path', 'View path · ' + c.count + ' / ' + c.skills.length, 'link')}</div>`
}
