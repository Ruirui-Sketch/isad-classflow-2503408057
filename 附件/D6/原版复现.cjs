// 只在可信的教师原始副本上运行。仅提取一段已核对的旧版统计函数。
const fs = require("node:fs");
const vm = require("node:vm");
const file = process.argv[2] || "classflow.js";
const source = fs.readFileSync(file, "utf8");
const hash=require('node:crypto').createHash('sha256').update(source.replace(/\r\n/g,'\n')).digest('hex');
if(hash!=='c592c641bce05151e99ca80eea8336c5dd2096f908d7c4677697b6fec60b7ff2') throw Error('仅适用已核对的课程原版脚本');
const importFn=source.slice(source.indexOf('function confirmImport(parsed){'),source.indexOf('function showImportSuccess('));
const rows=[['00000001','甲','信息资源管理'],['00000001','乙','信息资源管理'],['abc','丙','图书馆学'],['00000002','丁','']];
const env={state:{roster:{学生:[]}},rows,byId:()=>({querySelectorAll:()=>['学号','姓名','专业'].map((value,i)=>({value,getAttribute:()=>i}))}),document:{querySelector:()=>({value:'replace'})},trim:s=>String(s||'').trim(),STATUS:[],saveLocal(){},downloadJson(){},rosterJson(){},showImportSuccess(x){console.log('新增',x)}};
vm.runInNewContext(importFn+'\nconfirmImport({rows})',env,{timeout:500});
console.log(JSON.stringify(env.state.roster.学生.map(x=>[x.姓名,x.学号,x.专业])));
const start = source.indexOf("function showStats(qid){");
const end = source.indexOf("function openStudentPanel(", start);
if (start < 0 || end <= start) throw Error("版本有变，请先人工核对函数边界");
const fn = source.slice(start, end).trim();
if (!fn.endsWith("}") || (fn.match(/function showStats/g)||[]).length !== 1)
  throw Error("函数边界异常，请先人工核对");
const first = [0,0,0,0,1].map((choice,i)=>({
  id:i+1, question_id:7, display_name:"demo"+(i+1), choice
}));
const cases = [
  ["两选项题，五行", first],
  ["末行同一 ID 再出现", [...first,first[4]]],
  ["末行改为越界选项", [...first.slice(0,4),{...first[4],choice:9}]],
  ["尚无人作答", []]
];
(async function(){
  for(const [label,rows] of cases){
    let html, failure;
    const sandbox = {
      cloud:()=>({fetchAnswers:async()=>rows}), esc:String,
      openModal:(_,body)=>{html=body;}, toast:msg=>{failure=msg;}
    };
    vm.runInNewContext(fn+"\nshowStats(7)",sandbox,{timeout:1000});
    await new Promise(resolve=>setImmediate(resolve));
    if (!html || failure) throw Error(failure || "未生成统计正文");
    const body=html.split('<div class="cf-live-list">')[0];
    console.log(label+" | "+body.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim());
  }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
