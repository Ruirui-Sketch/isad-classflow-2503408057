// Node + LinkeDOM 挂载原页面，网络只指向测试进程的环回端口。
// 文件系统选择器、浏览器下载、CSS 布局均不在该模拟环境内。
import {parseHTML} from './linkedom.mjs';
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const XLSX=createRequire(import.meta.url)('../vendor/xlsx.full.min.js');
const url='http://127.0.0.1:'+Number(process.argv[2]);
const jar={};
async function http(path,opts={}){
  const addr=new URL(path,url);
  assert.equal(addr.origin,url);
  const cookie=Object.entries(jar).map(([k,v])=>k+'='+v).join('; ');
  const r=await fetch(addr,{...opts,headers:{...opts.headers,Cookie:cookie,Origin:url}});
  const c=r.headers.get('set-cookie');
  if(c){let [k,v]=c.split(';')[0].split('=');jar[k]=v;}
  return r;
}
const {window,document}=parseHTML(await (await http('/classic')).text());
const find=sel=>document.querySelector(sel);
const all=sel=>[...document.querySelectorAll(sel)];
const click=sel=>{assert.ok(find(sel),'missing '+sel);find(sel).click();};
const change=sel=>find(sel).dispatchEvent(new window.Event('change',{bubbles:true}));
const wait=async test=>{
  for(let i=0;i<120;i++){if(test())return;await new Promise(resolve=>setTimeout(resolve,20));}
  throw Error('等待失败 '+test+' '+find('#cfModal')?.textContent.slice(-190)+' '+find('#cfToast')?.textContent);
};
// 保存测试过程中实际生成的 DOM。只有本地虚构示例会被写入。
const output=[];
function capture(label) {
  if (!process.argv.includes('--evidence')) return;
  const view=find('#cfModal .cf-modal-card').cloneNode(true);
  view.querySelectorAll('input,button,select').forEach(el=>el.setAttribute('disabled',''));
  output.push('<article><h2>'+label+'</h2>'+view.outerHTML+'</article>');
}
function saveReport(){
  if(!output.length)return;
  fs.writeFileSync('验证记录/页面输出.html',
    '<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ClassFlow · 运行输出</title><style>'+
    fs.readFileSync('style.css','utf8')+
    'main{max-width:1050px;margin:auto;padding:28px 10px}article{margin:23px 0}button:disabled{opacity:1;cursor:default}.cf-modal-card{margin:auto;max-height:none;box-shadow:none;border:1px solid #dbe3df}.cf-json-preview{max-height:12em}h1{font-size:32px}article h2{color:var(--teal)} .cf-modal-foot{max-height:none}</style></head><body>'+
    '<main><h1>ClassFlow　/　课堂工具运行输出</h1><p>以下四个面板来自本机自动化测试的实际 DOM 输出。可核对文字、计数和高亮样式。这里的按钮已停用，实时操作请启动项目。</p>'+
    output.join('')+'</main></body></html>');
}

const memory=new Map();
const storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)};
const blobs=[];
const env={document,window,localStorage:storage,sessionStorage:storage,location:new URL(url),fetch:http,
  setInterval,clearInterval,setTimeout,clearTimeout,TextEncoder,btoa,Blob,crypto,AbortController,Event:window.Event,
  URL:{createObjectURL:b=>{blobs.push(b);return 'blob:unit';},revokeObjectURL:()=>{}},
  FileReader:class {readAsArrayBuffer(f){this.result=f.bytes;this.onload();}}};
