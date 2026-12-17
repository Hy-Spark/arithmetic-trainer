function jumpScene(p, steps) {
  const jumps = steps.slice(0, -1).map((s) => s.answer)
  let position = p.b
  const width = 312 / jumps.length
  const arcs = jumps
    .map((distance, i) => {
      position += distance
      const x = 24 + i * width
      return `<g transform="translate(${x} 0)" style="--start:${i * 1.25 + 0.25}s">
      <path class="arc" pathLength="1" d="M 0 81 Q ${width / 2} 6 ${width} 81" />
      <text class="delta" x="${width / 2}" y="31">+${distance}</text>
      <g class="landing"><circle cx="${width}" cy="81" r="4"/><text x="${width}" y="108">${position}</text></g>
    </g>`
    })
    .join('')
  return `<svg class="jump-scene" viewBox="0 0 360 128" role="img" aria-label="From ${p.b} to ${p.a}, add ${jumps.join(' then ')}.">
  <path d="M12 81H348" stroke="#bdb6ec" stroke-width="2"/>
  <circle cx="24" cy="81" r="4"/><text x="24" y="108">${p.b}</text>${arcs}</svg>
  <div class="motion-total" style="--start:${jumps.length * 1.25 + 0.15}s">${jumps.join(' + ')} = ${p.answer}</div>`
}
function shiftScene(p) {
  const by = 10 - (p.b % 10)
  return `<div class="shift-scene">
    <div class="shift-pair"><b>${p.a}</b>−<b>${p.b}</b></div>
    <div class="shift-pair shift-increase"><span>↓ +${by}</span><span></span><span>↓ +${by}</span></div>
    <div class="shift-pair shift-new"><b>${p.a + by}</b>−<b>${p.b + by}</b></div>
    <div class="motion-total" style="--start:2.2s">Same difference · ${p.answer}</div></div>`
}
function visual(p, method, options) {
  if (!MathKit.trainable(p) || recallOnly(p.family)) return ''
  let scene = ''
  if (method?.visual === 'jumps') scene = jumpScene(p, method.steps(p))
  else if (method?.visual === 'shift') scene = shiftScene(p)
  else if (p.op === '+' || p.op === '−') scene = globalThis.Columns?.render(p)
  else if (p.op === '×') scene = globalThis.ProductMotion?.render(p)
  else if (p.op === '÷') scene = globalThis.DivisionMotion?.render(p)
  if (!scene) return ''
  return player(p, scene, method, options)
}
function recallAnimation(p) {
  return player(
    p,
    `<div class="recall-scene">${expression(p)} = <b>${p.answer}</b></div>`,
  )
}

function player(p, scene, method, { part = 0, mode = 'walk' } = {}) {
  const { a, b, op, answer, family } = p
  const level = method ? Lessons.levels[family].indexOf(method) : -1
  const data = encodeURIComponent(
    JSON.stringify({ a, b, op, answer, family, level }),
  )
  return `<div class="motion" data-problem-info="${data}" data-part="${part}" data-mode="${mode}">
    <div class="scene" aria-hidden="true">${scene}</div>
    <div class="instruction" aria-live="polite"></div>
    <div class="step-tools"></div></div>`
}

const timelines = new WeakMap()
function attachPlayer(scene) {
  const box = scene.closest('.motion')
  if (!box || timelines.has(box)) return
  const p = JSON.parse(decodeURIComponent(box.dataset.problemInfo))
  const method = Lessons.levels[p.family]?.[p.level]
  // Reduced motion still gets each stage automatically, with travel removed.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce) {
    scene.classList.add('play-once')
    scene.querySelector('.qc')?.classList.add('play-once')
  }
  const animations = scene.getAnimations({ subtree: true })
  const end = Math.max(
    0,
    ...animations.map((a) => a.effect.getComputedTiming().endTime),
  )
  const captions = [...scene.querySelectorAll('figcaption li')]
  const steps = method
    ? method.steps(p).map((s) => s.explanation)
    : captions.map((el) => el.textContent)
  // Expressions without a dedicated lesson follow their native diagram captions.
  const marks = scene
    .querySelector('.qc')
    ?.dataset.stepEnds?.split(',')
    .map(Number)
  const bounds = method
    ? StepTiming.bounds(p, method, scene)
    : (marks ?? [
        ...captions
          .slice(1)
          .map((el) => parseFloat(el.style.getPropertyValue('--t')) * 1000),
        end,
      ])
  if (steps.length) box.classList.add('narrated')
  else box.classList.add('single-reveal')
  for (const a of animations) {
    a.pause()
    if (reduce) {
      const frames = a.effect.getKeyframes()
      if (
        frames.some((f) => f.transform || f.translate || f.strokeDashoffset)
      ) {
        a.effect.setKeyframes(
          frames.map((f) => ({ ...f, easing: 'steps(1,end)' })),
        )
      }
    }
  }
  const timeline = { animations, steps, bounds, frame: 0, p, method }
  timelines.set(box, timeline)
  showPart(box, Number(box.dataset.part))
}

function showPart(box, part) {
  const t = timelines.get(box)
  if (!t || part >= t.bounds.length) return
  cancelAnimationFrame(t.frame)
  box.dataset.part = part
  const start = t.bounds[part - 1] ?? 0
  const end = t.bounds[part]
  const mode = box.dataset.mode
  if (mode === 'example')
    box.closest('.worked-example').querySelector('.step-question').textContent =
      t.method.steps(t.p)[part].prompt
  const last = part === t.bounds.length - 1
  const instruction = box.querySelector('.instruction')
  const tools = box.querySelector('.step-tools')
  if (t.steps.length) {
    instruction.innerHTML = `<span>Step ${part + 1} of ${t.steps.length}</span> ${t.steps[part]}`
  } else instruction.textContent = expression(t.p) + ' = ' + t.p.answer
  const replay = `<button class="link replay" type="button" data-go="replay" aria-label="Replay this step">${icon('M3 11a9 9 0 1 1 2 7M3 4v7h7', 21)}</button>`
  const next =
    !last && mode !== 'guided'
      ? button('next-step', 'Next step ' + arrow, 'primary')
      : last && mode === 'example'
        ? button('guide', 'Try it with guidance ' + arrow, 'primary')
        : ''
  tools.innerHTML =
    replay +
    (mode === 'guided'
      ? button(
          'advance',
          (last ? 'Start the check' : 'Next step') + ' ' + arrow,
          'primary',
        )
      : next)
  const paint = (time) => {
    for (const a of t.animations) a.currentTime = time
  }
  // A shared clock stops every track at the same boundary, including delayed
  // highlights. Advancing early finishes the previous step immediately.
  const origin = performance.now()
  const duration = Math.min(4200, Math.max(850, (end - start) * 1.1))
  function draw(now) {
    if (!box.isConnected) return
    const fraction = Math.min(1, Math.max(0, (now - origin) / duration))
    paint(start + (end - start) * fraction)
    if (fraction < 1) t.frame = requestAnimationFrame(draw)
  }
  draw(origin)
}

function observeMotion(root) {
  new MutationObserver((changes) => {
    for (const change of changes)
      for (const node of change.addedNodes) {
        if (node.nodeType !== 1 || !node.isConnected) continue
        if (node.matches('.scene')) attachPlayer(node)
        else node.querySelectorAll('.scene').forEach(attachPlayer)
      }
  }).observe(root, { childList: true, subtree: true })
}
