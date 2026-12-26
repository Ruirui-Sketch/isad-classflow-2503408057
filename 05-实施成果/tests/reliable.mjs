import assert from 'node:assert/strict'
import '../sync.js'
const flow=ClassSync.flow(),items=[{id:1},{id:2}]
const msg=(arr,ids)=>({k:1,epoch:1,visible:ids,msgs:arr})
assert.equal(flow.merge(msg(items,[1,2])).length,2)
assert.equal(flow.merge(msg(items,[1,2])).length,2)
assert.equal(flow.since(),2)
assert.deepEqual(flow.merge(msg([],[2])),[items[1]])
console.log('A2-1 PASS 最大 id 去重、撤下同步')
let events=new Map(),tasks=new Map(),n=0,down=false,notes=[],frame=()=>new Promise(r=>setTimeout(r,5))
const env={hidden:false,addEventListener:(e,f)=>events.set(e,f),removeEventListener:e=>events.delete(e)}
let id=0
const timer={setTimeout(fn){tasks.set(++id,fn);return id},clearTimeout(i){tasks.delete(i)}}
let poll=ClassSync.poll(async()=>{n++;if(down)throw Error()},t=>notes.push(t),env,timer)
await frame()
for(let i=0;i<10;i++){events.get('visibilitychange')();await frame();assert.equal(tasks.size,1)}
env.hidden=true
await Array.from(tasks.values())[0]()
assert.equal(tasks.size,0)
let before=n;env.hidden=false;events.get('visibilitychange')();await frame()
assert.equal(n,before+1);console.log('A2-2 PASS 可见补拉一次，持续只有一个定时器')
down=true
for(let i=0;i<3;i++)await Array.from(tasks.values())[0]()
assert.equal(tasks.size,0);assert.match(notes.at(-1),/暂停/)
down=false;await poll.retry();assert.equal(tasks.size,1);poll.stop()
assert.equal(tasks.size+events.size,0);console.log('A2-3 PASS 三次失败停止、重试恢复、解绑')

