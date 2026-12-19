// Only one tab saves progress. It holds a Web Lock for its lifetime, and the
// others queue for it, so closing the active tab hands over automatically.
// "Use here" asks the active tab to step aside, and steals the lock only after
// it has stopped writing and said so.
// Without Web Locks, tabs find each other over a BroadcastChannel instead.
const Tabs = (() => {
  const name = 'quickstudy-active'
  const locks = navigator.locks
  const channel = window.BroadcastChannel && new BroadcastChannel(name)
  const id = Math.random().toString(36).slice(2)
  // null until this tab knows whether it is active.
  let active = null
  let on, waiting, asking, probing
  let gen = 0
  let holder = 0
  const post = (msg) => channel?.postMessage({ ...msg, from: id })
  function set(value, stolen) {
    if (value === active) return
    active = value
    value ? on.activate() : on.deactivate(stolen)
  }
  // Hold the lock until another tab steals it or this one closes.
  function acquire(options) {
    const n = ++gen
    locks
      .request(name, options, (lock) => {
        if (!lock) {
          set(false)
          return queue()
        }
        holder = n
        set(true)
        return new Promise(() => {})
      })
      .catch(() => {
        if (holder !== n) return
        holder = 0
        set(false, true)
        queue()
      })
  }
  function queue() {
    waiting?.abort()
    waiting = new AbortController()
    acquire({ signal: waiting.signal })
  }
  // Fallback: an active tab answers within 300 ms.
  function probe() {
    post({ type: 'who' })
    probing = setTimeout(() => set(true), 300)
  }
  function take() {
    if (!locks) return set(true)
    waiting?.abort()
    acquire({ steal: true })
  }
  function answer(msg) {
    if (!asking) return
    clearTimeout(asking)
    asking = null
    if (msg.type === 'busy') on.refused(msg.reason)
    else take()
  }
  function receive({ data: msg }) {
    if (msg.to && msg.to !== id) return
    if (msg.type === 'ask' && active) {
      const reason = on.busy()
      if (reason) return post({ type: 'busy', to: msg.from, reason })
      // Stop writing before the other tab reads.
      set(false)
      post({ type: 'yield', to: msg.from })
    } else if (msg.type === 'yield' || msg.type === 'busy') answer(msg)
    else if (msg.type === 'who' && active) post({ type: 'here', to: msg.from })
    else if (msg.type === 'here' && probing) {
      clearTimeout(probing)
      probing = null
      set(false)
    } else if (msg.type === 'bye' && active === false && !locks)
      setTimeout(probe, Math.random() * 200)
  }
  function start(handlers) {
    on = handlers
    if (channel) channel.onmessage = receive
    if (locks) acquire({ ifAvailable: true })
    else if (channel) probe()
    else set(true)
    addEventListener('pagehide', () => {
      if (active && !locks) post({ type: 'bye' })
    })
  }
  // Ask the active tab to step aside. Never steal from a silent holder: it
  // could still be finishing a save. The queued request wins once it closes.
  async function silent() {
    asking = null
    if (!locks) return set(true)
    const held = (await locks.query()).held.some((l) => l.name === name)
    if (active) return
    if (held) on.refused('The other tab isn’t responding. Close it to continue here.')
    else queue()
  }
  function claim() {
    if (asking || active) return
    post({ type: 'ask' })
    asking = setTimeout(silent, 1500)
  }
  return {
    start,
    claim,
    get active() {
      return active
    },
  }
})()
