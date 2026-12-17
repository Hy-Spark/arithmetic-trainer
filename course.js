;(() => {
  const chapters = [
    ['Addition', ['add-bridge','add-place']],
    ['Subtraction',['subtract-facts','subtract-place','subtract-bridge']],
    ['Multiplication', ['multiply-place', 'multiply-round', 'multiply-by-ten']],
    ['Division', ['divide-by-five-ten', 'divide-chunks']],
  ]
  // Only count checks from the current version of a method.
  function levelKey(id, n) {
    if (id === 'subtract-facts') return 'subtract-facts:1'
    if (
      (id === 'multiply-place' && n === 1) ||
      id.startsWith('add-') ||
      id === 'subtract-place'
    )
      return 'columns:' + id + ':' + n
    return id + ':' + n
  }
  function record(state, id, n, score, seen) {
    state.lessons ||= {}
    const key = levelKey(id, n)
    const old = state.lessons[key]
    state.lessons[key] = {
      score,
      best: Math.max(score, old?.best ?? old?.score ?? 0),
      seen,
    }
  }
  function build(state, evidence = globalThis.Evidence) {

    const lessons = []
    const stages=chapters.map(([name,ids])=>{
      const rows=[]
      for(const id of ids) {
        const skill=MathKit.families.find(f=>f.id===id)
        Lessons.levels[id].forEach((level,n)=>{
          const prior=state.lessons?.[levelKey(id,n)]
          const [a,b]=level.example
          const row={id,index:n,number:lessons.length+1,chapter:name,level,
            example:[a,skill.op,b].join(' '),action:'learn:'+id+':'+n,
            passed:(prior?.best??prior?.score)===3,tried:!!prior}
          rows.push(row)
          lessons.push(row)
        })
      }
      return {name,rows,count:rows.filter(row=>row.passed).length}
    })
    const skills=chapters.flatMap(([,ids])=>ids).map(id=>({
      id,...evidence.forSkill(state,id),
      complete:lessons.filter(l=>l.id===id).every(l=>l.passed)
    }))
    return {lessons,skills,stages,next:lessons.find(l=>!l.passed),
      count:lessons.filter(l=>l.passed).length,retained:skills.filter(f=>f.complete&&f.retained).length}
  }
  globalThis.Course={build,levelKey,record}
})()
