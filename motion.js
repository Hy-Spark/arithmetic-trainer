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
function visual(p, method) {
  if (!MathKit.trainable(p) || recallOnly(p.family)) return ''
  let scene = ''
  if (method?.visual === 'jumps') scene = jumpScene(p, method.steps(p))
  else if (method?.visual === 'shift') scene = shiftScene(p)
  else if (p.op === '+' || p.op === '−') scene = globalThis.Columns?.render(p)
  else if (p.op === '×') scene = globalThis.ProductMotion?.render(p)
  else if (p.op === '÷') scene = globalThis.DivisionMotion?.render(p)
  if (!scene) return ''
  return player(p, scene)
}
function recallAnimation(p) {
  return player(
    p,
    `<div class="recall-scene">${expression(p)} = <b>${p.answer}</b></div>`,
  )
}
function player(p, scene) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  return `<div class="motion"><div class="scene">${scene}</div>
   <div class="play-tools">
   <button class="link replay" type="button" data-go="replay" aria-label="Replay animation for ${expression(p)}">${reduced ? 'Play animation' : '↻ Replay'}</button>
   <button class="link" type="button" data-go="pause">Pause</button>
   <select aria-label="Animation speed" class="play-rate">${[0.4, 0.65, 1].map((r) => `<option value="${r}" ${(state.playRate ?? 0.65) === r ? 'selected' : ''}>${r}×</option>`).join('')}</select></div></div>`
}
function setRate(scene) {
  for (const a of scene.getAnimations({ subtree: true }))
    a.playbackRate = state.playRate ?? 0.65
}
function pauseMotion(button) {
  const paused = button.textContent === 'Resume'
  const scene = button.closest('.motion').querySelector('.scene')
  for (const a of scene.getAnimations({ subtree: true })) {
    if (a.playState === 'finished') continue
    if (paused) a.play()
    else a.pause()
  }
  button.textContent = paused ? 'Pause' : 'Resume'
  if (run) document.querySelector('#answer').focus()
}
function observeMotion(root) {
  new MutationObserver((changes) => {
    for (const change of changes)
      for (const node of change.addedNodes) {
        if (node.nodeType !== 1 || !node.isConnected) continue
        if (node.matches('.scene')) setRate(node)
        else node.querySelectorAll('.scene').forEach(setRate)
      }
  }).observe(root, { childList: true, subtree: true })
}
