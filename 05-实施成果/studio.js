window.startWorkspace=()=>{};


const app=document.getElementById('app'), pop=document.getElementById('modal'), $=id=>document.getElementById(id)
const icons={book:'M3 4 Q7 3 12 6 Q17 3 21 4 V19 Q17 18 12 21 Q7 18 3 19Z M12 6V21',board:'M3 4H21V16H3Z M12 16V21 M7 21H17 M7 9H12 M7 12H16',q:'M3 3H21V17H12L6 21V17H3Z M9 8Q9 5 12 6Q16 7 12 10V11 M12 14V14.1',people:'M3 20V18Q3 14 8 14Q13 14 13 18V20 M8 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8 M15 5Q21 8 15 12 M17 14Q22 15 21 20',cal:'M3 5H21V21H3Z M7 3V7 M17 3V7 M3 10H21 M7 15H11',plus:'M4 12H20 M12 4V20',up:'M12 16V3 M6 9L12 3L18 9 M4 15V21H20V15',win:'M3 9V3H9 M15 3H21V9 M3 15V21H9 M15 21H21V15',l:'M15 6L9 12L15 18',r:'M9 6L15 12L9 18',x:'M6 6L18 18M6 18L18 6'}
const ic=k=>k?`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`:''
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const btn=(label,a,c='',i='',off=false)=>`<button type="button" data-a="${a}" class="${c}" ${off?'disabled':''}>${ic(i)}${label}</button>`
const tag=(s,c='')=>`<span class="badge ${c}">${s}</span>`
const art=`<svg class="art" viewBox="0 0 340 350" fill="none" aria-hidden="true">
<circle cx="174" cy="169" r="132" fill="#dcece0"/><circle cx="178" cy="170" r="155" stroke="#a0bfad" stroke-dasharray="3 8"/>
<ellipse cx="175" cy="302" rx="119" ry="14" fill="#29544a" opacity=".10"/>
<g transform="rotate(-9 145 152)"><path d="M49 95Q49 82 62 82H117L135 101H267Q281 101 281 115V253H49Z" fill="#267563" stroke="#174f43" stroke-width="3"/>
<rect x="77" y="62" width="173" height="184" rx="9" fill="#bdd8cb" stroke="#174f43" stroke-width="3"/>
<rect x="89" y="49" width="172" height="204" rx="9" fill="#fffdf5" stroke="#174f43" stroke-width="3"/>
<circle cx="128" cy="89" r="19" fill="#f9ca6e"/><path d="M166 82H235M166 97H211M111 128H232M111 146H199" stroke="#357362" stroke-width="7" stroke-linecap="round"/>
<path d="M45 151H133L151 169H287L273 267Q272 278 260 278H66Q56 278 55 267Z" fill="#f3bd5c" stroke="#174f43" stroke-width="3"/>
<rect x="79" y="195" width="65" height="23" rx="5" fill="#fff6d3" stroke="#174f43" stroke-width="2"/></g>
<circle cx="238" cy="211" r="55" stroke="#0e453e" stroke-width="12" fill="#fcfdf0" fill-opacity=".88"/><path d="M276 252L316 295" stroke="#0e453e" stroke-width="21" stroke-linecap="round"/><path d="M217 212L232 227L260 194" stroke="#00856e" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M38 40V73M22 56H54M294 80V106M281 93H307" stroke="#d89b2e" stroke-width="5" stroke-linecap="round"/></svg>`
const chapters=[
['信息系统与智能体概述','课堂里的信息从哪里来？','把名单、签到和答卷连起来，看看哪一步把原始数据变成了有用的信息。','从教师的一次课堂判断出发。'],
['规划与可行性','先解决哪个问题？','在三个星期里，你会先做课件美化，还是先修正会丢失记录的名单导入？','考虑影响范围、投入和可验证性。'],
['需求分析','两行名单，一位学生？','同一个学号出现在第 2 行和第 5 行。如果直接统计行数，会怎样影响出勤率？','先确认统计单位，再计算出勤率。'],
['总体设计与架构','谁可以修改考勤？','如果只隐藏学生端的按钮，能保证考勤结果不被误改吗？','关键权限需要由服务端复核。'],
['知识库与提示词','答案的依据在哪里？','从授课讲义中找到支持回答的段落，并标注所在章节。','没有依据时应明确说明。'],
['记忆与多模态','课件里有哪些信息？','同一页中的图片、文字与讲解音频，分别传达了哪些信息？','保留来源和时间位置。'],
['工作流与多智能体','谁来复核异常？','自动检查发现两条重号记录，哪一步需要教师人工确认？','标明人工复核的入口。'],
['低代码与 AI 编程','怎样验收一个按钮？','让程序导入一张包含空值和重复行的表格。用什么标准证明导入正确？','给出输入和可观察结果。'],
['实施测试与项目管理','修改会影响旧功能吗？','新增签到功能后，怎样证明原有的导入与考勤仍能正常使用？','用相同的样例复测一遍。']]
const more=[['把现象写成需求','作为教师，我希望在导入前看到所有重复学号所在的行，以便核对原表。','说清楚谁需要、需要什么、为什么。'],['设计一个验收例子','输入三条记录，第一条和第三条学号相同。预览应标出哪些行？','观察提示、保留行和导入总数。']]
let chapter=2,page=0,media=null,posts=[]
let stamps=new Map()
let view='teach',timer
const textPages=()=>[chapters[chapter].slice(1),...(chapter===2?more:[['课堂讨论','结合刚才的案例，思考本章的核心问题。','请举一个实际例子，说明你的判断依据。'],['随堂复盘','回到本章学习目标，核对你的答案。','打开在线教材可查看本章各小节。']])]
const currentTitle=()=>media?esc(media.name):'第 '+(chapter+1)+' 章 · '+chapters[chapter][0]
function toast(s){$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
function dialog(title,body){pop.innerHTML=`<div class="spread"><h2>${title}</h2>${btn('关闭','dismiss','plain','x')}</div>${body}`;if(!pop.open)pop.showModal()}
const panel=(s,c='')=>`<section class="box pad ${c}">${s}</section>`
const heading=(t,action='')=>`<div class="spread top"><h1>${t}</h1><div class="row">${action}</div></div>`
function lane(){
return `<div class="lane" data-lane>${!D.gate?'<span>公开弹幕已关闭</span>':!posts.length?'<span>等待新的课堂弹幕</span>':posts.slice(-20).reverse().map((p,i)=>`<strong data-post="${p.id}" class="${p.id%2===0?'alt':''}" style="--speed:16s;--delay:${((stamps.get(p.id)||Date.now())-Date.now())/1000}s">${esc(p.t)}</strong>`).join('')}</div>`}
function slide(student=false){let [title,desc,note]=textPages()[page];return `<div class='slide'><div class='paper'><b>第 0${chapter+1} 章　/　${chapters[chapter][0]}</b><h2>${title}</h2><p>${desc}</p><div class="note">${note}</div>${art}<div class="page">0${page+1} / 0${textPages().length}</div></div>${lane()}</div>`}

const toc=[["第1章 信息系统与智能体概述 · 数字教材",[["lead","导语与学习目标"],["casein","案例导入"],["ideo","课程思政"],["theory","理论基石"],["s11","1.1 认识智能体"],["s12","1.2 四大核心能力"],["s13","1.3 感知—决策—行动循环"],["s15","1.4 基本开发流程"],["s16","1.5 平台选型"],["lit","前沿文献"],["exp","上机实验"],["caseext","案例分析"],["sum","本章小结"]]],["第2章 信息系统规划与可行性分析 · 数字教材",[["lead","导语与学习目标"],["casein","案例导入"],["ideo","课程思政"],["theory","理论基石"],["s21","2.1 系统生命周期"],["s22","2.2 系统规划与立项"],["s23","2.3 可行性四维度"],["s24","2.4 智能体项目特殊考量"],["s25","2.5 课程主线"],["lit","前沿文献"],["exp","上机实验"],["caseext","案例分析"],["sum","本章小结"]]],["第3章 系统需求分析 · 数字教材",[["lead","导语与学习目标"],["casein","案例导入"],["ideo","课程思政"],["theory","理论基石"],["s31","3.1 需求获取"],["s32","3.2 功能 vs 非功能"],["s33","3.3 提示词即规格"],["s34","3.4 KB 资源"],["s35","3.5 用例图 + RTM"],["lit","前沿文献"],["exp","上机实验"],["caseext","案例分析"],["sum","本章小结"]]],["第4章 系统总体设计与智能体架构 · 数字教材",[["lead","导语与学习目标"],["casein","案例导入"],["ideo","课程思政"],["theory","理论基石"],["s41","4.1 总体设计原则"],["s42","4.2 智能体架构组成"],["s43","4.3 组件对比选型"],["s44","4.4 防御性设计"],["s45","4.5 插件 / 4.6 编排"],["s47","4.7 组件/时序/MCP"],["lit","前沿文献"],["exp","上机实验"],["caseext","案例分析"],["sum","本章小结"]]],["第5章 知识库设计与提示词工程 · 数字教材",[["lead","导语与学习目标"],["casein","案例导入"],["ideo","课程思政"],["theory","理论基石"],["s51","5.1 提示词分类与组成"],["s52","5.2 编写与优化闭环"],["s53","5.3 RAG 原理"],["s54","5.4 知识库类型"],["s55","5.5 KB 资源"],["s56","5.6 ERD/本体→知识库"],["lit","前沿文献"],["exp","上机实验"],["caseext","案例分析"],["sum","本章小结"]]],["第6章 智能体记忆与多模态设计 · 数字教材",[["lead","导语与学习目标"],["casein","案例导入"],["ideo","课程思政"],["theory","理论基石"],["s61","6.1 记忆三大工具"],["s62","6.2 记忆 vs 知识"],["s63","6.3 多模态能力"],["s64","6.4 KB 资源"],["s65","6.5 选型判据"],["lit","前沿文献"],["exp","上机实验"],["caseext","案例分析"],["sum","本章小结"]]],["第7章 复杂工作流与多智能体系统 · 数字教材",[["lead","导语与学习目标"],["casein","案例导入"],["ideo","课程思政"],["theory","理论基石"],["s71","7.1 业务逻辑节点"],["s72","7.2 工作流嵌套"],["s73","7.3 多 Agent 模式"],["s74","7.4 选型"],["s75","7.5 组合落地"],["lit","前沿文献"],["exp","上机实验"],["caseext","案例分析"],["sum","本章小结"]]],["第8章 低代码应用开发与AI编程 · 数字教材",[["lead","导语与学习目标"],["casein","案例导入"],["ideo","课程思政"],["theory","理论基石"],["s81","8.1 智能体 vs 低代码"],["s82","8.2 AI 编程模式"],["s83","8.3 落地要点与选型"],["s831","8.3.1 选型与成本决策"],["s84","8.4 项目包产品化"],["s85","8.5 AI 编程工程纪律"],["lit","前沿文献"],["exp","上机实验"],["caseext","案例分析"],["sum","本章小结"]]],["第9章 系统实施测试与项目管理 · 数字教材",[["lead","导语与学习目标"],["casein","案例导入"],["ideo","课程思政"],["theory","理论基石"],["s91","9.1 实施与发布"],["s911","9.1.1 渠道决策"],["s912","9.1.2 上线检查清单"],["s92","9.2 测试策略"],["s925","9.2.1 需求→测试追踪"],["s922","9.2.2 四级评测矩阵"],["s93","9.3 运行维护"],["s931","9.3.1 可观测性与退役"],["s94","9.4 综合项目"],["s941","9.4.1 里程碑与团队契约"],["s95","9.5 治理与认证视野"],["s96","9.6 达成度与考核证据"],["lit","前沿文献"],["exp","上机实验"],["caseext","案例分析"],["sum","本章小结"]]]]

const bookURL=i=>'https://dsdh-ar.github.io/ISAD/html%E6%95%99%E6%9D%90/ch0'+(i+1)+'.html'
const size=()=>media?media.count:textPages().length
let seq=0
function staged(student=false){
if(!media)return slide(student)
let part=media.items?.[page]
let body=media.kind==='text'?`<div class="reading"><small>${esc(part.section)}</small><p>${esc(part.text)}</p></div>`:
media.kind==='web'?`<iframe sandbox="" referrerpolicy="no-referrer" title="在线教材小节" src="${media.url}#${part[0]}" tabindex="-1"></iframe>`:
media.kind==='office'?`<div class="reading"><small>${esc(part.section)}</small><div class="rich"><p>${esc(part.text)}</p>${part.img?`<img alt="课件插图" src="${part.img}">`:''}</div></div>`:
media.kind==='video'?`<video playsinline ${student?'muted disablepictureinpicture':'controls'} src="${media.src}"></video>`:
media.kind==='pdf'&&!media.cache[page]?'<div class="loading">正在渲染 PDF…</div>':`<img alt="本页课件" src="${media.cache?.[page]||media.src}">`
return `<div class="slide"><div class="frame ${student?'passive':''}">${body}</div>${lane()}</div>`
}
function stage(){let pos=media?.items?.[page];return `<div class="box">${staged()}<div class="spread control"><div class="row">${btn('上一页','prev','','l',page===0)}<b>${page+1} / ${size()}</b>${btn('下一页','next','primary','r',page+1>=size())}</div>${btn('打开投屏','project','plain','win')}</div>
${media?.url?`<div class="spread booknav"><select aria-label="跳转章节" id="goPage">${media.items.map((p,i)=>`<option value="${i}" ${i===page?'selected':''}>${i+1}. ${esc(p.section||p[1])}</option>`).join('')}</select><a href="${media.url}#${pos.anchor||pos[0]}" rel="noopener noreferrer" target="_blank">教材原文 ↗</a></div>`:''}
${media?.tip?`<small class="tip">${esc(media.tip)}</small>`:''}</div>`}
function source(){
dialog('选择授课内容',`<div class="stack"><h3 class="line">在线教材</h3><select aria-label="教材章节" id="chapter">${toc.map(([s],i)=>`<option value="${i}" ${chapter===i?'selected':''}>${esc(s.split(' ·')[0])}</option>`).join('')}</select><select id="part" aria-label="起始小节"></select><div class="row">${btn('载入教材','readbook','primary','book')}${btn('示例讲义','use','plain')}</div><label class="drop">导入本地课件<input id="media" type="file" accept=".pdf,.pptx,.docx,.jpg,.jpeg,.png,.webp,.mp4,.webm,.txt"><small>PDF、PPTX、DOCX、图片、视频和 TXT。Office 文件提取文字和插图，保留排版请使用 PDF。旧版 .ppt / .doc 请先另存新格式。</small></label><button type="button" id="checkPDF">试翻 3 页 PDF</button><div id="loadnotice"  role="status" class="hint">可直接把文件拖到这里。文件只在浏览器本地读取。</div></div>`)
let list=()=>{$('part').innerHTML=toc[+$('chapter').value][1].map(([id,s],i)=>`<option value="${i}">${esc(s)}</option>`).join('')};list();$('chapter').onchange=list
$('checkPDF').onclick=()=>importFile(new File([Uint8Array.from(atob('JVBERi0xLjQKJZOMi54gUmVwb3J0TGFiIEdlbmVyYXRlZCBQREYgZG9jdW1lbnQgKG9wZW5zb3VyY2UpCjEgMCBvYmoKPDwKL0YxIDIgMCBSIC9GMiAzIDAgUgo+PgplbmRvYmoKMiAwIG9iago8PAovQmFzZUZvbnQgL0hlbHZldGljYSAvRW5jb2RpbmcgL1dpbkFuc2lFbmNvZGluZyAvTmFtZSAvRjEgL1N1YnR5cGUgL1R5cGUxIC9UeXBlIC9Gb250Cj4+CmVuZG9iagozIDAgb2JqCjw8Ci9CYXNlRm9udCAvSGVsdmV0aWNhLUJvbGQgL0VuY29kaW5nIC9XaW5BbnNpRW5jb2RpbmcgL05hbWUgL0YyIC9TdWJ0eXBlIC9UeXBlMSAvVHlwZSAvRm9udAo+PgplbmRvYmoKNCAwIG9iago8PAovQ29udGVudHMgMTAgMCBSIC9NZWRpYUJveCBbIDAgMCA5NjAgNTQwIF0gL1BhcmVudCA5IDAgUiAvUmVzb3VyY2VzIDw8Ci9Gb250IDEgMCBSIC9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+IC9Sb3RhdGUgMCAvVHJhbnMgPDwKCj4+IAogIC9UeXBlIC9QYWdlCj4+CmVuZG9iago1IDAgb2JqCjw8Ci9Db250ZW50cyAxMSAwIFIgL01lZGlhQm94IFsgMCAwIDk2MCA1NDAgXSAvUGFyZW50IDkgMCBSIC9SZXNvdXJjZXMgPDwKL0ZvbnQgMSAwIFIgL1Byb2NTZXQgWyAvUERGIC9UZXh0IC9JbWFnZUIgL0ltYWdlQyAvSW1hZ2VJIF0KPj4gL1JvdGF0ZSAwIC9UcmFucyA8PAoKPj4gCiAgL1R5cGUgL1BhZ2UKPj4KZW5kb2JqCjYgMCBvYmoKPDwKL0NvbnRlbnRzIDEyIDAgUiAvTWVkaWFCb3ggWyAwIDAgOTYwIDU0MCBdIC9QYXJlbnQgOSAwIFIgL1Jlc291cmNlcyA8PAovRm9udCAxIDAgUiAvUHJvY1NldCBbIC9QREYgL1RleHQgL0ltYWdlQiAvSW1hZ2VDIC9JbWFnZUkgXQo+PiAvUm90YXRlIDAgL1RyYW5zIDw8Cgo+PiAKICAvVHlwZSAvUGFnZQo+PgplbmRvYmoKNyAwIG9iago8PAovUGFnZU1vZGUgL1VzZU5vbmUgL1BhZ2VzIDkgMCBSIC9UeXBlIC9DYXRhbG9nCj4+CmVuZG9iago4IDAgb2JqCjw8Ci9BdXRob3IgKGFub255bW91cykgL0NyZWF0aW9uRGF0ZSAoRDoyMDI2MTIyNTAzMDQ0OS0wNycwMCcpIC9DcmVhdG9yIChhbm9ueW1vdXMpIC9LZXl3b3JkcyAoKSAvTW9kRGF0ZSAoRDoyMDI2MTIyNTAzMDQ0OS0wNycwMCcpIC9Qcm9kdWNlciAoUmVwb3J0TGFiIFBERiBMaWJyYXJ5IC0gXChvcGVuc291cmNlXCkpIAogIC9TdWJqZWN0ICh1bnNwZWNpZmllZCkgL1RpdGxlIChDbGFzc0Zsb3cgLyBQREYgY2hlY2spIC9UcmFwcGVkIC9GYWxzZQo+PgplbmRvYmoKOSAwIG9iago8PAovQ291bnQgMyAvS2lkcyBbIDQgMCBSIDUgMCBSIDYgMCBSIF0gL1R5cGUgL1BhZ2VzCj4+CmVuZG9iagoxMCAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCA2NTUKPj4Kc3RyZWFtCkdhc2FrOWxDXDIlKSksNW48KkR1KlJDKGNnXjU7NFdKOmJdaSNGPHQiYDhqVTdlJC9XNGQ0XC0iZ3M0R0leOW5WXlpRQzkwLUBSaUU9X1BWSkBkWj8ickpCXlA9bVNsXmhXKDw6Ri1VKWU8IVReMiUlRURyOCZIcVxNIyJFbm8zQyNqKSpzQUVKZWQiKSN0SU9tdDlLKiE8RThlSjw0Jk0iNjtVJy9MPFkzImJvMVFHcz8vPFRAX1BxNTYsWE1jZlcrYDJQNCZYNS07UVVfIWkibGdYYEVxXEw7KmFzKTgwN2BkKiVwbTEvJF5MTjMmQSJjPUchTSNJYEknJFkobVQmNGlMNFYtO3IlXnNGPE81Sl5WSydeaT1vZUoyOWhHP207KEQpLk1ZOTxXSFBoPjlSKCE8W2lpUkRAJz1yUiUrNEU8cSdwM2pWNTJkZXU0ZDVsRyxdY009Y2dpMWgjRnFUaDRmRV1WR1s6aGA/XFI9bmFxL2cwT04lUWY7KSFXJS9fWGBWOSw/cyppYjExSCdjIjslc0U8WTpKW2QydFMicnQyZUg8SChVXUNcXDIsYlIsUi8qTnUpL0NHT25aWE05XjIpJiNBZ1o8Sm1BUGFqKlVRR3FHUyJXZG9yRGloRkYtZ0ByWEMqZTs6SFdqI1AsYFRpU2hwWWxRalheTFM9KWEtLmZMVmw5OChRUWBhYjxqKEpEXSktLGhkVkpaNDVKRFhKLmI4bkY8UWdhaiRpUTNcOiJMNWNrOSxtRW0uPlYlYidZSGMkWz1ebC0zUWtpPWdNXj8+I140RTg4LT5yNWFkN1J1OVBoW2dwP1MmSGgvL14/QGheZzRELWkxZVtlKEg5PHBENl0/JFVPfj5lbmRzdHJlYW0KZW5kb2JqCjExIDAgb2JqCjw8Ci9GaWx0ZXIgWyAvQVNDSUk4NURlY29kZSAvRmxhdGVEZWNvZGUgXSAvTGVuZ3RoIDY3NQo+PgpzdHJlYW0KR2FzYWw5b21hZyUpJ3Vqbi5HQVUqUkNZSFwzUHQ2SERqWENrOjFULDc7NDY/PnVvdDpAbHIvODZLT3Q+bDhQXkByMTlIJz1NQFZIXSojajwoMmhfMGtiLFRvJHIpN3EiMDohMC0pWmg6MzRdcTY4J2A8cGwpUF0vXDBNRzo9PyxeLHJsLWMzPm1bJWgvWEY9MCxsVj1HZismOTE4ZD8uTz0kLG5tWENAPXBjQTIpbllNU3ViRUVyN1koQkN1LEhpJVtpZ1EvQzIrJywiQDZpLj5IUnAlPjQwYVZMOEopR0UvLi1LYV9gdV9yWjVROlNPIUVrSTtHXkg4TllbbDhbQFVcJjlhNVA0P1JQcWVKJCRPNV1aOUxYIUhsZW0hJGY4XXIwJjUtcjYnMlxPblkoMU1CLiI3bExFJmlwQjJYYWFNRGpjVEA5czwlKz9aMTMjWVVUVmpvWFVgJF1pNk9iayxxP2BjSnQhOk00b0paSSVTYkFyYXVGJDVYWEpCO18oPT5hWWUpaXM7MCEzWUNbMS9IOihrOEBqLmFkYV5MV0JoZD9vcEY/NzBGTkUmNT9cY0hDPSpRLFVtU25kZ1NqQCs5Rz46bzQmO3RIXiZMbCFcWDoiZTFwbVFUNWFxOTthNmA4dVIzN0ZeXDciNDcsQiEpY0pTLmsqJGJUNSMwVTFEXipSMFc/WDVLbUxqPF9LX0BbP1BDMVBcSUJKPVBIcCg6UzxUN1gmdWAqVz9pXWg5LFNPPSkmR3InUG5VMkUhSFViOS82LzZSOTgjI3NKcWJKMyRRT2RoP1MuREJRNyxnLVBTWnVXKEpCQGZJMEtRUFdqb1RzNzE1QWEmb3RCSkctT0dZWih0Sl5ENyhXc21WIUQwPEcvXUJqcWhDWCYzOX4+ZW5kc3RyZWFtCmVuZG9iagoxMiAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCA2NTEKPj4Kc3RyZWFtCkdhc2FsOW9tYWclKSd1am4uQV0xRyEpMU9COSVBSCNgMW83JlkpXyo5KyxHYFtDXGNwbGBpViU5U0VoVFU7aCphcXRXQjo3PCFYSmhUJWRwV3JbK2kjaj5eLCM3Tk4rbi9iVl9aJ2YmRCJITDIsUjpGOjFMWjtHbENONUBFcVZeOlYjUFUwc3ArQF4vXmlnZHJhUV9RKGZtPzxCJU5bYCkjTiZgbTQ3STxtQFxTVmgsN0pwRHAzUVJVM2ojPHQlZmotJGhyYDAlMkJRIm1oUTh0K0xaJzBcMm1sW0dxXkB0c3JrZG5LMWV1XWs6KE4tP2NUYlFvMiRscT1ZJkZOME5KMWtoMmgkN11Sb1Mhb2E1JkJQamx0YW9pSVoyMU0pK2khWVpLPi5AKFZMXjhEWSdtPlIodCtgbUkzPkQ8cjstMGQ9IiwzPSQvWTBaJz5RaEdTaylQdDBoSSg0JXU1ai8oXDhCL0k3TT1fWyJFJl1hKWBLbzZ0RkdOQ1VkPShbVEFxPzRQKDNZMGhKPVQ4P28xJFNEWmBpR1NkQVBucWBEY1pwJCMrPWpXNDNUJkpiWDo/L2B1RzRVJSYyay5HcmBqNj1NMUpwUCUnU188QTUwN2VgOmNkb2NSM1I3TztdX1I2REIhSC0+Kmg7QyxGKiReX1ZaKlJAYFtWISZmQ2YpNUN1MUU0Mkc4SlwrZi1vRlleUk8sZiheNE4+Ny5XMjRwZDZhW3FLTnApQDJHOF9KUCUqT2tDLlo0aCZZI1Zzby1vdWdYLU9BdTk4VCs2NypVbSZELXQrWTVTXmItWiJUaC85MSNlSVAmJEFIQ1IsWWJWbFEqZC8wLyQmPC07NTdAIiYyKlk3S0B+PmVuZHN0cmVhbQplbmRvYmoKeHJlZgowIDEzCjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDA2MSAwMDAwMCBuIAowMDAwMDAwMTAyIDAwMDAwIG4gCjAwMDAwMDAyMDkgMDAwMDAgbiAKMDAwMDAwMDMyMSAwMDAwMCBuIAowMDAwMDAwNTE1IDAwMDAwIG4gCjAwMDAwMDA3MDkgMDAwMDAgbiAKMDAwMDAwMDkwMyAwMDAwMCBuIAowMDAwMDAwOTcxIDAwMDAwIG4gCjAwMDAwMDEyNDUgMDAwMDAgbiAKMDAwMDAwMTMxNiAwMDAwMCBuIAowMDAwMDAyMDYyIDAwMDAwIG4gCjAwMDAwMDI4MjggMDAwMDAgbiAKdHJhaWxlcgo8PAovSUQgCls8ODQzNjE5MzUxMTllZTZiMmM5MGQxNTU0MGQ5ZGNhMzk+PDg0MzYxOTM1MTE5ZWU2YjJjOTBkMTU1NDBkOWRjYTM5Pl0KJSBSZXBvcnRMYWIgZ2VuZXJhdGVkIFBERiBkb2N1bWVudCAtLSBkaWdlc3QgKG9wZW5zb3VyY2UpCgovSW5mbyA4IDAgUgovUm9vdCA3IDAgUgovU2l6ZSAxMwo+PgpzdGFydHhyZWYKMzU3MAolJUVPRgo='),c=>c.charCodeAt(0))],'三页翻页测试.pdf',{type:'application/pdf'}))
$('media').onchange=e=>importFile(e.target.files[0])
pop.ondragover=e=>e.preventDefault();pop.ondrop=e=>{e.preventDefault();if($('media'))importFile(e.dataTransfer.files[0])}
}
function announce(s){if($('loadnotice'))$('loadnotice').textContent=s}
function pagesOf(s,max=168){let parts=[];s=s.trim();while(s){let n=Math.min(max,s.length);if(n<s.length){let k=Math.max(...['。','？','；','！','\n',' '].map(ch=>s.slice(0,n).lastIndexOf(ch)));if(k>max*.55)n=k+1}parts.push(s.slice(0,n).trim());s=s.slice(n).trim()}return parts}
async function loadBook(){
let job=++seq,c=+$('chapter').value,idx=+$('part').value,url=bookURL(c),name=toc[c][0].split(' ·')[0],parts=toc[c][1],items=[]
announce('正在读取教材正文，按小节分页…')
let ctrl=new AbortController(),limit=setTimeout(()=>ctrl.abort(),8000)
try{
let r=await fetch(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error()
let body=(await r.text()).match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0]||''
let tpl=new DOMParser().parseFromString('<html><body>'+body.replace(/<(img|source|iframe|video|link|object|embed)\b[^>]*>/gi,'')+'</body></html>','text/html')
let root=tpl.querySelector('main');if(!root)throw Error()
root.querySelectorAll('script,style,noscript,iframe,svg,form,button').forEach(x=>x.remove())
let headers=new Map(parts.map(([a,b])=>[a,b])),anchor=parts[0][0],groups={}
for(let el of root.querySelectorAll('[id],h1,h2,h3,h4,p,li,td,th,figcaption,.goal,.mod,pre,blockquote')){
if(headers.has(el.id))anchor=el.id
if(!el.matches('h1,h2,h3,h4,p,li,td,th,figcaption,.goal,.mod,pre,blockquote')||el.closest('li,td,th,blockquote,pre')&&el.closest('li,td,th,blockquote,pre')!==el)continue
let s=el.textContent.replace(/\s+/g,' ').trim();if(s)(groups[anchor]||(groups[anchor]=[])).push(s)
}
for(let [a,section] of parts){let pages=pagesOf((groups[a]||[]).join('\n'));if(!pages.length)pages=['本节含图表或互动内容，请打开教材原文查看。'];pages.forEach((text,j)=>items.push({anchor:a,section:section+(pages.length>1?' · '+(j+1)+'/'+pages.length:''),text}))}
if(items.length<parts.length+1)throw Error()
if(job!==seq||!pop.open)return
chapter=c;resetContent({kind:'text',name,url,items,count:items.length,tip:'数字教材 · 正文分页阅读。原版图表、视频和练习可通过「教材原文」打开。'},Math.max(0,items.findIndex(p=>p.anchor===parts[idx][0])))
}catch{
if(job!==seq||!pop.open)return
chapter=c;resetContent({kind:'web',name,url,items:parts,count:parts.length,tip:'正文未能载入，已改用在线小节定位。若仍为空白，请检查网络或点「教材原文」。'},idx)
}finally{clearTimeout(limit)}
}
async function inflate64(id){
let b=Uint8Array.from(atob($(id).textContent),c=>c.charCodeAt(0))
return URL.createObjectURL(new Blob([await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()],{type:'text/javascript'}))
}
let engine
async function loadPDF(f){
if(!engine){let url=await inflate64('pdfcore');engine=await import(url);engine.GlobalWorkerOptions.workerSrc=await inflate64('pdfworker');if(location.protocol==='file:')globalThis.pdfjsWorker=await import(engine.GlobalWorkerOptions.workerSrc)}
let doc=await engine.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,useSystemFonts:true,useWasm:false}).promise
let m={kind:'pdf',doc,cache:{},count:doc.numPages,name:f.name}
await pdfPage(m,0);return m
}
async function pdfPage(m,i){
if(m.cache[i])return
let p=await m.doc.getPage(i+1),orig=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(3,1800/Math.max(orig.width,orig.height))}),cv=document.createElement('canvas')
cv.width=Math.ceil(v.width);cv.height=Math.ceil(v.height)
await p.render({canvasContext:cv.getContext('2d'),viewport:v}).promise
let blob=await new Promise(done=>cv.toBlob(done,'image/png'));if(!blob)throw Error('渲染失败，请试用标准 PDF。')
m.cache[i]=URL.createObjectURL(blob);p.cleanup()
for(let k of Object.keys(m.cache))if(Math.abs(+k-i)>2&&+k!==page){URL.revokeObjectURL(m.cache[k]);delete m.cache[k]}
}
async function go(i){if(i<0||i>=size()||i===page)return;let m=media
if(m?.kind==='pdf')try{await pdfPage(m,i);if(media!==m)return}catch{return toast('此页无法渲染，请检查 PDF 文件')}
page=i;pushPage()}
async function unzip(f){
const a=new Uint8Array(await f.arrayBuffer()),v=new DataView(a.buffer),u=i=>v.getUint16(i,true),l=i=>v.getUint32(i,true),dec=new TextDecoder()
let e=a.length-22;while(e>=0&&l(e)!==0x06054b50)e--
if(e<0)throw Error('文件不是有效的 Office 压缩文档，可能已加密。')
let map=new Map(),p=l(e+16),total=0
for(let k=0;k<u(e+10);k++){
if(l(p)!==0x02014b50)throw Error('文件目录损坏')
let name=dec.decode(a.slice(p+46,p+46+u(p+28)));map.set(name,[l(p+42),l(p+20),u(p+10),l(p+24)]);p+=46+u(p+28)+u(p+30)+u(p+32)
}
async function read(name){let info=map.get(name);if(!info)return null;let [offset,len,method,sz]=info;total+=sz;if(sz>25000000||total>100000000)throw Error('解压内容过大，请分成几个课件。')
let start=offset+30+u(offset+26)+u(offset+28),d=a.slice(start,start+len)
if(method===0)return d
if(method!==8)throw Error('此文件的压缩方式暂不支持。')
return new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
return {names:[...map.keys()],read,xml:async name=>{let bytes=await read(name);if(!bytes)return null;return new DOMParser().parseFromString(dec.decode(bytes),'application/xml')}}
}
const xmlNodes=(el,local)=>el?Array.from(el.querySelectorAll('*')).filter(x=>x.localName.split(':').pop()===local):[]
async function office(f,ppt){
let z=await unzip(f),items=[],files=ppt?z.names.filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})):['word/document.xml']
if(ppt){let main=await z.xml('ppt/presentation.xml'),rels=await z.xml('ppt/_rels/presentation.xml.rels'),relsMap=new Map(xmlNodes(rels,'Relationship').map(e=>[e.getAttribute('Id'),'ppt/'+e.getAttribute('Target')]))
let ordered=xmlNodes(main,'sldId').map(e=>relsMap.get(e.getAttribute('r:id'))).filter(n=>files.includes(n));if(ordered.length)files=ordered}
for(let [j,name] of files.entries()){
let doc=await z.xml(name),text=xmlNodes(doc,'p').map(p=>xmlNodes(p,'t').map(t=>t.textContent).join('')).filter(Boolean).join('\n'),base=name.slice(0,name.lastIndexOf('/')+1),rel=await z.xml(base+'_rels/'+name.slice(base.length)+'.rels'),imgs=[]
for(let b of xmlNodes(doc,'blip').slice(0,12)){
let node=xmlNodes(rel,'Relationship').find(x=>x.getAttribute('Id')===b.getAttribute('r:embed'));if(!node||node.getAttribute('TargetMode')==='External')continue
let path=new URL(node.getAttribute('Target'),'https://local.invalid/'+base).pathname.slice(1)
if(!/\.(jpe?g|png|webp)$/i.test(path))continue
let bytes=await z.read(path);if(bytes)imgs.push(URL.createObjectURL(new Blob([bytes],{type:/png$/i.test(path)?'image/png':/webp$/i.test(path)?'image/webp':'image/jpeg'})))
}
let lines=pagesOf(text,imgs.length?90:165);if(!lines.length&&!imgs.length&&ppt)lines=['本页未提取到可显示的文字或图片，建议导出 PDF。']
for(let n=0;n<Math.max(lines.length,imgs.length);n++)items.push({section:ppt?'幻灯片 '+(j+1)+(n?' · 续 '+n:''):'文档阅读 · '+(n+1),text:lines[n]||'',img:imgs[n]})}
if(!items.length)throw Error('未读取到文字或图片，建议导出 PDF 再导入。')
return {kind:'office',name:f.name,items,count:items.length,tip:'简读模式 · 显示文字和常见插图，复杂排版、批注及动画请使用原文件。'}
}
async function importFile(f){
if(!f)return;let job=++seq,ext=f.name.toLowerCase().split('.').pop(),m={name:f.name,count:1}
announce('正在读取 '+f.name+' …')
try{
if(f.size>120*1024*1024)throw Error('预览支持 120 MB 以内的文件。')
if(ext==='pdf')m=await loadPDF(f)
else if(['pptx','docx'].includes(ext))m=await office(f,ext==='pptx')
else if(ext==='txt'){m.kind='text';m.items=pagesOf(await f.text()).map((text,i)=>({section:'文本 · '+(i+1),text}));m.count=m.items.length;if(!m.count)throw Error('文件为空。')}
else if(['png','jpg','jpeg','webp','mp4','webm'].includes(ext)){
m.kind=['mp4','webm'].includes(ext)?'video':'image';m.src=URL.createObjectURL(f)
let probe=document.createElement(m.kind==='image'?'img':'video')
await new Promise((ok,no)=>{probe.onload=probe.onloadedmetadata=ok;probe.onerror=()=>no(Error('浏览器无法解码，请换用 PNG、JPG 或 H.264 MP4。'));probe.src=m.src})
}else throw Error('格式不支持，请把旧版 PPT、DOC 另存为 PPTX、DOCX 或 PDF。')
if(job===seq&&pop.open)resetContent(m)
}catch(e){if(m.src)URL.revokeObjectURL(m.src);announce('导入失败 · '+(e.name==='PasswordException'?'请使用未加密的 PDF。':e.message)+' 可在新版 Edge / Chrome 中打开下载后的 HTML 再试。')}
}
function resetContent(f,i=0){seq++;if(media?.src)URL.revokeObjectURL(media.src);for(let v of Object.values(media?.cache||{}))URL.revokeObjectURL(v);for(let it of media?.items||[])if(it.img)URL.revokeObjectURL(it.img);media?.doc?.destroy();media=f;pop.close();page=i;posts=[];view='teach';pushPage()}


