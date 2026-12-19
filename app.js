const { families, random, key } = MathKit
const { day, median, suggest, schedule, setFor, stalls } = Planner
const ops = ['+', '−', '×', '÷']
const names = ['Addition', 'Subtraction', 'Multiplication', 'Division']
const examples = ['47 + 38', '83 − 49', '7 × 48', '336 ÷ 7']
const main = document.querySelector('main')
const sound = document.querySelector('.sound')
const warning = document.querySelector('#warning')
const elsewhere = document.querySelector('#elsewhere')
let state = Store.migrate(null).state
// stored: the text this tab last read or wrote. newer: data from a later
// release, never written back. unsaved: the last write failed. dirty: a
// change made before this tab knew it was the active one.
let stored = null
let canSave = true
let newer, unsaved, dirty
try {
  stored = localStorage.getItem(Store.name)
  ;({ state, newer } = Store.parse(stored))
} catch {
  canSave = false
}
function status() {
  warning.innerHTML = !canSave
    ? 'Local history unavailable. This session will stay in memory.'
    : newer
      ? 'A newer version of Quickstudy saved this progress. ' +
        button('reload', 'Reload to use the latest version', 'link')
      : unsaved
        ? (Store.full(unsaved)
            ? 'Browser storage is full, so new progress is only in this tab. '
            : 'Couldn’t save locally. ') +
          button('export', 'Export data', 'link')
        : ''
}
// Only the active tab writes. A failed write is retried on the next save.
function save() {
  if (!canSave || newer) return
  if (Tabs.active === null) dirty = true
  if (!Tabs.active) return
  try {
    stored = Store.save(localStorage, state)
    unsaved = null
  } catch (e) {
    unsaved = e
  }
  status()
}
// Adopt the stored record if something else changed it. Unsaved progress
// here is kept unless this tab is taking over.
function sync(force) {
  if (!canSave || (unsaved && !force)) return false
  try {
    const raw = localStorage.getItem(Store.name)
    if (raw === stored) return false
    ;({ state, newer } = Store.parse(raw))
    stored = raw
  } catch {
    canSave = false
  }
  unsaved = null
  soundIcon()
  status()
  return true
}
function activate() {
  const changed = sync(true)
  if (dirty && !changed) save()
  dirty = false
  document.body.classList.remove('inactive')
  elsewhere.replaceChildren()
  if (changed) {
    Navigation.reset('home')
    home()
  }
}
// Another tab took over. A set still running here ends unsaved, and says so.
function deactivate() {
  let note = ''
  if (run) {
    clearTimeout(helpTimer)
    clearInterval(timer)
    run = null
    note =
      'The set in this tab ended without saving when another tab took over.'
    Navigation.reset('home')
    home()
  }
  document.body.classList.add('inactive')
  elsewhere.innerHTML = `<h1>Quickstudy is open in another tab</h1>
    <p>Only one tab saves progress at a time.</p><p id="handover" role="status">${note}</p>
    ${button('use-here', 'Use here', 'primary')}`
}
const note = (text) => (elsewhere.querySelector('#handover').textContent = text)
// All an inactive tab may do. Back and Forward change nothing there.
const allowed = (go) =>
  Tabs.active !== false || ['use-here', 'reload', 'export'].includes(go)
