// The saved record, quickstudy.1: format version, migrations and writes.
;(() => {
  const name = 'quickstudy.1'
  // steps[n] upgrades version n + 1. Data without a version is version 1.
  // Old releases rewrite the record without changing its version, so keep
  // each step safe to repeat.
  const steps = [
    // 1 → 2: subtraction sets stored the lesson's position, which changed.
    (data) => {
      for (const r of data.history) {
        if (r.focus !== 'subtract-bridge' || r.method == null || r.methodKey)
          continue
        if (r.method === 3) {
          r.method = 0
          r.methodKey = Course.levelKey(r.focus, 0)
        } else delete r.method
      }
    },
  ]
  const version = steps.length + 1
  const empty = () => ({ version, history: [], reviews: {}, sound: false })
  // Parsed data in this version's shape. Newer data is returned as stored,
  // and the caller must not write it back.
  function migrate(data) {
    if (!data || typeof data !== 'object') return { state: empty() }
    if (data.version > version) return { state: data, newer: true }
    data.history ||= []
    data.reviews ||= {}
    for (let v = data.version || 1; v < version; v++) steps[v - 1](data)
    data.version = version
    return { state: data }
  }
  // Stored text to { state, newer }. Throws on text that isn't JSON.
  const parse = (raw) => migrate(JSON.parse(raw))
  // Write the record. Returns the stored text, or throws.
  function save(storage, state) {
    const raw = JSON.stringify(state)
    storage.setItem(name, raw)
    return raw
  }
  const full = (e) => e?.name === 'QuotaExceededError' || e?.code === 22
  // Today's family for a recorded problem, for walkthroughs and new sets.
  // Records keep their original family, so evidence stays as it was.
  function current(item) {
    const family = item && MathKit.classify(item)
    return family && family !== item.family ? { ...item, family } : item
  }
  globalThis.Store = { name, version, migrate, parse, save, full, current }
})()