const brand=`<div class="logo"><i><svg viewBox="0 0 26 26"><path d="M3 5Q7 4 13 8Q18 4 23 5V20Q18 19 13 22Q8 19 3 20Z" fill="#e1faed"/><path d="M13 8V22M6 10L10 11M6 14L10 15" fill="none" stroke="#007368" stroke-width="1.7"/></svg></i>ClassFlow</div>`

const role=location.pathname.slice(1),T=role==='teach',P=role==='screen',embed=role==='embed'
const chan=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('cf36-slides'):null
let key=sessionStorage.getItem('cf36-'+role)||'',D=null,flow=ClassSync.flow(),watch,last='',offset=0,sel=0,prior=0,focusQ=0,draft=null,hideNotice=0,first=true,mode='private',busy=false,received='',alias='',notice=0
const time=t=>new Date(t).toLocaleTimeString('zh-CN',{hour12:false}),day=t=>new Date(t).toLocaleDateString('zh-CN'),stamp=t=>day(t)+' '+time(t),L=i=>String.fromCharCode(65+i)
const percent=(a,b)=>b?+(100*a/b).toFixed(2)+'%':'—',now=()=>Date.now()+offset
const live=()=>D.now>=D.start&&!D.closed
const clock=q=>`<b class="count" data-due="${q.until}">${Math.max(0,Math.ceil((q.until-now())/1000))} 秒</b>`
const byId=i=>D.qs.find(q=>q.id===i)
const QTYPES=[['single','单选题'],['multiple','多选题'],['judge','判断题'],['blank','填空题'],['essay','简答 / 论述'],['feedback','意见反馈 · 不计分']]
const qtypeName=t=>QTYPES.find(x=>x[0]===t)?.[1]||'单选题',isTextQ=t=>t==='blank'||t==='essay',isChoiceQ=t=>!isTextQ(t)
const optLabel=(q,i)=>q.type==='judge'?['正确','错误'][i]:L(i)
const keyText=q=>{let t=q.type||'single',k=q.key
 if(t==='blank')return String(k)
 if(t==='multiple')return (k||[]).map(L).join('、')
 if(t==='essay')return '教师人工评阅'
 if(t==='feedback'||k<0)return '不计分'
 return optLabel(q,k)}