// Why this tab can't hand over now, if it can't.
function busy() {
  if (run || (study?.stage === 2 && study.results.length % 3))
    return 'Finish or end the set in the other tab first, then choose Use here again.'
  if (unsaved)
    return 'The other tab has progress it couldn’t save. Export it there first.'
}
const icon = (d, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const arrow = icon('M4 12h16m-7-7 7 7-7 7')
const back = icon('M20 12H4m7 7-7-7 7-7')
const clock = icon('M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 7v5l3 2', 17)
const family = (id) => families.find((f) => f.id === id)
const fmt = (ms) => (ms / 1000).toFixed(2) + ' s'
const clean = (i) => !i.hint && !i.cue && !i.edits && !i.error && !i.timeout
const title = (r) =>
  r.mode === 'sprint'
    ? 'Two-minute sprint'
    : r.focus
      ? (Lessons.levels[r.focus]?.[r.method]?.title ?? family(r.focus).name)
      : 'Mixed practice'
const date = (time) =>
  new Date(time).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
const scores = () =>
  state.history
    .filter((r) => r.mode === 'sprint' && !r.interrupted)
    .map((r) => r.score)
const button = (go, label, cls = '') =>
  `<button class="${cls}" data-go="${go}">${label}</button>`
let run, timer, audio, currentPage, shownDay
function soundIcon() {
  sound.innerHTML = icon(
    'M3 9v6h4l5 4V5L7 9H3Z ' +
      (state.sound ? 'M16 8q4 4 0 8M19 5q7 7 0 14' : 'M16 10l5 5m0-5-5 5'),
  )
  sound.title = state.sound ? 'Mute sound' : 'Enable sound'
  sound.setAttribute('aria-label', sound.title)
}
function beep() {
  if (!state.sound || !window.AudioContext) return
  audio ||= new AudioContext()
  const o = audio.createOscillator(),
    g = audio.createGain()
  o.frequency.value = 740
  g.gain.value = 0.045
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.09)
  o.connect(g).connect(audio.destination)
  o.start()
  o.stop(audio.currentTime + 0.1)
}
function page(html, name = 'train') {
  currentPage = name
  shownDay = day()
  document.body.classList.toggle('playing', name === 'play')
  const tab = ['path', 'progress'].includes(name)
    ? name
    : name === 'tutor' &&
        ['home', 'path', 'op', 'progress'].includes(Navigation.parent())
      ? Navigation.parent() === 'op'
        ? 'home'
        : Navigation.parent()
      : ['methods', 'tutor'].includes(name)
        ? 'methods'
        : 'home'
  document
    .querySelectorAll('nav button')
    .forEach((b) => b.classList.toggle('active', b.dataset.go === tab))
  main.innerHTML = html
  window.scrollTo(0, 0)
}
function due() {
  return Object.keys(state.reviews).sort(
    (a, b) => state.reviews[a].due - state.reviews[b].due,
  )
}
const expression = (p) => `${p.a} ${p.op} ${p.b}`
function recommendation() {
  const pick = suggest(state.history)
  const recurring = families
    .filter((f) => f.fact)
    .map((f) => ({ f, facts: stalls(state.history, f.id) }))
    .filter(({ facts }) => facts.length)
    .sort((a, b) => b.facts.length - a.facts.length)
  return recurring.find((r) => r.f.id === pick?.f.id) || recurring[0] || pick
}
function reason(pick) {
  if (pick.facts)
    return `Repeated slowdowns or corrections · ${pick.facts.map(expression).join(', ')}`
  return `${fmt(pick.pace)} median across ${pick.count} sprint problems`
}
function home() {
  const course = Course.build(state)
  const s = scores(),
    next = due()[0],
    pick = recommendation()
  const ready = next && state.reviews[next].due <= day()
  page(
    `
    ${ready ? button('review:' + next, `<span>Review due · ${family(next).name}</span> Start review ${arrow}`, 'notice') : ''}
    ${pathHero(course)}
    ${
      course.next
        ? `<section class="sprint-strip"><span class="sprint-icon">${clock}</span><div><h3>Two-minute sprint</h3>
      <p>${s.length ? 'Last score ' + s.at(-1) + ' · Best ' + Math.max(...s) : 'All four operations · 120 seconds'}</p></div>
      ${button('sprint', 'Start sprint ' + arrow, 'outline')}</section>`
        : ''
    }
    <div class="row heading"><div><h2>Focused practice</h2><p>Pick an operation to learn or practice one skill.</p></div>${button('mixed', icon('M3 6h3q3 0 6 6t6 6h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3', 18) + ' Mixed set', 'outline')}</div>
    <div class="cards">${names.map((n, i) => button('op:' + i, `<div class="row"><span class="glyph g${i}">${ops[i]}</span>${arrow}</div><h3>${n}</h3><span class="example">${examples[i]}</span>`, 'card')).join('')}</div>
    ${pick && !ready ? button('practice:' + pick.f.id, `<span>Suggested · ${pick.f.name}</span>${reason(pick)} ${arrow}`, 'notice bottom') : ''}
    <footer>${icon('M3 5h18v12H3zM8 21h8m-4-4v4', 17)} Progress saved in this browser</footer>`,
    'home',
  )
}
function choose(index) {
  const { skills } = Course.build(state)
  const list = skillOrder(ops[index]).map((f) =>
    skills.find((skill) => skill.id === f.id),
  )
  page(`${Navigation.backButton()}<h1>${names[index]}</h1><p>Select a skill for 12 practice questions, or choose Learn for a walkthrough.</p>
    <div class="list">${list.map((f) => pathRow(f, false, true)).join('')}</div>`)
}
function start(mode, focus, pinned, method) {
  const sprint = mode === 'sprint'
  run = {
    mode,
    focus,
    time: Date.now(),
    items: [],
    score: 0,
    interrupted: false,
  }
  if (method != null) {
    run.method = method
    const recent = state.history.slice(-15).flatMap((s) => s.items.map(key))
    if (study?.id === focus && study.index === method)
      recent.push(...[study.sample, study.guided, ...study.checks].map(key))
    run.queue = Lessons.practice(focus, method, recent)
  } else if (!sprint)
    run.queue = setFor(focus, mode === 'review', state, pinned)
  page(
    `<div class="row bar">${button('exit', icon('M6 6l12 12M18 6 6 18') + ' End', 'link')}<b>${sprint ? 'Two-minute sprint' : mode === 'review' ? 'Review' : title(run)}</b><span id="count"></span></div>
  <div class="track"><div></div></div>
  <section class="arena"><div id="timer"></div><div class="sum"><label for="answer"></label><input id="answer" autocomplete="off" inputmode="numeric" type="text" maxlength="8" spellcheck="false"></div>
  <div id="help"></div><p class="muted">Correct answers advance automatically.</p></section>`,
    'play',
  )
  const input = document.querySelector('#answer')
  input.oninput = answer
  input.onpaste = (e) => e.preventDefault()
  input.ondrop = (e) => e.preventDefault()
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && input.value !== String(run.item.answer))
      input.select()
  }
  run.deadline = performance.now() + 120000
  run.endTime = Date.now() + 120000
  nextItem()
  if (sprint) {
    tick()
    timer = setInterval(tick, 50)
  }
}
const left = () =>
  Math.min(run.deadline - performance.now(), run.endTime - Date.now())
