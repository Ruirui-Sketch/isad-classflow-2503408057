/* 同一页只挂一个同步器。以课次＋弹幕批次隔离缓存，撤下通过可见 ID 集合同步。 */
(function(g){
function flow(){
 let cursor=0,epoch='',seen=new Map()
 return {since:()=>cursor,merge(d){
   let key=d.k+':'+d.epoch
   if(epoch!==key){epoch=key;seen.clear()}
   const live=new Set(d.visible)
   for(let m of d.msgs)if(m.id>cursor&&live.has(m.id))seen.set(m.id,m)
   for(let m of d.msgs)cursor=Math.max(cursor,m.id)
   for(let id of seen.keys())if(!live.has(id))seen.delete(id)
   return Array.from(seen.values())
 }}}
function poll(task,report,env=document,clock=window){
 let busy=false,timer=null,fail=0,halt=false,queued=false
 function schedule(delay){clock.clearTimeout(timer);timer=clock.setTimeout(run,delay)}
 async function run(){
   clock.clearTimeout(timer)
   if(halt||env.hidden)return
   if(busy){queued=true;return}
   busy=true
   try{await task();fail=0;report('')}
   catch(e){fail++;report(fail>=3?'同步暂停，检查服务后点重试':('网络中断，正在重试 · '+fail))}
   finally{busy=false;if(!halt&&!env.hidden&&fail<3)schedule(queued?0:1000*2**fail);queued=false}
 }
 function wake(){if(fail<3&&!env.hidden)run()}
 env.addEventListener('visibilitychange',wake);run()
 return {retry(){fail=0;return run()},stop(){halt=true;clock.clearTimeout(timer);env.removeEventListener('visibilitychange',wake)}}
}
g.ClassSync={flow,poll}
})(globalThis)