const ansText=q=>{let v=q.answer;if(v==null)return '未作答'
 let t=q.type||'single'
 if(t==='multiple')return '已选 '+(v||[]).map(L).join('、')
 if(isTextQ(t))return '已提交文字作答'
 if(t==='judge')return '已选 '+['正确','错误'][v]
 return '已选 '+L(v)}
const a=(title,to)=>`<a class="action" target="_blank" rel="noopener" href="${to}">${title} ↗</a>`
const nav=(s,k)=>btn(s,'nav:'+k,view===k?'on':'')
async function api(op,data={}){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),7000)
 try{let res=await fetch('/api36',{method:'POST',signal:ctrl.signal,headers:{'Content-Type':'application/json','X-Session':key},body:JSON.stringify({op,...data})})
 let j=await res.json();if(j.error){let e=new Error(j.error);e.service=true;throw e}return j
 }finally{clearTimeout(timer)}
}
let version=0
async function read(){
 const seq=++version
 try{
 let d=await api('read',{room:prior,since:flow.since()})
 if(seq!==version)return
 offset=d.now-Date.now();setClassName(d.className)
 let roomChange=D&&D.k!==d.k
 if(roomChange){flow=ClassSync.flow();focusQ=sel=notice=hideNotice=0;draft=null;received='';first=true}
 posts=flow.merge(d).map(m=>({id:m.id,t:m.text}))
 for(let m of d.msgs)stamps.set(m.id,m.at-offset)
 let diff=JSON.stringify({...d,now:liveState(d),msgs:posts})
 D=d
 if(!T&&!P){
 let pending=d.qs.filter(q=>!q.closed&&q.answer==null&&q.id>hideNotice)
 notice=pending.length?pending[pending.length-1].id:0
 }
 if(diff!==last){last=diff;draw()}
 if(!T&&!embed&&chan&&received!==d.page)chan.postMessage({need:true})
 first=false
 }catch(e){if(e.message==='请重新登录'||e.message.includes('不在本课名单')){if(watch)watch.stop();sessionStorage.removeItem('cf36-'+role);key='';app.innerHTML=panel('会话已失效。请回首页重新进入。'+btn('首页','home'));return}throw e}
}
function liveState(d){return d.now>=d.start}
function connect(){
 watch=ClassSync.poll(read,msg=>{$('net').innerHTML=msg?esc(msg)+btn('重试','retry','plain'):''})
}
async function send(op,data={}){
 let b={room:D.k,...data,rid:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')}
 try{await api(op,b)}catch(e){if(e.service)throw e;await api(op,b)}
 last='';await read()
}
let className36='2025班'
function setClassName(name){
 className36=name||'2025班'
 document.title='ClassFlow · 信息系统分析与设计 · '+className36
}
function landing(){
 // 沿用经典版两张插图，登录仍进入当前课堂。
 const cards=[['board','教师','同步讲课、管理弹幕、查看学情。','/teach'],['book','学生','跟随课件、回答随堂题、私下提问。','/learn']]
 app.innerHTML=`<div class="cfWelcome"><header>${brand}<span class="cfCourse">信息系统分析与设计</span><b class="cfGroup">${esc(className36)}</b></header>
 <main class="cfStart"><div class="cfMark">信息系统分析与设计 · ${esc(className36)}</div><h1>欢迎来到课堂</h1>
 <p>选择你的身份，进入相应的课堂空间。</p>
 <div class="cfCards">${cards.map(([k,name,desc,path])=>`<a class="cfChoice ${k}" href="${path}"><div class="cfScene">${$(k+'Art').innerHTML}</div><div class="cfText"><div><b>${name}端</b><span>${desc}</span></div><strong aria-hidden="true">↗</strong></div></a>`).join('')}</div>
 <small>本机演示 · 请使用虚拟数据。教师端和学生端可在两个窗口分别打开。</small></main></div>`
}
async function login(){
 const ready=await api('ready')
 setClassName(ready.className)
 if(!role)return landing()
 if(P){app.innerHTML=panel('等待教师授权投屏…');return}
 let setup=T&&ready.setup
 app.innerHTML=`<div class="entry narrow">${brand}<form id="login" class="box pad stack"><small>信息系统分析与设计 · ${esc(className36)}</small><h2>${T?(setup?'首次设置教师账号':'教师登录'):'学生进入课堂'}</h2>
 <div class="hint">${T?'仅限本机演示。首次使用请由教师在自己的设备上设置，勿复用常用密码。':'首次示例课可用小禾 / 00000001。按本节名单匹配，无法证明真实身份。'}</div>
 <label>${T?'教师工号':'姓名'}<input name="first" autocomplete="off" required value="${T?'':'小禾'}"></label>
 <label>${T?'自设密码（至少 8 位）':'学号'}<input name="second" required type="${T?'password':'text'}" autocomplete="off" value="${T?'':'00000001'}"></label>
 <button class="primary">${setup?'设置并进入':'进入课堂'}</button><small id="error" role="alert"></small></form></div>`
 $('login').onsubmit=async e=>{e.preventDefault();let f=e.target.elements
 try{let x=f.first.value.trim(),y=f.second.value.trim(),j=await api(T?(setup?'setup':'teacher'):'student',T?{job:x,pw:y}:{name:x,id:y})
 key=j.token;sessionStorage.setItem('cf36-'+role,key);connect()
 }catch(e){$('error').textContent=e.message}}
}
function share(){
 if(!chan||!T||!D||!live())return
 let v=app.querySelector('video')
 chan.postMessage({share:true,k:D.k,page:D.page,markup:staged(true).split('<div class="lane"')[0]+'</div>',at:v?v.currentTime:0,play:v&&!v.paused})
}
async function pushPage(){
 if(!live())return draw()
 await send('page',{page:currentTitle().slice(0,135)+' / '+(page+1)})
 share()
}
if(chan)chan.onmessage=e=>{
 if(T){if(e.data.need)share();return}
 if(embed||!D||!e.data.share||D.k!==e.data.k||D.page!==e.data.page)return
 // 页面只接受固定元素及本机 Blob 资源；不传教师面板。
 let tpl=document.createElement('template');tpl.innerHTML=e.data.markup
 for(let el of tpl.content.querySelectorAll('*')){
 if(!'div span b p h2 small img video iframe svg g rect circle path ellipse'.split(' ').includes(el.localName))return
 for(let attr of Array.from(el.attributes))if(/^on|style|srcdoc|href|id|data-/i.test(attr.name))el.removeAttribute(attr.name)
 if(el.hasAttribute('src')&&!el.src.startsWith('blob:'+location.origin+'/')&&!el.src.startsWith('https://dsdh-ar.github.io/ISAD/'))return
 if(el.tagName==='IFRAME')el.setAttribute('sandbox','')
 }
 let markup=tpl.innerHTML
 if(received!==D.page||alias!==markup){received=D.page;alias=markup;draw()}
 let v=app.querySelector('video');if(v){v.muted=true;if(Math.abs(v.currentTime-e.data.at)>.7)v.currentTime=e.data.at;if(e.data.play&&v.paused)v.play().catch(()=>{});else if(!e.data.play)v.pause()}
}
let projectWindow
window.addEventListener('message',async e=>{
 if(e.origin!==location.origin)return
 if(P&&e.source===window.opener&&e.data.screen&&!key){key=e.data.screen;connect()}
 if(T&&e.source===projectWindow&&e.data.ready){let k=await api('screen');e.source.postMessage({screen:k.token},location.origin)}
 if(embed&&e.source===parent&&e.data.section){document.title='课中练习 · '+String(e.data.section).slice(0,40)}
})
function passive(){
 if(D.closed)return panel('本节已结束')
 return received===D.page&&alias?alias.slice(0,-6)+lane()+'</div>':D.page==='第3章 · 需求分析 / 1'?slide(true):`<div class="slide"><div class="paper"><b>信息系统分析与设计</b><h2>${esc(D.page)}</h2><p>等待教师展示课件</p></div>${lane()}</div>`
}
function teacher(){
 let n=D.roster.filter(x=>x.mark.in).length
 return heading(currentTitle(),btn('教材与课件','source','','book',!live())+btn('发随堂题','create','primary','plus',!live()))+
 `<div class="grid"><div class="stack">${stage()}<div class="spread">${a('打开学生课堂','/learn')+a('教材内嵌练习','/lesson.html')}${btn('本页出题','create','plain','q',!live())}</div></div><aside class="stack">
 ${panel(`<div class="spread"><h2>本节反馈</h2>${tag(live()?'授课中':D.closed?'已下课':'未开始',live()?'live':'muted')}</div><div class="spread line"><div><span class="metric">${n}</span> / ${D.roster.length} 签到</div><b>${D.roster.filter(x=>x.mark.kind==='迟到').length} 人迟到</b></div><div class="hint line">本页有 <b style="display:inline">${D.counts[D.page]||0} 人</b> 希望再讲一次</div>`)}
 ${panel(`<div class="spread"><h2>底部弹幕</h2>${btn(D.gate?'关闭':'开放','gate','primary','',!live())}</div><div class="feed">${posts.slice().reverse().map(m=>`<div class="spread"><span class="msg">${esc(m.t)}</span>${btn('撤下','hide:'+m.id,'plain')}</div>`).join('')}</div>
 <div class="spread line">${btn('提问 · '+D.asks.length,'inbox','plain')+btn('清屏','clear','','',!posts.length)}</div>`)}
 ${btn('结束本节并查看小结','stop','wide','',!live())}</aside></div>`
}
function attendance(){
 return heading('名单与考勤',btn('为下节导入名单','import','primary','up')+btn('导出考勤名单','attcsv','','',!D.roster.length)+btn('班级设置','rename','plain')+(D.now<D.start?btn('修改课表','schedule','','cal'):D.closed?btn('安排下一节','nextroom','','cal'):''))+panel(`<div class="spread"><b>本节快照 · ${D.roster.length} 人</b><small>更改下节名单不会改变本节应到人数。漏签退只标待核实。</small></div><div class="attendance labels"><b>成员</b><b>签到</b><b>签退</b><b>学期分</b><b>操作</b></div>${D.roster.map((s,i)=>{
 let m=s.mark;return `<div class="attendance"><div><b>${esc(s.name)}</b><small>${esc(s.id)}</small></div><div>${tag(m.kind,m.loss?'warm':'')}<small>${m.in?time(m.in):'—'} ${m.loss?'−'+m.loss:''}</small></div><div>${m.pending?btn('待核实','verify:'+i):m.out?time(m.out):m.verify?'已核实':'—'}</div><b>${s.score.points}</b>${btn('更正','correct:'+i,'plain')}</div>`}).join('')}<small class="line">前 5 分钟含整 5 分钟正常。迟到扣 0.5，缺勤扣 1，批准请假免扣。签退须本人操作。</small>${D.check.length?'<p class="hint notice">有作答但未签到 · '+esc(D.check.join('、'))+'。请核实原因，系统不会据此自动改分。</p>':''}`)
}
function importer(){
 dialog('导入下节名单',`<form id="importForm" class="stack"><small>使用虚构名单，支持粘贴或选择 CSV、TSV、Excel 和 JSON。</small><input aria-label="文件" type="file" id="rosterFile"><textarea rows="5" aria-label="名单" id="raw">姓名,学号,专业
小禾,00000001,档案学
小安,00000001,信息管理
小方,abc,档案学
小雨,00000002,</textarea><button class="primary">检查全部记录</button><div id="preview"></div></form>`)
 let raw=$('raw')
 raw.oninput=()=>{$('preview').innerHTML=''}
 $('rosterFile').onchange=async e=>{let f=e.target.files[0];if(!f)return;raw.oninput()
 try{if(/\.xlsx?$/i.test(f.name)){let wb=XLSX.read(await f.arrayBuffer());raw.value=XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]])}else raw.value=await f.text()}catch{raw.value='';toast('文件读取失败')}}
 $('importForm').onsubmit=e=>{e.preventDefault()
 try{let c=ClassFlow,p=c.parseText(raw.value),map=c.guessMapping(p),picks=new Map()
 if(map.姓名===undefined)throw Error('需要姓名列。请检查表头中是否包含姓名、学号。')
 function preview(){
 const r=c.validateRoster(p,map,'replace',[],picks,true),panel=$('preview')
 let dup=r.rows.filter(x=>x.duplicate),groups=new Set(dup.map(x=>x.sid)).size
 const msg=`<div class="reviewHead"><b>共 ${r.rows.length} 条 · 可导入 ${r.accepted.length} 条</b><small>重号 ${groups} 组　学号异常 ${r.counts.非法} 行　专业待补 ${r.counts.专业缺失} 行</small></div>`
 const rows=r.rows.map(x=>{
 const tone=x.blocked||(!x.duplicate&&x.skip)?'bad':x.duplicate?'dup':x.notes.length?'missing':'good'
 const pick=x.duplicate&&!x.blocked&&x.skip?`<button type="button" data-keep="${x.sourceIndex}">改留此行</button>`:''
 return `<div class="reviewRow ${tone}"><div><b>${esc(x.pos+'　'+x.name+'　'+x.sid)}</b><small>${esc([x.major,...x.notes].join(' · '))}</small></div><b>${x.skip?'跳过':'保留'}</b>${pick}</div>`
 }).join('')
 panel.innerHTML=msg+`<div class="reviewRows">${rows}</div><small>重号默认保留首条有效行，可改留。确认后替换下节名单，本节不变。</small><button type="button" id="saveList" class="primary wide" ${!r.accepted.length||r.accepted.length>500?'disabled':''}>确认 · 成功 ${r.accepted.length} 行 / 跳过 ${r.skipped.length} 行</button>${r.accepted.length>500?'<small>最多导入 500 人。</small>':''}`
 panel.querySelectorAll('[data-keep]').forEach(b=>b.onclick=()=>{
   const x=r.rows[+b.dataset.keep],top=panel.querySelector('.reviewRows').scrollTop
   picks.set(x.sid,x.sourceIndex);preview();panel.querySelector('.reviewRows').scrollTop=top
 })
 $('saveList').onclick=()=>guard(async()=>{await send('roster',{rows:r.accepted.map(({姓名,学号,专业})=>({姓名,学号,专业}))});pop.close();toast('成功 '+r.accepted.length+' 行 / 跳过 '+r.skipped.length+' 行，下一节启用')})
 }
 preview()
 }catch(x){$('preview').textContent=x.message}}
}


