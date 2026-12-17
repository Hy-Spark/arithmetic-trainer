// Round, double or split a factor. Each branch keeps its value on screen
// while the next row appears in its own space.
;(() => {
  function plan({ a, b, op, family }) {
    if (op !== '×' || b <= 12) return null
    if (family === 'multiply-place' && b % 10 && a !== 2)
      return { kind: 'columns' }
    if (a === 10 || (family === 'multiply-place' && b % 10 === 0)) {
      const zeros = b === 100 && a !== 10 ? 2 : 1
      return { kind: 'scale', zeros, base: (a * b) / 10 ** zeros }
    }
    const fromTen = family === 'multiply-by-ten'
    const part = fromTen ? a : b
    const factor = fromTen ? b : a
    const anchor = fromTen
      ? 10
      : family === 'multiply-round'
        ? Math.round(b / 10) * 10
        : b - (b % 10)
    const delta = part - anchor
    return {
      kind: 'split',
      part,
      factor,
      anchor,
      delta,
      left: anchor * factor,
      right: Math.abs(delta) * factor,
    }
  }

  // Fixed CSS durations (multiplication.css), so the lesson step marks can be computed here.
  const D = { in: 0.38, move: 0.76, arrive: 0.53 }
  const s3 = (t) => Math.round(t * 1000) / 1000
  const text = (x, y, label, cls = '', delay = 0, attrs = '') =>
    `<text x="${x}" y="${y}" class="${cls}" style="--at:${s3(delay)}s"${attrs}>${label}</text>`
  // A value that slides from its earlier spot. With appear, it fades in at its starting place first.
  const move = (x, y, fromX, fromY, label, cls, t, appear) =>
    `<g class="${y === fromY ? 'mx-shift' : 'mx-slide'}" style="--dx:${fromX - x}px;--dy:${fromY - y}px;--at:${s3(t)}s">${text(x, y, label, appear === undefined ? cls : 'mx-in ' + cls, appear ?? 0)}</g>`
  function result(value, delay) {
    return `<g class="mx-answer" style="--at:${s3(delay)}s"><rect x="109" y="177" width="142" height="51" rx="14" fill="#e1fd82"/>${text(180, 214, value, 'mx-big')}</g>`
  }

  // Three phases, one per lesson step: the round part times the factor, the remaining part
  // times the factor, then the two products combined. Two-step lessons (×11, ×9, rounding by 1)
  // fold the last two phases into one step. Nothing in one phase starts before the previous ends.
  function split(p, q) {
    const { part, factor, anchor, delta, left, right } = q
    const sign = delta < 0 ? '−' : '+'
    const signClass = delta < 0 ? 'mx-minus' : 'mx-accent'
    const last = Math.abs(delta)
    const adjust = delta < 0 ? 'Subtract' : 'Add'
    const caption =
      last === 1
        ? `${adjust} one group of ${factor}.`
        : factor === 2 && p.family === 'multiply-place'
          ? 'Double both parts, then add.'
          : `Add two groups of ${factor}.`
    const P2 = 2.95
    const P3 = P2 + 2.2
    // The factor on the left is the one being split. Keep the adjustment
    // sign in the centre throughout, including when rounding up.
    const body = [
      text(75, 32, part),
      text(119, 32, '=', 'mx-muted'),
      text(170, 32, anchor, 'mx-in mx-accent', 0.35),
      text(218, 32, sign, 'mx-in ' + signClass, 0.46),
      text(255, 32, last, 'mx-in mx-accent', 0.58),
      move(50, 88, 170, 32, anchor, 'mx-accent', 0.95),
      text(92, 88, '×', 'mx-in mx-muted', 1.36),
      text(135, 88, factor, 'mx-in', 1.46),
      move(98, 144, 98, 88, left, 'mx-product', 1.95),
      text(183, 88, sign, 'mx-in ' + signClass, P2 + 0.05),
      move(229, 88, 255, 32, last, 'mx-accent', P2 + 0.15),
      text(263, 88, '×', 'mx-in mx-muted', P2 + 0.56),
      text(306, 88, factor, 'mx-in', P2 + 0.66),
      text(183, 144, sign, 'mx-in ' + signClass, P2 + 1.1),
      move(269, 144, 269, 88, right, 'mx-product', P2 + 1.2),
      result(p.answer, P3 + 0.05),
    ].join('')
    const total = P3 + 0.05 + D.arrive
    const three = last === 2 || p.family === 'multiply-place'
    return {
      body,
      caption: [caption, P2 + 0.05],
      final: P3 + 0.05,
      marks: three ? [P2, P3, total] : [P2, total],
      summary: `${part} = ${anchor} ${sign} ${last}. ${anchor} × ${factor} = ${left}. ${last} × ${factor} = ${right}. ${left} ${sign} ${right} = ${p.answer}.`,
    }
  }

  // Step one writes the table fact into the place-value row, step two shifts it left and fills
  // the empty places with zeros. ×10 on its own is a single step.
  function scale(p, { base, zeros }) {
    const unit = zeros === 1 ? 'ten' : 'hundred'
    const fact = p.a !== 10
    const count = String(base).length
    const center = (i) => 180 + (i - (count + zeros - 1) / 2) * 64
    const appear = fact ? 0.6 : 0.15
    const P2 = appear + (count - 1) * 0.12 + D.in + (fact ? 0.35 : 0.1)
    let label
    if (fact) {
      // "7 × 4" stays, "= 28" arrives with the digits. Centre the pair on rough glyph widths.
      const lhs = `${p.a} × ${p.b / 10 ** zeros}`
      const rhs = `= ${base}`
      const w = (s) => [...s].reduce((sum, ch) => sum + (ch === ' ' ? 0.26 : 0.58), 0) * 27
      const join = s3(180 - (w(lhs) + w(' ') + w(rhs)) / 2 + w(lhs))
      label =
        text(join, 37, lhs, '', 0, ' text-anchor="end"') +
        text(s3(join + w(' ')), 37, rhs, 'mx-in', 0.35, ' text-anchor="start"')
    } else label = text(180, 37, `${p.b} × 10`)
    const body = [
      label,
      ...Array.from({ length: count + zeros }, (_, i) =>
        text(
          center(i),
          83,
          ['ones', 'tens', 'hundreds', 'thousands'][count + zeros - i - 1],
          'mx-place',
        ),
      ),
      `<rect class="mx-in" style="--at:${s3(P2 + 1.2)}s" x="${center(0) - 29}" y="94" width="${64 * (count + zeros) - 6}" height="58" rx="14" fill="#e1fd82"/>`,
      ...Array.from(String(base), (digit, i) =>
        move(center(i), 137, center(i + zeros), 137, digit, 'mx-big', P2 + 0.05, appear + i * 0.12),
      ),
      ...Array.from({ length: zeros }, (_, i) =>
        text(center(count + i), 137, 0, 'mx-in mx-big mx-accent', P2 + 0.7 + i * 0.16),
      ),
    ].join('')
    const total = P2 + 1.3 + D.in
    return {
      body,
      caption: [`${base} ${unit}s make ${p.answer}.`, P2 + 0.7],
      final: P2 + 1.3,
      marks: fact ? [P2, total] : [total],
      summary: `${fact ? `${p.a} × ${p.b / 10 ** zeros} = ${base}` : `${p.b} × 10`}. Shift ${base} left ${zeros} ${zeros === 1 ? 'place' : 'places'}.`,
    }
  }

  function render(p) {
    const q = plan(p)
    if (!q) return ''
    if (q.kind === 'columns') return Columns.render(p)
    const { body, caption, final, marks, summary } = q.kind === 'scale' ? scale(p, q) : split(p, q)
    const ms = marks.map((t) => Math.round(t * 1000))
    return `<figure class="mx" data-duration="${ms.at(-1)}" data-step-ends="${ms}"><svg viewBox="0 0 360 ${q.kind === 'scale' ? 168 : 239}" role="img" aria-label="${summary}">${body}</svg>
      <figcaption><span class="mx-in" style="--at:${s3(caption[1])}s">${caption[0]}</span>
      <strong class="mx-in" style="--at:${s3(final)}s">${p.a} × ${p.b} = ${p.answer}</strong></figcaption></figure>`
  }
  globalThis.ProductMotion = { plan, render }
})()
