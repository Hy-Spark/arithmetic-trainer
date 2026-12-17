// Place-value columns for sums, differences and single-digit multipliers.
// render() returns static markup whose
// motion is pure CSS (columns.css), so inserting fresh markup replays it and reduced
// motion shows the finished written working. No script, ids, styles or network in the output.
;(() => {
  const W = 52 // column width in SVG units
  const PAD = 10
  const BIG = 40 // operand and answer digits
  const SMALL = 20 // carries and regrouping notes
  const STEP = 23 // vertical gap between note levels
  const HALF = 0.3 * SMALL // centre of one small digit inside a two-digit note
  const PLACES = [
    ['one', 'ones'],
    ['ten', 'tens'],
    ['hundred', 'hundreds'],
    ['thousand', 'thousands'],
    ['ten thousand', 'ten thousands'],
    ['hundred thousand', 'hundred thousands'],
  ]
  const MAX = 10 ** PLACES.length
  // Seconds at speed 1.
  const T = { lead: 0.5, focus: 0.3, fly: 0.7, stagger: 0.08, pop: 0.4, carryWait: 0.45, carry: 0.85, hold: 0.5, gap: 0.2, hop: 0.75, hopWait: 0.4, end: 0.6 }
  // Every animation writes all the custom properties it reads, because custom properties inherit.
  const KINDS = {
    on: { s0: 0.55, e: 'cubic-bezier(.34,1.45,.64,1)' },
    off: { s1: 0.6, e: 'cubic-bezier(.5,0,.75,0)' },
    fade: { e: 'ease-out' },
    x: { dx: 0, e: 'cubic-bezier(.45,0,.2,1)' },
    y: { dy: 0, e: 'cubic-bezier(.45,0,.2,1)' },
    grow: { s: 1, e: 'cubic-bezier(.45,0,.2,1)' },
    bowx: { b: 0 },
    bowy: { b: 0 },
  }
  const UNITS = { dx: 'px', dy: 'px', b: 'px' }

  const digits = (n) => [...String(n)].reverse().map(Number)
  const place = (c, count = 2) => PLACES[c][count === 1 ? 0 : 1]
  const title = (s) => s[0].toUpperCase() + s.slice(1)
  const n2 = (v) => Math.round(v * 100) / 100
  const mid = (y, size) => y - 0.35 * size // visual centre of a digit drawn on baseline y
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)

  function normalize(p) {
    if (!p || typeof p !== 'object') throw new TypeError('Columns needs a problem object')
    const op = p.op === '-' ? '−' : p.op
    if (op !== '+' && op !== '−' && !(op === '×' && p.family === 'multiply-place' && p.a < 10 && p.b > 12 && p.b < 100)) return null
    const { a, b } = p
    if (![a, b].every((v) => Number.isSafeInteger(v) && v >= 0 && v < MAX))
      throw new RangeError(`Columns supports whole numbers below ${MAX}`)
    const answer = op === '+' ? a + b : op === '×' ? a * b : a - b
    if (answer < 0 || answer >= MAX) throw new RangeError(`${a} ${op} ${b} is outside the supported range`)
    if (p.answer !== undefined && p.answer !== answer)
      throw new RangeError(`${a} ${op} ${b} is ${answer}, not ${p.answer}`)
    return { a, b, op, answer, family: p.family }
  }

  function simulate(p, options = {}) {
    const q = normalize(p)
    if (!q) return null
    const speed = options.speed ?? 1
    if (!(speed > 0 && Number.isFinite(speed))) throw new RangeError('speed must be a positive number')
    const { a, b, op, answer } = q
    const multiply = op === '×'
    const A = digits(multiply ? b : a)
    const B = digits(multiply ? a : b)
    const R = digits(answer)
    const ncol = Math.max(A.length, B.length, R.length)

    // Layout depends on how many note levels the working needs, so markup is built lazily.
    const lay = { L: 0 }
    const X = (c) => PAD + W + (ncol - 1 - c) * W + W / 2
    const slotY = (k) => 18 + (lay.L - k + 1) * STEP
    const aY = () => 18 + lay.L * STEP + 46
    const bY = () => aY() + 50
    const lineY = () => bY() + 14
    const ansY = () => lineY() + 50
    const width = 2 * PAD + (ncol + 1) * W
    const layers = { bg: [], ink: [], fx: [] }
    const put = (layer, fn) => layers[layer].push(fn)
    const captions = []
    const record = { answer: [], carries: [], notes: Array.from({ length: ncol }, () => []), strikes: [] }

    const sec = (v) => `${Math.round((Math.max(v, 0) / speed) * 1000) / 1000}s`
    const style = (a) => {
      const vars = { ...KINDS[a.k], ...a }
      const out = [`--t:${sec(a.t)}`, `--d:${sec(a.d)}`]
      for (const [key, value] of Object.entries(vars))
        if (!['k', 't', 'd'].includes(key)) out.push(`--${key}:${typeof value === 'number' ? n2(value) + (UNITS[key] ?? '') : value}`)
      return out.join(';')
    }
    // Anims run outermost first. Translations go outside scales so scaling keeps a stable centre.
    const wrap = (inner, anims, cls) => {
      const body = anims.reduceRight((acc, a) => `<g class="qc-${a.k}" style="${style(a)}">${acc}</g>`, inner)
      return cls ? `<g class="${cls}">${body}</g>` : body
    }
    const text = (x, y, s, size, cls) =>
      `<text x="${n2(x)}" y="${n2(y)}" font-size="${size}" class="${cls}">${s}</text>`

    const at = (col, level, s) => ({ col, level, text: s, size: level ? SMALL : BIG, x: () => X(col), y: () => (level ? slotY(level) : aY()) })
    const below = (col) => ({ col, text: String(B[col]), size: BIG, x: () => X(col), y: bY })

    // Copy a value from its place into this column's answer cell.
    function fly(src, col, t0) {
      put('fx', () => {
        const dx = src.x() - X(col)
        const dy = mid(src.y(), src.size) - mid(ansY(), BIG)
        return wrap(text(X(col), ansY(), src.text, BIG, 'qc-copy'), [
          { k: 'x', t: t0, d: T.fly, dx },
          { k: 'y', t: t0, d: T.fly, dy },
          { k: 'grow', t: t0, d: T.fly, s: src.size / BIG },
          { k: 'on', t: t0 - 0.12, d: 0.12, s0: 1, e: 'linear' },
          { k: 'off', t: t0 + T.fly - 0.06, d: 0.24 },
        ], 'qc-tmp')
      })
    }
    function pop(col, digit, t0) {
      record.answer.push({ col, digit })
      put('ink', () => wrap(text(X(col), ansY(), digit, BIG, 'qc-ans'), [{ k: 'on', t: t0, d: T.pop }]))
    }
    function note(e, t0) {
      record.notes[e.col].push({ level: e.level, text: e.text })
      put('ink', () => wrap(text(e.x(), e.y(), e.text, SMALL, 'qc-new'), [{ k: 'on', t: t0, d: T.pop }]))
    }
    function strike(e, t0) {
      record.strikes.push({ col: e.col, level: e.level, text: e.text })
      put('ink', () => {
        const w = (e.text.length * 0.6 * e.size) / 2 + 0.16 * e.size
        const h = 0.42 * e.size
        const cx = e.x()
        const cy = mid(e.y(), e.size)
        return `<path class="qc-strike" pathLength="1" stroke-width="${e.level ? 1.6 : 2.4}" style="--t:${sec(t0)};--d:${sec(0.3)}" d="M${n2(cx - w)} ${n2(cy + h)}L${n2(cx + w)} ${n2(cy - h)}"/>`
      })
    }
    function cellRect(lo, hi, cls, anims, tmp) {
      put('bg', () => {
        const x = X(hi) - W / 2 + 4
        const y = ansY() - BIG * 0.9
        const rect = `<rect class="${cls}" x="${n2(x)}" y="${n2(y)}" width="${n2(X(lo) - X(hi) + W - 8)}" height="${n2(BIG * 1.14)}" rx="12"/>`
        return wrap(rect, anims, tmp ? 'qc-tmp' : '')
      })
    }
    const pill = (lo, hi, t0, t1) =>
      cellRect(lo, hi, 'qc-pill', [{ k: 'fade', t: t0, d: 0.25 }, { k: 'off', t: t1, d: 0.3, s1: 1, e: 'ease-in' }], true)
    function focus(col, t0, t1) {
      put('bg', () => {
        const top = lay.L ? slotY(lay.L) - SMALL - 5 : aY() - BIG - 4
        const rect = `<rect class="qc-focus" x="${n2(X(col) - W / 2 + 3)}" y="${n2(top)}" width="${W - 6}" height="${n2(ansY() + 12 - top)}" rx="12"/>`
        return wrap(rect, [{ k: 'fade', t: t0, d: 0.25 }, { k: 'off', t: t1, d: 0.3, s1: 1, e: 'ease-in' }], 'qc-tmp')
      })
    }
    const caption = (col, parts) => captions.push({ col, parts })

    put('ink', () => {
      const cx = PAD + W * 0.55
      const cy = mid(bY(), BIG)
      if (multiply) return `<path class="qc-op" d="M${cx - 7} ${cy - 7}l14 14m0 -14l-14 14"/>`
      const v = op === '+' ? `M${n2(cx)} ${n2(cy - 9)}V${n2(cy + 9)}` : ''
      return `<path class="qc-op" d="M${n2(cx - 9)} ${n2(cy)}H${n2(cx + 9)}${v}"/>`
    })
    put('ink', () => `<line class="qc-rule" x1="${PAD + 4}" x2="${width - PAD}" y1="${lineY()}" y2="${lineY()}"/>`)
    if (ncol > 1) for (let c = 0; c < ncol; c++) put('ink', () => text(X(c), 12, place(c), 10, 'qc-label'))
    A.forEach((d, c) => put('ink', () => text(X(c), aY(), d, BIG, 'qc-digit')))
    B.forEach((d, c) => put('ink', () => text(X(c), bY(), d, BIG, 'qc-digit')))

    let t = T.lead
    if (op === '+' || multiply) {
      const last = Math.max(A.length, B.length) - 1
      let carry = null
      for (let c = 0; c <= last; c++) {
        const terms = []
        const sources = []
        if (multiply) {
          terms.push(a * A[c])
          sources.push(below(0), at(c, 0, String(A[c])))
        } else {
          if (A[c] !== undefined) terms.push(A[c]), sources.push(at(c, 0, String(A[c])))
          if (B[c] !== undefined) terms.push(B[c]), sources.push(below(c))
        }
        if (carry) terms.push(Number(carry.text)), sources.push(carry)
        const sum = terms.reduce((x, y) => x + y, 0)
        const tf = t + T.focus
        sources.forEach((s, i) => fly(s, c, tf + i * T.stagger))
        const tm = tf + T.fly + T.stagger * (sources.length - 1)
        pop(c, sum % 10, tm)
        let words = multiply
          ? `${a} × ${A[c]}${carry ? ' + ' + carry.text : ''} = ${sum}.`
          : terms.length === 1 ? `bring down ${sum}.` : `${terms.join(' + ')} = ${sum}.`
        const higher = Math.floor(sum / 10)
        let tEnd = tm + T.pop + T.hold
        let pillEnd = tEnd - 0.25
        carry = null
        if (sum >= 10 && c === last) {
          pop(c + 1, higher, tm)
          words += ` That makes ${higher} ${place(c + 1, higher)} and ${sum % 10} ${place(c, sum % 10)}.`
        } else if (sum >= 10) {
          const tc = tm + T.carryWait
          carry = carryUp(c + 1, tm, tc, String(higher))
          words += multiply
            ? ` Keep ${sum % 10} and carry ${higher}.`
            : ` Keep ${sum % 10} ${place(c, sum % 10)} and move ${higher} ${place(c + 1, higher)} to the ${place(c + 1)}.`
          pillEnd = tc
          tEnd = tc + T.carry + 0.3
        }
        pill(c, sum >= 10 ? c + 1 : c, tm - 0.05, pillEnd)
        focus(c, t, tEnd)
        caption(c, [{ text: words, t }])
        t = tEnd + T.gap
      }
    } else {
      const cur = A.slice()
      const stack = A.map((d, c) => [at(c, 0, String(d))])
      const push = (c, s) => {
        const e = at(c, stack[c].length, s)
        stack[c].push(e)
        lay.L = Math.max(lay.L, e.level)
        return e
      }
      for (let c = 0; c < A.length; c++) {
        const bottom = B[c]
        const leading = c >= R.length
        if (leading && bottom === undefined) continue // nothing left in this place
        const parts = []
        let tt = t + T.focus
        if (bottom !== undefined && cur[c] < bottom) {
          const before = cur[c]
          let j = c + 1
          while (cur[j] === 0) j++
          const trades = []
          for (let k = j; k > c; k--) trades.push(`1 ${place(k, 1)} for 10 ${place(k - 1)}`)
          parts.push({
            t,
            text: j === c + 1
              ? `${before} is less than ${bottom}, so trade ${trades[0]}.`
              : `${before} is less than ${bottom}, and there are no ${place(c + 1)}. Trade ${trades.join(', then ')}.`,
          })
          let src = stack[j].at(-1)
          strike(src, tt)
          cur[j] -= 1
          note(push(j, String(cur[j])), tt + 0.15)
          let td = tt + 0.25
          for (let k = j; k > c; k--) {
            const m = k - 1
            const ta = td + T.hop
            const old = stack[m].at(-1)
            if (m === c) {
              const e = push(c, `1${cur[c]}`)
              chip(src, e, td)
              rise(old, e, td + 0.2)
              strike(old, td + 0.4)
              note(e, ta - 0.05)
              cur[c] += 10
              tt = ta + 0.35
            } else {
              const e = push(m, '9')
              chip(src, e, td)
              strike(old, ta - 0.1)
              flash(e, '10', ta - 0.05, ta + T.hopWait)
              note(e, ta + T.hopWait)
              cur[m] = 9
              src = { ...e, text: '10' }
              td = ta + T.hopWait
            }
          }
        }
        const sources = [stack[c].at(-1)]
        if (bottom !== undefined) sources.push(below(c))
        sources.forEach((s, i) => fly(s, c, tt + i * T.stagger))
        const tm = tt + T.fly + T.stagger * (sources.length - 1)
        const diff = cur[c] - (bottom ?? 0)
        if (!leading) pop(c, diff, tm), pill(c, c, tm - 0.05, tm + T.pop + T.hold - 0.25)
        parts.push({
          t: parts.length ? tt : t,
          text: (bottom === undefined ? `bring down ${cur[c]}.` : `${cur[c]} − ${bottom} = ${diff}.`) +
            (leading ? ` No ${place(c)} are left.` : ''),
        })
        const tEnd = tm + T.pop + T.hold
        focus(c, t, tEnd)
        caption(c, parts)
        t = tEnd + T.gap
      }
    }
    const finish = t
    cellRect(0, R.length - 1, 'qc-result', [{ k: 'fade', t: finish, d: 0.45 }])
    const total = finish + T.end

    function carryUp(col, tm, tc, digit) {
      lay.L = Math.max(lay.L, 1)
      record.carries.push(col)
      record.notes[col].push({ level: 1, text: digit })
      put('fx', () =>
        wrap(text(X(col), slotY(1), digit, SMALL, 'qc-new'), [
          { k: 'bowx', t: tc, d: T.carry, b: -W * 0.4 },
          { k: 'y', t: tc, d: T.carry, dy: mid(ansY(), BIG) - mid(slotY(1), SMALL), e: 'cubic-bezier(.55,0,.25,1)' },
          { k: 'grow', t: tc, d: T.carry, s: BIG / SMALL },
          { k: 'on', t: tm, d: T.pop },
        ]))
      return { col, text: digit, size: SMALL, x: () => X(col), y: () => slotY(1) }
    }
    // One unit of the next place travels across to land as the 1 of a two-digit note.
    function chip(src, dest, td) {
      put('fx', () => {
        const x1 = dest.x() - HALF
        const y1 = dest.y()
        const d = T.hop - 0.1
        return wrap(text(x1, y1, '1', SMALL, 'qc-new'), [
          { k: 'x', t: td + 0.1, d, dx: src.x() - x1 },
          { k: 'bowy', t: td + 0.1, d, b: -16 },
          { k: 'y', t: td + 0.1, d, dy: mid(src.y(), src.size) - mid(y1, SMALL) },
          { k: 'on', t: td, d: 0.25, s0: 0.4 },
          { k: 'off', t: td + T.hop - 0.05, d: 0.1, s1: 1, e: 'linear' },
        ], 'qc-tmp')
      })
    }
    // The old digit rises to sit beside the arriving 1.
    function rise(old, dest, t0) {
      put('fx', () => {
        const x1 = dest.x() + HALF
        const y1 = dest.y()
        const d = T.hop - 0.25
        return wrap(text(x1, y1, old.text, SMALL, 'qc-new'), [
          { k: 'x', t: t0, d, dx: old.x() - x1 },
          { k: 'y', t: t0, d, dy: mid(old.y(), old.size) - mid(y1, SMALL) },
          { k: 'grow', t: t0, d, s: old.size / SMALL },
          { k: 'on', t: t0 - 0.1, d: 0.1, s0: 1, e: 'linear' },
          { k: 'off', t: t0 + d + 0.15, d: 0.1, s1: 1, e: 'linear' },
        ], 'qc-tmp')
      })
    }
    function flash(e, s, t0, t1) {
      put('fx', () =>
        wrap(text(e.x(), e.y(), s, SMALL, 'qc-new'), [
          { k: 'on', t: t0, d: 0.1, s0: 1, e: 'linear' },
          { k: 'off', t: t1, d: 0.25, s1: 0.7 },
        ], 'qc-tmp'))
    }

    captions.push({ final: true, parts: [{ text: `${a} ${op} ${b} = ${answer}`, t: finish }] })
    for (let i = 0; i + 1 < captions.length; i++) captions[i].past = captions[i + 1].parts[0].t

    return { q, total, ncol, lay, width, layers, captions, record, sec, ansY }
  }

  function plan(p, options) {
    const s = simulate(p, options)
    if (!s) return null
    const speed = options?.speed ?? 1
    return {
      ...s.q,
      columns: s.ncol,
      levels: s.lay.L,
      duration: Math.round((s.total / speed) * 1000),
      answerDigits: s.record.answer.slice().sort((x, y) => y.col - x.col).map((d) => d.digit).join(''),
      carries: s.record.carries,
      notes: s.record.notes,
      strikes: s.record.strikes,
      steps: s.captions.map((c) => (c.final ? '' : `${title(place(c.col))}: `) + c.parts.map((part) => part.text).join(' ')),
    }
  }

  function render(p, options) {
    const s = simulate(p, options)
    if (!s) return ''
    const { a, b, op, answer, family } = s.q
    const height = s.ansY() + 14
    const draw = (layer) => s.layers[layer].map((fn) => fn()).join('')
    const items = s.captions
      .map((c) => {
        const cls = [c.final ? 'qc-final' : '', c.past !== undefined ? 'qc-was' : ''].filter(Boolean).join(' ')
        const vars = `--t:${s.sec(c.parts[0].t)}` + (c.past !== undefined ? `;--t2:${s.sec(c.past)}` : '')
        const lead = c.final ? '' : `<b>${title(place(c.col))}:</b> `
        const body = c.parts
          .map((part, i) => (i ? ` <span class="qc-part" style="--t:${s.sec(part.t)}">${part.text}</span>` : part.text))
          .join('')
        return `<li${cls ? ` class="${cls}"` : ''} style="${vars}">${lead}${body}</li>`
      })
      .join('')
    const ms = Math.round((s.total / (options?.speed ?? 1)) * 1000)
    return `<figure class="qc" data-duration="${ms}"${family ? ` data-family="${esc(family)}"` : ''}>` +
      `<svg class="qc-svg" viewBox="0 0 ${s.width} ${n2(height)}" width="${s.width}" height="${n2(height)}" style="max-width:${Math.round(s.width * 1.3)}px" aria-hidden="true" focusable="false">` +
      `<g class="qc-bg">${draw('bg')}</g><g class="qc-ink">${draw('ink')}</g><g class="qc-fx">${draw('fx')}</g></svg>` +
      `<figcaption><span class="qc-sr">Column working for ${a} ${op} ${b}.</span><ol class="qc-steps">${items}</ol></figcaption></figure>`
  }

  const supports = (p) => {
    try {
      return normalize(p) !== null
    } catch {
      return false
    }
  }

  globalThis.Columns = { render, plan, supports }
})()
