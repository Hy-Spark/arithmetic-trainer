// Only destinations enter browser history. The steps inside one lesson or
// practice set share a single entry, so Back always leaves the exercise.
const Navigation = (() => {
  const routes = new Set([
    'home',
    'path',
    'methods',
    'progress',
    'op',
    'lesson',
    'report',
    'learn',
    'practice',
    'methodset',
    'review',
    'drill',
    'mixed',
    'sprint',
  ])
  let session = performance.timeOrigin
  let index = 0
  const pages = [{ action: 'home' }]
  const current = () => pages[index]
  const marker = () => ({ session, index })
  history.scrollRestoration = 'manual'
  history.replaceState(marker(), '')

  function label(action) {
    const [go, id] = action.split(':')
    if (go === 'op') return names[id]
    if (go === 'lesson') return family(id).name
    return (
      {
        path: 'Learning path',
        methods: 'Methods',
        progress: 'Progress',
        report: 'Results',
        learn: 'Lesson',
        home: 'Training',
      }[go] || 'Training'
    )
  }
  function backButton() {
    const parent = pages[index - 1]
    return button('back', back + label(parent?.action ?? 'home'), 'link')
  }
  function remember(trigger) {
    Object.assign(current(), {
      scroll: scrollY,
      focus: trigger?.dataset.go,
      expanded: [...main.querySelectorAll('details')].map((el) => el.open),
    })
    if (currentPage === 'tutor' && study.results.length === 3)
      current().results = study
    else delete current().results
  }
  function visit(action, trigger) {
    const go = action.split(':')[0]
    if (!routes.has(go)) return act(action)
    if (
      current().action !== action &&
      !(go === 'learn' && currentPage === 'tutor')
    ) {
      remember(trigger)
      pages.splice(++index)
      history.pushState(marker(), '')
    }
    pages[index] = { action }
    act(action)
  }
  function goBack() {
    if (index) history.back()
    else home()
  }
  function reset(action = 'progress') {
    session++
    pages.splice(0, pages.length, { action })
    index = 0
    history.replaceState(marker(), '')
  }
  window.addEventListener('popstate', (event) => {
    clearTimeout(helpTimer)
    clearInterval(timer)
    run = null
    const position = event.state?.session === session ? event.state.index : 0
    index = pages[position] ? position : 0
    const entry = current()
    if (entry.results) {
      study = entry.results
      renderLessonResults()
    } else act(entry.action)
    main.querySelectorAll('details').forEach((el, i) => {
      if (entry.expanded) el.open = !!entry.expanded[i]
    })
    if (entry.focus)
      main
        .querySelector(`[data-go="${CSS.escape(entry.focus)}"]`)
        ?.focus({ preventScroll: true })
    window.scrollTo(0, entry.scroll ?? 0)
    // An expanded report diagram mounts after its details toggle.
    if (entry.expanded?.some(Boolean))
      requestAnimationFrame(() => {
        if (entry === current()) window.scrollTo(0, entry.scroll)
      })
  })
  return {
    visit,
    backButton,
    goBack,
    reset,
    finished: (n) => {
      pages[index] = { action: 'report:' + n }
    },
    parent: () => pages[index - 1]?.action.split(':')[0],
  }
})()
