import assert from 'node:assert/strict'
import '../reports.js'
const r=globalThis.CFReports
const roster=[{name:'模拟甲',id:'00000001',major:'档案学',mark:{kind:'迟到',loss:.5,in:1800000000000,pending:true},score:{points:29.5}},{name:'模拟乙',id:'00000002',major:'未填写',mark:{kind:'缺勤',loss:1},score:{points:29}}]
const d={k:2,roster,start:1800000000000,end:1800003600000}
const full=r.attendance(d,true),anon=r.attendance(d,false)
assert.match(full,/00000001/);assert.match(full,/待核实/);assert.match(anon,/S001/);assert.match(anon,/迟到/)
assert.doesNotMatch(anon,/模拟甲|模拟乙|00000001|00000002|专业|学期分/)
console.log('37-06 PASS 实名考勤 CSV 与代号考勤 CSV 分离，代号考勤无姓名、学号、专业、学期分')
let q={id:1,n:2,type:'multiple',stem:'一道,"题"',at:d.start,until:d.end,opts:['选项甲','选项乙'],key:[0,1],counts:[2,1],rate:50}
let out=r.summary(d,q,'多选题')
assert.match(out,/发布/);assert.match(out,/截止/);assert.match(out,/一道,""题""/);assert.match(out,/选项乙/);assert.match(out,/50%/)
q={...q,type:'blank',opts:[],texts:[{name:'甲同学',v:'文字答案',right:true},{name:'乙同学',v:'=1+1',right:false}]}
out=r.summary(d,q,'填空题')
assert.doesNotMatch(out,/同学|文字答案/);assert.match(out,/答对/);assert.match(out,/有误/)
assert.match(r.details(d,q),/文字答案/);assert.match(r.details(d,q),/'=1\+1/)
console.log('37-07 PASS 汇总含题干、选项、时间、比率，文字明细单列，CSV 引号与公式前缀处理')