function tick() {
  const ms = left()
  if (ms <= 0) return finish()
  const seconds = Math.ceil(ms / 1000)
  document.querySelector('#timer').textContent =
    Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  document.querySelector('.track div').style.width = ms / 1200 + '%'
}
function nextItem() {
  const n = run.score,
    sprint = run.mode === 'sprint'
  const p = sprint ? random() : run.queue[n]
  const cue = run.mode === 'practice' && n < 2 && !recallOnly(p.family)
  run.item = { ...p, cue, edits: 0 }
  document.querySelector('#count').textContent = sprint
    ? 'Score ' + n
    : n + 1 + ' / 12'
  if (!sprint)
    document.querySelector('.track div').style.width =
      ((n + 1) / 12) * 100 + '%'
  document.querySelector('.sum label').textContent = `${p.a} ${p.op} ${p.b} =`
  const input = document.querySelector('#answer')
  input.value = ''
  input.className = ''
  input.focus()
  const method = cue && Lessons.match(p)
  document.querySelector('#help').innerHTML = sprint
    ? ''
    : (cue
        ? `<p>${method ? Teaching.intro(p, method).notice : family(p.family).tip}</p>`
        : '') +
      button(
        'hint',
        recallOnly(p.family) ? 'Show answer' : 'Show me how',
        'link',
      )
  run.start = performance.now()
  armHelp()
}
function answer(e) {
  const input = e.target,
    i = run.item
  if (run.mode === 'sprint' && left() <= 0) return finish()
  const elapsed = Math.round(performance.now() - run.start)
  input.value = input.value.replace(/\D/g, '')
  if (e.inputType?.startsWith('delete')) i.edits++
  if (input.value) i.first ??= elapsed
  const bad = !String(i.answer).startsWith(input.value)
  if (bad) i.error = true
  input.classList.toggle('bad', bad && run.mode !== 'sprint')
  if (input.value !== String(i.answer)) return armHelp()
  clearTimeout(helpTimer)
  i.ms = elapsed
  run.items.push(i)
  run.score++
  beep()
  if (run.score === run.queue?.length) finish()
  else nextItem()
}
function finish() {
  clearInterval(timer)
  if (run.mode === 'sprint')
    run.items.push({
      ...run.item,
      timeout: true,
      ms: Math.max(0, Math.round(run.deadline - run.start)),
    })
  const { mode, focus, time, items, score, interrupted } = run
  const result = { mode, focus, time, items, score, interrupted }
  if (run.method != null) {
    result.method = run.method
    result.methodKey = Course.levelKey(focus, run.method)
  }
  run = null
  schedule(state.reviews, result)
  state.history.push(result)
  save()
  Navigation.finished(state.history.length - 1)
  report(result)
}
function comparison(r) {
  if (r.mode !== 'review' || r.interrupted) return ''
  const prev = state.history
    .slice(0, state.history.indexOf(r))
    .reverse()
    .find((p) => p.focus === r.focus && !p.interrupted)
  if (!prev) return ''
  const gap = day(r.time) - day(prev.time)
  const stats = (session) => {
    const items = session.items.filter((i) => i.family === r.focus && !i.cue)
    return `${items.filter(clean).length}/${items.length} clean · ${fmt(median(items.map((i) => i.ms)))} median`
  }
  return `<div class="insight"><b>Previous set · ${gap} day${gap === 1 ? '' : 's'} ago</b><br>${stats(prev)}</div>`
}
const solutionItem = Store.current
function breakdown(r) {
  const session = state.history.indexOf(r)
  const rows = r.items.map((original, index) => {
    const i = solutionItem(original)
    const method = Lessons.match(i)
    const teach = method
      ? button(
          'learn:' +
            i.family +
            ':' +
            Lessons.levels[i.family].indexOf(method) +
            ':' +
            session +
            ':' +
            index,
          'Learn this method',
          'link',
        )
      : ''
    const status = i.timeout
      ? 'Time up'
      : i.hint
        ? 'Hint'
        : i.error || i.edits
          ? 'Corrected'
          : i.cue
            ? 'Guided'
            : 'Clean'
    const action =
      r.mode === 'sprint' && !i.timeout && MathKit.trainable(i)
        ? button(
            `drill:${session}:${index}`,
            (family(i.family).fact
              ? 'Practice this fact'
              : 'Practice with new numbers') + arrow,
            'link',
          )
        : ''
    return `<details data-session="${session}" data-problem="${index}"><summary><span>${expression(i)} = ${i.answer}</span><small>${status} · ${fmt(i.ms)}</small></summary>
      <div class="method"><b>${method?.title || family(i.family).name}</b><p>${Lessons.explain(i)}</p><div class="solution-visual"></div>${action || teach ? `<div class="method-actions">${teach}${action}</div>` : ''}</div></details>`
  })
  return `<h2>Problem breakdown</h2><p>${r.mode === 'sprint' && r.score ? 'Open a problem to see the method or start a 12-problem set.' : 'Open a problem to see the method.'}</p>
    <div class="list">${rows.join('')}</div>`
}
function targetedResults(r) {
  if (!family(r.focus)?.fact) return ''
  const previous = new Map()
  if (r.mode === 'review' && !r.interrupted) {
    for (const session of state.history.slice(0, state.history.indexOf(r))) {
      if (
        session.focus !== r.focus ||
        session.interrupted ||
        day(session.time) >= day(r.time)
      )
        continue
      for (const i of session.items) {
        if (i.family === r.focus && !i.cue) previous.set(key(i), i)
      }
    }
  }
  const targets = r.items.filter(
    (i) => i.targeted || previous.get(key(i))?.targeted,
  )
  if (!targets.length) return ''
  const result = (i) =>
    `${clean(i) ? 'Clean' : i.hint ? 'Hint used' : 'Corrected'} · ${fmt(i.ms)}`
  return `<div class="targets"><b>Facts revisited</b>${targets
    .map((i) => {
      const prior = previous.get(key(i))
      return `<div class="row"><span>${expression(i)} = ${i.answer}</span><small>${result(i)}${prior ? '<br>Previously ' + result(prior) : ''}</small></div>`
    })
    .join('')}</div>`
}
function report(r) {
  const sprint = r.mode === 'sprint',
    pick = sprint && recommendation()
  const done = r.items.filter((i) => !i.timeout)
  const checks = done.filter(
    (i) => !i.cue && (!r.focus || i.family === r.focus),
  )
  const pending = r.focus && state.reviews[r.focus]
  const focus = pick?.f || family(r.focus)
  const next =
    r.mode === 'review' && due().find((id) => state.reviews[id].due <= day())
  const course = Course.build(state)
  const skill = course.skills.find((f) => f.id === r.focus)
  const target = skill?.complete ? course.next : skill
  const practice = skill
    ? button(
        r.method != null
          ? 'methodset:' + r.focus + ':' + r.method
          : 'practice:' + skill.id,
        'Practice again',
        'outline',
      )
    : focus
      ? button(
          'practice:' + focus.id,
          'Practice ' + focus.name + ' ' + arrow,
          next ? 'outline' : 'primary',
        )
      : button('mixed', 'Mixed practice ' + arrow, 'primary')
  page(`${Navigation.backButton()}<section class="sheet"><div class="eyebrow">${title(r)} · ${date(r.time)}</div>
    <h1>${sprint ? r.score + ' solved' : r.mode === 'review' ? 'Review complete' : 'Practice complete'}</h1>
    ${r.interrupted ? '<p>Interrupted session. Excluded from trends and scheduling.</p>' : ''}
    <p>${checks.filter(clean).length} of ${checks.length} ${r.focus ? 'unguided focus problems' : 'completed problems'} without help or corrections${checks.length ? ' · ' + fmt(median(checks.map((i) => i.ms))) + ' median' : ''}</p>
    ${pick ? `<div class="insight"><b>Suggested now · ${pick.f.name}</b><br>${reason(pick)}</div>` : ''}
    ${skill ? pathResult(skill, course, r) : ''}
    ${targetedResults(r)}
    ${comparison(r)}
    ${pending ? `<div class="insight">Review this skill · ${dueLabel(pending.due)}</div>` : ''}
    <div class="actions">
      ${next ? button('review:' + next, 'Review ' + family(next).name + ' ' + arrow, 'primary') : target ? button(target.action, (skill.complete ? 'Continue path' : target.action.startsWith('practice:') ? 'Try again' : 'Learn the method') + arrow, 'primary') : skill ? button('sprint', 'Start sprint ' + arrow, 'primary') : ''}
      ${!next && target?.action === 'practice:' + r.focus && r.method == null ? '' : practice}
      ${skill && !next && !target ? '' : button('sprint', sprint ? 'Sprint again' : 'Start sprint', 'outline')}
    </div></section>
    ${breakdown(r)}`)
}
function dueLabel(d) {
  const n = d - day()
  return n <= 0 ? 'Due now' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days'
}
function progress() {
  const s = scores(),
    reviews = due(),
    last = s.slice(-5)
  const hasData =
    state.history.length || Object.keys(state.lessons || {}).length
  page(
    `<div class="row"><h1>Progress</h1>${hasData ? button('export', 'Export data', 'outline') : ''}</div>
    <div class="progress-course">${pathSummary(Course.build(state))}${button('path', 'View learning path ' + arrow, 'link')}</div>
    ${
      s.length
        ? `<div class="metrics">${[
            ['Latest sprint', s.at(-1)],
            ['Personal best', Math.max(...s)],
            ['Median · last ' + last.length, median(last)],
          ]
            .map(([k, v]) => `<div>${k}<h2>${v}</h2></div>`)
            .join('')}</div>
    <div class="graph" aria-label="Recent sprint scores, oldest first">${s
      .slice(-14)
      .map(
        (v) =>
          `<div style="height:${Math.max(3, (80 * v) / Math.max(1, ...s))}%"><b>${v}</b></div>`,
      )
      .join('')}</div>`
        : '<p>Finish a two-minute sprint to start tracking scores.</p>'
    }
    ${reviews.length ? `<h2>Spaced review</h2><div class="list">${reviews.map((id) => button((state.reviews[id].due <= day() ? 'review:' : 'lesson:') + id, `<b>${family(id).name}</b><small>${dueLabel(state.reviews[id].due)}</small>${arrow}`, 'choice')).join('')}</div>` : ''}
    <h2>Session history</h2><div class="list">${
      state.history
        .map((r, i) =>
          button(
            'report:' + i,
            `<div><b>${r.mode === 'review' ? 'Review · ' : ''}${title(r)}</b><p>${date(r.time)}${r.interrupted ? ' · Interrupted' : ''}</p></div><small>${r.mode === 'sprint' ? r.score + ' solved' : r.items.filter(clean).length + ' clean of ' + r.score}</small>${arrow}`,
            'choice',
          ),
        )
        .reverse()
        .join('') ||
      '<p>Your completed sessions will appear here.</p>' +
        button('home', 'Go to training ' + arrow, 'primary')
    }</div>
    ${delayControl()}
    ${hasData ? button('reset', 'Clear local data', 'link') : ''}`,
    'progress',
  )
}
function act(action) {
  const [go, arg, index, session, item] = action.split(':')
  if (!allowed(go)) return
  switch (go) {
    case 'back':
      Navigation.goBack()
      break
    case 'sound':
      state.sound = !state.sound
      soundIcon()
      save()
      beep()
      break
    case 'home':
      home()
      break
    case 'path':
      pathPage()
      break
    case 'progress':
      progress()
      break
    case 'op':
      choose(Number(arg))
      break
    case 'lesson':
      lesson(arg)
      break
    case 'methods':
      methods()
      break
    case 'stage':
    case 'jump': {
      const section = document.getElementById(
        (go === 'stage' ? 'stage-' : 'operation-') + arg,
      )
      section.focus({ preventScroll: true })
      section.scrollIntoView()
      break
    }
    case 'learn':
      beginLesson(arg, Number(index), state.history[session]?.items[item])
      break
    case 'another':
      study.sample = Lessons.another(study)
      renderLesson()
      break
    case 'guide':
      study.stage = 1
      renderLesson()
      break
    case 'guide-again':
      study.guided = Lessons.another(study)
      study.part = 0
      study.assisted = false
      renderLesson()
      break
    case 'apply':
      startCheck()
      break
    case 'advance':
      advanceLesson()
      break
    case 'reveal':
      revealStep()
      break
    case 'methodset':
      start('practice', arg, null, Number(index))
      break
    case 'drill': {
      const item = solutionItem(state.history[arg]?.items[index])
      if (item) start('practice', item.family, item)
      else progress()
      break
    }
    case 'sprint':
    case 'mixed':
    case 'practice':
    case 'review':
      start(go, arg)
      break
    case 'hint': {
      if (!run || run.mode === 'sprint') break
      clearTimeout(helpTimer)
      run.item.hint = true
      document.querySelector('#help').innerHTML = practiceSolution(run.item)
      document.querySelector('#answer').focus()
      break
    }
    case 'exit':
      clearTimeout(helpTimer)
      clearInterval(timer)
      run = null
      Navigation.goBack()
      break
    case 'report':
      if (state.history[arg]) report(state.history[arg])
      else progress()
      break
    case 'use-here':
      note('Switching…')
      Tabs.claim()
      break
    case 'reload':
      location.reload()
      break
    case 'export': {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(state)], { type: 'application/json' }),
      )
      a.download = 'quickstudy-' + Date.now() + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      break
    }
    case 'reset':
      if (
        confirm(
          'Permanently clear all sessions, lesson results and review dates in this browser?',
        )
      ) {
        state.history = []
        state.reviews = {}
        state.lessons = {}
        Navigation.reset()
        save()
        progress()
      }
  }
}
// Render only the open solution so long sprints don't start dozens of animations.
main.addEventListener(
  'toggle',
  (event) => {
    const row = event.target
    if (!row.matches('details[data-problem]')) return
    const p = solutionItem(
      state.history[row.dataset.session]?.items[row.dataset.problem],
    )
    row.querySelector('.solution-visual').innerHTML =
      row.open && p ? visual(p, Lessons.match(p)) : ''
  },
  true,
)
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]')
  if (!allowed(b?.dataset.go)) return
  if (b && ['replay', 'next-step'].includes(b.dataset.go)) {
    const box = b.closest('.motion')
    showPart(
      box,
      Number(box.dataset.part) + (b.dataset.go === 'next-step' ? 1 : 0),
    )
    if (run) document.querySelector('#answer').focus()
    else if (box.dataset.mode === 'guided')
      main.querySelector('#step-answer')?.focus()
    else
      box
        .querySelector('.primary,.replay:last-child')
        ?.focus({ preventScroll: true })
  } else if (b) Navigation.visit(b.dataset.go, b)
  else if (run && !e.target.closest('select'))
    document.querySelector('#answer').focus()
})
document.addEventListener('keydown', (e) => {
  if (e.repeat || Tabs.active === false) return
  if (
    e.key === 'ArrowRight' &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.shiftKey &&
    !e.metaKey &&
    (!e.target.matches('input,select') ||
      (['answer', 'step-answer'].includes(e.target.id) && !e.target.value))
  ) {
    const next = main.querySelector(
      '.blackboard [data-go=next-step], #help [data-go=next-step], #step-feedback [data-go=advance], .blackboard [data-go=guide]',
    )
    if (next) {
      e.preventDefault()
      next.click()
      return
    }
  }
  if (e.key === 'Escape') {
    if (run) act('exit')
    else Navigation.goBack()
  }
  if (e.key === 'Enter' && !run && e.target === document.body)
    main.querySelector('.primary')?.click()
  if (run && e.key === '?' && run.mode !== 'sprint') {
    e.preventDefault()
    act('hint')
  }
})
document.addEventListener('visibilitychange', () => {
  if (run && document.hidden) {
    run.interrupted = true
    clearTimeout(helpTimer)
  } else if (run && document.hasFocus()) armHelp()
})
window.addEventListener('blur', () => {
  clearTimeout(helpTimer)
  if (run) run.interrupted = true
})
window.addEventListener('focus', () => {
  if (run) {
    document.querySelector('#answer').focus()
    armHelp()
  } else if (Tabs.active && (sync() || shownDay !== day())) refresh()
})
// Find the same control after a redraw: by action, id or tag, then position.
function locate(el) {
  if (!el || el === main || !main.contains(el)) return null
  const sel = el.dataset.go
    ? `[data-go="${CSS.escape(el.dataset.go)}"]`
    : el.id
      ? '#' + CSS.escape(el.id)
      : el.tagName.toLowerCase()
  return { sel, n: [...main.querySelectorAll(sel)].indexOf(el) }
}
// Redraw a summary page in place, keeping scroll, open sections and focus.
function refresh() {
  const draw = { home, path: pathPage, progress }[currentPage]
  if (!draw) return
  const y = scrollY
  const open = [...main.querySelectorAll('details')].map((d) => d.open)
  const at = locate(document.activeElement)
  draw()
  main.querySelectorAll('details').forEach((d, i) => (d.open = !!open[i]))
  if (at) {
    const all = main.querySelectorAll(at.sel)
    ;(all[at.n] ?? all[0])?.focus({ preventScroll: true })
  }
  window.scrollTo(0, y)
}
let helpTimer
function practiceSolution(p) {
  if (recallOnly(p.family)) return recallAnimation(p)
  return visual(p, Lessons.match(p)) || `<p>${Lessons.explain(p)}</p>`
}
function autoHelpEnabled() {
  return run?.mode === 'practice' || run?.mode === 'mixed'
}
function delayControl() {
  return `<div class="auto-help">Practice help after <select aria-label="Auto-solve after inactivity" id="solve-delay">${[3, 6, 10, 15, 0].map((s) => `<option value="${s}" ${s === (state.delay ?? 6) ? 'selected' : ''}>${s ? s + ' seconds' : 'Off'}</option>`).join('')}</select></div>`
}
function armHelp() {
  clearTimeout(helpTimer)
  const seconds = state.delay ?? 6
  if (!autoHelpEnabled() || !seconds || run.item.hint || document.hidden) return
  const item = run.item
  helpTimer = setTimeout(() => {
    if (run?.item !== item || item.hint || document.hidden) return
    item.autoHint = true
    act('hint')
  }, seconds * 1000)
}
main.addEventListener('change', (e) => {
  if (e.target.id !== 'solve-delay') return
  state.delay = Number(e.target.value)
  if (run) armHelp()
  save()
})
observeMotion(main)
soundIcon()
status()
home()
Tabs.start({
  activate,
  deactivate,
  busy,
  refused: note,
})
