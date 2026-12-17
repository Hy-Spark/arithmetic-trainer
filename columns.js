// Place-value columns for sums, differences and single-digit multipliers.
// render() returns static markup whose motion is pure CSS (columns.css), so inserting
// fresh markup replays it and reduced motion shows the finished written working.
// No script, ids, styles or network in the output.
//
// Digits never travel over other digits. Operands are spotlit where they stand, totals
// are written straight into the answer row, and the only moving digits are a carry or a
// traded unit, which step into the gap between columns and travel there or along an
// empty note row.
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
  // Seconds at speed 1. Each phase gets its own pause so it can be read before the next begins.
  const T = {
    lead: 0.6, // before the first column
    spot: 0.3, // the column highlight settles before its digits are spotlit
    read: 0.85, // operands spotlit before their total appears
    pop: 0.4,
    show: 1.05, // the whole total, such as 17, before it splits
    lift: 0.45, // the carried digit steps into the gap beside its column
    climb: 0.75, // ...rises up that gap
    slide: 0.45, // ...and moves across into its slot
    settle: 0.5,
    hold: 0.65, // a finished column before the next one starts
    gap: 0.3,
    strike: 0.35,
    write: 0.45, // a new note before the traded unit leaves
    appear: 0.3, // a traded unit appears beside its lender
    side: 0.25, // ...steps into the gap
    rise: 0.3, // ...rises to the free note row
    across: 0.35, // ...and moves into its new place
    zero: 0.9, // a zero place shows its 10 before it is rewritten as 9
    end: 0.8,
  }
  // Every animation writes all the custom properties it reads, because custom properties inherit.
  const KINDS = {
    on: { s0: 0.55, e: 'cubic-bezier(.34,1.45,.64,1)' },
    off: { s1: 1, e: 'ease-in' },
    fade: { e: 'ease-out' },
    x: { dx: 0, e: 'cubic-bezier(.45,0,.2,1)' },
    y: { dy: 0, e: 'cubic-bezier(.45,0,.2,1)' },
    grow: { s: 1, e: 'cubic-bezier(.45,0,.2,1)' },
  }
  const UNITS = { dx: 'px', dy: 'px' }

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
    const gapX = (c) => X(c) + W / 2 // the empty gap between column c and the place to its right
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

    // A soft highlight behind a digit that stays where it is.
    function spot(e, t0, t1) {
      put('bg', () => {
        const w = e.text.length * 0.6 * e.size + (e.level ? 10 : 16)
        const h = 0.8 * e.size + 8
        const cy = mid(e.y(), e.size)
        const rect = `<rect class="qc-spot" x="${n2(e.x() - w / 2)}" y="${n2(cy - h / 2)}" width="${n2(w)}" height="${n2(h)}" rx="${e.level ? 6 : 10}"/>`
        return wrap(rect, [{ k: 'fade', t: t0, d: 0.3 }, { k: 'off', t: t1, d: 0.3 }], 'qc-tmp')
      })
    }
    function pop(col, digit, t0) {
      record.answer.push({ col, digit })
      put('ink', () => wrap(text(X(col), ansY(), digit, BIG, 'qc-ans'), [{ k: 'on', t: t0, d: T.pop }]))
    }
    // A leading place that works out to 0 shows a muted 0 for its step. It clears as the answer
    // is read, because a leading zero isn't written.
    function ghost(col, t0) {
      put('ink', () => wrap(text(X(col), ansY(), 0, BIG, 'qc-ans qc-ghost'), [{ k: 'on', t: t0, d: T.pop }, { k: 'off', t: finish, d: 0.3 }], 'qc-tmp'))
    }
    function note(e, t0) {
      record.notes[e.col].push({ level: e.level, text: e.text })
      put('ink', () => wrap(text(e.x(), e.y(), e.text, SMALL, 'qc-new'), [{ k: 'on', t: t0, d: T.pop }]))
    }
    // The right-hand digit of a two-digit note, written beside a unit that has just arrived.
    function half(e, s, t0, t1) {
      const anims = [{ k: 'on', t: t0, d: T.pop }]
      if (t1 !== undefined) anims.push({ k: 'off', t: t1, d: 0.3 })
      put('ink', () => wrap(text(e.x() + HALF, e.y(), s, SMALL, 'qc-new'), anims, t1 === undefined ? '' : 'qc-tmp'))
    }
    function strike(e, t0) {
      record.strikes.push({ col: e.col, level: e.level, text: e.text })
      put('ink', () => {
        const w = (e.text.length * 0.6 * e.size) / 2 + 0.16 * e.size
        const h = 0.42 * e.size
        const cx = e.x()
        const cy = mid(e.y(), e.size)
        return `<path class="qc-strike" pathLength="1" stroke-width="${e.level ? 1.6 : 2.4}" style="--t:${sec(t0)};--d:${sec(T.strike)}" d="M${n2(cx - w)} ${n2(cy + h)}L${n2(cx + w)} ${n2(cy - h)}"/>`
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
    const pill = (lo, hi, t0, t1) => cellRect(lo, hi, 'qc-pill', [{ k: 'fade', t: t0, d: 0.25 }, { k: 'off', t: t1, d: 0.3 }], true)
    function focus(col, t0, t1) {
      put('bg', () => {
        const top = lay.L ? slotY(lay.L) - SMALL - 5 : aY() - BIG - 4
        const rect = `<rect class="qc-focus" x="${n2(X(col) - W / 2 + 3)}" y="${n2(top)}" width="${W - 6}" height="${n2(ansY() + 12 - top)}" rx="12"/>`
        return wrap(rect, [{ k: 'fade', t: t0, d: 0.25 }, { k: 'off', t: t1, d: 0.3 }], 'qc-tmp')
      })
    }
    const caption = (col, parts) => captions.push({ col, parts })
    const starts = [] // when each column's working begins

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
        starts.push(t)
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
        const higher = Math.floor(sum / 10)
        const ts = t + T.spot
        const tm = ts + T.read // the whole total appears
        const parts = [{
          t,
          text: multiply
            ? `${a} × ${A[c]}${carry ? ' + ' + carry.text : ''} = ${sum}.`
            : terms.length === 1 ? `bring down ${sum}.` : `${terms.join(' + ')} = ${sum}.`,
        }]
        pop(c, sum % 10, tm)
        let tEnd = tm + T.pop + T.hold
        let spotEnd = tEnd - 0.3
        carry = null
        if (sum >= 10 && c === last) {
          pop(c + 1, higher, tm)
          parts[0].text += ` That makes ${higher} ${place(c + 1, higher)} and ${sum % 10} ${place(c, sum % 10)}.`
          pill(c, c + 1, tm - 0.05, spotEnd)
        } else if (sum >= 10) {
          // Show the whole total across both answer cells, then send its tens digit up to be carried.
          const split = tm + T.pop + T.show
          carry = carryUp(c + 1, tm, split + 0.15, String(higher))
          parts.push({
            t: split,
            text: multiply
              ? `Keep ${sum % 10} and carry ${higher}.`
              : `Keep ${sum % 10} ${place(c, sum % 10)} and move ${higher} ${place(c + 1, higher)} to the ${place(c + 1)}.`,
          })
          pill(c, c + 1, tm - 0.05, split)
          tEnd = split + 0.15 + T.lift + T.climb + T.slide + T.settle
          pill(c, c, split, tEnd - 0.3)
          spotEnd = split
        } else {
          pill(c, c, tm - 0.05, spotEnd)
        }
        sources.forEach((s) => spot(s, ts, spotEnd))
        focus(c, t, tEnd)
        caption(c, parts)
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
        starts.push(t)
        const parts = []
        const ts = t + T.spot
        let tt = ts // operands of the subtraction itself are spotlit from here
        const late = [] // spotlights that last until the column ends
        if (bottom !== undefined) late.push([below(c), ts])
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
          const first = stack[c].at(-1)
          const tb = ts + T.read
          let lender = stack[j].at(-1)
          strike(lender, tb)
          cur[j] -= 1
          lender = push(j, String(cur[j]))
          note(lender, tb + T.strike)
          let th = tb + T.strike + T.write
          for (let k = j; k > c; k--) {
            const m = k - 1
            const old = stack[m].at(-1)
            const e = push(m, m === c ? `1${cur[c]}` : '9')
            const ta = chip(lender, e, th, m !== c)
            if (m === c) {
              record.notes[c].push({ level: e.level, text: e.text })
              half(e, String(cur[c]), ta)
              strike(old, ta + 0.1)
              spot(first, ts, ta + 0.1)
              cur[c] += 10
              tt = ta + T.pop + T.write
              late.push([e, tt])
            } else {
              // A zero place holds the 10 it was given, then is rewritten as 9 after lending 1.
              const tz = ta + T.pop + T.zero
              half(e, '0', ta, tz)
              strike(old, ta + 0.1)
              note(e, tz + 0.35)
              cur[m] = 9
              lender = e
              th = tz + 0.35 + T.write
            }
          }
        } else {
          late.push([stack[c].at(-1), ts])
        }
        const tm = tt + T.read
        const diff = cur[c] - (bottom ?? 0)
        const tEnd = tm + T.pop + T.hold
        if (!leading) pop(c, diff, tm), pill(c, c, tm - 0.05, tEnd - 0.3)
        else if (bottom !== undefined && diff === 0) ghost(c, tm)
        late.forEach(([e, t0]) => spot(e, t0, tEnd - 0.3))
        parts.push({
          t: parts.length ? tt : t,
          text: (bottom === undefined ? `bring down ${cur[c]}.` : `${cur[c]} − ${bottom} = ${diff}.`) +
            (leading ? ` No ${place(c)} are left.` : ''),
        })
        focus(c, t, tEnd)
        caption(c, parts)
        t = tEnd + T.gap
      }
    }
    const finish = t
    cellRect(0, R.length - 1, 'qc-result', [{ k: 'fade', t: finish, d: 0.45 }])
    const total = finish + T.end
    // One step per column, ending as the next column begins once its focus has faded, then
    // a last step that reads the digits together. No animation runs across a mark.
    const marks = [...starts.slice(1), finish, total].map((v) => Math.round((v / speed) * 1000))

    // The tens digit of a column total is written in the next answer cell, so the whole total
    // reads at once. It then steps right into the empty gap between the two columns, rises up
    // that gap past the operands and moves left into the carry slot above its own column.
    function carryUp(col, tm, t0, digit) {
      lay.L = Math.max(lay.L, 1)
      record.carries.push(col)
      record.notes[col].push({ level: 1, text: digit })
      const side = gapX(col) - X(col)
      put('fx', () =>
        wrap(text(X(col), slotY(1), digit, SMALL, 'qc-new'), [
          { k: 'x', t: t0 + T.lift + T.climb, d: T.slide, dx: side },
          { k: 'y', t: t0 + T.lift, d: T.climb, dy: mid(ansY(), BIG) - mid(slotY(1), SMALL) },
          { k: 'x', t: t0, d: T.lift, dx: -side },
          { k: 'grow', t: t0, d: T.lift, s: BIG / SMALL },
          { k: 'on', t: tm, d: T.pop },
        ]))
      return { col, level: 1, text: digit, size: SMALL, x: () => X(col), y: () => slotY(1) }
    }
    // One unit of the lender appears beside its new note, steps into the gap, rises to the
    // destination's free note row if needed and moves across to become the 1 of a two-digit note.
    // Returns the arrival time.
    function chip(src, dest, t0, tmp) {
      const t1 = t0 + T.appear
      put('fx', () => {
        const x1 = dest.x() - HALF
        const y1 = dest.y()
        const sx = src.x() + 0.8 * SMALL
        const gx = gapX(src.col)
        const dy = src.y() - y1
        const anims = dy
          ? [
              { k: 'x', t: t1 + T.side + T.rise, d: T.across, dx: gx - x1 },
              { k: 'y', t: t1 + T.side, d: T.rise, dy },
              { k: 'x', t: t1, d: T.side, dx: sx - gx },
            ]
          : [{ k: 'x', t: t1, d: T.side + T.rise + T.across, dx: sx - x1 }]
        anims.push({ k: 'on', t: t0, d: T.appear, s0: 0.4 })
        if (tmp) anims.push({ k: 'off', t: t1 + T.side + T.rise + T.across + T.pop + T.zero, d: 0.3 })
        return wrap(text(x1, y1, '1', SMALL, 'qc-new'), anims, tmp ? 'qc-tmp' : '')
      })
      return t1 + T.side + T.rise + T.across
    }

    captions.push({ final: true, parts: [{ text: `${a} ${op} ${b} = ${answer}`, t: finish }] })
    for (let i = 0; i + 1 < captions.length; i++) captions[i].past = captions[i + 1].parts[0].t

    return { q, total, ncol, lay, width, layers, captions, record, sec, ansY, marks }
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
      marks: s.marks,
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
    return `<figure class="qc" data-duration="${ms}" data-step-ends="${s.marks}"${family ? ` data-family="${esc(family)}"` : ''}>` +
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