window.XLSX=XLSX;
// LinkeDOM 的 select.value 缺少浏览器的 setter，补齐选择操作。
const proto=Object.getPrototypeOf(document.createElement('select'));
const desc=Object.getOwnPropertyDescriptor(proto,'value');
if(!desc.set)Object.defineProperty(proto,'value',{...desc,set(v){
  for(const o of this.querySelectorAll('option'))o.toggleAttribute('selected',o.value===v);
}});
const ctx=vm.createContext(env);
for(const src of ['/classflow-cloud.js','/classflow.js']){
  vm.runInContext(await (await http(src)).text(),ctx,{filename:src});
}
document.dispatchEvent(new window.Event('DOMContentLoaded'));
await window.ClassFlowCloud.ready();
const cf=window.ClassFlow;
// 新版入口要求实名字段可用；空姓名不能占据重复组的首条有效记录。
{
 const sheet=cf.parseText('姓名,学号,专业\n,00000001,档案学\n甲,00000001,信息管理\n乙,00000001,\n丙,abc,档案学');
 const check=pick=>cf.validateRoster(sheet,cf.guessMapping(sheet),'replace',[],pick,true);
 const r1=check(new Map()),r2=check(new Map([['00000001',2]]));
 assert.equal(r1.accepted[0].姓名,'甲');assert.equal(r2.accepted[0].姓名,'乙');
 assert.equal(r2.accepted[0].专业,'未填写');assert.equal(r2.skipped.length,3);
 assert.equal(r2.rows[3].pos,'第 5 行');assert.equal(r2.rows[0].blocked,true);
 console.log('37-08 PASS 空姓名拦截、默认保留首条有效行、切换重号保留项、专业补值与非法行定位');
}