function qFieldsHtml(t,opts=[],key=''){
 if(t==='judge')return `<div class="hint">固定选项：A 正确、B 错误</div><label>答案<select name="key"><option value="0">正确</option><option value="1">错误</option></select></label>`
 if(t==='blank')return `<label>参考答案（多个可接受答案用 / 分隔）<input name="key" required maxlength="200" placeholder="如：需求规格说明书 / 需求文档" value="${esc(key)}"></label><small>自动忽略空格、大小写与常见标点差异。</small>`
 if(t==='essay')return `<div class="hint">学生自由作答，不自动判分；教师可在题目详情查看全部文字作答，成绩中只计参与分。</div>`
 let optHtml=[0,1,2,3].map(i=>`<input aria-label="选项 ${L(i)}" placeholder="选项 ${L(i)}${i>=2?'（可选）':''}" name="opt" maxlength="120" value="${esc(opts[i]||'')}" ${i<2?'required':''}>`).join('')
 let ansHtml=t==='multiple'?`<div class="row"><b>正确答案（可多选）</b>${[0,1,2,3].map(i=>`<label><input type="checkbox" name="multi" value="${i}"> ${L(i)}</label>`).join('')}</div>`
  :t==='feedback'?`<small>意见反馈不计分，仅收集课堂意见，截止后公布统计。</small>`
  :`<label>答案<select name="key"><option value="0">A</option><option value="1">B</option><option value="2">C</option><option value="3">D</option></select></label>`
 return optHtml+ansHtml
}
function newQuestion(){
 dialog('随堂题 · 本页出题',`<form id="newQ" class="stack"><small>${esc(D.page)} · 截止前可修改，截止后公布答案。</small>
 <label>题型<select name="type" id="qType">${QTYPES.map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select></label>
 <label>题干<textarea required name="stem" maxlength="200"></textarea></label>
 <div id="qFields" class="stack">${qFieldsHtml('single')}</div>
 <label>作答秒数<input name="sec" value="90" type="number" min="1" max="3600" required></label>
 <button class="primary">向全班发布</button><small role="alert" id="warn"></small></form>`)
 let prev='single',cache={},lastOptions=[]
 $('qType').onchange=()=>{
  const box=$('qFields'),t=$('qType').value,opts=Array.from(box.querySelectorAll('[name=opt]'),x=>x.value)
  if(opts.length)lastOptions=opts
  cache[prev]={value:box.querySelector('[name=key]')?.value,picks:Array.from(box.querySelectorAll('[name=multi]:checked'),x=>x.value)}
  box.innerHTML=qFieldsHtml(t,lastOptions)
  const saved=cache[t]
  if(saved){
   const k=box.querySelector('[name=key]');if(k)k.value=saved.value
   box.querySelectorAll('[name=multi]').forEach(x=>x.checked=saved.picks.includes(x.value))
  }
  prev=t;$('warn').textContent=''
 }
 $('newQ').onsubmit=e=>{e.preventDefault()
 let f=new FormData(e.target),t=f.get('type'),opts=f.getAll('opt').map(x=>x.trim());while(opts.length&&!opts[opts.length-1])opts.pop()
 let payload={stem:f.get('stem'),type:t,sec:+f.get('sec')}
 if(isChoiceQ(t))payload.opts=t==='judge'?['正确','错误']:opts
 if(t==='blank')payload.key=f.get('key')
 else if(t==='judge'||t==='single')payload.key=+f.get('key')
 else if(t==='multiple')payload.key=f.getAll('multi').map(Number)
 else if(t==='feedback')payload.key=-1
 if(opts.some(x=>!x))return $('warn').textContent='请连续填写选项，中间不要留空。'
 if(t==='multiple'&&(!payload.key.length||payload.key.some(x=>x>=opts.length)))return $('warn').textContent='请勾选已填写的正确选项。'
 if(t==='single'&&payload.key>=opts.length)return $('warn').textContent='正确答案对应的选项尚未填写。'
 guard(async()=>{await send('publish',payload);pop.close();sel=D.qs.length;view='quiz';draw();toast('已发布 · '+qtypeName(t)+'，学生端会收到提醒')})}
}
function qDetail(q){
 let t=q.type||'single'
 if(isTextQ(t)){
  let rows=(q.texts||[]).slice().sort((a,b)=>b.at-a.at).map(x=>`<div class="spread line"><div><b>${esc(x.name||x.u)}</b>　${t==='blank'?(x.right?tag('正确'):tag('有误','warm')):''}<p>${esc(x.v)}</p></div><small>${time(x.at)}</small></div>`).join('')
  return `<div class="hint line">${t==='blank'?'参考答案：'+esc(q.key):'简答论述由教师人工评阅，作答内容仅教师可见。'}</div><div class="line">${rows||'<small>暂无文字作答。</small>'}</div>`
 }
 return q.opts.map((s,i)=>{let right=t==='multiple'?(Array.isArray(q.key)&&q.key.includes(i)):q.key===i
  return `<div class="bar"><b>${optLabel(q,i)}　${esc(s)} ${right?tag('正确'):''}</b><span>${q.counts[i]} 人 · ${percent(q.counts[i],q.n)}</span></div><div class="meter"><i style="width:${q.n?100*q.counts[i]/q.n:0}%"></i></div>`}).join('')
}
function quiz(){
 let qs=D.qs.slice().reverse(),q=byId(sel)||qs[0]
 if(!q)return heading('随堂题',btn('新建题目','create','primary','plus',!live()))+panel('<div class="empty37"><h2>本节还没有题目</h2><p>开课后点击「新建题目」，学生会收到作答提醒。</p></div>')
 let rate=q.type==='essay'?'人工评阅':q.type==='feedback'||(typeof q.key==='number'&&q.key<0)?'不计分':q.rate==null?'—':q.rate+'%'
 return heading('随堂题',btn('新建题目','create','primary','plus',!live()))+(!q?panel('尚未发题'):`<div class="question">${panel(qs.map(x=>`<button class="item ${x===q?'on':''}" data-a="choose:${x.id}"><small>Q${x.id} · ${qtypeName(x.type)} · ${x.closed?'已截止':'作答中'} · ${x.n} 人</small><b>${esc(x.stem)}</b></button>`).join(''))}
 ${panel(`<div class="spread"><small>${esc(q.page)}</small>${tag(qtypeName(q.type))}${q.closed?tag('已截止','muted'):clock(q)+btn('提前收题','end:'+q.id)}</div><h2 class="line">${esc(q.stem)}</h2>
 <div class="numbers line">${[['有效作答',q.n+' 人'],['参与率',percent(q.n,D.roster.length)],['正确率 / 评阅',rate]].map(([a,b])=>`<div><small>${a}</small><b class="metric">${b}</b></div>`).join('')}</div>
 ${q.n?qDetail(q)+'<div class="hint line">'+esc(q.alert)+'</div>':'<div class="empty37" role="status"><h2>'+(q.closed?'本题无人作答':'等待第一份作答')+'</h2><p>'+(q.closed?'未计算正确率，不能导出空表。':'学生提交后自动显示统计结果。')+'</p></div>'}
 ${q.n&&q.type==='multiple'?'<small>每项占比按有效人数计算，合计可能超过 100%。全部选对才算答对。</small>':''}
 ${q.n?`<details class="line"><summary>查看未答名单 · ${D.roster.length-q.n} 人</summary><p>${esc(q.absent.join('、')||'全员已答')}</p><small>仅教师可见，包含已请假者。请假课次不计分。</small></details>`:''}
 <div class="spread line"><small>参与率按本课名单，正确率按有效作答；多选按全对计，填空按参考答案自动比对，简答论述只计参与分。</small><div class="row">${btn('导出汇总 CSV','csv:'+q.id,'primary','',!q.n)}${isTextQ(q.type)?btn('导出文字明细','texts:'+q.id,'plain','',!q.n):''}</div></div>`)}</div>`)
}
function download(name,txt,type){
 let anchor=document.createElement('a');anchor.href=URL.createObjectURL(new Blob([txt],{type}));anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),5000)
}
function summary(){
 let roster=D.roster,miss=roster.filter(s=>s.mark.pending),conf=Object.entries(D.counts).filter(x=>x[1]).sort((a,b)=>b[1]-a[1])
 return heading('课堂小结',btn('导出脱敏归档','archive','primary',null,!D.closed))+`<div class="grid"><div class="stack">${panel(`<div class="spread"><h2>第 ${D.k} 次课</h2>${tag(D.closed?'已结课':'进行中')}</div><div class="numbers line">${[['名单',roster.length],['签到',roster.filter(s=>s.mark.in).length],['待核实',miss.length]].map(([s,n])=>`<div><small>${s}</small><b class="metric">${n} 人</b></div>`).join('')}</div><p>迟到 ${roster.filter(s=>s.mark.kind==='迟到').length} 人　缺勤 ${roster.filter(s=>s.mark.kind==='缺勤').length} 人　请假 ${roster.filter(s=>s.mark.kind==='请假').length} 人</p>`)}
 ${panel(`<h2>复习建议</h2>${D.qs.map(q=>`<div class="spread line"><div><b>Q${q.id} · ${esc(q.stem)}</b> ${tag(qtypeName(q.type))}<small>${q.closed?q.alert:'仍在作答'} · ${q.type==='essay'?'人工评阅':q.type==='feedback'||(typeof q.key==='number'&&q.key<0)?'不计分':'正确率 '+(q.rate==null?'—':q.rate+'%')}</small></div>${btn('查看','choose:'+q.id,'plain')}</div>`).join('')||'<small>本节暂无题目。</small>'}`)}</div>
 <aside class="stack">${panel(`<h2>希望再讲一次</h2>${conf.map(([k,v])=>`<div class="spread line"><small>${esc(k)}</small><b>${v} 人</b></div>`).join('')||'<small>还没有反馈。</small>'}`)}
 ${panel(`<h3>本节归档</h3><small>结课后下载一个 JSON，含名单代号、考勤、弹幕元数据、题目结构、答卷事件与统计。仅保留白名单示例文字，排除私信、自由作答原文和凭据。导出后需另行提交到个人仓库。</small>${btn('安排下一节','nextroom','wide line','cal',!D.closed)}`)}</aside></div>`
}
function scores(){
 let s=D.score
 return panel(`<div class="spread"><h2>我的课堂分</h2>${tag('学期累计')}</div><span class="metric">${s.points}</span> / 60
 <div class="line">基础分 30　考勤扣 ${s.loss}</div>
 <small>有效作答 ${s.done} / ${s.due}　+${s.due?+(15*s.done/s.due).toFixed(2):0} 分</small><small>客观题答对 ${s.right} / ${s.objective}　+${s.objective?+(15*s.right/s.objective).toFixed(2):0} 分</small>
 <small class="line">参与和答对各 15 分。简答只计参与，答对分按全部应答客观题计算。未截止、请假和反馈不计。</small>`)
}
function historyView(){
 return heading('课堂记录',btn('返回本节','back'))+`<div class="history">${panel(`<div class="row">${D.rooms.map(x=>btn('第'+x.k+'次 · '+day(x.start),'room:'+x.k,x.k===D.k?'primary':'')).join('')}</div>
 <div class="timeline">${D.log.map(e=>`<article><time>${time(e.at)}</time><div><b>${e.what}</b><p>${esc(e.detail)}</p></div></article>`).join('')||'<small>还没有活动。</small>'}</div>
 <h2 class="line">答题回看</h2>${D.qs.map(q=>`<div class="spread line"><div><b>Q${q.id} · ${esc(q.stem)}</b> ${tag(qtypeName(q.type))}<small>${ansText(q)}　${q.closed?(q.type==='essay'?'教师人工评阅':(typeof q.key==='number'&&q.key<0)?'反馈':'参考答案 / 正确项 '+esc(keyText(q))):'尚未截止'}</small></div>${btn(q.closed?'详情':'查看 / 改答','answer:'+q.id,'plain')}</div>`).join('')}`)}${scores()}</div>`
}
function tasks(){
 let qs=D.qs.filter(q=>!q.closed&&q.answer==null)
 return panel(`<div class="spread"><h2>待答题目</h2>${tag(qs.length+' 道')}</div>${qs.map(q=>`<div class="line"><small>${esc(q.page)} · ${qtypeName(q.type)}</small><b>${esc(q.stem)}</b><div class="spread">${clock(q)+btn('去作答','answer:'+q.id,'primary')}</div></div>`).join('')||'<small>老师发题后会自动提醒。已答题可在课堂记录里查看。</small>'}${btn('查看课堂记录','nav:history','plain')}`)
}
function student(){
 let m=D.mark
 return `<div class="grid"><div class="stack"><div class="box">${passive()}<div class="spread pad"><div><b>${m.kind}　${m.in?time(m.in):''}</b><small>${m.out?'本人签退 '+time(m.out):m.pending?'漏签退，待核实':m.verify?'教师已核实':m.in?'请本人在下课前签退':'前 5 分钟正常，迟到扣 0.5'}</small></div>${m.in?btn('本人签退','out','','',!live()||m.out):btn('签到','in','primary','',!live()||m.kind!=='未签')}${btn(D.flag?'已反馈 · 取消':'这页再讲一次','flag','plain','',!live())}</div></div>
 ${panel(`<div class="spread"><div class="tabs">${btn('只问老师','private',mode==='private'?'on':'')+btn('公开弹幕','public',mode==='public'?'on':'')}</div><small>${D.gate?'弹幕已开放':'弹幕关闭'}</small></div>
 <form class="line row" id="message"><input name="body" maxlength="100" style="flex:1" aria-label="输入内容" placeholder="${mode==='private'?'仅你和教师可见':'公开发言，直接上屏'}" required><button class="primary" ${!live()||mode==='public'&&!D.gate?'disabled':''}>发送</button></form>`)}</div>
 <aside class="stack">${tasks()+scores()}</aside></div>`
}
function layer(){
 let q=byId(focusQ)
 if(q){
  let t=q.type||'single',body
  if(q.closed)draft=q.answer
  if(isTextQ(t))body=`<textarea id="answerText" aria-label="文字作答" rows="${t==='essay'?6:3}" maxlength="${t==='essay'?2000:200}" placeholder="${t==='essay'?'请结合课程知识点作答，截止前可修改。':'填写一个答案即可'}" ${q.closed?'disabled':''}>${esc(draft||'')}</textarea>`
  else if(t==='multiple')body=q.opts.map((s,i)=>btn(optLabel(q,i)+' · '+esc(s),'pickMulti:'+i,'choice '+(Array.isArray(draft)&&draft.includes(i)?'on':''),'',q.closed)).join('')+'<small>可选择多个选项，再次点击可取消。</small>'
  else body=q.opts.map((s,i)=>btn(optLabel(q,i)+' · '+esc(s),'pick:'+i,'choice '+(draft===i?'on':''),'',q.closed)).join('')
  let off=draft==null||JSON.stringify(typeof draft==='string'?draft.trim():draft)===JSON.stringify(q.answer)||(t==='multiple'&&(!Array.isArray(draft)||!draft.length))||(isTextQ(t)&&!String(draft||'').trim())
  let foot=q.closed?(t==='essay'?'教师人工评阅':t==='feedback'||(typeof q.key==='number'&&q.key<0)?'不计分':'正确答案 / 参考答案 '+esc(keyText(q))):btn(q.answer==null?'提交答案':'确认改答','commitAnswer','primary wide','',off)
  return `<div class="shade"><div class="sheet" role="dialog" aria-modal="true" aria-label="作答"><div class="spread"><b>Q${q.id}　${qtypeName(t)}　${q.closed?'截止':clock(q)}</b>${btn('关闭','dismissQ','plain')}</div><h2>${esc(q.stem)}</h2>${body}${q.poll?'<div class="hint">反馈汇总 · '+q.poll.n+' 份<br>'+q.opts.map((o,i)=>esc(o)+'　'+q.poll.counts[i]+' 人').join('<br>')+'</div>':''}${foot}</div></div>`
 }
 q=byId(notice)
 return q&&view!=='history'?`<aside class="notify" role="alert"><div class="spread"><b>新随堂题 · ${qtypeName(q.type)}</b>${clock(q)}</div><h3>${esc(q.stem)}</h3><div class="spread">${btn('稍后','later','plain')+btn('去作答','answer:'+q.id,'primary')}</div></aside>`:''
}
function draw(){
 if(!D||!key)return
 let old=$('message'),text=old?old.elements.body.value:'',focused=document.activeElement,at=focused&&focused.dataset?focused.dataset.a||'':'',oldText=app.querySelector('#answerText'),caret=oldText?[oldText.selectionStart,oldText.selectionEnd]:null
 let oldVideo=app.querySelector('video');let videoTime=oldVideo?oldVideo.currentTime:0,playing=oldVideo&&!oldVideo.paused;let body=P?`<div class="project">${passive()}</div>`:embed?`<main class="embedded">${view==='history'?historyView():tasks()}${focusQ?layer():''}</main>`:`<header>${brand}<div class="coursename">信息系统分析与设计　${tag(esc(className36),'muted')}</div><div class="row push">${tag(T?'教师端':'学生端')+btn('退出','exit','plain')}</div></header><main><nav>${T?nav('授课','teach')+nav('考勤','roll')+nav('随堂题','quiz')+nav('小结','summary'):nav('我的课堂','teach')+nav('课堂记录','history')}<small>第 ${D.k} 次 · ${stamp(D.start)} – ${time(D.end)}</small></nav>
 ${T?(view==='roll'?attendance():view==='quiz'?quiz():view==='summary'?summary():teacher()):view==='history'?historyView():student()}
 <footer>3.7 · 仅限本机虚构课堂 · 请只展示独立投屏页</footer></main>${T?'':layer()}`
 app.innerHTML=body
 let video=app.querySelector('video')
 if(video&&oldVideo&&oldVideo.src===video.src){video.currentTime=videoTime;if(playing)video.play().catch(()=>{})}
 let jump=$('goPage');if(jump)jump.onchange=()=>go(+jump.value)
 let form=$('message')
 if(form){form.elements.body.value=text;if(focused&&focused.name==='body')form.elements.body.focus();form.onsubmit=e=>{e.preventDefault();let t=form.elements.body.value.trim();guard(async()=>{await send(mode==='private'?'ask':'msg',{text:t,epoch:D.epoch});if($('message'))$('message').elements.body.value='';toast('已发送')})}}
 let answerText=$('answerText');if(answerText){answerText.oninput=e=>{
   draft=e.target.value
   const submit=app.querySelector('[data-a="commitAnswer"]')
   if(submit)submit.disabled=!draft.trim()||draft.trim()===byId(focusQ)?.answer
  }
  if(focused&&focused.id==='answerText'){answerText.focus();if(caret)answerText.setSelectionRange(caret[0],caret[1])}}
 if(focusQ)app.querySelectorAll('.sheet .choice').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('on'))))
 if(focusQ&&!at.match(/^(pick:|pickMulti:|commitAnswer|dismissQ)/)&&!(focused&&focused.id==='answerText'))app.querySelector('.sheet button')?.focus()
 if(at&&/^[a-zA-Z0-9:]+$/.test(at)){let b=app.querySelector('[data-a="'+at+'"]');if(b)b.focus({preventScroll:true})}
 if(T){let v=app.querySelector('video');if(v){v.onplay=v.onpause=v.onseeked=v.ontimeupdate=share}if(view==='teach')share()}
}


