// Round, double or split a factor. Each branch keeps its value on screen
// while a copy travels down to the next operation.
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

  const text = (x, y, label, cls = '', delay = 0) =>
    `<text x="${x}" y="${y}" class="${cls}" style="--at:${delay}s">${label}</text>`
  const move = (x, y, fromX, fromY, label, cls, t) =>
    `<g class="${y === fromY ? 'mx-shift' : 'mx-slide'}" style="--dx:${fromX - x}px;--dy:${fromY - y}px;--at:${t}s">${text(x, y, label, cls)}</g>`
  function result(value, delay) {
    return `<g class="mx-answer" style="--at:${delay}s"><rect x="109" y="177" width="142" height="51" rx="14" fill="#e1fd82"/>${text(180, 214, value, 'mx-big')}</g>`
  }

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
    // The factor on the left is the one being split. Keep the adjustment
    // sign in the centre throughout, including when rounding up.
    const body = [
      text(75, 32, part),
      text(119, 32, '=', 'mx-muted'),
      text(170, 32, anchor, 'mx-in mx-accent', 0.35),
      text(218, 32, sign, 'mx-in ' + signClass, 0.46),
      text(255, 32, last, 'mx-in mx-accent', 0.58),
      move(50, 88, 170, 32, anchor, 'mx-accent', 0.95),
      move(229, 88, 255, 32, last, 'mx-accent', 1.1),
      text(92, 88, '×', 'mx-in mx-muted', 1.36),
      text(263, 88, '×', 'mx-in mx-muted', 1.52),
      text(135, 88, factor, 'mx-in', 1.42),
      text(306, 88, factor, 'mx-in', 1.58),
      text(183, 88, sign, 'mx-in ' + signClass, 1.55),
      move(98, 144, 98, 88, left, 'mx-product', 2.05),
      text(183, 144, sign, 'mx-in ' + signClass, 2.5),
      move(269, 144, 269, 88, right, 'mx-product', 2.85),
      ...[
        [98, left],
        [269, right],
      ].map(
        ([x, n]) =>
          `<g class="mx-merge" style="--dx:${180 - x}px">${text(x, 144, n, 'mx-product')}</g>`,
      ),
      result(p.answer, 4.49),
    ].join('')
    return [
      body,
      caption,
      `${part} = ${anchor} ${sign} ${last}. ${anchor} × ${factor} = ${left}. ${last} × ${factor} = ${right}. ${left} ${sign} ${right} = ${p.answer}.`,
    ]
  }

  function scale(p, { base, zeros }) {
    const unit = zeros === 1 ? 'ten' : 'hundred'
    const label =
      p.a === 10 ? `${p.b} × 10` : `${p.a} × ${p.b / 10 ** zeros} = ${base}`
    const count = String(base).length
    const center = (i) => 180 + (i - (count + zeros - 1) / 2) * 64
    const body = [
      text(180, 37, label),
      ...Array.from({ length: count + zeros }, (_, i) =>
        text(
          center(i),
          83,
          ['ones', 'tens', 'hundreds', 'thousands'][count + zeros - i - 1],
          'mx-place',
        ),
      ),
      `<rect class="mx-in" style="--at:2.5s" x="${center(0) - 29}" y="94" width="${64 * (count + zeros) - 6}" height="58" rx="14" fill="#e1fd82"/>`,
      ...Array.from(String(base), (digit, i) => {
        return move(
          center(i),
          137,
          center(i + zeros),
          137,
          digit,
          'mx-big',
          1.15,
        )
      }),
      ...Array.from({ length: zeros }, (_, i) =>
        text(
          center(count + i),
          137,
          0,
          'mx-in mx-big mx-accent',
          1.84 + i * 0.16,
        ),
      ),
    ].join('')
    return [
      body,
      `${base} ${unit}s make ${p.answer}.`,
      `${label}. Shift ${base} left ${zeros} ${zeros === 1 ? 'place' : 'places'}.`,
    ]
  }

  function render(p) {
    const q = plan(p)
    if (!q) return ''
    if (q.kind === 'columns') return Columns.render(p)
    const [body, caption, summary] =
      q.kind === 'scale' ? scale(p, q) : split(p, q)
    return `<figure class="mx"><svg viewBox="0 0 360 ${q.kind === 'scale' ? 168 : 239}" role="img" aria-label="${summary}">${body}</svg>
      <figcaption><span class="mx-in" style="--at:${q.kind === 'scale' ? 1.85 : 1.5}s">${caption}</span>
      <strong class="mx-in" style="--at:${q.kind === 'scale' ? 2.7 : 4.49}s">${p.a} × ${p.b} = ${p.answer}</strong></figcaption></figure>`
  }
  globalThis.ProductMotion = { plan, render }
})()