let p=cf.parseText('学号,姓名,专业\n00000001,甲,信息资源管理\n\n1234567,乙,档案学\n123456789012,丙,图书馆学\n1234567890123,丁,档案学\n,戊,信息资源管理');
let r=cf.validateRoster(p,cf.guessMapping(p),'replace',[]);
assert.equal(r.accepted.length,2);
assert.equal(r.skipped.map(x=>x.pos).join(','),'第 4 行,第 6 行,第 7 行');
assert.equal(r.accepted[0].学号,'00000001');
const data=['姓名,学号,专业',...Array.from({length:8},(_,i)=>'甲,0000000'+i+',档案学'),'乙,abc,档案学'].join('\n');
p=cf.parseText(data);
assert.equal(cf.validateRoster(p,cf.guessMapping(p),'replace',[]).skipped[0].pos,'第 10 行');
for(const text of ['学生','学号\t姓名\t专业\n00000001\t测试\t档案学','[{"姓名":"甲","学号":"00000001"}]','00000001,甲,"数,据"'].slice(1)){
  p=cf.parseText(text);
  assert.equal(cf.validateRoster(p,cf.guessMapping(p),'replace',[]).accepted.length,1);
}
console.log('PASS  文本、TSV、JSON、含引号 CSV；空学号及 7/13 位跳过，8/12 位与前导零保留，第 9 条定位源行 10');
click('[data-open=sample]');
assert.equal(all('.duplicate').length,2);
assert.match(find('.invalid').textContent,/第 4 行.*abc/);
assert.match(find('#cfReview').textContent,/未填写.*专业待补录/);
console.log('PASS  A1 预览：'+find('#cfSummary').textContent);
for(const tr of all('#cfReview tbody tr'))console.log('  '+[...tr.querySelectorAll('td')].map(c=>c.textContent).join(' | '));
capture('01　名单预览与异常定位');
click('#cfConfirm');
assert.match(find('.cf-ok').textContent,/成功 2 行 \/ 跳过 2 行/);
assert.equal(JSON.parse(await blobs.at(-1).text()).学生[1].专业,'未填写');
console.log('PASS  '+find('.cf-ok b').textContent+'，JSON 下载内容核对通过');
capture('02　导入后的结果');
click('.cf-modal-foot [data-cf-modal=roster]');
const status='[data-status="0"]';
find(status).value='请假';change(status);
find('[data-remark="0"]').value='示例备注';
find('[data-remark="0"]').dispatchEvent(new window.Event('input',{bubbles:true}));
assert.equal(cf.getRoster().学生[0].状态,'请假');
assert.equal(cf.getRoster().学生[0].备注,'示例备注');
const old=cf.rosterJson();
click('[data-cf-modal=import]');
find('#cfInput').value='姓名,学号\n甲,xyz';click('#cfParse');
assert.equal(find('#cfConfirm').disabled,true);
assert.equal(cf.rosterJson(),old);
click('#cfEdit');
click('#cfSample');
find('#cfInput').value+='\n戊,00000003,档案学';
const replace=find('input[value=replace]'),append=find('input[value=append]');
replace.removeAttribute('checked');append.setAttribute('checked','');
click('#cfParse');click('#cfConfirm');
assert.equal(cf.getRoster().学生.length,3);
assert.equal(cf.getRoster().学生[0].状态,'请假');
assert.equal(cf.getRoster().学生[0].备注,'示例备注');
console.log('PASS  考勤与备注写入、全非法不覆盖、追加去重且保护原记录');
click('[data-open=export]');
click('[data-cf-modal=doUpload]');
await wait(()=>find('#cfUploadStatus').textContent.includes('创建'));
click('[data-cf-modal=doUpload]');
await wait(()=>find('#cfUploadStatus').textContent.includes('更新'));
click('[data-open=roster]');
click('[data-cf-modal=reload]');
await wait(()=>find('#cfToast')?.textContent.includes('载入'));
assert.equal(cf.getRoster().学生.length,3);
console.log('PASS  本机 Contents 模拟上传：GET 版本、首次创建、带版本更新、重新载入 3 行');
click('[data-open=danmaku]');
find('#cfDanmakuText').value='弹幕回归';
click('[data-cf-modal=send]');
assert.match(find('#cfDanmaku').textContent,/弹幕回归/);
click('[data-cf-modal=stop]');
assert.ok(find('#cfDanmaku').hidden);
click('[data-open=practice]');
assert.equal(all('.cf-practice-card').length,12);
assert.match(find('.cf-practice-card').href,/ch01\.html$/);
console.log('PASS  本机弹幕开启、发送与关闭；练习面板 9 章 + 3 个实验入口');
click('[data-open=sample]');click('#cfEdit');
const workbook=XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet([['姓名','学号','专业'],['甲','00000001','档案学'],[],['乙','abc','']]),'名单');
find('#cfFile').files=[{name:'虚构名单.xlsx',bytes:XLSX.write(workbook,{type:'array',bookType:'xlsx'})}];
change('#cfFile');
await wait(()=>find('#cfInput').value.includes('档案学'));
click('#cfParse');
assert.match(find('.invalid').textContent,/第 4 行/);
console.log('PASS  内置 SheetJS 读写合成 XLSX，保留空行后的源行号');
click('[data-open=teacher]');
find('#cfTeacherCode').value=fs.readFileSync(process.argv[3],'utf8').trim().split(/\r?\n/)[0];
click('[data-cf-modal=liveEnter]');
await wait(()=>find('[data-stats="7"]'));
click('[data-stats="7"]');
await wait(()=>find('#csvExport'));
assert.equal(all('.option-result').length,2);
assert.match(find('.metrics').textContent,/5 人.*20%/);
assert.match(all('.option-result')[0].textContent,/4 人 · 80%/);
assert.match(all('.option-result')[1].textContent,/1 人 · 20%/);
capture('03　Q07 作答分布与正确率');
const before=blobs.length;
click('#csvExport');
await wait(()=>blobs.length>before);
const csv=await blobs.at(-1).text();
if(process.argv.includes('--evidence'))fs.writeFileSync('验证记录/Q07-实测导出.csv',new Uint8Array(await blobs.at(-1).arrayBuffer()));
assert.match(csv,/Q07,.*人,5,B,1,20%,20%,已判分/);
console.log('PASS  A4 统计面板与导出按钮均使用同一快照\n'+csv.trim());
click('[data-cf-modal=liveBack]');
await wait(()=>find('[data-stats="8"]'));
click('[data-stats="8"]');
await wait(()=>find('#csvExport'));
assert.ok(find('#csvExport').disabled);
assert.match(find('.cf-empty').textContent,/暂无作答/);
console.log('PASS  Q08：'+find('.cf-empty').textContent+' 导出按钮禁用');
capture('04　Q08 无人作答');
saveReport();
process.exit(0);
