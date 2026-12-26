/* 本机适配器。保持原有 8 个调用入口，不加载生产 SDK。 */
(function () {
  'use strict';
  let identity = null;
  const view=location.pathname.split('/')[1];
  const config = {defaultRoom:'DEMO01', pollMs:2000};
  async function request(path, body, csv=false) {
    const ctrl = new AbortController();
    const timer = setTimeout(()=>ctrl.abort(),8000);
    try {
      const response = await fetch(path, {
        method: body ? 'POST':'GET', cache:'no-store', signal:ctrl.signal,
        headers:{'Content-Type':'application/json','X-ClassFlow':'local','X-CF-View':view},
        body:body ? JSON.stringify(body) : undefined
      });
      if (!response.ok) {
        if (response.status===401) identity=null;
        const err = new Error((await response.json()).error || '请求未完成');
        err.status=response.status;
        throw err;
      }
      return csv ? await response.blob() : await response.json();
    } finally { clearTimeout(timer); }
  }
  // 操作开始时生成编号。网络重试必须使用同一份负载。
  async function write(name, data) {
    data.requestId = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    for (let i=0; ;i++) {
      try {return await request('/api/'+name,data);}
      catch(e) {
        if (i>=3 || (e.status && e.status<500)) throw e;
        await new Promise(resolve=>setTimeout(resolve,2000*2**i));
      }
    }
  }
  function poll(task,ms=config.pollMs) {
    let timer, stopped=false, pending=false, errors=0;
    async function run() {
      if(stopped || pending || document.hidden) return;
      clearTimeout(timer); pending=true;
      try {await task(); errors=0;}
      catch(e){errors++;}
      finally {
        pending=false;
        if(!stopped && errors<4) timer=setTimeout(run, errors ? 2000*2**(errors-1):ms);
        else if(!stopped) window.dispatchEvent(new Event('cf-offline'));
      }
    }
    document.addEventListener('visibilitychange',run);
    run();
    return ()=>{stopped=true;clearTimeout(timer);document.removeEventListener('visibilitychange',run);};
  }
  const ready = async()=>{identity=await request('/api/session');return identity;};
  window.ClassFlowCloud={
    overview:()=>request('/api/overview',{}),
    myChoices:()=>request('/api/myChoices',{}),
    config,ready,getIdentity:()=>identity,
    async login(role,room,nickname,code){identity=await request('/api/login',{role,room,nickname,code});return identity;},
    async clearIdentity(){await request('/api/logout',{});identity=null;},
    presentation:after=>request('/api/presentation',{after}),
    control:settings=>request('/api/control',settings),
    inbox:()=>request('/api/inbox',{}),
    ask:text=>write('ask',{text}),
    reply:(id,text)=>request('/api/reply',{id,text}),
    sendDanmaku:(text,epoch)=>write('sendDanmaku',{text,epoch}),
    async fetchDanmaku(sinceId=0,limit=50){
      const rows=await request('/api/fetchDanmaku',{sinceId,limit});
      return rows.map(x=>({...x,visible:!!x.visible}));
    },
    hideDanmaku:id=>request('/api/hideDanmaku',{id}),
    publishQuestion:q=>write('publishQuestion',q),
    fetchQuestions:(sinceId=0)=>request('/api/fetchQuestions',{sinceId}),
    withdrawQuestion:id=>request('/api/withdrawQuestion',{id}),
    submitAnswer:(questionId,choice,seatCode)=>write('submitAnswer',{questionId,choice,seatCode}),
    ticket:(id,seat)=>request('/api/ticket',{id,seat}),
    fetchAnswers:questionId=>request('/api/fetchAnswers',{questionId}),
    getStats:(room,id)=>request('/demo/rooms/'+encodeURIComponent(room)+'/questions/'+Number(id)+'/stats'),
    exportStats:id=>request('/demo/stats/'+encodeURIComponent(id)+'/csv',undefined,true),
    archive:()=>request('/api/archive',{}),poll
  };
}());
