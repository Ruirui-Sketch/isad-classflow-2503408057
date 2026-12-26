"""从仓库根目录运行 python 附件/D6/补测.py 。仅在临时目录扩充测试，产品代码不变。"""
import csv, shutil, sys, tempfile, subprocess, os
from pathlib import Path
if not __debug__:
    raise SystemExit('请不要关闭断言')
base = Path(__file__).resolve().parents[2] / '05-实施成果'
sys.path.insert(0,str(base))
sys.dont_write_bytecode = True
from stats import build_stats, csv_bytes, HEAD
q=dict(id=7,room='DEMO01',options='["甲","乙"]',answer_index=1,created_ms=0,deadline_ms=100)
def answer(i,choice=0,**kw):
    return dict(dict(id=i,room='DEMO01',question_id=7,participant_key='p'+str(i),
                     display_name='同名',choice=choice,created_ms=50),**kw)
five=[answer(i, int(i==5)) for i in range(1,6)]
s=build_stats(q,five+[five[-1]]*10+[answer(6,room='X'),answer(7,question_id=8),answer(8,9),answer(9,0.5)])
assert s['counts']==[4,1] and s['reasons']['重传']==10 and s['reasons']['无效选项']==2
assert [o['ratio'] for o in s['options']]==['80%','20%']
print('PASS TC-05',s['counts'],s['total'],s['reasons'])
seq=[answer(i,c,participant_key='one',created_ms=t) for i,c,t in [(1,0,10),(2,1,20),(3,9,30),(4,0,101)]]
s=build_stats(q,seq)
assert s['counts']==[0,1]
print('PASS TC-06',s['counts'])
s=build_stats(q,seq+[seq[0]])
assert list(s['reasons'].values())==[1]*4 and s['excluded']==4
print('PASS TC-15',s['reasons'],s['excluded'])
for k,u in [('p2','人'),(None,'份')]:
    s=build_stats(q,[answer(1),answer(2,1,participant_key=k)])
    assert (s['total'],s['unit'])==(2,u)
    print('PASS TC-07',s['total'],s['unit'])
for k,rate in [(0,'80%'),(1,'20%'),(None,'暂不可计算')]:
    s=build_stats(dict(q,answer_index=k),five)
    assert s['correctRate']==rate and [o['label'] for o in s['options']]==['A','B']
    print('PASS TC-08',k,s['correctRate'])
for rows,name in [([],'暂无作答'),([answer(1,9)],'无有效作答')]:
    s=build_stats(q,rows)
    assert s['status']==name and not s['exportable']
    print('PASS TC-09',name,s['exportable'])
for n in (500,501):
    rows=[answer(i) for i in range(n)]
    s=build_stats(q,rows[:500],complete=n==500)
    assert s['exportable']==(n==500) and s['total']==500
    assert s['correctRate']==('0%' if n==500 else '暂不可计算')
    assert s['status']==('已判分' if n==500 else '可能不完整')
    print('PASS TC-10',n,s['total'],s['status'],s['correctRate'],s['exportable'])
snap=dict(counts='[4,1]',total=5,correct_count=1,unit='人',question_id=7,as_of_ms=100)
assert len(csv_bytes(snap).decode('utf-8-sig').splitlines())==3
for h,x,label in [(HEAD+['姓名'],snap,'多姓名'),(HEAD[1:],snap,'缺题号'),(HEAD,dict(snap,counts='["4",1]'),'文本计数')]:
    try: csv_bytes(x,h)
    except ValueError as e:
        assert {'多姓名':'姓名','缺题号':'题号','文本计数':'计数'}[label] in str(e)
        print('TC-13 拦截',label,str(e))
    else: raise AssertionError(label)
