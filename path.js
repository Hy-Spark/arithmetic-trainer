const checkmark = () => icon('M5 12l4 4L19 6', 16)
const taskName = (f) => (f.name === f.task ? 'Lesson check' : f.task)
const skillById = (id) => Course.build(state).skills.find((f) => f.id === id)
function requirement(f) {
  return f.levels.some((l) => !l.passed)
    ? 'Step through the example, try each step with help, then solve three on your own.'
    : `12 problems · Get ${f.levels.length ? '7 of 10 unguided' : '9 of 12'} right without corrections or help. Use at most one hint.`
}
function stepLabel(f) {
  return f.action.startsWith('learn:')
    ? f.levels.find((l) => !l.passed).tried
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
      const skill = course.skills[i],
        active = skill === course.next
      return `<g transform="translate(${x} ${y})">${active ? '<circle r="21" fill="#ffffff30"/>' : ''}
      <circle r="${active ? 14 : skill.complete ? 11 : 7}" fill="${skill.complete || active ? '#e1fd82' : '#5344d5'}" stroke="${active ? '#e1fd82' : 'white'}" stroke-width="3"/>
      ${active ? '<circle r="5" fill="#4534bd"/>' : skill.complete ? '<path d="M-5 0l3 3 7-7" stroke="#342594" stroke-width="2.5"/>' : ''}</g>`
    })
    .join('')}</svg>`
}
function pathHero(c) {
  const f = c.next
  return `<section class="path-hero">${pathArt(c)}
   <div><div class="eyebrow">${f ? 'Stage ' + f.stage + ' · ' + f.chapter : 'All four stages complete'}</div>
   <h1>${f?.name ?? 'All skills complete'}</h1>
   <p>${f ? `<b>${taskName(f)}</b> · ${requirement(f)}` : 'Keep up with reviews and put your speed to the test.'}</p>
   ${f && !f.levels.length ? '<p class="foundation-note">Start with recall, or jump straight to a worked example and try it with guidance.</p>' : ''}
   <div class="actions">${button(f?.action ?? 'sprint', (f ? stepLabel(f) : 'Start sprint') + arrow, 'primary lime')}
   ${f && !f.levels.length ? button('learn:add-bridge:0', 'See a worked example', 'path-link') : ''}
   ${button('path', 'View path · ' + c.count + ' / ' + c.skills.length, 'path-link')}</div></div></section>`
}
function pathSummary(c) {
  return `<div class="course-summary"><div class="row"><b>${c.count} of ${c.skills.length} skills complete</b><small>${c.retained} confirmed in review</small></div>
 <div class="course-meter" aria-hidden="true">${c.skills.map((f) => `<i class="${f.complete ? 'earned' : f === c.next ? 'now' : ''}"></i>`).join('')}</div></div>`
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
  const parts = f.levels.length
    ? [
        `${f.passed}/${f.levels.length} ${f.levels.length === 1 ? 'lesson' : 'lessons'}`,
      ]
    : ['Direct recall']
  if (f.complete) parts.push(f.retained ? 'Review passed' : 'Complete')
  else parts.push(f.practiced ? 'Practice passed' : '12 problems')
  if (dueNow) parts.push('Review due')
  const mainAction = dueNow
    ? button('review:' + f.id, 'Review' + arrow, 'primary')
    : button(
        'practice:' + f.id,
        'Practice' + arrow,
        current ? 'primary' : 'outline',
      )
  const learnAction = learn
    ? button(learn.action, 'Learn', 'link skill-learn')
    : ''
  return `<div class="path-skill" data-skill="${f.id}" data-status="${status}">
 ${byOperation ? '' : `<span class="number">${f.complete ? checkmark() : f.number}</span>`}
 ${button('practice:' + f.id, `<span><strong>${f.name}</strong><small>${byOperation ? f.example : parts.join(' · ')}</small></span>`, 'skill-open')}
 <div class="skill-actions">${learnAction}${mainAction}</div>
 </div>`
}
function pathPage() {
  const c = Course.build(state)
  page(
    `<div class="path-page"><h1>Learning path</h1>
 <p>Select any skill to practice now, or use Learn for its current method. Replays keep your best result.</p>
 ${pathSummary(c)}
 <details class="how"><summary>How to complete a skill</summary><p>Get 3 out of 3 on each lesson check. Pass a focused set with 7 of 10 unguided answers clean. Direct recall skips lessons and needs 9 of 12. A clean answer uses no hint, wrong digit or deletion. Use at most one hint on counted questions. Confirm a skill on a later day with 10 of 12 clean in review.</p></details>
 ${c.stages
   .map(
     (
       { name, rows, count },
       i,
     ) => `<section><div class="row chapter"><div><div class="eyebrow">Stage ${i + 1}</div><h2>${name}</h2></div><b>${count} / ${rows.length}</b></div>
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
