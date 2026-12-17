const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const before = new Set(Object.keys(globalThis))
require('./division.js')
const added = Object.keys(globalThis).filter((k) => !before.has(k))
require('./math.js')
require('./products.js')
const { render, plan, supports } = DivisionMotion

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
// What a viewer sees with animation disabled: transient copies are invisible.
function finalTexts(html) {
  const out = []
  const walk = (n) => {
    if (classes(n).includes('qd-tmp')) return
    if (n.tag === 'text') out.push({ x: +n.attrs.x, y: +n.attrs.y, cls: n.attrs.class, s: content(n) })
    for (const c of n.children ?? []) walk(c)
  }
  walk(parse(html))
  return out
}
// The bottom row of purple working reads as the answer.
function bottomRow(html) {
  const texts = finalTexts(html).filter((t) => t.cls === 'qd-new')
  const y = Math.max(...texts.map((t) => t.y))
  return texts.filter((t) => t.y === y).sort((p, q) => p.x - q.x).map((t) => t.s)
}
const worked = () =>
  ['divide-by-five-ten', 'divide-chunks'].flatMap((id) => MathKit.problems(id))

test('exposes only DivisionMotion and returns markup without scripts, styles, ids or network', () => {
  assert.deepEqual(added, ['DivisionMotion'])
  const html = render({ a: 322, b: 7, op: '÷', answer: 46, family: 'divide-chunks' })
  assert.match(html, /^<figure class="qd" data-duration="\d+" data-step-ends="[\d,]+" data-route="chunks">/)
  assert.doesNotMatch(html, /<script|<style|<link|\sid=|\son[a-z]+=|https?:|url\(|undefined|NaN/i)
  assert.match(html, /<svg[^>]*aria-hidden="true"[^>]*focusable="false"/)
  assert.match(html, /<figcaption><span class="qd-sr">Find the tens, then the ones: worked division for 322 ÷ 7\.<\/span><ol class="qd-steps">/)
  parse(html)
})

test('times-table quotients stay as recall and other operations are ignored', () => {
  for (const p of MathKit.problems('divide-facts')) {
    assert.equal(render(p), '', MathKit.key(p))
    assert.equal(supports(p), false)
  }
  assert.equal(render({ a: 7, b: 8, op: '×', answer: 56 }), '')
  assert.equal(plan({ a: 68, b: 39, op: '+' }), null)
  assert.equal(supports({ a: 322, b: 7, op: '÷' }), true)
  assert.equal(supports({ a: 322, b: 7, op: '/' }), true)
  assert.equal(supports({ a: 323, b: 7, op: '÷' }), false)
})

test('each route follows its products.js method on the lesson examples', () => {
  const cases = [
    [{ a: 370, b: 10 }, 'shift', ['Divide 370 by 10: every digit moves one place right and the 0 drops off. 370 ÷ 10 = 37.']],
    [{ a: 185, b: 5 }, 'double-first', [
      'Double 185: 185 + 185 = 370.',
      'Divide 370 by 10: every digit moves one place right and the 0 drops off. 370 ÷ 10 = 37.',
    ]],
    [{ a: 240, b: 5 }, 'tens-first', [
      'Divide 240 by 10: every digit moves one place right and the 0 drops off. 240 ÷ 10 = 24.',
      'Each ten holds two fives, so double: 24 + 24 = 48.',
    ]],
    [{ a: 280, b: 7 }, 'tens', [
      '280 is 28 tens. Set the 0 aside to keep track of the tens.',
      '28 ÷ 7 = 4, so 28 tens ÷ 7 = 4 tens.',
      'Bring the 0 back: 4 tens is 40.',
    ]],
    [{ a: 322, b: 7 }, 'chunks', [
      'How many 70s fit in 322? 4 × 70 = 280 fits, but 5 × 70 = 350 is more than 322.',
      'Take away those 70s: 322 − 280 = 42 is left over.',
      'Each 70 is ten 7s, so 280 ÷ 7 = 40. Then 42 ÷ 7 = 6.',
      'Add the two parts: 40 + 6 = 46.',
    ]],
  ]
  for (const [q, route, steps] of cases) {
    const p = plan({ ...q, op: '÷' })
    assert.equal(p.route, route)
    assert.deepEqual(p.steps, [...steps, `${q.a} ÷ ${q.b} = ${q.a / q.b}`])
  }
})

test('the ÷10 shift moves each digit one place right and strikes the dropped 0', () => {
  const texts = finalTexts(render({ a: 370, b: 10, op: '÷' })).sort((p, q) => p.x - q.x)
  const top = texts.filter((t) => t.cls === 'qd-digit')
  const shifted = texts.filter((t) => t.cls === 'qd-new')
  const dropped = texts.filter((t) => t.cls === 'qd-drop')
  assert.deepEqual(top.map((t) => t.s), ['3', '7', '0'])
  assert.deepEqual(shifted.map((t) => t.s), ['3', '7'])
  const pitch = top[1].x - top[0].x
  shifted.forEach((t, i) => assert.equal(t.x, top[i].x + pitch, 'one place right'))
  assert.equal(dropped.length, 1)
  assert.equal(dropped[0].x, top[2].x + pitch, 'the 0 crosses the ones line')
  assert.equal((render({ a: 370, b: 10, op: '÷' }).match(/qd-strike/g) ?? []).length, 1)
})

test('whole tens keep the 0 in the ones place, and the chunk bar counts 10 × divisor blocks', () => {
  const tens = finalTexts(render({ a: 280, b: 7, op: '÷' }))
  const zeros = tens.filter((t) => t.s === '0')
  assert.equal(zeros.length, 2)
  assert.equal(zeros[0].x, zeros[1].x, 'the 0 comes back in the same place')
  assert.deepEqual(bottomRow(render({ a: 700, b: 7, op: '÷' })), ['1', '0', '0'])

  const html = render({ a: 322, b: 7, op: '÷' })
  const blocks = finalTexts(html).filter((t) => t.cls === 'qd-block-label')
  assert.deepEqual(blocks.map((t) => t.s), ['70', '70', '70', '70'])
  assert.deepEqual(finalTexts(html).filter((t) => t.cls === 'qd-part').map((t) => t.s), ['280', '42'])
  assert.deepEqual(bottomRow(html), ['40', '6', '46'])
  // The block that does not fit only appears during the animation.
  assert.match(html, /<g class="qd-tmp"[^>]*><g class="qd-on"[^>]*><g class="qd-off"[^>]*><rect class="qd-over"/)
})

test('every worked division practice problem matches its lesson route and ends on the answer', () => {
  const routeFor = {
    'Double, then divide by 10': 'double-first',
    'Divide by 10, then double': 'tens-first',
    'Divide a whole number of tens': 'tens',
    'Find the tens, then the ones': 'chunks',
  }
  const seen = new Map()
  let i = 0
  for (const q of worked()) {
    const label = MathKit.key(q)
    const p = plan(q)
    assert.ok(p, label)
    const lesson = ProductLessons[q.family].find((m) => m.accepts(q))
    // ÷10 and the chunk problems no lesson accepts (such as 45 ÷ 3) still get a worked visual.
    const expected = lesson ? routeFor[lesson.title] : q.b === 10 ? 'shift' : 'chunks'
    assert.equal(p.route, expected, label)
    seen.set(p.route, (seen.get(p.route) ?? 0) + 1)
    assert.ok(p.duration >= 2500 && p.duration <= 10000, `${label} ${p.duration}`)
    assert.equal(p.steps.at(-1), `${q.a} ÷ ${q.b} = ${q.answer}`)
    assert.ok(p.steps.every((s) => !/undefined|NaN|\d\.\d/.test(s)), label)

    if (i++ % 7 && p.route !== 'tens' && p.answer !== 100) continue
    const html = render(q)
    const row = bottomRow(html)
    if (p.route === 'chunks') {
      assert.equal(row.at(-1), String(q.answer), label)
      assert.equal(+row[0] + +row[1], q.answer, label)
    } else assert.equal(row.join(''), String(q.answer), label)
    assert.equal(+html.match(/data-duration="(\d+)"/)[1], p.duration, label)
    const times = [...html.matchAll(/<li[^>]*style="--t:([\d.]+)s/g)].map((m) => +m[1])
    assert.deepEqual(times, [...times].sort((x, y) => x - y), label)
    assert.ok(times.at(-1) * 1000 < p.duration, label)
    // Finished texts never sit on top of one another.
    const keys = new Set()
    for (const t of finalTexts(html)) {
      const key = `${t.x},${t.y}`
      assert.ok(!keys.has(key), `${label} overlaps at ${key}`)
      keys.add(key)
    }
    // The diagram fits a phone-width scene without shrinking digits too far.
    const [w] = html.match(/viewBox="0 0 (\d+)/).slice(1).map(Number)
    assert.ok(w <= 340, `${label} width ${w}`)
  }
  assert.deepEqual([...seen.keys()].sort(), ['chunks', 'double-first', 'shift', 'tens', 'tens-first'])
})

test('speed scales the timeline and invalid input is rejected', () => {
  const slow = plan({ a: 322, b: 7, op: '÷' }, { speed: 0.5 }).duration
  assert.ok(Math.abs(slow - 2 * plan({ a: 322, b: 7, op: '÷' }).duration) <= 2)
  assert.throws(() => render({ a: 323, b: 7, op: '÷' }), RangeError)
  assert.throws(() => render({ a: 322, b: 7, op: '÷', answer: 45 }), RangeError)
  assert.throws(() => render({ a: 32.2, b: 7, op: '÷' }), RangeError)
  assert.throws(() => render({ a: 322, b: 0, op: '÷' }), RangeError)
  assert.throws(() => render(null), TypeError)
  assert.throws(() => render({ a: 322, b: 7, op: '÷' }, { speed: 0 }), RangeError)
})

test('stylesheet is scoped, only transient copies start hidden, and reduced motion stops animation', () => {
  const css = fs.readFileSync(__dirname + '/division.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const rules = css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
  const selectors = rules
    .match(/[^{}]+(?=\{)/g)
    .map((s) => s.trim())
    .filter((s) => !s.startsWith('@media'))
  for (const group of selectors)
    for (const s of group.split(',')) assert.match(s.trim(), /^(\.qd\b|:not\(\.play-once\) > \.qd\b)/, s)
  assert.ok([...css.matchAll(/@keyframes (\S+)/g)].every((m) => m[1].startsWith('qd-')))
  const hidden = [...rules.matchAll(/([^{}]+)\{[^}]*opacity:\s*0;/g)].map((m) => m[1].trim())
  assert.deepEqual(hidden, ['.qd .qd-tmp'])
  assert.match(css, /\.qd \.qd-tmp \{\s*opacity: 0;\s*animation: qd-window var\(--d\) linear var\(--t\);\s*\}/)
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{[^}]*animation: none !important;/)
  assert.doesNotMatch(css, /qd-ghost|qd-bow|qd-grow/)
})

test('animation avoids ghost merges, digit overlays, and clipping across all routes and speeds', () => {
  const parseStyle = (s) => Object.fromEntries(
    (s || '').split(';').filter((p) => p.includes(':')).map((p) => {
      const i = p.indexOf(':')
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()]
    }),
  )
  const visibleBoxesAt = (node, tSec, acc = { x: 0, y: 0, op: 1, s: 1 }) => {
    const cls = classes(node)
    const st = parseStyle(node.attrs?.style)
    const t0 = parseFloat(st['--t'] || 0)
    const d = parseFloat(st['--d'] || 0.4)
    const u = d > 0 ? Math.max(0, Math.min(1, (tSec - t0) / d)) : tSec >= t0 ? 1 : 0
    let { x, y, op, s } = acc
    if (cls.includes('qd-tmp') && (tSec < t0 || tSec > t0 + d)) op = 0
    if (cls.includes('qd-on')) {
      const s0 = parseFloat(st['--s0'] || 0.55)
      if (u === 0) { op = 0; s *= s0 }
      else if (u < 1) { op *= u; s *= s0 + (1 - s0) * u }
    }
    if (cls.includes('qd-off') && u > 0) {
      const s1 = parseFloat(st['--s1'] || 0.6)
      op *= 1 - u
      s *= 1 + (s1 - 1) * u
    }
    if (cls.includes('qd-fade')) op *= u
    if (cls.includes('qd-dim')) op *= 1 - 0.55 * u
    if (cls.includes('qd-x')) x += parseFloat(st['--dx'] || 0) * (1 - u)
    if (cls.includes('qd-y')) y += parseFloat(st['--dy'] || 0) * (1 - u)
    const out = []
    if (node.tag === 'text' && op > 0.02) {
      const str = content(node)
      const fs = parseFloat(node.attrs['font-size'])
      const w = str.length * 0.58 * fs * s
      const h = 0.72 * fs * s
      const cx = parseFloat(node.attrs.x) + x
      const baseY = parseFloat(node.attrs.y) + y
      const anchor = cls.includes('qd-note') ? 'start' : cls.includes('qd-op-small') ? 'end' : 'middle'
      const x1 = anchor === 'start' ? cx : anchor === 'end' ? cx - w : cx - w / 2
      out.push({ str, x1, x2: x1 + w, y1: baseY - h, y2: baseY })
    }
    for (const c of node.children ?? []) if (c.tag) out.push(...visibleBoxesAt(c, tSec, { x, y, op, s }))
    return out
  }

  const samples = [
    { a: 370, b: 10, op: '÷' },
    { a: 1000, b: 10, op: '÷' },
    { a: 185, b: 5, op: '÷' },
    { a: 495, b: 5, op: '÷' },
    { a: 240, b: 5, op: '÷' },
    { a: 500, b: 5, op: '÷' },
    { a: 280, b: 7, op: '÷' },
    { a: 700, b: 7, op: '÷' },
    { a: 322, b: 7, op: '÷' },
    { a: 1188, b: 12, op: '÷' },
    { a: 26, b: 2, op: '÷' },
  ]
  for (const speed of [1, 0.65]) {
    for (const q of samples) {
      const html = render(q, { speed })
      assert.doesNotMatch(html, /qd-ghost|qd-bow|qd-grow/, MathKit.key(q))
      assert.match(html, /qd-glow/, MathKit.key(q))
      const svg = parse(html).children[0].children[0]
      const [, , vw, vh] = svg.attrs.viewBox.split(' ').map(Number)
      const totalSec = plan(q, { speed }).duration / 1000
      for (let t = 0; t <= totalSec; t += 0.05) {
        const boxes = visibleBoxesAt(svg, t)
        for (let i = 0; i < boxes.length; i++) {
          const a = boxes[i]
          assert.ok(a.x1 >= -1 && a.x2 <= vw + 1 && a.y1 >= -1 && a.y2 <= vh + 1, `${MathKit.key(q)} clipped at t=${t}`)
          for (let j = i + 1; j < boxes.length; j++) {
            const b = boxes[j]
            const overlaps = a.x1 < b.x2 - 0.5 && a.x2 > b.x1 + 0.5 && a.y1 < b.y2 - 0.5 && a.y2 > b.y1 + 0.5
            assert.ok(!overlaps, `${MathKit.key(q)} (${speed}x) overlapped "${a.str}" and "${b.str}" at t=${t.toFixed(2)}`)
          }
        }
      }
    }
  }
})

// Every timed interval in the markup, in seconds: animation groups, windows, strokes and captions.
function intervals(html) {
  const out = []
  const vars = (n) => Object.fromEntries((n.attrs?.style ?? '').split(';').filter(Boolean).map((kv) => kv.split(':')).map(([k, v]) => [k, parseFloat(v)]))
  const walk = (n) => {
    const cls = classes(n)
    const v = vars(n)
    if (cls.some((c) => /^qd-(on|off|fade|x|y|sx|dim|draw|tmp)$/.test(c))) out.push([v['--t'], v['--t'] + v['--d']])
    if (n.tag === 'li') out.push([v['--t'], v['--t'] + 0.4])
    if (n.tag === 'li' && v['--t2'] !== undefined) out.push([v['--t2'], v['--t2'] + 0.4])
    for (const c of n.children ?? []) walk(c)
  }
  walk(parse(html))
  return out
}

test('every division lesson gets one mark per step and no animation runs across a mark', () => {
  let checked = 0
  for (const id of ['divide-by-five-ten', 'divide-chunks'])
    for (const level of ProductLessons[id])
      for (const p of MathKit.problems(id).filter(level.accepts)) {
        const html = render(p)
        const marks = html.match(/data-step-ends="([\d,]+)"/)[1].split(',').map(Number)
        assert.deepEqual(marks, plan(p).marks)
        assert.equal(marks.length, level.steps(p).length, `${level.title}: ${MathKit.key(p)}`)
        assert.deepEqual(marks, [...marks].sort((x, y) => x - y))
        assert.equal(marks.at(-1), plan(p).duration)
        const spans = intervals(html)
        for (const m of marks.slice(0, -1))
          for (const [s, e] of spans)
            assert.ok(!(s * 1000 < m - 1 && e * 1000 > m + 1), `${MathKit.key(p)}: ${s}–${e}s crosses ${m}ms`)
        checked++
      }
  assert.ok(checked > 300, checked)
})
