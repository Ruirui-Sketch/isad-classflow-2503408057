"""3.7 虚拟课次。使用 --sample 才重建 data/demo/CF37-001 里的 JSON。"""
from pathlib import Path
import secrets,sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from studio import School,dump

now=[1800000000000]
s=School(':memory:',lambda:now[0])
T=s.call(dict(op='setup',job='test',pw=secrets.token_hex(18)))['token']
A,B,C=[s.call(dict(op='student',name=n,id=str(i+1).zfill(8)))['token'] for i,n in enumerate(['小禾','小棠','小川'])]
def req(op,token=T,room=1,**opts):
    return s.call(dict(op=op,room=room,rid=secrets.token_hex(10),**opts),token)
def deny(*args,**kwargs):
    try:req(*args,**kwargs)
    except ValueError:return
    raise AssertionError(args[0])
assert s.call({'op':'ready'})['className']=='2025班'
deny('rename',A,name='不可修改')
deny('rename',name=' ')
req('rename',name='模拟班')
assert req('read',B)['className']=='模拟班'
req('rename',name='2025班')
print('37-01 PASS 默认班名、教师修改、学生同步与越权拒绝')
req('gate',on=True)
req('msg',B,text='请再讲一次',epoch=req('read')['epoch'])
req('ask',B,text='不公开的提问')
req('in',A)
items=[
 ('multiple','主键应满足哪些条件？',['唯一','非空','颜色统一'],[0,1],[[0,1],[0,2],[0,1]]),
 ('judge','用例图展示参与者与系统的交互。',[],0,[0,1,0]),
 ('blank','描述数据实体关系的图是什么？',[],'ER 图 / 实体关系图',['ER图','实体关系图','用例图']),
 ('essay','如何处理名单重号？',[],'',['学生原文甲','学生原文乙','学生原文丙']),
 ('feedback','这页是否清楚？',['清楚','再讲一次'],-1,[0,0,1])]
for i,(t,title,opts,key,vals) in enumerate(items,2):
    now[0]+=2000
    req('publish',stem=title,type=t,opts=opts,key=key,sec=60)
    assert req('read')['qs'][-1]['n']==0
    if i==2:req('answer',A,q=2,v=[0])
    for who,v in zip((A,B,C),vals):req('answer',who,q=i,v=v)
    d=req('read',A)['qs'][-1]
    assert all(k not in d for k in ('key','texts','absent','poll'))
    req('end',q=i)
    deny('answer',A,q=i,v=vals[0])
q=req('read')['qs'][1]
assert q['counts']==[3,2,1] and q['n']==3 and q['rate']==66.67 and len(q['absent'])==3
assert req('read',A)['qs'][-1]['poll']=={'n':3,'counts':[2,1]}
print('37-02 PASS 多选改答和去重、教师未答名单、反馈截止后只公布汇总')
grade=req('read',A)['score']
assert (grade['done'],grade['due'],grade['right'],grade['objective'],grade['points'])==(4,5,3,4,52.75),grade
print('37-03 PASS 迟到 0.5，参与 4/5，答对 3/4，30−0.5+12+11.25=52.75')
req('out',A);req('stop')
arc=req('archive');raw=dump(arc)
assert len(arc['questions'])==6 and all(q['stem']!='已省略' for q in arc['questions'])
assert all(word not in raw for word in ['小禾','00000001','学生原文','不公开的提问','2025班','ER图',T])
assert arc['manifest']['counts']['answers']==22 and sum(a['final'] for a in arc['answers'])==20
assert arc['messages'][0]['content']=='请再讲一次'
if '--sample' in sys.argv:
    out=Path(__file__).resolve().parents[2]/'data/demo/CF37-001'
    out.mkdir(parents=True,exist_ok=True)
    for k,v in arc.items():(out/(k+'.json')).write_text(dump(v)+'\n',encoding='utf8')
print('37-04 PASS 六题型归档、22 条作答事件、20 份最终答案，私信和自由作答未入仓')
req('next',start=now[0]+5000,end=now[0]+20000)
assert req('read',room=2)['qs']==[]
deny('schedule',A,room=2,start=now[0]+6000,end=now[0]+21000)
req('schedule',room=2,start=now[0]+7000,end=now[0]+25000)
assert req('read',A,room=2)['start']==now[0]+7000
now[0]+=7000
deny('schedule',room=2,start=now[0]+10000,end=now[0]+30000)
print('37-05 PASS 新课无题、课前改时间、学生无权修改、开课后锁定')
s.db.close()
