// CSV 只供本机教师核对。入仓另用小结里的字段白名单 JSON。
(function(root){
 const stamp=t=>t==null?'':new Date(t).toLocaleString('zh-CN',{hour12:false})
 const pct=(a,b)=>b?+(100*a/b).toFixed(2)+'%':'—'
 const letter=i=>String.fromCharCode(65+i)
 function cell(v){
  let s=String(v??'')
  if(typeof v==='string' && /^\s*[=+\-@＝＋－＠]/.test(s))s="'"+s
  return '"'+s.replace(/"/g,'""')+'"'
 }
 const csv=rows=>'\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')
 function summary(d,q,type){
  const rows=[['课次','题号','题型','题干','发布','截止','状态','本节名单','有效作答','参与率','正确率','选项','内容','人数','占有效作答','正确项']]
  const left=[d.k,q.id,type,q.stem,stamp(q.at),stamp(q.until),q.closed?'已截止':'作答中',d.roster.length,q.n,pct(q.n,d.roster.length),q.rate==null?'—':q.rate+'%']
  if(q.opts.length)q.opts.forEach((opt,i)=>{
    const yes=Array.isArray(q.key)?q.key.includes(i):q.key===i
    rows.push([...left,letter(i),opt,q.counts[i],pct(q.counts[i],q.n),yes?'是':''])
  })
  else if(q.type==='blank'){
   const n=q.texts.filter(x=>x.right).length
   for(const [k,c] of [['答对',n],['有误',q.n-n]])rows.push([...left,'',k,c,pct(c,q.n),''])
  }else rows.push([...left,'','已交简答',q.n,pct(q.n,q.n),''])
  return csv(rows)
 }
 function details(d,q){
  return csv([['课次','题号','姓名','作答','判定','提交时间'],...q.texts.map(x=>[d.k,q.id,x.name,x.v,q.type==='blank'?(x.right?'正确':'有误'):'待评阅',stamp(x.at)])])
 }
 function attendance(d,personal){
  const rows=[['课次','上课','下课',...(personal?['姓名','学号','专业']:['课内代号']),'考勤状态','扣分','签到时间','签退时间','核实状态',...(personal?['学期分']:[])]]
  d.roster.forEach((s,i)=>{
   const m=s.mark,who=personal?[s.name,s.id,s.major]:['S'+String(i+1).padStart(3,'0')]
   rows.push([d.k,stamp(d.start),stamp(d.end),...who,m.kind,m.loss||0,stamp(m.in),stamp(m.out),m.pending?'待核实':m.verify?'已核实':'',...(personal?[s.score.points]:[])])
  })
  return csv(rows)
 }
 root.CFReports={summary,details,attendance,csv}
})(globalThis)
