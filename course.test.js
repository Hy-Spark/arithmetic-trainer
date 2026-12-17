const { test } = require('node:test')
const assert = require('node:assert/strict')
for (const file of ['math','sums','products','lessons','evidence','course'])require('./'+file)
const empty=()=>({history:[],reviews:{},lessons:{}})
test('course starts with a method, progresses lesson by lesson and never requires a drill',()=>{
 const s=empty()
 const course=Course.build(s)
 assert.equal(course.next.action,'learn:add-bridge:0')
 assert.equal(new Set(course.lessons.map(l=>l.action)).size,21)
 for(const [i,l] of course.lessons.entries()){
   assert.equal(Course.build(s).count,i)
   assert.equal(Course.build(s).next.action,l.action)
   Course.record(s,l.id,l.index,2,[])
   assert.equal(Course.build(s).next.action,l.action)
   Course.record(s,l.id,l.index,3,[])
 }
 assert.equal(Course.build(s).next,undefined)
 assert.equal(Course.build(s).count,21)
})
test('credit carries forward across versions and weaker replays, skipping only passed lessons',()=>{
 const s=empty()
 s.lessons['subtract-facts:1']={score:3}
 s.lessons['multiply-place:1']={score:3}
 Course.record(s,'subtract-facts',0,1,['new'])
 assert.deepEqual(s.lessons['subtract-facts:1'],{score:1,best:3,seen:['new']})
 assert.equal(Course.build(s).count,1)
 assert.equal(Course.build(s).next.id,'add-bridge')
})
