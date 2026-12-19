// Only one tab saves progress. It holds a Web Lock for its lifetime. Other
// tabs wait in the lock's queue and take over when the active tab closes.
// Nothing is ever stolen, so a tab never loses the right to save mid-set.
// Browsers without Web Locks run every tab as active.
const Tabs = (() => {
  const name = 'quickstudy-active'
  // null until this tab knows whether it is active.
  let active = null
  let on
  function set(value) {
    active = value
    value ? on.activate() : on.deactivate()
  }
  const hold = () => {
    set(true)
    return new Promise(() => {})
  }
  function start(handlers) {
    on = handlers
    if (!navigator.locks) return set(true)
    navigator.locks.request(name, { ifAvailable: true }, (lock) => {
      if (lock) return hold()
      set(false)
      navigator.locks.request(name, hold)
    })
  }
  return {
    start,
    get active() {
      return active
    },
  }
})()
