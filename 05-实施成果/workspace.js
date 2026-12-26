// 本机多页面工作台。URL 决定视图，服务端会话决定权限。
window.startWorkspace=async function(core){
 'use strict';
 const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)];
 const {esc,toast,roster,STATUS}=core, root=$('workspace'), api=window.ClassFlowCloud;
 const path=location.pathname, student=path.startsWith('/student'),me=student?'/student':'/teacher',base=me+'/';
 const qnum=x=>'Q'+String(x).padStart(2,'0'),goto=p=>{location.href=new URL(p,location.href).href;};
 const title=t=>{document.title=t+' · ClassFlow';},on=(k,fn)=>{$(k).onclick=fn;};
 const a=(url,name,alt='')=>`<a href="${esc(url)}" class="act ${alt}">${name}</a>`;
 const btn=(id,t,alt='')=>`<button type="button" class="act ${alt}" id="${id}">${t}</button>`;
 const msg=(h,p)=>`<div class="blank"><b>${h}</b><p>${p}</p></div>`;
 const qid=Number(new URL(location.href).searchParams.get('q'));
 const time=ms=>new Date(ms).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
 const symbols={
 overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 import:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',attendance:'M9 6h11M9 12h11M9 18h11M2 5l2 2 2-3M2 11l2 2 2-3M2 17l2 2 2-3',
 questions:'M4 3h16v18H4zM8 8h8m-8 4h8m-8 4h4',create:'M12 3v18M3 12h18',
 stats:'M3 20h18M6 16v-5m6 5V4m6 12V8',wall:'M3 4h18v13H9l-6 4zM8 9h8m-8 4h4',
 storage:'M4 3h16v7H4zM4 14h16v7H4zM8 6v1m0 10v1',lessons:'M2 4l10 3 10-3v14l-10 3-10-3zm10 3v14',
 answer:'M4 20l4-1L21 6l-3-3L5 16zM15 6l3 3',exit:'M10 4H3v16h7m-1-8h12l-5-5m5 5-5 5'};
 const icon=k=>`<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[k]}"/></svg>`;
 const art=k=>$(k+'Art').innerHTML;
 function download(data,name){
   const link=document.createElement('a'),url=URL.createObjectURL(data);
   link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),1800);
 }
 function failure(e){
   if(e.status===401){location.reload();return;}
   toast(e.message||'请求未完成，请检查本机服务','warn');
 }
 async function task(b,job){
   if(b.disabled)return;
   b.disabled=true;
   try{await job();}catch(e){failure(e);}finally{b.disabled=false;}
 }
 function track(fn){
   window.addEventListener('cf-offline',()=>{
     toast('同步已暂停，请检查本机服务后刷新页面','warn');
   });
   const stop=api.poll(async()=>{try{await fn();}catch(e){if(e.status===401){location.reload();return;}throw e;}});
   window.addEventListener('pagehide',stop,{once:true});
 }
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
 if(path==='/'||path==='/v33'||path==='/index.html'){
   $('home').hidden=true;
   root.innerHTML=`<section class="welcome"><div class="tagline">ClassFlow 3.3 · 信息系统分析与设计</div><h1>欢迎来到课堂</h1>
   <p>选择你的身份，进入相应的课堂空间。</p>
   <div class="roles">${[['board','教师','同步讲课、管理弹幕、查看学情。','/teacher'],['book','学生','跟随课件、回答随堂题、私下提问。','/student']].map(([k,n,d,p])=>`<a href="${p}" class="role ${k}"><div class="drawing">${art(k)}</div><div class="inside"><div><b>${n}端</b><span>${d}</span></div><strong aria-hidden="true">↗</strong></div></a>`).join('')}</div>
   <small>本机模拟 · 只使用虚构数据。教师端和学生端可以分别在两个标签页中打开。</small></section>`;
   return;
 }
 if(path==='/lessons'){
   title('教材与练习');
   const t=['信息系统与智能体概述','规划与可行性','需求分析','总体设计与架构','知识库与提示词','记忆与多模态','工作流与多智能体','低代码与 AI 编程','实施测试与项目管理','实验体系','场景项目包','课程实验环境'];
   root.innerHTML=`<section class="library"><h1>教材与练习</h1><p>点击后在新标签页打开课程教材，需要联网。</p><div class="lessonGrid">${t.map((v,i)=>`<a class="sheet" target="_blank" rel="noopener noreferrer" href="https://dsdh-ar.github.io/ISAD/html%E6%95%99%E6%9D%90/${i<9?'ch0'+(i+1):['lab-redesign','project-packs','课程实验环境'][i-9]}.html"><span>${i<9?'第 0'+(i+1)+' 章':'实践资源'} ↗</span><b>${v}</b></a>`).join('')}</div></section>`;
   return;
 }
 let identity;
 try{identity=await api.ready();}catch(e){root.innerHTML=msg('本机服务未连接','请运行 start.cmd 后刷新。');return;}
 if(path==='/teacher/screen'&&identity?.role!=='teacher'){
   $('home').hidden=true;
   root.innerHTML=msg('投屏已暂停','请在教师工作区登录后重新打开投屏页。');
   return;
 }
 if(!identity||identity.role!==(student?'student':'teacher')){
   const role=student?'学生':'教师';title(role+'登录');
   root.innerHTML=`<section class="entry sheet"><div class="drawing ${student?'book':'board'}">${art(student?'book':'board')}</div><form id="login">
   <small>课堂号　DEMO01</small><h1>${role}进入课堂</h1>
   ${student?'<label>课堂昵称<input id="nickname" placeholder="例如 小禾" maxlength="40" autocomplete="off" required></label><p>请使用虚构昵称，答题记录与当前会话关联。</p>':
   '<label>教师登录码<input type="password" id="pin" autocomplete="off" placeholder="粘贴文件中的第一行" required></label><p>打开运行目录下的 <b>local-only → 教师登录码.txt</b>。每两分钟或使用后换码。此演示只有一个教师角色，登录后可用一小时。</p>'}
   <div class="err" role="alert" id="loginError"></div><button class="act" id="enter">进入${role}端　→</button></form></section>`;
   $('login').onsubmit=async e=>{
     e.preventDefault();$('enter').disabled=true;
     try{
       if(student){try{Object.keys(sessionStorage).filter(k=>k.startsWith('draft:')).forEach(k=>sessionStorage.removeItem(k));}catch{}}
       await api.login(student?'student':'teacher','DEMO01',student?$('nickname').value.trim():'演示教师',student?'':$('pin').value);
       location.reload();
     }catch(err){$('loginError').textContent=err.message;if(!student)$('pin').value='';}
     finally{$('enter').disabled=false;}
   };
   return;
 }
 const nav=student?[['','我的课堂'],['wall','提问与弹幕']]:
   [['','课堂概览'],['lesson','授课与投屏'],['wall','互动管理'],['import','导入名单'],['attendance','名单与考勤'],['create','发布题目'],['questions','题目管理'],['stats','答题统计'],['storage','数据备份']];
 const current=path.split('/')[2]||'';
 root.innerHTML=`<div class="layout"><aside><div class="who"><span>${student?'学':'师'}</span><div><b>${esc(identity.nickname)}</b><small>${student?'学生':'教师'}工作区</small></div></div>
   <nav>${nav.map(([k,v])=>`<a href="${k?base+k:me}" ${(k===current||(student&&!k&&current==='answer'))?'aria-current="page"':''}>${icon(k==='lesson'?'lessons':k||'overview')}${v}</a>`).join('')}
   <button id="logout">${icon('exit')}退出登录</button></nav></aside>
   <div class="desk"><div id="caption"></div><div id="content"></div></div></div>`;
 on('logout',()=>task($('logout'),async()=>{await api.clearIdentity();if(student){try{Object.keys(sessionStorage).filter(k=>k.startsWith('draft:')).forEach(k=>sessionStorage.removeItem(k));}catch{}}goto('/');}));
 function head(h,p,actions=''){
   title(h);$('caption').innerHTML=`<div><h1>${h}</h1><p>${p}</p></div><div class="row">${actions}</div>`;
 }
 function show(s){$('content').innerHTML=s;}
 const panel=s=>`<section class="sheet">${s}</section>`;
 const metrics=xs=>`<div class="nums">${xs.map(([h,v])=>`<div><span>${h}</span><b>${v}</b></div>`).join('')}</div>`;
 const focus=r=>r.status==='已判分'&&parseFloat(r.rate)<60;
 const tag=(x,k='')=>`<span class="pill ${k}">${x}</span>`;
 function topic(r,remove=false){
   return `<div class="topic"><span class="num">${qnum(r.id)}</span><div class="stretch"><b>${esc(r.stem)}</b>
   <p>${r.total+' '+r.unit} · ${r.status==='已判分'?'正确率 '+r.rate:r.status} ${r.deadline_ms<Date.now()?' · 已截止':''}</p></div>
   ${focus(r)?tag('建议讲解','amber'):''}${a('/teacher/stats?q='+r.id,'查看统计','lite')}
   ${remove?`<button class="textbtn" data-remove="${r.id}">撤回</button>`:''}</div>`;
 }
 async function overview(){
   const allq=(await api.overview()).filter(x=>x.id>10),review=allq.filter(focus),empty=allq.filter(r=>!r.total);
   const missing=roster.学生.filter(r=>!r.专业||r.专业==='未填写').length;
   head('课堂概览','信息系统分析与设计 · DEMO01',a('/student','在新标签页打开学生端 ↗','lite').replace('<a ','<a target="_blank" rel="noopener" '));
   show(`<section class="hero"><div><small>第 3 章 · 需求分析</small><h2>从一份重复的名单说起</h2>
   <p>4 页案例讲义 · 可编辑、同步翻页。弹幕默认关闭。</p>
   ${a('/teacher/lesson','进入授课　→')}</div>${art('board')}</section>
   ${metrics([['本机名单',roster.学生.length+' 人'],['专业待补',missing+' 人'],['本课新题',allq.length+' 道'],['建议讲解',review.length+' 道']])}
   <section class="quick32" aria-label="本课操作">
     <a href="/teacher/import"><span>01　课前</span><b>核对名单 →</b><small>${roster.学生.length?'已导入 '+roster.学生.length+' 人':'可用 4 行示例试一次'}</small></a>
     <a href="/teacher/create"><span>02　课中</span><b>发布题目 →</b><small>自由作答或模拟席位</small></a>
     <a href="/teacher/stats"><span>03　课后</span><b>分析答题 →</b><small>查看分布与导出 CSV</small></a>
   </section>
   ${panel(`<div class="line"><h2>课堂提醒</h2>${a('/teacher/questions','全部题目 →','link')}</div>
     <p class="help">演示样题不计入本课。正确率低于 60% 时提醒讲解，请同时核对样本量。暂无作答 ${empty.length} 道。</p>
     ${review.map(r=>topic(r)).join('')||msg('暂时没有低于阈值的题目','可在答题统计中查看各题的分布。')}`)}`);
 }
 async function questions(stats=false){
   head(stats?'答题统计':'题目管理',stats?'选一道题，查看作答分布和当前汇总。':'管理已发布的单选题与课堂反馈。',a('/teacher/create','＋ 发布题目'));
   const qs=await api.overview();
   const live=qs.filter(r=>r.id>10),demo=qs.filter(r=>r.id<=10);
   show(panel(`<div class="line"><h2>本课新题 · ${live.length}</h2>${btn('refresh','刷新列表','lite')}</div>
   <div class="tabs filter32" aria-label="筛选题目">${['全部','建议讲解','暂无作答'].map((x,i)=>`<button type="button" class="act lite" data-filter="${i}" aria-pressed="${i===0}">${x}</button>`).join('')}</div>
   <div id="live32">${live.map(r=>topic(r,!stats)).join('')||msg('本课尚未发题','从右上角发布题目，或先查看下方样题。')}</div><p id="noMatch" hidden>没有符合条件的题目。</p>`)+
   panel(`<details ${!live.length?'open':''}><summary>演示样题 · ${demo.length} 道</summary><p class="help">样题用于验证空状态、改答和导出，结果不会计入课堂提醒。</p>${demo.map(r=>topic(r,!stats)).join('')}</details>`));
   all('[data-filter]').forEach(b=>b.onclick=()=>{
     all('[data-filter]').forEach(k=>k.setAttribute('aria-pressed',String(b===k)));
     let matches=0;
     all('#live32 .topic').forEach((el,i)=>{
       const yes=[true,focus(live[i]),!live[i].total][+b.dataset.filter];el.hidden=!yes;if(yes)matches++;
     });
     $('noMatch').hidden=!!matches||!live.length;
   });
   on('refresh',()=>location.reload());
   all('[data-remove]').forEach(b=>b.onclick=()=>task(b,async()=>{
     if(!confirm('撤回后学生将不能继续作答，列表也会移除本题。已导出需要的统计了吗？'))return;
     await api.withdrawQuestion(+b.dataset.remove);location.reload();
   }));
 }

 async function stats(id){
   head('答题统计','按快照核对结果后再导出。',a('/teacher/stats','返回题目列表','lite'));
   const data=await api.getStats('DEMO01',id),r=data.summary;
   const c=data.coverage;
   const coverage=c?`<section class="coverBox"><div class="line"><b>模拟席位参与率　${c.rate}</b>${tag('已答 '+c.answered+' / 应答 '+c.expected)}</div>
     <p>本题发出时固定 ${c.expected} 个席位，之后修改名单不影响本题。席位不代表真实学生。</p>
     <p class="skipList" id="missingSeats">未答 ${c.missing.length} 席${c.missing.length?'　'+c.missing.map(n=>'#'+n).join('、'):''}</p>
     ${c.open&&c.missing.length?`<div class="row"><label>待发席位号<input id="issueSeat" type="number" min="1" max="${c.expected}" value="${c.missing[0]}"></label>
     ${btn('newTicket','生成单次席位码','lite')}</div><div id="issued" role="status" class="row"></div>
     <small>仅私下交给本机模拟学生。5 分钟内有效，重发作废旧码。显示 1 分钟，请勿投屏或截图。</small>`:''}</section>`:
     `<p class="help">自由答题 · 无固定应答名单，无法推算未答人数。${r.unit==='人'?'按参与标识去重，登录会话不能证明真实身份。':'缺少统一标识时按份统计。'}</p>`;
   const wrong=r.options.filter(o=>r.status==='已判分'&&!o.isCorrect&&o.count);
   const top=Math.max(0,...wrong.map(o=>o.count));
   const choices=wrong.filter(o=>o.count===top);
   const insight=top?`<div class="why32"><b>最常见的误选　${choices.map(x=>x.label).join('、')}</b><p>${choices.map(x=>esc(x.text)+'（'+x.count+' '+r.unit+'，占有效作答 '+x.ratio+'）').join('；')}</p></div>`:'';
   const note=r.status==='已判分'?(parseFloat(r.correctRate)<60?'正确率低于 60%，可先讨论最常见的误选。':'正确率达到 60%，可结合本题样本量决定是否继续讲解。'):
     r.status==='缺少判分依据'?'本题用于收集意见，只展示分布，不计入正确率。':'请等待有效作答，或核对已排除的数据。';
   show(panel(`<div class="line">${tag(qnum(id)+'　'+r.status)}<small>汇总时间　${esc(data.asOf)}</small></div>
     <h2 class="stem">${esc(data.stem)}</h2>
     ${id<=10?tag('演示样题 · 不计入本课','amber'):''}
     ${coverage}
     ${metrics([['有效作答',r.total+' '+r.unit],['正确率',esc(r.correctRate)],['排除记录',r.excluded+' 条']])}
     ${r.total?r.options.map(o=>`<div class="answerbar ${o.isCorrect?'correct':''}"><div class="line"><b>${o.label}　${esc(o.text)} ${o.isCorrect?tag('正确选项'):''}</b><span>${o.count} ${r.unit} · ${o.ratio}</span></div><progress max="${r.total}" value="${o.count}"></progress></div>`).join(''):msg(esc(r.status),'暂无可导出的统计。')}
     <p class="help">${r.status==='已判分'?'正确率 = '+r.correctCount+' 次答对 ÷ '+r.total+' 次有效作答。':''}各选项占比按有效作答计算。${c?'未答席位不算答错。':''}</p>
     ${insight}
     <div class="note">${r.status==='已判分'&&r.total<5?'样本不足 5 次有效作答，先收集更多反馈。':''}${note}${c&&c.answered<c.expected?' 还有未答席位，当前正确率只反映已答部分。':''}</div><details><summary>查看统计口径与排除原因</summary><p>${r.unit==='人'?'按参与者编号保留最后一次有效选择。':'按有效答卷计份，不按昵称合并。'}</p>
     ${Object.entries(r.reasons).map(([k,v])=>esc(k)+' '+v+' 条').join('　')}</details>
     <div class="bottom">${btn('update','刷新统计','lite')}${btn('csv','导出本次汇总 CSV')}</div><div id="csvInfo" role="status"></div>`));
   if($('newTicket'))on('newTicket',()=>task($('newTicket'),async()=>{
     $('issued').textContent='';
     const seat=Number($('issueSeat').value);
     const t=await api.ticket(id,seat);
     $('issued').innerHTML='<b>席位 #'+seat+'</b><code>'+esc(t.code)+'</code>'+btn('hideTicket','隐藏','lite');
     const rendered=$('issued').querySelector('code');
     const clear=()=>{if(rendered?.parentElement)rendered.parentElement.textContent='';};
     on('hideTicket',clear);
     setTimeout(clear,60000);
   }));
   $('csv').disabled=!data.snapshotId;
   on('update',()=>location.reload());
   on('csv',()=>task($('csv'),async()=>{download(await api.exportStats(data.snapshotId),'stats.csv');$('csvInfo').textContent='已请求下载 stats.csv，请核对汇总时间。';}));
 }
 function compose(){
   head('发布题目','每个选项单独填写。先检查预览，再发布给学生。');
   const opt=i=>`<label class="opt"><strong>${'ABCD'[i]}</strong><input class="optionInput" maxlength="120" placeholder="填写选项 ${'ABCD'[i]}" aria-label="选项 ${'ABCD'[i]}"></label>`;
   show(`<div class="duo">${panel(`<label>题目类型<select id="kind"><option value="quiz" selected>单选题 · 需要判分</option><option value="survey">意见反馈 · 不判分</option></select></label>
     <label>题干<textarea id="stem" rows="3" maxlength="500" placeholder="写下要问学生的问题"></textarea></label>
     <div class="line"><b>选项</b><div>${btn('minus','− 移除','link')}${btn('more','＋ 新增','link')}</div></div>
     <div id="options">${opt(0)+opt(1)}</div>
     <label id="keyLabel">正确选项<select id="key"></select></label><p class="err" id="composeErr" role="alert"></p>
     ${roster.学生.length&&roster.学生.length<=5000?`<label class="inline"><input type="checkbox" id="bySeat">按本次名单人数设置 ${roster.学生.length} 个模拟席位</label>
       <p class="help">默认自由答题。勾选后请在统计页逐个发席位码。只固定人数，不传姓名和学号，适合小范围演示。</p>`:'<p class="help">本题自由答题。导入 1–5000 行虚拟名单后可选模拟席位。</p>'}
     <div class="bottom">${btn('publish' ,'确认发布')}</div>`)}
     <section class="sheet paper"><small>学生视角预览</small><div id="mock"></div><p class="help">学生看不到标准答案。新题发布后开放 30 分钟。</p></section></div>`);
   const choices=()=>all('.optionInput').map(e=>e.value.trim());
   function render(){
     const opts=choices(),k=$('key').value;
     $("composeErr").textContent="";
     $('keyLabel').hidden=$('kind').value==='survey';
     $('more').disabled=opts.length>=4;$('minus').disabled=opts.length<=2;
     if($('key').children.length!==opts.length+1){
       $('key').innerHTML='<option value="">请选择正确选项</option>'+opts.map((_,i)=>`<option value="${i}">${'ABCD'[i]}</option>`).join('');
       $('key').value=k!==undefined&&+k<opts.length?k:'';
     }
     $('mock').innerHTML=`<h2>${esc($('stem').value.trim()||'题干将显示在这里')}</h2>`+opts.map((x,i)=>`<div class="mock">${'ABCD'[i]}　${esc(x||'待填写')}</div>`).join('');
   }
   $('stem').oninput=render;$('options').oninput=render;$('kind').onchange=render;
   on('more',()=>{if(choices().length<4)$('options').insertAdjacentHTML('beforeend',opt(choices().length));render();});
   on('minus',()=>{if(choices().length>2)$('options').lastElementChild.remove();render();});render();
   on('publish',()=>task($('publish'),async()=>{
     const stem=$('stem').value.trim(),options=choices(),survey=$('kind').value==='survey',key=$('key').value;
     if(!stem||options.some(x=>!x)||new Set(options).size!==options.length||(!survey&&!key)){
       $('composeErr').textContent='请填写题干和不重复的选项。单选题还需指定正确选项。';return;
     }
     if($('bySeat')?.checked&&changed())return;
     const seats=$('bySeat')?.checked?roster.学生.length:0;
     const [r]=await api.publishQuestion({stem,options,survey,seats,answer_index:survey?null:+key});
     goto('/teacher/stats?q='+r.id);
   }));
 }
 // 单次取题上限 100，继续读取到最后一页，避免新题被旧题挡住。
 async function allQuestions(){
   const out=[];
   while(true){
     const items=await api.fetchQuestions(out.length?out[out.length-1].id:0);
     out.push(...items);
     if(items.length<100)return out;
   }
 }
 // 课件和弹幕独立更新，翻页后不把上一页的发言带过来。
 function stage(){
   let page='',flow;
   return c=>{
     const next=JSON.stringify([c.page,c.slide]);
     if(next!==page){
       page=next;flow?.reset();
       const [h,p,n]=c.slide;
       $('stage').innerHTML=`<article class="slide"><div class="line"><span>第 3 章　/　需求分析</span><span>${c.page+1}　/　${c.count}</span></div>
        <h2>${esc(h)}</h2><p>${esc(p)}</p><div class="hint">${esc(n)}</div>
        ${student?'':'<div class="flowLayer" id="flowLayer" aria-hidden="true"></div>'}</article>
        ${student?'<div class="liveStrip"><p id="studentGate"></p><a href="/student/wall" class="act lite">提问与弹幕 →</a></div>':''}`;
       if(!student)flow=window.mountFlow($('flowLayer'));
     }
     if(student){
       $('studentGate').textContent=c.opened?'弹幕已开放，公开内容会直接飘过教师课件和投屏。':'弹幕暂未开放，仍可私下提问。';
     }else flow.refresh(c.opened?c.posts:[],c.epoch);
   };
 }
 async function lesson(){
   const project=current==='screen';
   if(project){
     title('课堂投屏');$('home').hidden=true;
     root.innerHTML='<div class="project"><div id="stage"></div><div id="liveNotice" role="status"></div></div>';
   }else{
     head('授课与投屏','信息系统分析与设计 · DEMO01 · 翻页同步更新，上一页的弹幕会清除。','<a class="act" href="/teacher/screen" target="_blank" rel="noopener">打开投屏页 ↗</a>');
     show(`<div id="stage"></div><div class="line pager">${btn('prevSlide','上一页','lite')}${btn('nextSlide','下一页')}${btn('editSlide','编辑本页','lite')}</div>
      <div id="editor"></div><div id="liveNotice" role="status"></div>`+panel(`<div class="line"><h2>课堂弹幕</h2><span id="gateStatus"></span></div>
       <p class="dmTip">开启后公开文字直接上屏。请只分享独立投屏页，私下提问在互动管理中查看。</p>
       <div class="row">${btn('gate','开放弹幕')}${btn('clearFlow','仅清屏','lite')}${a('/teacher/wall','互动管理 →','lite')}${a('/teacher/create','发布随堂题','lite')}</div>
       <div class="quickMod" id="quickMod"></div>`));
   }
   const paint=stage();let state,closed=false,retry,failures=0;
   function draw(c){
     if(closed||(state&&c.version<state.version))return;
     state=c;paint(c);
     $('liveNotice').textContent='';
     if(project)return;
     $('gateStatus').innerHTML=tag(c.opened?'已开放 · 直接上屏':'弹幕已关闭',c.opened?'':'amber');
     $('gate').textContent=c.opened?'关闭并清屏':'开放弹幕';
     $('clearFlow').hidden=!c.opened;
     $('prevSlide').disabled=c.page===0;$('nextSlide').disabled=c.page===c.count-1;
     const recent=c.posts.slice(-4).reverse();
     const box=$('quickMod'),sig=recent.map(p=>p.id).join(',');
     if(box.dataset.signature!==sig){
       box.dataset.signature=sig;
       box.innerHTML=recent.length?'<small>本页最近发言 · 更多记录见互动管理</small>'+recent.map(p=>`<div class="topic"><div class="stretch">${esc(p.content)}</div><button class="act lite" data-retract="${p.id}">撤下</button></div>`).join(''):'';
       all('[data-retract]').forEach(b=>b.onclick=()=>task(b,async()=>{await api.hideDanmaku(+b.dataset.retract);await update();}));
     }
   }
   async function update(){draw(await api.presentation());}
   // 每页只保持一个等待请求。收到事件立即续接，断线时逐步延长重试间隔。
   async function listen(){
     if(closed)return;
     try{draw(await api.presentation(state.version));failures=0;}
     catch(e){
       if(closed)return;
       if(e.status===401||e.status===403){location.reload();return;}
       $('liveNotice').textContent='同步中断，正在尝试恢复…';failures++;
     }
     if(!closed)retry=setTimeout(listen,failures?Math.min(8000,500*2**failures):0);
   }
   window.addEventListener('pagehide',()=>{closed=true;clearTimeout(retry);},{once:true});
   await update();if(closed)return;listen();
   if(project)return;

   function apply(key,values){
     const b=$(key);if(b.disabled)return;
     b.disabled=true;
     api.control({revision:state.revision,...values}).then(update).catch(failure).finally(()=>{
       b.disabled=false;
       $('prevSlide').disabled=state.page===0;$('nextSlide').disabled=state.page===state.count-1;
     });
   }
   on('gate',()=>apply('gate',{opened:!state.opened}));
   on('clearFlow',()=>apply('clearFlow',{clear:true}));
   for(const [id,delta] of [['prevSlide',-1],['nextSlide',1]])on(id,()=>{
     if($('saveSlide'))return toast('请先保存或取消编辑','warn');
     apply(id,{page:state.page+delta});
   });
   on('editSlide',()=>{
     if($('saveSlide'))return;
     const {revision,page,slide}=state;
     $('editor').innerHTML=panel(`<h2>编辑第 ${page+1} 页</h2><p>保存后同步到全班，本次运行有效。</p>${['标题','讲解内容','思考提示'].map((v,i)=>`<label>${v}<textarea id="field${i}" rows="${i===1?3:1}" maxlength="${[40,180,100][i]}">${esc(slide[i])}</textarea></label>`).join('')}<div class="row">${btn('saveSlide','保存并同步')}${btn('cancelSlide','取消','lite')}</div>`);
     on('cancelSlide',()=>{$('editor').innerHTML='';});
     on('saveSlide',()=>task($('saveSlide'),async()=>{
       await api.control({page,revision,slide:[0,1,2].map(i=>$('field'+i).value.trim())});
       $('editor').innerHTML='';await update();
     }));
   });
 }
 async function classroom(){
   head('我的课堂','信息系统分析与设计 · DEMO01 · 跟随教师翻页');
   show(`<div id="stage"></div><div id="tasks"></div><details class="after"><summary>课后资料</summary><p>课后自学，不计入随堂作答。教材页面需要联网。</p>
       <a href="https://dsdh-ar.github.io/ISAD/html%E6%95%99%E6%9D%90/ch03.html" target="_blank" rel="noopener">本章教材 ↗</a>　<a href="/lessons" target="_blank" rel="noopener">全部章节与实验 ↗</a></details>`);
   const paint=stage();let last='';
   async function update(){
     const [c,qs,my]=await Promise.all([api.presentation(),allQuestions(),api.myChoices()]);
     paint(c);
     const answers=new Map(my.map(x=>[x.question_id,x.choice]));
     const list=qs.reverse().map(q=>({...q,closed:q.deadline_ms<Date.now()}));
     const data=JSON.stringify([list,my]);if(last===data)return;last=data;
     const rows=items=>items.map(q=>`<div class="topic"><span class="num">${qnum(q.id)}</span><div class="stretch"><b>${esc(q.stem)}</b><p>${new Date(q.deadline_ms).toLocaleString('zh-CN')} 截止</p></div>
     ${q.seats&&!answers.has(q.id)?tag('需本题席位码','amber'):''}${answers.has(q.id)?tag('已选 '+'ABCD'[answers.get(q.id)]):''}${q.closed?tag('已截止','amber'):a('/student/answer?q='+q.id,answers.has(q.id)?'查看与改答':'去作答','lite')}</div>`).join('');
     // 演示库初始化时 Q07–Q10 是样题。新发布的任务优先显示。
     const live=list.filter(q=>q.id>10),sample=list.filter(q=>q.id<=10);
     const pending=live.filter(q=>!q.closed&&!answers.has(q.id));
     const past=live.filter(q=>q.closed||answers.has(q.id));
     $('tasks').innerHTML=panel(`<div class="line"><h2>随堂任务</h2>${tag(pending.length+' 道待答')}</div>
       ${rows(pending)||'<p>当前没有待答任务，新题发布后会自动显示。</p>'}
       ${past.length?`<details><summary>已答或已截止（${past.length}）</summary>${rows(past)}</details>`:''}
       ${sample.length?`<details><summary>演示样题（${sample.length}）</summary>${rows(sample)}</details>`:''}`);
   }
   await update();track(update);
 }
 async function answer(){
   head('随堂答题','选择后再点提交。你可以在截止前更换答案。',a('/student','全部任务','lite'));
   const [qs,history]=await Promise.all([allQuestions(),api.myChoices()]);
   const saved=new Map(history.map(x=>[x.question_id,x.choice]));
   const pending=qs.filter(q=>!saved.has(q.id)&&q.deadline_ms>Date.now()).reverse();
   const q=qid?qs.find(q=>q.id===qid):pending.find(x=>x.id>10);
   if(!q){show(panel(msg(qid?'题目已撤回或不存在':'当前没有待答题目','请返回我的课堂查看任务。')));return;}
   const opts=JSON.parse(q.options),prev=saved.get(q.id);
   const draftKey='draft:'+q.id+':'+q.created_ms;
   let choice=prev;
   try{
     const draft=sessionStorage.getItem(draftKey);
     if(draft!==null&&opts[Number(draft)]!==undefined)choice=Number(draft);
   }catch{}
   const next=pending.find(x=>x.id!==q.id&&(x.id>10)===(q.id>10));
   show(panel(`<div class="line">${tag(qnum(q.id))}<small>${new Date(q.deadline_ms).toLocaleString('zh-CN')} 截止</small></div>
   <h2 class="stem">${esc(q.stem)}</h2>${opts.map((x,i)=>`<button class="pick" data-pick="${i}"><strong>${'ABCD'[i]}</strong>${esc(x)}</button>`).join('')}
   ${q.seats&&Date.now()<=q.deadline_ms&&prev===undefined?'<label>本题席位码<input id="seatCode" type="password" maxlength="20" autocomplete="off" placeholder="请向教师领取"></label><small>每题使用一次，改答沿用本次会话。</small>':''}
   <p id="chosen" aria-live="polite"></p><div class="bottom">${btn('submitAnswer',prev===undefined?'提交答案':'确认改答')}</div>`));
   function paint(){
     const closed=Date.now()>q.deadline_ms;
     all('[data-pick]').forEach(b=>{b.setAttribute('aria-pressed',String(+b.dataset.pick===choice));b.disabled=closed;});
     $('chosen').textContent=closed?'本题已截止':choice===undefined?'请先选择一个选项':choice===prev?'已提交 '+ 'ABCD'[prev]:'已选择 '+'ABCD'[choice]+'，尚未提交';
     $('submitAnswer').disabled=closed||choice===undefined||choice===prev;
   }
   all('[data-pick]').forEach(b=>b.onclick=()=>{choice=+b.dataset.pick;try{sessionStorage.setItem(draftKey,String(choice));}catch{}paint();});paint();
   on('submitAnswer',async()=>{
     $('submitAnswer').disabled=true;all('[data-pick]').forEach(b=>b.disabled=true);
     try{
       await api.submitAnswer(q.id,choice,$('seatCode')?.value.trim());
       try{sessionStorage.removeItem(draftKey);}catch{}
       show(panel(msg('提交成功 · 你选择了 '+'ABCD'[choice],'截止前可从任务列表重新进入本题改答。')+`<div class="bottom">${a('/student','返回课堂','lite')}${next?a('/student/answer?q='+next.id,'下一题 →'):''}</div>`));
     }catch(e){paint();failure(e);}
   });
 }
 async function wall(){
   head(student?'提问与弹幕':'互动管理',student?'发送前请确认谁能看到内容。请使用虚构信息。':'请勿投放此页。只分享授课区的独立投屏页。',student?a('/student','返回课堂','lite'):a('/teacher/lesson','返回授课','lite'));
   show((student?panel(`<div class="row modes">${btn('privateMode','只问老师') }${btn('publicMode','发公开弹幕','lite')}</div>
   <p id="audience"></p><label><span id="purpose">我的问题</span><textarea id="message" rows="3" maxlength="200"></textarea></label>
   <div class="line"><small id="channel"></small>${btn('send','私下发送')}</div><p role="status" id="receipt"></p>`):
   panel(`<div class="line"><h2>公开弹幕</h2><span id="channel"></span></div>
   <p>公开弹幕直接飘过教师课件与投屏，不含昵称。仅清屏后可继续发送，关闭则停止接收。私下提问不受影响。</p><div class="row">${btn('gate','开放弹幕') }${btn('clearFlow','仅清屏','lite')}${btn('archive','归档弹幕计数','lite')}</div>`))+
   panel(`<h2>${student?'我的私下提问':'私下提问'}</h2><p>仅提问者当前会话与本课堂教师可见。退出后学生无法找回。</p><div id="feed"></div>`)+
   '<div id="posts"></div>');
   let state,noteVersion='',prev='',pub=false,epoch,posting=false;
   const drafts=['',''],replies=new Map();
   function mode(){
     const ok=state.opened&&epoch===state.epoch;
     $('publicMode').disabled=!state.opened;
     $('privateMode').setAttribute('aria-pressed',String(!pub));$('publicMode').setAttribute('aria-pressed',String(pub));
     $('privateMode').className='act'+(pub?' lite':'');$('publicMode').className='act'+(!pub?' lite':'');
     $('purpose').textContent=pub?'公开弹幕':'我的问题';
     $('audience').textContent=pub?(ok?'发出后直接飘过教师授课页与独立投屏，只显示正文。教师在管理页可以看到你的昵称。':'本轮弹幕已结束。请重新选择发送方式，原稿不会自动发出。'):'只有你和本课堂教师能看到提问与回复，内容不会上屏。';
     $('message').placeholder=pub?'写一句适合全班阅读的想法':'例如，重复的学号会被算两次吗？';
     $('send').textContent=pub?'发送弹幕':'私下发送';$('send').disabled=posting||(pub&&!ok);
   }
   async function update(){
     const data=await api.inbox();
     if(state&&data.version<state.version)return;
     if(student&&state&&pub&&state.opened&&data.opened&&data.epoch!==state.epoch){
       if(!$('message').value.trim()&&!posting){
         epoch=data.epoch;
         $('receipt').textContent='老师已清屏，可以继续发送。';
       }else $('receipt').textContent='本轮已清屏，请重新选择公开弹幕再发送。';
     }
     state=data;
     $('channel').innerHTML=tag(state.opened?'弹幕已开放 · 直接上屏':'教师未开放弹幕',state.opened?'':'amber');
     if(student)mode();else{
       $('gate').textContent=state.opened?'关闭并清屏':'开放弹幕';
       $('clearFlow').hidden=!state.opened;
     }
     const sig=JSON.stringify(data);if(prev===sig)return;prev=sig;
     const notes=JSON.stringify(data.notes);
     if(noteVersion!==notes){
       const active=document.activeElement?.id;
       noteVersion=notes;
       $('feed').innerHTML=data.notes.map(n=>`<div class="note"><small>${student?'我':esc(n.nickname)} · ${time(n.created_ms)} · 私下</small><p>${esc(n.content)}</p>
         ${n.reply?`<div class="response">教师回复　${esc(n.reply)}</div>`:student?tag('等待回复','amber'):`<div class="row"><textarea class="stretch" rows="2" maxlength="300" aria-label="私下回复" id="reply${n.id}" placeholder="只回复给提问者">${esc(replies.get(n.id)||'')}</textarea><button class="act" data-reply="${n.id}">私下回复</button></div>`}</div>`).join('')||msg('还没有私下提问','提问和回复会在这里显示。');
       all('[data-reply]').forEach(b=>{
         const id=+b.dataset.reply,input=$('reply'+id);
         input.oninput=()=>replies.set(id,input.value);
         b.onclick=()=>task(b,async()=>{await api.reply(id,input.value.trim());replies.delete(id);await update();});
       });
       if(active?.startsWith('reply'))$(active)?.focus();
     }
     $('posts').innerHTML=student||!data.opened?'':panel('<h2>本轮公开弹幕</h2>'+
       (data.posts.map(n=>`<div class="topic"><div class="stretch"><small>${esc(n.nickname)} · ${time(n.created_ms)}</small><p>${esc(n.content)}</p></div>
       ${n.decision==='hidden'?tag('已撤下','amber'):tag('已发送')+`<button class="act lite" data-hide="${n.id}">撤下</button>`}</div>`).join('')||'<p>暂无公开弹幕。</p>'));
     all('[data-hide]').forEach(b=>b.onclick=()=>task(b,async()=>{await api.hideDanmaku(+b.dataset.hide);await update();}));
   }
   await update();
   if(student){
     for(const [key,v] of [['privateMode',false],['publicMode',true]])on(key,()=>{
       if(posting)return;
       drafts[+pub]=$('message').value;pub=v;epoch=state.epoch;
       $('message').value=drafts[+pub];$('receipt').textContent='';mode();
     });
     on('send',async()=>{
       if($('send').disabled)return;
       const text=$('message').value.trim();if(!text)return toast('请先输入内容','warn');
       posting=true;mode();$('message').readOnly=true;
       try{
         if(pub)await api.sendDanmaku(text,epoch);else await api.ask(text);
         drafts[+pub]='';$('message').value='';$('receipt').textContent=pub?'已发至教师授课页与投屏，仅展示正文。':'已私下发送，请在下方查看回复。';
         await update();
       }catch(e){failure(e);}finally{posting=false;$('message').readOnly=false;mode();}
     });
   }else{
     on('gate',()=>task($('gate'),async()=>{await api.control({revision:state.revision,opened:!state.opened});await update();}));
     on('clearFlow',()=>task($('clearFlow'),async()=>{await api.control({revision:state.revision,clear:true});await update();}));
     on('archive',()=>task($('archive'),async()=>{const x=await api.archive();toast('已归档 '+x.total+' 条公开弹幕的计数，不含私下提问');}));
   }
   track(update);
 }
 function changed(){
   if(JSON.stringify(core.loadLocal()?.学生||[])!==JSON.stringify(roster.学生)){
     toast('其他页面已更新名单，请刷新后核对','warn');return true;
   }return false;
 }
 function writeRows(rows,event){
   if(changed())return false;
   const old=roster.学生,t=roster.更新时间,history=roster.本机记录;
   if(event)roster.本机记录=[{when:new Date().toLocaleString('zh-CN'),...event},...(history||[])].slice(0,50);
   roster.学生=rows;roster.更新时间=new Date().toLocaleString('zh-CN');
   if(core.saveLocal())return true;
   roster.本机记录=history;roster.学生=old;roster.更新时间=t;return false;
 }
 function importer(){
   head('导入名单','本机仅使用虚构数据。确认前不会改变已有名单。');
   const cf=window.ClassFlow,fields=['学号','姓名','专业','序号','状态','备注'];
   const example='姓名,学号,专业\n甲,00000001,信息资源管理\n乙,00000001,信息资源管理\n丙,abc,图书馆学\n丁,00000002,';
   const steps=n=>'<div class="steps">'+['选择来源','核对与更正','完成导入'].map((s,i)=>`<span class="${i===n?'here':''}"><i>${i+1}</i>${s}</span>`).join('')+'</div>';
   const picks=new Map();
   let parsed,mode=roster.学生.length?'append':'replace',map,only=false,raw='',source='sample',r;
   function start(){
     show(panel(steps(0)+`<h2>选择一种导入方式</h2><div class="tabs">${[['sample','试用示例'],['file','选择文件'],['paste','粘贴表格']].map(([k,l])=>`<button data-source="${k}" aria-pressed="${source===k}">${l}</button>`).join('')}</div>
     <div id="sourceArea"></div><p id="sourceErr" class="err" role="alert"></p><div class="bottom">${btn('preview','下一步，核对名单 →')}</div>`));
     all('[data-source]').forEach(b=>b.onclick=()=>{source=b.dataset.source;raw='';start();});
     $('sourceArea').innerHTML=source==='sample'?`<div class="samplebox"><b>4 行虚构名单</b><p>包含重复学号、格式错误和专业缺失。可在下一步直接修改。</p></div>`:source==='file'?
       '<label class="samplebox">从电脑选择名单<input type="file" id="file" accept=".xlsx,.xls,.csv,.tsv,.txt,.json"><small>Excel 仅读取第一张工作表。请把学号设置为文本，保留开头的 0。</small></label>':
       '<label>从 Excel 复制或粘贴 CSV、JSON<textarea rows="7" id="paste" placeholder="姓名,学号,专业&#10;甲,00000001,档案学"></textarea></label>';
     if(source==='paste')$('paste').value=raw;
     on('preview',()=>task($('preview'),async()=>{
       try{
         if(source==='file'){
           const file=$('file').files[0];if(!file)throw Error('请先选择文件。');
           if(/\.xlsx?$/i.test(file.name)){
             const X=await core.loadXlsxLib(),book=X.read(await file.arrayBuffer(),{type:'array'});
             const ws=book.Sheets[book.SheetNames[0]],offset=ws['!ref']?X.utils.decode_range(ws['!ref']).s.r:0;
             raw='\n'.repeat(offset)+X.utils.sheet_to_csv(ws,{blankrows:true});
           }else raw=await file.text();
         }else raw=source==='sample'?example:$('paste').value;
         if(!raw.trim())throw Error('请先提供名单。');
         parsed=cf.parseText(raw);if(!parsed.rows.length)throw Error('名单里没有数据行。');
         picks.clear();map=cf.guessMapping(parsed);only=false;review();
       }catch(e){$('sourceErr').textContent='无法预览。'+e.message;}
     }));
   }
   function review(){
     show(panel(steps(1)+`<div class="line"><h2>核对名单</h2>
     <select aria-label="导入方式" id="mode"><option value="replace">替换现有名单</option><option value="append">追加，保留旧记录</option></select></div>
     <details class="mapping"><summary>核对列对应关系</summary><div class="maps">${parsed.header.map((h,i)=>`<label>${esc(h)}<select data-map="${i}"><option value="">不使用</option>${fields.map(k=>`<option value="${k}" ${map[k]===i?'selected':''}>${k}</option>`).join('')}</select></label>`).join('')}</div></details>
     <div id="summary"></div><div class="line"><label class="inline"><input type="checkbox" id="issues">只看异常行</label>${btn('corrections','下载更正清单','lite')}</div>
     <div id="rows"></div><div id="edit"></div><div class="bottom">${btn('back','重新选择来源','lite')}${btn('commit','确认导入')}</div>`));
     $('mode').value=mode;$('issues').checked=only;
     $('mode').onchange=()=>{mode=$('mode').value;picks.clear();draw();};
     all('[data-map]').forEach(el=>el.onchange=()=>{picks.clear();draw();});
     $('issues').onchange=()=>{only=$('issues').checked;draw();};
     on('back',start);
     on('corrections',()=>{
       // 更正清单只输出由程序生成的位置和问题类别，原始名单字段不入 CSV。
       const lines=r.issues.map(x=>[x.pos,x.related.join(' / '),x.notes.map(n=>n.includes('重复')?'重复学号':n.split('，')[0]).join(' / ')].join(','));
       download(new Blob(['\ufeff源行号,关联行号,问题类型\r\n'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),'待更正清单.csv');
     });
     on('commit',()=>{
       const want=JSON.stringify(r);draw();
       if(!r||!r.accepted.length||want!==JSON.stringify(r))return toast('校验结果变化，请重新确认','warn');
       const snapshot=JSON.stringify([mode,map,r]);
       if(r.skipped.length||mode==='replace'&&roster.学生.length){
         const missing=r.accepted.filter(s=>s.专业==='未填写').length;
         show(panel(steps(1)+`<h2>最后核对导入范围</h2>
           <p>以下记录不会写入。返回更正可调整保留行或补齐学号，当前名单尚未改动。</p>
           ${metrics([['非空来源行',r.rows.length],['准备导入',r.accepted.length],['将跳过',r.skipped.length],['将导入且专业待补',missing]])}
           <div class="skipList">${r.skipped.map(x=>`<div class="topic"><strong>${x.pos}</strong><div class="stretch">${esc(x.name)}　${esc(x.sid||'缺学号')}<p>${esc(x.notes.join(' · '))}</p></div></div>`).join('')}</div>
           <p class="risk">${mode==='append'?'追加将保留原名单和考勤。':roster.学生.length?'替换将移除现有 '+roster.学生.length+' 条记录和相关考勤，请先备份。':'导入后可在名单与考勤中补录专业。'}</p>
           <div class="row">${btn('returnReview','返回更正','lite')}${btn('abortImport','取消导入','lite')}${btn('acceptValid','确认写入 '+r.accepted.length+' 行')}</div>`));
         on('returnReview',review);on('abortImport',start);
         on('acceptValid',()=>finish(snapshot));
       }else finish(snapshot);
     });
     draw();
   }
   function finish(snapshot){
       const fresh=cf.validateRoster(parsed,map,mode,roster.学生,picks);
       if(snapshot!==JSON.stringify([mode,map,fresh])){review();return toast('名单变化，请重新核对','warn');}
       const list=(mode==='append'?roster.学生:[]).concat(r.accepted).map((s,i)=>({...s,序号:i+1}));
       const action=(mode==='append'?'追加':'替换')+' · 写入 '+r.accepted.length+' 行，跳过 '+r.skipped.length+' 行，手动选定 '+picks.size+' 组';
       if(!writeRows(list,{action}))return;
       core.downloadJson(core.rosterJson());
       show(panel(steps(2)+msg('成功 '+r.accepted.length+' 行 / 跳过 '+r.skipped.length+' 行','当前名单共 '+list.length+' 人，已请求下载本机 JSON 备份。')+
         `<p>本次导入专业待补录 ${r.accepted.filter(s=>s.专业==='未填写').length} 人。</p>
         ${r.skipped.length?`<details><summary>查看未导入的 ${r.skipped.length} 行</summary>${r.skipped.map(x=>`<p>${x.pos} · ${esc(x.notes.join(' · '))}</p>`).join('')}</details>`:''}
         <div class="bottom">${btn('again','重新下载 JSON','lite')}${a('/teacher/attendance','去标记考勤 →')}</div>`));
       on('again',()=>core.downloadJson(core.rosterJson()));
   }
   function draw(){
     $('edit').innerHTML='';$('rows').innerHTML='';$('commit').disabled=true;$('corrections').disabled=true;r=null;
     try{
       map={};
       all('[data-map]').forEach(el=>{
         if(!el.value)return;
         if(map[el.value]!==undefined)throw Error('请不要重复指定'+el.value+'列');
         map[el.value]=+el.dataset.map;
       });
       r=cf.validateRoster(parsed,map,mode,roster.学生,picks);
     }catch(e){$('summary').innerHTML='<p class="err">'+esc(e.message)+'，请展开列对应关系重新指定。</p>';return;}
     $('summary').innerHTML=metrics([['来源',r.rows.length+' 行'],['可导入',r.accepted.length+' 行'],['跳过',r.skipped.length+' 行'],['专业缺失',r.counts.专业缺失+' 行']])+
       `<small>重复跳过 ${r.counts.重复} 行 · 学号非法 ${r.counts.非法} 行 · 其他错误 ${r.counts.其他错误} 行。专业缺失仍可保留，空值自动填“未填写”。</small>
       ${r.counts.重复?'<p class="risk">同批重号默认保留首条有效行，可点“改留此行”。追加时保留原名单，可到名单与考勤更正资料。改映射或编辑学号后请重新核对选择。</p>':''}
       ${!r.accepted.length?'<p role="alert" class="risk">没有可写入的行。请按下方原因更正，现有名单不会改变。</p>':''}`;
     $('commit').disabled=!r.accepted.length;$('commit').textContent='确认导入 '+r.accepted.length+' 行';
     $('corrections').disabled=!r.issues.length;
     $('rows').innerHTML=(only?r.issues:r.rows).map(x=>`<div class="rosterRow ${x.duplicate?'dupe':x.skip?'bad':''}"><small>${x.pos}</small>
       <div class="stretch"><b>${esc(x.name)}　${esc(x.sid||'缺学号')}</b><p>${esc(x.major)}　${esc(x.notes.join(' · '))}</p></div>
       ${tag(x.skip?'跳过':'保留',x.skip?'amber':'')}${x.duplicate&&x.skip&&!x.existing&&!x.blocked?`<button class="act lite" data-keep="${x.sourceIndex}">改留此行</button>`:''}<button data-edit="${x.sourceIndex}" class="textbtn">更正</button></div>`).join('')||msg('没有待处理的异常','可以取消筛选查看全部。');
     all('[data-keep]').forEach(b=>b.onclick=()=>{
       const item=r.rows[+b.dataset.keep];picks.set(item.sid,item.sourceIndex);draw();
     });
     all('[data-edit]').forEach(b=>b.onclick=()=>{
       const i=+b.dataset.edit,row=parsed.rows[i],item=r.rows[i];
       const keys=['学号','姓名','专业','状态'].filter(k=>map[k]!==undefined);
       $('edit').innerHTML=`<div class="editBox"><b>更正${item.pos}</b><div class="editFields">${keys.map(k=>k==='状态'?`<label>考勤状态<select data-field="状态"><option value="">请选择核实后的状态</option>${STATUS.map(v=>`<option value="${v}">${v}</option>`).join('')}</select></label>`:`<label>${k}<input data-field="${k}" value="${esc(row[map[k]]??'')}"></label>`).join('')}</div><div class="row">${btn('cancelEdit','取消','lite')}${btn('apply','应用并重新校验')}</div></div>`;
       const mark=document.querySelector('[data-field="状态"]');
       if(mark)mark.value=STATUS.includes(row[map.状态])?row[map.状态]:'';
       $('commit').disabled=true;$('corrections').disabled=true;
       $('edit').querySelector('input').focus();
       on('cancelEdit',draw);
       on('apply',()=>{
         if(mark&&!mark.value&&String(row[map.状态]||'').trim())return toast('请先核对考勤状态','warn');
         all('[data-field]').forEach(e=>{
           const val=e.value.trim();
           if(e.dataset.field==='学号'&&val!==item.sid){picks.delete(item.sid);picks.delete(val);}
           row[map[e.dataset.field]]=val;
         });draw();
       });
     });
   }
   start();
 }
 function attendance(){
   head('名单与考勤','“资料”补录姓名与专业，“标记”记录出勤情况。默认正常不代表实际签到。',a('/teacher/import','导入名单','lite'));
   const list=roster.学生;
   if(!list.length){show(panel(msg('名单还是空的','请先导入名单，也可以从四行示例开始。')+a('/teacher/import','前往导入')));return;}
   show(panel(`<div id="tallies"></div><div class="line"><input id="search" type="search" aria-label="搜索" placeholder="搜索姓名、学号或专业">
     <select id="status" aria-label="状态筛选">${['全部',...STATUS].map(s=>`<option value="${s}">${s}</option>`).join('')}</select></div><label class="inline"><input type="checkbox" id="needsMajor">只看专业待补录 <span id="majorTotal"></span></label>
     <div id="records"></div><details class="after"><summary>本机操作记录 · 最近 50 次</summary><p>仅记教师工作区导入和资料更正，行号以操作当时为准。不记姓名、学号和字段值，不随 JSON 下载。</p><div id="activity"></div></details>
     <div class="bottom">${btn('backup','下载 JSON','lite')}${a('/teacher/storage','管理备份')}</div>`));
   $('needsMajor').onchange=draw;$('status').value='全部';$('search').oninput=draw;$('status').onchange=draw;
   on('backup',()=>core.downloadJson(core.rosterJson()));draw();
   function draw(){
     const key=$('search').value.trim().toLowerCase(),status=$('status').value,students=roster.学生;
     $('tallies').innerHTML=metrics([['全班',students.length],['正常',students.filter(s=>s.状态==='正常').length],['请假',students.filter(s=>s.状态==='请假').length],['其他状态',students.filter(s=>!['正常','请假'].includes(s.状态)).length]]);
     const missing=s=>!s.专业||s.专业==='未填写';
     $('majorTotal').textContent='（'+students.filter(missing).length+' 人）';
     $('activity').innerHTML=(roster.本机记录||[]).map(e=>`<p><small>${esc(e.when)}</small>　${esc(e.action)}</p>`).join('')||'<p>暂无操作。</p>';
     $('records').innerHTML=students.map((s,i)=>(!$('needsMajor').checked||missing(s))&&(status==='全部'||s.状态===status)&&[s.姓名,s.专业,s.学号].join(' ').toLowerCase().includes(key)?
       `<div class="rosterRow"><span class="avatar">${esc(s.姓名.slice(0,1))}</span><div class="stretch"><b>${esc(s.姓名)}　${esc(s.学号)}</b><p>${esc(s.专业)}　${esc(s.备注)}</p></div>
       ${tag(esc(s.状态),s.状态==='正常'?'':'amber')}<button class="textbtn" data-profile="${i}">${missing(s)?'补录专业':'资料'}</button><button class="textbtn" data-mark="${i}">标记</button></div>`:'').join('')||msg('没有匹配的记录','请调整筛选条件。');
     all('[data-profile]').forEach(b=>b.onclick=()=>{
       const i=+b.dataset.profile,s=students[i];draw();
       const line=document.querySelector('[data-profile="'+i+'"]').parentElement;
       line.innerHTML=`<div class="editBox"><b>更正资料 · ${esc(s.学号)}</b>
         <p>学号固定，原考勤和备注会保留。请先核实来源。</p>
         <div class="editFields"><label>姓名<input id="fixName" maxlength="80" value="${esc(s.姓名==='（未填）'?'':s.姓名)}"></label>
         <label>专业<input id="fixMajor" maxlength="80" placeholder="暂缺可留空" value="${esc(missing(s)?'':s.专业)}"></label></div>
         <div class="row">${btn('cancelFix','取消','lite')}${btn('saveProfile','确认保存资料')}</div></div>`;
       on('cancelFix',draw);on('saveProfile',()=>{
         const name=$('fixName').value.trim(),major=$('fixMajor').value.trim()||'未填写';
         if(!name)return toast('请先核对并填写姓名','warn');
         const fields=[];
         if(name!==s.姓名)fields.push('更正姓名');
         if(major!==s.专业)fields.push(missing(s)?'补录专业':'更正专业');
         if(!fields.length)return draw();
         const next=students.slice();next[i]={...s,姓名:name,专业:major};
         if(writeRows(next,{action:'第 '+(i+1)+' 行 · '+fields.join('、')})){draw();toast('已保存资料，考勤未改变');}
       });
     });
     all('[data-mark]').forEach(b=>b.onclick=()=>{
       const i=+b.dataset.mark,s=roster.学生[i];draw();
       const line=document.querySelector('[data-mark="'+i+'"]').parentElement;
       line.innerHTML=`<div class="editBox"><b>${esc(s.姓名)} · ${esc(s.学号)}</b><div class="editFields"><label>考勤状态<select id="mark">${STATUS.map(v=>`<option value="${v}">${v}</option>`).join('')}</select></label><label>备注<input id="remark" maxlength="180" value="${esc(s.备注)}"></label></div><div class="row">${btn('cancel','取消','lite')}${btn('save','保存考勤')}</div></div>`;
       $('mark').value=s.状态;on('cancel',draw);on('save',()=>{
         const rows=roster.学生.slice();rows[i]={...s,状态:$('mark').value,备注:$('remark').value};
         if(writeRows(rows)){draw();toast('已保存考勤');}
       });
     });
   }
 }
 function storage(){
   head('数据备份','只处理虚构名单。统计 CSV 在题目详情导出。');
   show(panel(`<h2>本机名单 · ${roster.学生.length} 人</h2><p>更换设备或替换名单前，先将 JSON 保存到项目仓库外。</p>
   <div class="row">${btn('backup','下载 JSON') }${btn('directory','写入本地目录','lite')}${a('/teacher/import','从文件恢复','lite')}</div>`)+
   panel(`<h2>本机模拟仓库</h2><p>可演示创建、版本更新和重新载入。服务重启后清空，不会写入 GitHub。</p>
   <div class="row">${btn('upload','上传到模拟仓库') }${btn('restore','从模拟仓库载入','lite')}</div><p id="result" role="status"></p>`)+
   panel(`<h2>旧版功能核对</h2><p>保留原有五个悬浮按钮，供对照考试回归项。旧版的本机弹幕只在当前网页显示。</p>${a('/classic','打开经典悬浮条','lite')}`));
   for(const k of ['backup','directory','upload'])$(k).disabled=!roster.学生.length;
   on('backup',()=>core.downloadJson(core.rosterJson()));on('directory',()=>core.saveToRepo(true));
   on('upload',()=>task($('upload'),async()=>{
     const sha=await core.getOnlineSha();const r=await core.putOnline(core.rosterJson(),sha);
     $('result').textContent='已'+(sha?'更新':'创建')+'，共 '+r.count+' 人。';
   }));
   on('restore',()=>task($('restore'),async()=>{
     if(!changed()&&confirm('将用本机模拟仓库覆盖当前名单和考勤，是否已备份并继续？')){await core.loadFromRepo(false);goto('/teacher/attendance');}
   }));
 }
 try{
   const page=student?{'':classroom,answer,wall}:{'':overview,lesson,screen:lesson,import:importer,attendance,storage,questions,create:compose,wall,stats:()=>qid?stats(qid):questions(true)};
   await page[current]();
 }catch(e){
   if(e.status===401){location.reload();return;}
   show(panel(msg('加载未完成',esc(e.message))+btn('retry','重试')));on('retry',()=>location.reload());
 }
};
