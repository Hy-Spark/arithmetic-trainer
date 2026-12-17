// Worked division visuals for the routes in products.js. render() returns static markup whose
// motion is pure CSS (division.css). Base styles are the finished diagram, animations only
// supply the earlier frames, and transient copies (.qd-tmp) are invisible without animation,
// so reduced motion shows the completed working. No script, ids, styles or network.
;(() => {
  const SIZE = 36 // digit size in place-value rows
  const PW = 30 // place column width
  const G = 64 // left gutter for operation badges
  const RH = 56 // row pitch
  const TOP = 46 // first baseline
  const KINDS = {
    on: { s0: 0.55, e: 'cubic-bezier(.34,1.45,.64,1)' },
    off: { s1: 0.6, e: 'cubic-bezier(.5,0,.75,0)' },
    fade: { e: 'ease-out' },
    x: { dx: 0, e: 'cubic-bezier(.45,0,.2,1)' },
    y: { dy: 0, e: 'cubic-bezier(.45,0,.2,1)' },
    sx: { s: 0, e: 'cubic-bezier(.3,0,.2,1)' },
    dim: { e: 'ease' },
  }
  const UNITS = { dx: 'px', dy: 'px' }
  const ROUTES = {
    shift: 'Divide by 10',
    'double-first': 'Double, then divide by 10',
    'tens-first': 'Divide by 10, then double',
    tens: 'Divide a whole number of tens',
    chunks: 'Find the tens, then the ones',
  }

  const n2 = (v) => Math.round(v * 100) / 100
  const digits = (n) => [...String(n)].reverse().map(Number)
  const mid = (y, size) => y - 0.35 * size // visual centre of text on baseline y
  const tensPart = (n) => n - (n % 10)
  const txt = (x, y, s, size, cls) =>
    `<text x="${n2(x)}" y="${n2(y)}" font-size="${n2(size)}" class="${cls}">${s}</text>`

  function normalize(p) {
    if (!p || typeof p !== 'object') throw new TypeError('DivisionMotion needs a problem object')
    const op = p.op === '/' ? '÷' : p.op
    if (op !== '÷') return null
    const { a, b } = p
    if (![a, b].every((v) => Number.isSafeInteger(v) && v > 0))
      throw new RangeError('DivisionMotion supports positive whole numbers')
    if (a % b) throw new RangeError(`${a} ÷ ${b} does not divide exactly`)
    const answer = a / b
    if (p.answer !== undefined && p.answer !== answer) throw new RangeError(`${a} ÷ ${b} is ${answer}, not ${p.answer}`)
    // Times-table quotients stay as recall, and the routes are built for the practice range.
    if (p.family === 'divide-facts' || b < 2 || b > 12 || answer <= 12 || answer > 100) return null
    return { a, b, answer, family: p.family }
  }

  const routeOf = ({ a, b, answer }) =>
    b === 10 ? 'shift' : b === 5 ? (a % 10 === 5 ? 'double-first' : 'tens-first') : answer % 10 === 0 ? 'tens' : 'chunks'

  function stage(speed) {
    const S = { layers: { bg: [], ink: [], fx: [] }, captions: [] }
    S.sec = (v) => `${Math.round((Math.max(v, 0) / speed) * 1000) / 1000}s`
    S.style = (a) => {
      const vars = { ...KINDS[a.k], ...a }
      const out = [`--t:${S.sec(a.t)}`, `--d:${S.sec(a.d)}`]
      for (const [key, value] of Object.entries(vars))
        if (!['k', 't', 'd'].includes(key)) out.push(`--${key}:${typeof value === 'number' ? n2(value) + (UNITS[key] ?? '') : value}`)
      return out.join(';')
    }
    // Anims run outermost first. Translations go outside scales so scaling keeps a stable centre.
    S.wrap = (inner, anims = []) => anims.reduceRight((acc, a) => `<g class="qd-${a.k}" style="${S.style(a)}">${acc}</g>`, inner)
    // Visible only while its window animation runs.
    S.tmp = (inner, t0, t1) => `<g class="qd-tmp" style="--t:${S.sec(t0)};--d:${S.sec(t1 - t0)}">${inner}</g>`
    S.put = (layer, html) => S.layers[layer].push(html)
    S.draw = (d, t, dur, cls) => `<path class="${cls} qd-draw" pathLength="1" style="--t:${S.sec(t)};--d:${S.sec(dur)}" d="${d}"/>`
    S.pop = (inner, t, d = 0.4) => S.wrap(inner, [{ k: 'on', t, d }])
    // A caption either opens a lesson step or continues the current one (more: true).
    S.caption = (text, t, more = false) => S.captions.push({ text, t, more })
    return S
  }

  // Place-value rows: ÷10 slides every digit one place right and the 0 drops off,
  // doubling merges two copies, and whole tens keep their 0 aside as the unit.
  function placeRoute(S, q, route) {
    const { a, b, answer } = q
    const half = a / 10
    const rows = {
      shift: [{ v: a }, { v: answer, op: '÷10', via: 'shift', note: 'drop the 0' }],
      'double-first': [
        { v: a },
        { v: 2 * a, op: '×2', via: 'double', note: `${a} + ${a}` },
        { v: answer, op: '÷10', via: 'shift', note: 'drop the 0' },
      ],
      'tens-first': [
        { v: a },
        { v: half, op: '÷10', via: 'shift', note: `${half} tens` },
        { v: answer, op: '×2', via: 'double', note: `${half} + ${half}` },
      ],
      tens: [{ v: a, note: `${half} tens` }, { v: answer, op: `÷${b}`, via: 'tens', note: `${answer / 10} tens` }],
    }[route]
    const ncol = Math.max(...rows.map((r) => String(r.v).length))
    const drop = rows.some((r) => r.via === 'shift')
    const px = (c) => G + (ncol - 1 - c) * PW + PW / 2
    const ry = (i) => TOP + i * RH
    const notesX = G + (ncol + (drop ? 1 : 0)) * PW + 14
    const width = Math.ceil(notesX + Math.max(...rows.map((r) => (r.note ?? '').length)) * 8.2 + 10)
    const height = ry(rows.length - 1) + 18
    const top = TOP - SIZE - 4
    const bottom = ry(rows.length - 1) + 12

    for (let c = 0; c < ncol; c++)
      S.put('bg', `<rect class="qd-lane" x="${n2(px(c) - PW / 2 + 1.5)}" y="${top}" width="${PW - 3}" height="${bottom - top}" rx="9"/>`)
    if (drop) {
      const x = G + ncol * PW
      S.put('bg', `<path class="qd-wall" d="M${x} ${top + 4}V${bottom - 4}"/>`)
    }
    const number = (v, row, cls, t, stagger = 0.07) => {
      const ds = digits(v)
      ds.forEach((d, c) => {
        const el = txt(px(c), ry(row), d, SIZE, cls)
        S.put('ink', t === undefined ? el : S.pop(el, t + (ds.length - 1 - c) * stagger))
      })
      return t === undefined ? 0 : t + (ds.length - 1) * stagger + 0.4
    }
    const badge = (label, row, t) => {
      const w = label.length * 10 + 16
      const cy = mid(ry(row), SIZE)
      S.put('ink', S.pop(`<g class="qd-badge"><rect x="${n2(G / 2 - w / 2)}" y="${n2(cy - 13)}" width="${w}" height="26" rx="13"/>` +
        txt(G / 2, cy + 6, label, 17, 'qd-badge-text') + '</g>', t))
    }
    const note = (s, row, t) => {
      const el = txt(notesX, mid(ry(row), SIZE) + 5, s, 15, 'qd-note')
      S.put('ink', t === undefined ? el : S.wrap(el, [{ k: 'fade', t, d: 0.45 }, { k: 'x', t, d: 0.45, dx: -8 }]))
    }
    const pill = (v, row, t, cls = 'qd-pill') => {
      const len = String(v).length
      const x = px(len - 1) - PW / 2 + 2
      S.put('bg', S.wrap(`<rect class="${cls}" x="${n2(x)}" y="${n2(ry(row) - SIZE * 0.92)}" width="${len * PW - 4}" height="${n2(SIZE * 1.16)}" rx="12"/>`,
        [{ k: 'fade', t, d: 0.45 }]))
    }
    const glow = (lo, hi, row, t0, t1, cls = 'qd-glow') => {
      const x = px(hi) - PW / 2 + 2
      S.put('bg', S.tmp(S.wrap(`<rect class="${cls}" x="${n2(x)}" y="${n2(ry(row) - SIZE * 0.92)}" width="${(hi - lo + 1) * PW - 4}" height="${n2(SIZE * 1.16)}" rx="12"/>`,
        [{ k: 'fade', t: t0, d: 0.22 }, { k: 'off', t: Math.max(t0 + 0.22, t1 - 0.24), d: 0.24, s1: 1, e: 'ease-out' }]), t0, t1 + 0.02))
    }
    // Highlight the source row, show the row below aligned, then slide every digit one place right together.
    function shift(v, row, t, label) {
      const ds = digits(v)
      const tAppear = t + 0.05
      const tShift = t + 0.45
      glow(0, ds.length - 1, row, t - 0.25, tShift)
      ds.forEach((d, c) => {
        const x1 = px(c - 1)
        const y1 = ry(row + 1)
        const slide = { k: 'x', t: tShift, d: 0.65, dx: px(c) - x1 }
        const appear = { k: 'on', t: tAppear, d: 0.32 }
        if (c) return S.put('ink', S.wrap(txt(x1, y1, d, SIZE, 'qd-new'), [slide, appear]))
        S.put('ink', S.wrap(txt(x1, y1, d, SIZE, 'qd-drop'), [slide, { k: 'dim', t: tShift + 0.7, d: 0.4 }, appear]))
        const cy = mid(y1, SIZE)
        S.put('ink', S.draw(`M${n2(x1 - 11)} ${n2(cy + 13)}L${n2(x1 + 11)} ${n2(cy - 13)}`, tShift + 0.75, 0.3, 'qd-strike'))
      })
      note(label, row + 1, tShift + 0.72)
      return tShift + 1.15
    }
    // Stage the source highlight, addition note, and destination highlight before revealing the double.
    function double(v, row, t, label) {
      const len = String(v).length
      const nextLen = String(2 * v).length
      glow(0, len - 1, row, t - 0.2, t + 0.65)
      note(label, row + 1, t + 0.15)
      glow(0, nextLen - 1, row + 1, t + 0.55, t + 1.35)
      return number(2 * v, row + 1, 'qd-new', t + 0.6)
    }

    number(rows[0].v, 0, 'qd-digit')
    let t = 0.45
    if (route === 'tens') {
      const q10 = answer / 10
      S.caption(`${a} is ${half} tens. Set the 0 aside to keep track of the tens.`, t)
      glow(1, ncol - 1, 0, t, t + 1.15)
      pill(0, 0, t + 0.25, 'qd-tag')
      note(rows[0].note, 0, t + 0.35)
      t += 1.35
      S.caption(`${half} ÷ ${b} = ${q10}, so ${half} tens ÷ ${b} = ${q10} tens.`, t, true)
      badge(rows[1].op, 1, t)
      glow(1, ncol - 1, 0, t + 0.15, t + 0.8)
      glow(1, String(q10).length, 1, t + 0.68, t + 1.4)
      digits(q10).forEach((d, c) =>
        S.put('ink', S.pop(txt(px(c + 1), ry(1), d, SIZE, 'qd-new'), t + 0.72 + (String(q10).length - 1 - c) * 0.07)))
      note(rows[1].note, 1, t + 1)
      t += 1.7
      S.caption(`Bring the 0 back: ${q10} tens is ${answer}.`, t)
      glow(0, 0, 0, t, t + 0.65, 'qd-ring')
      S.put('bg', S.tmp(S.wrap(
        `<rect class="qd-tag" x="${n2(px(0) - PW / 2 + 2)}" y="${n2(ry(1) - SIZE * 0.92)}" width="${PW - 4}" height="${n2(SIZE * 1.16)}" rx="12"/>`,
        [{ k: 'fade', t: t + 0.45, d: 0.25 }, { k: 'off', t: t + 0.95, d: 0.25, s1: 1, e: 'ease-out' }]), t + 0.45, t + 1.22))
      S.put('ink', S.pop(txt(px(0), ry(1), 0, SIZE, 'qd-new'), t + 0.45))
      t += 1
    } else {
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i]
        const prev = rows[i - 1].v
        if (r.via === 'double') S.caption(route === 'tens-first'
          ? `Each ten holds two fives, so double: ${prev} + ${prev} = ${r.v}.`
          : `Double ${prev}: ${prev} + ${prev} = ${r.v}.`, t)
        else S.caption(`Divide ${prev} by 10: every digit moves one place right and the 0 drops off. ${prev} ÷ 10 = ${r.v}.`, t)
        badge(r.op, i, t)
        const end = r.via === 'double' ? double(prev, i - 1, t + 0.3, r.note) : shift(prev, i - 1, t + 0.3, r.note)
        t = end + 0.35
      }
    }
    pill(answer, rows.length - 1, t)
    return { width, height, finish: t }
  }

  // Bar model: count the 10 × divisor blocks that fit, keep the leftover, divide both parts and add.
  function chunkRoute(S, q) {
    const { a, b, answer } = q
    const big = 10 * b
    const tens = tensPart(answer)
    const n = tens / 10
    const chunk = tens * b
    const rest = a - chunk
    const ones = answer - tens
    const x0 = 16
    const BW = 308
    const width = x0 * 2 + BW
    const restW = Math.min(Math.max((BW * rest) / a, 54), BW * 0.48)
    const bw = (BW - restW) / n
    const xr = x0 + n * bw
    const cChunk = x0 + (n * bw) / 2
    const cRest = xr + restW / 2
    const Y = { total: 18, bar: 34, barH: 40, brace: 80, label: 107, arrow: 116, q: 168, sum: 216 }
    const height = Y.sum + 14

    let t = 0.4
    S.caption(`How many ${big}s fit in ${a}? ${n} × ${big} = ${chunk} fits, but ${n + 1} × ${big} = ${chunk + big} is more than ${a}.`, t)
    S.put('ink', S.wrap(txt(x0 + BW / 2, Y.total, a, 19, 'qd-total'), [{ k: 'fade', t, d: 0.4 }]))
    S.put('ink', S.draw(`M${x0 + 1} ${Y.total + 11}V${Y.total + 6}H${x0 + BW - 1}V${Y.total + 11}`, t, 0.5, 'qd-brace'))
    S.put('bg', S.wrap(`<rect class="qd-bar" x="${x0}" y="${Y.bar}" width="${BW}" height="${Y.barH}" rx="9"/>`,
      [{ k: 'sx', t, d: 0.6 }, { k: 'fade', t, d: 0.2 }]))
    const step = Math.min(0.3, 1.5 / n)
    const fit = Math.min(1, (bw - 6) / (String(big).length * 0.6 * 14))
    t += 0.6
    for (let i = 0; i < n; i++) {
      const x = x0 + i * bw
      const block = `<rect class="qd-block" x="${n2(x + 2)}" y="${Y.bar + 2}" width="${n2(bw - 4)}" height="${Y.barH - 4}" rx="7"/>` +
        txt(x + bw / 2, mid(Y.bar + Y.barH / 2, 0) + 0.35 * 14 * fit, big, n2(14 * fit), 'qd-block-label')
      S.put('ink', S.wrap(block, [{ k: 'on', t: t + i * step, d: 0.35, s0: 0.5 }]))
    }
    // One more block would run past the end of the bar.
    const tOver = t + n * step + 0.1
    const overW = Math.min(bw, x0 + BW + 10 - xr)
    S.put('fx', S.tmp(S.wrap(`<rect class="qd-over" x="${n2(xr + 2)}" y="${Y.bar + 2}" width="${n2(overW - 4)}" height="${Y.barH - 4}" rx="7"/>`,
      [{ k: 'on', t: tOver, d: 0.3, s0: 0.8 }, { k: 'off', t: tOver + 0.75, d: 0.25, s1: 1 }]), tOver, tOver + 1.02))
    t = tOver + 1.05

    S.caption(`Take away those ${big}s: ${a} − ${chunk} = ${rest} is left over.`, t)
    S.put('bg', S.wrap(`<rect class="qd-rest" x="${n2(xr + 2)}" y="${Y.bar + 2}" width="${n2(restW - 4)}" height="${Y.barH - 4}" rx="7"/>`,
      [{ k: 'fade', t, d: 0.4 }]))
    const brace = (lo, hi, label, t0) => {
      const c = (lo + hi) / 2
      S.put('ink', S.draw(`M${n2(lo + 3)} ${Y.brace}V${Y.brace + 5}H${n2(hi - 3)}V${Y.brace}M${n2(c)} ${Y.brace + 5}V${Y.brace + 9}`, t0, 0.4, 'qd-brace'))
      S.put('ink', S.wrap(txt(c, Y.label, label, 18, 'qd-part'), [{ k: 'fade', t: t0 + 0.25, d: 0.35 }, { k: 'y', t: t0 + 0.25, d: 0.35, dy: -6 }]))
    }
    brace(x0, xr, chunk, t + 0.2)
    brace(xr, x0 + BW, rest, t + 0.4)
    t += 1.25

    S.caption(`Each ${big} is ten ${b}s, so ${chunk} ÷ ${b} = ${tens}. Then ${rest} ÷ ${b} = ${ones}.`, t)
    const down = (c, value, t0) => {
      S.put('ink', S.draw(`M${n2(c)} ${Y.arrow}V${Y.arrow + 20}M${n2(c - 5)} ${Y.arrow + 15}L${n2(c)} ${Y.arrow + 20}L${n2(c + 5)} ${Y.arrow + 15}`, t0, 0.35, 'qd-arrow'))
      S.put('ink', S.wrap(txt(c - 9, Y.arrow + 15, `÷${b}`, 14, 'qd-op-small'), [{ k: 'fade', t: t0, d: 0.3 }]))
      S.put('ink', S.pop(txt(c, Y.q, value, 32, 'qd-new'), t0 + 0.3))
    }
    down(cChunk, tens, t)
    down(cRest, ones, t + 0.45)
    t += 1.35

    S.caption(`Add the two parts: ${tens} + ${ones} = ${answer}.`, t, true)
    const size = 27
    const cw = 0.6 * size
    const tokens = [String(tens), '+', String(ones), '=', String(answer)]
    const widths = tokens.map((s) => s.length * cw)
    const gap = 12
    let x = x0 + BW / 2 - (widths.reduce((s, w) => s + w, 0) + gap * (tokens.length - 1)) / 2
    const at = widths.map((w) => {
      const c = x + w / 2
      x += w + gap
      return c
    })
    const glowAt = (cx, y, value, t0, t1) => {
      const boxW = Math.max(String(value).length * 20 + 16, 42)
      S.put('bg', S.tmp(S.wrap(
        `<rect class="qd-glow" x="${n2(cx - boxW / 2)}" y="${n2(y - 32 * 0.92)}" width="${n2(boxW)}" height="${n2(32 * 1.16)}" rx="11"/>`,
        [{ k: 'fade', t: t0, d: 0.22 }, { k: 'off', t: t1 - 0.24, d: 0.24, s1: 1, e: 'ease-out' }]), t0, t1 + 0.02))
    }
    glowAt(cChunk, Y.q, tens, t, t + 0.6)
    S.put('ink', S.pop(txt(at[0], Y.sum, tens, size, 'qd-new'), t + 0.15))
    S.put('ink', S.wrap(txt(at[1], Y.sum, tokens[1], size, 'qd-sign'), [{ k: 'fade', t: t + 0.38, d: 0.28 }]))
    glowAt(cRest, Y.q, ones, t + 0.5, t + 1.1)
    S.put('ink', S.pop(txt(at[2], Y.sum, ones, size, 'qd-new'), t + 0.65))
    S.put('ink', S.wrap(txt(at[3], Y.sum, tokens[3], size, 'qd-sign'), [{ k: 'fade', t: t + 0.88, d: 0.28 }]))
    const tAns = t + 1.05
    const w = widths[4] + 14
    S.put('bg', S.wrap(`<rect class="qd-pill" x="${n2(at[4] - w / 2)}" y="${n2(Y.sum - size * 0.9)}" width="${n2(w)}" height="${n2(size * 1.18)}" rx="11"/>`,
      [{ k: 'fade', t: tAns + 0.25, d: 0.45 }]))
    S.put('ink', S.pop(txt(at[4], Y.sum, answer, size, 'qd-new'), tAns))
    t = tAns + 0.75
    return { width, height, finish: t }
  }

  function simulate(p, options = {}) {
    const q = normalize(p)
    if (!q) return null
    const speed = options.speed ?? 1
    if (!(speed > 0 && Number.isFinite(speed))) throw new RangeError('speed must be a positive number')
    const route = routeOf(q)
    const S = stage(speed)
    const { width, height, finish } = route === 'chunks' ? chunkRoute(S, q) : placeRoute(S, q, route)
    S.captions.push({ text: `${q.a} ÷ ${q.b} = ${q.answer}`, t: finish, final: true, more: true })
    for (let i = 0; i + 1 < S.captions.length; i++) S.captions[i].past = S.captions[i + 1].t
    const total = finish + 0.6
    // Each lesson step ends where the caption opening the next one begins. The tens route sets
    // the 0 aside and divides in one step, and the bar model divides and adds in its last step.
    const marks = [...S.captions.slice(1).filter((c) => !c.more).map((c) => c.t), total]
      .map((v) => Math.round((v / speed) * 1000))
    return { q, route, S, width, height, total, speed, marks }
  }

  function plan(p, options) {
    const s = simulate(p, options)
    if (!s) return null
    return {
      ...s.q,
      route: s.route,
      title: ROUTES[s.route],
      duration: Math.round((s.total / s.speed) * 1000),
      marks: s.marks,
      steps: s.S.captions.map((c) => c.text),
    }
  }

  function render(p, options) {
    const s = simulate(p, options)
    if (!s) return ''
    const { q, S, width, height } = s
    const draw = (layer) => S.layers[layer].join('')
    const items = S.captions
      .map((c) => {
        const cls = [c.final ? 'qd-final' : '', c.past !== undefined ? 'qd-was' : ''].filter(Boolean).join(' ')
        const vars = `--t:${S.sec(c.t)}` + (c.past !== undefined ? `;--t2:${S.sec(c.past)}` : '')
        return `<li${cls ? ` class="${cls}"` : ''} style="${vars}">${c.text}</li>`
      })
      .join('')
    const ms = Math.round((s.total / s.speed) * 1000)
    return `<figure class="qd" data-duration="${ms}" data-step-ends="${s.marks}" data-route="${s.route}">` +
      `<svg class="qd-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="max-width:${Math.round(width * 1.3)}px" aria-hidden="true" focusable="false">` +
      `<g class="qd-bg">${draw('bg')}</g><g class="qd-ink">${draw('ink')}</g><g class="qd-fx">${draw('fx')}</g></svg>` +
      `<figcaption><span class="qd-sr">${ROUTES[s.route]}: worked division for ${q.a} ÷ ${q.b}.</span><ol class="qd-steps">${items}</ol></figcaption></figure>`
  }

  const supports = (p) => {
    try {
      return normalize(p) !== null
    } catch {
      return false
    }
  }

  globalThis.DivisionMotion = { render, plan, supports }
})()
