// 每个课件有自己的弹幕层。保留在途节点，收到重复快照时不会重新播放。
(function(){
 'use strict';
 window.mountFlow=function(layer){
   let generation='',highest=0,timer,queue=[],lane=0;
   const items=new Map();
   const remove=id=>{items.get(id)?.remove();items.delete(id);};
   function reset(){
     clearTimeout(timer);queue=[];lane=0;
     for(const id of items.keys())remove(id);
   }
   function pump(){
     clearTimeout(timer);
     const width=layer.clientWidth||900;
     const height=layer.clientHeight||320;
     const tracks=height<220?2:height<360?3:4;
     const safe=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
     const now=Date.now();
     while(queue.length){
       const next=queue[0];
       if(now-next.arrived>12000){queue.shift();continue;}
       let index=-1;
       for(let i=0;i<tracks;i++){
         const n=(lane+i)%tracks;
         if(!Array.from(items.values()).some(el=>+el.dataset.lane===n)){index=n;break;}
       }
       if(index<0)break;
       lane=(index+1)%tracks;queue.shift();
       const node=document.createElement('span');
       node.className='flight';node.dataset.lane=index;node.dataset.message=next.id;
       node.textContent=next.content;
       node.style.top=(6+index*76/tracks)+'%';
       layer.appendChild(node);items.set(next.id,node);
       const length=node.offsetWidth||Math.max(120,next.content.length*20);
       const seconds=safe?5:Math.min(24,Math.max(5,(width+length)/Math.max(95,width/7)));
       node.style.animationDuration=seconds+'s';
       const done=()=>{
         if(items.get(next.id)!==node)return;
         remove(next.id);pump();
       };
       node.addEventListener('animationend',done,{once:true});
       setTimeout(done,seconds*1000+350);
     }
     if(queue.length)timer=setTimeout(pump,350);
   }
   function refresh(posts,scene){
     if(generation!==scene){reset();generation=scene;}
     const valid=new Set(posts.map(p=>p.id));
     for(const id of items.keys())if(!valid.has(id))remove(id);
     queue=queue.filter(p=>valid.has(p.id));
     for(const post of posts){
       if(post.id<=highest)continue;
       highest=post.id;
       queue.push({...post,arrived:Date.now()});
     }
     // 高峰时优先展示最新文字，不长时间堆积在下一页。
     if(queue.length>24)queue=queue.slice(-24);
     pump();
   }
   return {refresh,reset};
 };
})();