print('PASS TC-13 三类异常均定位对应字段。',flush=True)
with tempfile.TemporaryDirectory() as d:
    work=Path(d)/'demo'
    shutil.copytree(base,work,ignore=shutil.ignore_patterns('local-only','__pycache__','.git','*.db','*.sqlite*','*.env'))
    def extend(name,edits):
        path=work/'tests'/name
        code=path.read_text(encoding='utf-8')
        for marker,extra in edits:
            assert marker in code,marker
            code=code.replace(marker,marker+'\n'+extra,1)
        path.write_text(code,encoding='utf-8')
    extend('run.py',[('def check_api(server):',"""
    destinations=set()
    def record(event,args):
        if event=='socket.connect':
            host=args[1][0]
            destinations.add(host)
            if host!='127.0.0.1':
                raise RuntimeError('本机以外的连接已拦截')
    sys.addaudithook(record)
"""),("    print('PASS  非法下标、超时、数据不完整、CSV 多余字段拦截')","    assert destinations=={'127.0.0.1'}\n    print('TC-20 Python 连接目标',destinations)"),("student.request(export,expected=403)","    guest.request(export,expected=401)\n    print('PASS TC-11 未登录导出 401，学生导出 403')")])
    extend('dom.mjs',[
    ('const jar={};','const origins=new Set();'),
    ('assert.equal(addr.origin,url);','  origins.add(addr.origin);'),
    ("capture('01　名单预览与异常定位');",r"""
const col='[data-col="1"]';
find(col).value='';change(col);
assert.ok(find('#cfConfirm').disabled);assert.equal(all('#cfReview tbody tr').length,0);
find(col).value='学号';change(col);assert.ok(!find('#cfConfirm').disabled);
assert.equal(all('#cfReview tbody tr').length,4);
console.log('PASS TC-01 取消学号映射后清空预览、禁用确认，恢复后重新出现四行');
const bound=cf.parseText('姓名,学号,专业\n甲, 00000001 ,档案学\n乙,123456789012,档案学\n丙,1234567,档案学\n丁,1234567890123,档案学\n戊, ,档案学\n己,abc,档案学');
const valid=cf.validateRoster(bound,cf.guessMapping(bound),'replace',[]);
assert.equal(valid.accepted.map(x=>x.学号).join(','),'00000001,123456789012');
assert.equal(valid.skipped.length,4);
console.log('PASS TC-02 仅保留 00000001、123456789012，跳过 4 行');
click('#cfEdit');find('#cfInput').value+='\n庚,00000005,档案学';click('#cfParse');
assert.equal(all('#cfReview tbody tr').length,5);
find('#onlyIssue').checked=true;change('#onlyIssue');
assert.equal(all('#cfReview tbody tr').length,4);
assert.ok(!find('#cfReview').textContent.includes('庚'));
assert.match(find('#cfSummary').textContent,/重复 1 · 非法 1 · 专业缺失 1/);
console.log('PASS TC-14 5 行筛至 4 行',find('#cfSummary').textContent);
find('#onlyIssue').checked=false;change('#onlyIssue');
assert.equal(all('#cfReview tbody tr').length,5);
click('[data-open=sample]');
"""),
    ("const old=cf.rosterJson();",r"""
const saved=cf.getRoster().学生;
assert.equal(saved.map(x=>x.姓名).join(''),'甲丁');
const sample=cf.parseText('姓名,学号,专业\n甲,00000001,信息资源管理\n乙,00000001,信息资源管理\n丙,abc,图书馆学\n丁,00000002,');
const addition=cf.validateRoster(sample,cf.guessMapping(sample),'append',saved.slice(0,1));
assert.equal(addition.accepted.map(x=>x.姓名).join(''),'丁');
click('[data-open=sample]');click('.cf-modal-foot [data-cf-modal=close]');
assert.equal(cf.rosterJson(),old);
console.log('PASS TC-04 已有甲时仅丁可追加，取消后原名单不变');
click('[data-open=roster]');
"""),
    ("capture('03　Q07 作答分布与正确率');",r"""
assert.equal(all('progress').map(x=>x.getAttribute('value')+'/'+x.getAttribute('max')).join(','),'4/5,1/5');
console.log('PASS TC-17 progress=4/5,1/5');
"""),
    ("capture('04　Q08 无人作答');",r"""
assert.equal(all('progress').length,0);
console.log('PASS TC-17 空状态 progress=0');
const api=window.ClassFlowCloud,realStats=api.getStats;
api.getStats=async(...args)=>{
 const r=await realStats(...args); r.summary.status='无有效作答';r.summary.excluded=1;return r;
};
click('#statsRefresh');await wait(()=>find('.cf-empty'));
assert.match(find('.cf-empty').textContent,/无有效作答/);assert.ok(find('#csvExport').disabled);
api.getStats=async()=>{throw Error('模拟请求失败')};
click('#statsRefresh');await wait(()=>find('#statsRetry'));
assert.ok(!find('#csvExport'));assert.match(find('#cfModal').textContent,/模拟请求失败/);
api.getStats=realStats;click('#statsRetry');await wait(()=>find('.cf-empty'));
assert.match(find('.cf-empty').textContent,/暂无作答/);
console.log('PASS TC-09 模拟全无效禁止导出；故障无导出入口，重试恢复暂无作答');
async function compareCsv(id){
 const oldCount=blobs.length;click('#csvExport');await wait(()=>blobs.length>oldCount);
 const [head,...lines]=(await blobs.at(-1).text()).trim().split(/\r?\n/);
 assert.equal(head,'题号,汇总时间,单位,有效总数,选项,计数,占比,正确率,判分状态');
 assert.equal(lines.length,all('.option-result').length);
 lines.forEach((line,i)=>{
  const parts=line.split(',');assert.equal(parts.length,9);
  const [qid,time,unit,total,label,count,ratio,right,status]=parts;
  const title=find('#cfModal .eyebrow').textContent;
  assert.equal(qid,id);assert.ok(title.includes(qid)&&title.includes(time));
  const metrics=find('.metrics').textContent;
  assert.ok(metrics.includes(total+' '+unit)&&metrics.includes(right)&&metrics.includes(status));
  const result=all('.option-result')[i].textContent;
  assert.ok(result.startsWith(label)&&result.includes(count+' '+unit+' · '+ratio));
  if(id==='Q09'){assert.equal(status,'缺少判分依据');assert.equal(right,'暂不可计算');}
 });
 console.log('PASS TC-12',id,lines.length,'行 × 9 列与面板匹配',lines[0]);
}
for(const id of [7,9]){
 click('[data-cf-modal=liveBack]');const btn='[data-stats="'+id+'"]';await wait(()=>find(btn));click(btn);
 await wait(()=>find('#csvExport'));await compareCsv('Q0'+id);
 if(id===7){click('#statsRefresh');await wait(()=>find('#csvExport'));await compareCsv('Q07');}
}
console.log('TC-20 DOM 请求目标',Array.from(origins),'仅本机；不含系统级抓包');
""")])
    subprocess.run([sys.executable,'tests/run.py'],cwd=work,check=True,env=dict(os.environ,PYTHONUTF8='1'))

archive=base.parent/'data'/'demo'/'DEMO01'/'stats.csv'
assert archive.read_bytes()==(base/'验证记录'/'Q07-实测导出.csv').read_bytes()
with archive.open(encoding='utf-8-sig',newline='') as f:
    head,a,b=csv.reader(f)
assert head==HEAD and a[1]==b[1] and a[1]=='2026-12-18T19:58:38.606+08:00'
assert a==['Q07',a[1],'人','5','A','4','80%','20%','已判分']
assert b==['Q07',b[1],'人','5','B','1','20%','20%','已判分']
print('PASS TC-20 已核对本批次 Q07 归档与原件，9 列、2 行，无个人标识或凭据')