function formDialog(title,fields,submit){
 dialog(title,`<form class="stack" id="extra">${fields}<button class="primary">确认</button><small id="warn" role="alert"></small></form>`)
 $('extra').onsubmit=e=>{e.preventDefault();let f=new FormData(e.target);guard(async()=>{await submit(f);pop.close()})}
}
async function guard(fn){
 if(busy)return
 busy=true
 try{await fn()}catch(e){if(pop.open&&$('warn'))$('warn').textContent=e.message;else toast(e.message)}finally{busy=false}
}
async function act(action){
 let [a,p]=action.split(':'),i=+p
 if(a==='home')return location.assign('/')
 if(a==='teacher'||a==='student')return location.assign(a==='teacher'?'/teach':'/learn')
 if(a==='retry')return watch.retry()
 if(a==='dismiss')return pop.close()
 if(a==='exit'){await api('exit');sessionStorage.removeItem('cf36-'+role);location.replace('/');return}
 if(a==='nav'||a==='back'||a==='room'){view=a==='nav'?p:a==='back'?'teach':'history';prior=a==='room'?i:0;focusQ=0;last='';return read()}
 if(a==='project'){projectWindow=window.open('/screen','_blank');if(!projectWindow)toast('请允许弹窗');return}
 if(a==='source')return source()
 if(a==='use'){chapter=+$('chapter').value;return resetContent(null)}
 if(a==='readbook')return loadBook()
 if(a==='next'||a==='prev')return go(page+(a==='next'?1:-1))
 if(a==='create')return newQuestion()
 if(a==='import')return importer()
 if(a==='stop'){if(confirm('提前结束本节？所有题目会收卷，未签到将判缺勤，未签退待核实。')){await send('stop');view='summary';draw()}return}
 if(a==='gate'||a==='clear'||a==='hide')return send(a,{id:i,on:!D.gate})
 if(a==='correct'||a==='verify'){
 let s=D.roster[i]
 return formDialog((a==='correct'?'考勤更正 · ':'核实漏签退 · ')+esc(s.name),(a==='correct'?'<label>更正为<select name="status"><option>正常</option><option>请假</option><option>迟到</option><option>缺勤</option></select></label>':'<small>仅记录核实，不补造签退时间。</small>')+'<label>原因<input name="reason" maxlength="100" required></label>',f=>send(a,{id:s.id,reason:f.get('reason'),status:f.get('status')}))
 }
 if(a==='rename')return formDialog('班级设置','<label>班级名称<input name="name" maxlength="24" value="'+esc(D.className)+'" required></label><small>仅限本机单班，修改后首页重新打开生效。请勿填写个人信息。</small>',f=>send('rename',{name:f.get('name')}))
 if(a==='schedule'){
 const local=t=>new Date(t-new Date(t).getTimezoneOffset()*60000).toISOString().slice(0,16)
 return formDialog('修改未开始的课表',`<label>上课<input type="datetime-local" name="s" value="${local(D.start)}" required></label><label>下课<input type="datetime-local" name="e" value="${local(D.end)}" required></label>`,f=>send('schedule',{start:+new Date(f.get('s')),end:+new Date(f.get('e'))}))
 }
 if(a==='nextroom')return formDialog('安排下一节','<small>将使用最新导入的名单，请按电脑当地时间填写。首课为系统演示课。</small><label>上课<input type="datetime-local" name="s" required></label><label>下课<input type="datetime-local" name="e" required></label>',async f=>{await send('next',{start:+new Date(f.get('s')),end:+new Date(f.get('e'))});view='teach';resetContent(null)})
 if(a==='inbox')return dialog('私下提问',D.asks.map((x,j)=>`<div class="line"><b>${esc(x.text)}</b><small>${esc(x.reply||'未回复')}</small>${btn('回复','reply:'+j,'plain')}</div>`).join('')||'暂时没有提问')
 if(a==='reply')return formDialog('回复','<input name="text" aria-label="回复内容" required maxlength="200">',f=>send('reply',{i,text:f.get('text')}))
 if(a==='choose'){sel=i;view='quiz'}
 if(a==='end')return send('end',{q:i})
 if(a==='csv'||a==='texts'){
  let q=byId(i);if(!q.n)return
  if(a==='texts'&&!confirm('明细含姓名和作答原文，仅在本机保存。请勿上传到仓库。继续导出？'))return
  return download('第'+D.k+'次课-Q'+i+(a==='csv'?'汇总':'文字明细-仅本机')+'.csv',a==='csv'?CFReports.summary(D,q,qtypeName(q.type)):CFReports.details(D,q),'text/csv')
 }
 if(a==='attcsv')return dialog('导出考勤名单',`<div class="stack"><p>第 ${D.k} 次课 · ${D.roster.length} 人</p><button data-a="safeatt" class="primary">导出代号版 CSV</button><small>用课内代号替代姓名、学号，保留签到、签退、扣分与核实状态。</small><button data-a="fullatt">导出实名版 CSV · 仅本机</button><small>含姓名、学号、专业和学期分。请勿上传。用 Excel 导入时将学号列设为文本，保留前导零。</small></div>`)
 if(a==='safeatt'||a==='fullatt'){
  const named=a==='fullatt'
  download('考勤名单-第'+D.k+'次课-'+(named?'实名仅本机':'代号')+'.csv',CFReports.attendance(D,named),'text/csv')
  return pop.close()
 }
 if(a==='archive'){let obj=await api('archive',{room:D.k});return download('session-'+D.k+'.json',JSON.stringify(obj,null,2),'application/json')}
 if(a==='flag')return send('flag',{page:D.page})
 if(a==='in')return send('in')
 if(a==='out'){if(confirm('确认本人签退？'))return send('out');return}
 if(a==='private'||a==='public'){mode=a;if($('message'))$('message').elements.body.value=''}
 if(a==='later'){hideNotice=notice;notice=0}
 if(a==='answer'){focusQ=i;let v=byId(i).answer;draft=Array.isArray(v)?v.slice():v;hideNotice=Math.max(hideNotice,i);notice=0}
 if(a==='dismissQ'){focusQ=0}
 if(a==='pick')draft=i
 if(a==='pickMulti'){let arr=Array.isArray(draft)?draft.slice():[];draft=arr.includes(i)?arr.filter(x=>x!==i):arr.concat(i).sort((x,y)=>x-y)}
 if(a==='commitAnswer'){let v=typeof draft==='string'?draft.trim():draft;await send('answer',{q:focusQ,v});focusQ=0;toast('提交成功 · 截止前可从课堂记录改答')}
 draw()
}
document.addEventListener('click',e=>{let b=e.target.closest('[data-a]');if(b&&!b.disabled)guard(()=>act(b.dataset.a))})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&focusQ){focusQ=0;draw()}
 if(e.key==='Tab'&&focusQ){let list=Array.from(document.querySelectorAll('.sheet button:not(:disabled), .sheet textarea:not(:disabled)'));if(!list.length)return
 let i=list.indexOf(document.activeElement);e.preventDefault();list[(i+(e.shiftKey?-1:1)+list.length)%list.length].focus()}
})
setInterval(()=>document.querySelectorAll('[data-due]').forEach(x=>x.textContent=Math.max(0,Math.ceil((+x.dataset.due-now())/1000))+' 秒'),300)
if(P){key='';login();if(window.opener)window.opener.postMessage({ready:true},location.origin)}
else if(key)connect()
else login().catch(()=>toast('请确认本机服务已启动'))

