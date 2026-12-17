const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const before = new Set(Object.keys(globalThis))
require('./columns.js')
const added = Object.keys(globalThis).filter((k) => !before.has(k))
require('./math.js')
require('./sums.js')
require('./products.js')
const { render, plan, supports } = Columns

// Minimal parser for the markup render() emits: elements, attributes and text.
function parse(html) {
  const root = { tag: '#root', attrs: {}, children: [] }
  const stack = [root]
  const re = /<(\/?)([a-z]+)((?:\s+[a-zA-Z0-9-]+="[^"]*")*)\s*(\/?)>|([^<]+)/gy
  let m
  let end = 0
  while ((m = re.exec(html))) {
    end = re.lastIndex
    if (m[5] !== undefined) {
      stack.at(-1).children.push({ text: m[5] })
      continue
    }
    const [, close, tag, rawAttrs, selfClose] = m
    if (close) {
      assert.equal(stack.pop().tag, tag, 'balanced tags')
      continue
    }
    const attrs = Object.fromEntries([...rawAttrs.matchAll(/([a-zA-Z0-9-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]]))
    const node = { tag, attrs, children: [] }
    stack.at(-1).children.push(node)
    if (!selfClose) stack.push(node)
  }
  assert.equal(end, html.length, 'markup parses completely')
  assert.equal(stack.length, 1, 'every element closes')
  return root
}
const classes = (n) => (n.attrs?.class ?? '').split(/\s+/)
const content = (n) => (n.text ?? '') + (n.children ?? []).map(content).join('')
// What a reduced-motion viewer sees: every animation removed and transient groups hidden.
function finalTexts(html) {
  const out = []
  const walk = (n) => {
    if (classes(n).includes('qc-tmp')) return
    if (n.tag === 'text') out.push({ x: +n.attrs.x, y: +n.attrs.y, cls: n.attrs.class, s: content(n) })
    for (const c of n.children ?? []) walk(c)
  }
  walk(parse(html))
  return out
}
const answerRow = (html) =>
  finalTexts(html)
    .filter((t) => t.cls === 'qc-ans')
    .sort((p, q) => p.x - q.x)
    .map((t) => t.s)
    .join('')

function* generatorProblems() {
  for (let x = 2; x <= 100; x++)
    for (let y = 2; y <= 100; y++) {
      yield { a: x, b: y, op: '+', answer: x + y }
      yield { a: x + y, b: x, op: '−', answer: y }
    }
}

test('exposes only Columns and returns markup without scripts, styles, ids or network', () => {
  assert.deepEqual(added, ['Columns'])
  const html = render({ a: 68, b: 39, op: '+', answer: 107, family: 'add-bridge' })
  assert.match(html, /^<figure class="qc" data-duration="\d+" data-step-ends="[\d,]+" data-family="add-bridge">/)
  assert.doesNotMatch(html, /<script|<style|<link|\sid=|\son[a-z]+=|https?:|url\(/i)
  assert.match(html, /<svg[^>]*aria-hidden="true"/)
  parse(html)
})

test('68 + 39 merges 8 and 9 into 17, carries the ten to 6 and 3, then lands on 107', () => {
  const p = plan({ a: 68, b: 39, op: '+', answer: 107 })
  assert.deepEqual(p.steps, [
    'Ones: 8 + 9 = 17. Keep 7 ones and move 1 ten to the tens.',
    'Tens: 6 + 3 + 1 = 10. That makes 1 hundred and 0 tens.',
    '68 + 39 = 107',
  ])
  assert.deepEqual(p.carries, [1])
  assert.equal(p.answerDigits, '107')
  const html = render({ a: 68, b: 39, op: '+' })
  assert.equal(answerRow(html), '107')
  const carry = finalTexts(html).filter((t) => t.cls === 'qc-new')
  assert.deepEqual(carry.map((t) => t.s), ['1'])
  const six = finalTexts(html).find((t) => t.cls === 'qc-digit' && t.s === '6')
  assert.equal(carry[0].x, six.x, 'carry sits above the tens column')
  assert.ok(carry[0].y < six.y)
  assert.ok(p.duration >= 7000 && p.duration <= 11000, p.duration)
})

// Each moving text with the custom properties of every animation group around it, outermost first.
function movers(html) {
  const out = []
  const walk = (n, anims, tmp) => {
    const cls = classes(n)
    const kind = cls.find((c) => /^qc-(x|y|grow|on|off|fade)$/.test(c))
    const vars = kind ? Object.fromEntries(n.attrs.style.split(';').map((kv) => kv.split(':')).map(([k, v]) => [k.slice(2), parseFloat(v)])) : null
    const here = kind ? [...anims, { k: kind.slice(3), ...vars }] : anims
    if (n.tag === 'text' && here.some((a) => a.k === 'x' || a.k === 'y')) out.push({ s: content(n), x: +n.attrs.x, y: +n.attrs.y, anims: here, tmp })
    for (const c of n.children ?? []) walk(c, here, tmp || cls.includes('qc-tmp'))
  }
  walk(parse(html), [], false)
  return out
}

test('the whole total shows before its carry leaves, and the carry travels in the gap between columns', () => {
  const html = render({ a: 68, b: 39, op: '+' })
  assert.doesNotMatch(html, /qc-copy/, 'no copies are thrown into the answer row')
  const [carry, ...rest] = movers(html)
  assert.equal(rest.length, 0, 'only the carry moves')
  assert.equal(carry.s, '1')
  const xs = carry.anims.filter((a) => a.k === 'x')
  const y = carry.anims.find((a) => a.k === 'y')
  const on = carry.anims.find((a) => a.k === 'on')
  assert.equal(xs.length, 2)
  // It starts in its own column: the step out to the gap and the step back cancel.
  assert.equal(xs[0].dx + xs[1].dx, 0)
  assert.equal(xs[0].dx, 26, 'it climbs half a column to the right of its place, in the empty gap')
  const inner = xs[1]
  assert.ok(inner.t + inner.d <= y.t + 0.002 && y.t + y.d <= xs[0].t + 0.002, 'step aside, climb, then step across')
  assert.ok(y.dy > 100, 'it starts in the answer row')
  // The 1 appears with the 7 so 17 reads whole, and the split waits more than a second.
  const seven = parse(html)
  const pops = []
  const find = (n, t) => {
    const cls = classes(n)
    const here = cls.includes('qc-on') ? parseFloat(n.attrs.style.match(/--t:([\d.]+)s/)[1]) : t
    if (n.tag === 'text' && cls.includes('qc-ans')) pops.push({ s: content(n), t: here })
    for (const c of n.children ?? []) find(c, here)
  }
  find(seven)
  assert.equal(pops.find((p) => p.s === '7').t, on.t)
  assert.ok(inner.t - on.t >= 1.2, 'the whole total stays readable before the carry moves')
  const split = +html.match(/class="qc-part" style="--t:([\d.]+)s">Keep 7 ones/)[1]
  assert.ok(split > on.t + 1 && split <= inner.t)
})

test('operands are spotlit in place and only carries or traded units move', () => {
  for (const [q, moving] of [
    [{ a: 42, b: 35, op: '+' }, 0],
    [{ a: 999, b: 999, op: '+' }, 2],
    [{ a: 7, b: 46, op: '×', family: 'multiply-place' }, 1],
    [{ a: 86, b: 42, op: '−' }, 0],
    [{ a: 83, b: 47, op: '−' }, 1],
    [{ a: 103, b: 47, op: '−' }, 2],
    [{ a: 1000, b: 1, op: '−' }, 3],
  ]) {
    const html = render(q)
    const m = movers(html)
    assert.equal(m.length, moving, `${q.a} ${q.op} ${q.b}`)
    assert.ok(m.every((t) => t.s === '1' || q.op === '×'), 'moving digits are single carried or traded units')
    assert.ok((html.match(/class="qc-spot"/g) ?? []).length > plan(q).answerDigits.length, 'operands are spotlit')
  }
  // A traded unit passes the zero place as a 10 that is cleared before 9 is written there.
  const html = render({ a: 103, b: 47, op: '−' })
  const ten = movers(html).find((t) => t.tmp)
  const off = ten.anims.find((a) => a.k === 'off')
  const nine = html.match(/<g class="qc-on" style="--t:([\d.]+)s[^"]*"><text[^>]*>9<\/text>/)
  assert.ok(off && nine && off.t + off.d <= +nine[1] + 0.002, 'the 10 has gone before the 9 appears')
})

test('no-carry addition and direct subtraction use no notes', () => {
  for (const [q, steps] of [
    [{ a: 42, b: 35, op: '+' }, ['Ones: 2 + 5 = 7.', 'Tens: 4 + 3 = 7.', '42 + 35 = 77']],
    [{ a: 86, b: 42, op: '−' }, ['Ones: 6 − 2 = 4.', 'Tens: 8 − 4 = 4.', '86 − 42 = 44']],
    [{ a: 47, b: 5, op: '-' }, ['Ones: 7 − 5 = 2.', 'Tens: bring down 4.', '47 − 5 = 42']],
  ]) {
    const p = plan(q)
    assert.deepEqual(p.steps, steps)
    assert.equal(p.levels, 0)
    assert.deepEqual(p.strikes, [])
    assert.ok(!/qc-new|qc-strike/.test(render(q)))
  }
})

test('subtraction trades from the next place, across zeros and twice in one column', () => {
  const cases = [
    [{ a: 83, b: 47, op: '−' }, '36', [['13'], ['7']],
      'Ones: 3 is less than 7, so trade 1 ten for 10 ones. 13 − 7 = 6.'],
    [{ a: 103, b: 47, op: '−' }, '56', [['13'], ['9'], ['0']],
      'Ones: 3 is less than 7, and there are no tens. Trade 1 hundred for 10 tens, then 1 ten for 10 ones. 13 − 7 = 6.'],
    [{ a: 154, b: 68, op: '−' }, '86', [['14'], ['4', '14'], ['0']],
      'Ones: 4 is less than 8, so trade 1 ten for 10 ones. 14 − 8 = 6.'],
    [{ a: 112, b: 23, op: '−' }, '89', [['12'], ['0', '10'], ['0']],
      'Ones: 2 is less than 3, so trade 1 ten for 10 ones. 12 − 3 = 9.'],
  ]
  for (const [q, answer, notes, first] of cases) {
    const p = plan(q)
    assert.equal(p.answerDigits, answer)
    assert.deepEqual(p.notes.map((col) => col.map((n) => n.text)), notes)
    assert.equal(p.steps[0], first)
    assert.equal(answerRow(render(q)), answer, 'no leading zero')
  }
  assert.equal(plan({ a: 154, b: 68, op: '−' }).levels, 2)
})

test('every generator problem has correct working and readable static markup', () => {
  let i = 0
  for (const q of generatorProblems()) {
    const p = plan(q)
    const label = `${q.a}${q.op}${q.b}`
    assert.equal(p.answerDigits, String(q.answer), label)
    assert.ok(p.duration > 2000 && p.duration < 15000, label)
    assert.equal(p.steps.at(-1), `${q.a} ${q.op} ${q.b} = ${q.answer}`)
    assert.ok(p.steps.every((s) => !/undefined|NaN/.test(s)), label)

    const A = [...String(q.a)].reverse().map(Number)
    const B = [...String(q.b)].reverse().map(Number)
    if (q.op === '+') {
      let carry = 0
      const expected = []
      for (let c = 0; c < Math.max(A.length, B.length) - 1; c++) {
        carry = (A[c] ?? 0) + (B[c] ?? 0) + carry >= 10 ? 1 : 0
        if (carry) expected.push(c + 1)
      }
      assert.deepEqual(p.carries, expected, label)
    } else {
      // Regrouping keeps the top number's value and leaves every place large enough.
      const top = A.map((d, c) => +(p.notes[c].at(-1)?.text ?? d))
      assert.equal(top.reduce((sum, d, c) => sum + d * 10 ** c, 0), q.a, label)
      top.forEach((d, c) => assert.ok(d >= (B[c] ?? 0), label))
      const notes = p.notes.reduce((n, col) => n + col.length, 0)
      assert.equal(p.strikes.length, notes, label)
    }

    // Parsing every string is slow, so check a stride plus every subtraction that may trade across a zero.
    if (i++ % 17 && !(q.op === '−' && q.a >= 100 && q.a % 100 < 10)) continue
    const html = render(q)
    assert.equal(answerRow(html), String(q.answer), label)
    assert.equal(+html.match(/data-duration="(\d+)"/)[1], p.duration, label)
    // Final notes and digits never sit on top of one another.
    const seen = new Set()
    for (const t of finalTexts(html)) {
      const key = `${t.x},${t.y}`
      assert.ok(!seen.has(key), `${label} overlaps at ${key}`)
      seen.add(key)
    }
  }
})

test('every addition and subtraction practice problem renders', () => {
  for (const { id } of MathKit.families.filter((f) => f.op === '+' || f.op === '−'))
    for (const p of MathKit.problems(id)) assert.equal(plan(p).answerDigits, String(p.answer), MathKit.key(p))
})

test('timeline captions, speed and unsupported or invalid input', () => {
  const html = render({ a: 83, b: 47, op: '−' })
  const times = [...html.matchAll(/<li[^>]*style="--t:([\d.]+)s/g)].map((m) => +m[1])
  assert.equal(times.length, 3)
  assert.deepEqual(times, [...times].sort((x, y) => x - y))
  assert.ok(times.at(-1) * 1000 < plan({ a: 83, b: 47, op: '−' }).duration)

  const slow = plan({ a: 68, b: 39, op: '+' }, { speed: 0.5 }).duration
  assert.ok(Math.abs(slow - 2 * plan({ a: 68, b: 39, op: '+' }).duration) <= 2)

  assert.equal(render({ a: 7, b: 8, op: '×', answer: 56 }), '')
  assert.equal(plan({ a: 56, b: 7, op: '÷', answer: 8 }), null)
  assert.equal(supports({ a: 5, b: 9, op: '−' }), false)
  assert.equal(supports({ a: 9, b: 5, op: '−' }), true)
  assert.throws(() => render({ a: 5, b: 9, op: '−' }), RangeError)
  assert.throws(() => render({ a: 68, b: 39, op: '+', answer: 106 }), RangeError)
  assert.throws(() => render({ a: 1.5, b: 2, op: '+' }), RangeError)
  assert.throws(() => render(null), TypeError)
  assert.throws(() => render({ a: 1, b: 2, op: '+' }, { speed: 0 }), RangeError)
})

test('stylesheet is scoped and reduced motion shows the finished working', () => {
  const css = fs.readFileSync(__dirname + '/columns.css', 'utf8')
  const selectors = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
    .match(/[^{}]+(?=\{)/g)
    .map((s) => s.trim())
    .filter((s) => !s.startsWith('@media'))
  for (const group of selectors) for (const s of group.split(',')) assert.match(s.trim(), /^\.qc\b/, s)
  assert.ok([...css.matchAll(/@keyframes (\S+)/g)].every((m) => m[1].startsWith('qc-')))
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{[^}]*animation: none !important;[^}]*\}\s*\.qc:not\(\.play-once\) \.qc-tmp \{\s*display: none;/)
})

// Every timed interval in the markup, in seconds: animation groups, strikes, captions and parts.
function intervals(html) {
  const out = []
  const vars = (n) => Object.fromEntries((n.attrs?.style ?? '').split(';').filter(Boolean).map((kv) => kv.split(':')).map(([k, v]) => [k, parseFloat(v)]))
  const walk = (n) => {
    const cls = classes(n)
    const v = vars(n)
    if (cls.some((c) => /^qc-(on|off|fade|x|y|grow|strike)$/.test(c))) out.push([v['--t'], v['--t'] + v['--d']])
    if (n.tag === 'li') out.push([v['--t'], v['--t'] + 0.4])
    if (n.tag === 'li' && v['--t2'] !== undefined) out.push([v['--t2'], v['--t2'] + 0.4])
    if (cls.includes('qc-part')) out.push([v['--t'], v['--t'] + 0.35])
    for (const c of n.children ?? []) walk(c)
  }
  walk(parse(html))
  return out
}

test('every column lesson gets one mark per step and no animation runs across a mark', () => {
  const lessons = { ...SumLessons, ...ProductLessons }
  let checked = 0
  for (const [id, levels] of Object.entries(lessons))
    for (const level of levels) {
      if (level.visual !== 'columns' && !(id === 'multiply-place' && level.title === 'Multiply from the ones')) continue
      for (const p of MathKit.problems(id).filter(level.accepts)) {
        const html = render(p)
        const marks = html.match(/data-step-ends="([\d,]+)"/)[1].split(',').map(Number)
        assert.deepEqual(marks, plan(p).marks)
        assert.equal(marks.length, level.steps(p).length, `${level.title}: ${MathKit.key(p)}`)
        assert.deepEqual(marks, [...marks].sort((x, y) => x - y))
        assert.equal(marks.at(-1), plan(p).duration)
        const spans = intervals(html)
        assert.ok(Math.max(...spans.map(([, e]) => e)) * 1000 <= marks.at(-1))
        for (const m of marks.slice(0, -1))
          for (const [s, e] of spans)
            assert.ok(!(s * 1000 < m - 1 && e * 1000 > m + 1), `${MathKit.key(p)}: ${s}–${e}s crosses ${m}ms`)
        checked++
      }
    }
  assert.ok(checked > 1000, checked)
})

test('a leading place that works out to 0 shows a muted 0 for its step and leaves no leading zero', () => {
  const html = render({ a: 12, b: 10, op: '−', answer: 2, family: 'subtract-place' })
  assert.equal(answerRow(html), '2')
  const ghost = html.match(/<g class="qc-tmp"><g class="qc-on" style="--t:([\d.]+)s[^"]*"><g class="qc-off" style="--t:([\d.]+)s[^"]*"><text[^>]*class="qc-ans qc-ghost">0<\/text>/)
  assert.ok(ghost, 'muted 0 in the tens cell')
  const [, tens, finish] = plan({ a: 12, b: 10, op: '−' }).marks
  assert.ok(+ghost[1] * 1000 < tens && +ghost[2] * 1000 >= tens - 1 && +ghost[2] * 1000 < finish)
  assert.equal(render({ a: 86, b: 42, op: '−' }).includes('qc-ghost'), false)
})
