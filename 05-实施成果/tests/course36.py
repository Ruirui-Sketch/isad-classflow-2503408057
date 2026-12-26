"""全部使用构造数据。直接调用与网页相同的服务逻辑，不改个人数据库。"""
import sys, json, tempfile, secrets, zipfile, re
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from studio import School,dump
from tempfile import TemporaryDirectory

def no(f):
    try:f()
    except ValueError:return
    raise AssertionError('本应拒绝')
def test(folder):
    now=[1800000000000]
    db=Path(folder)/'test.sqlite'
    s=School(db,lambda:now[0])
    pw=secrets.token_hex(16)
    T=s.call(dict(op='setup',job='demoTeacher',pw=pw))['token']
    no(lambda:s.call(dict(op='teacher',job='demoTeacher',pw=secrets.token_hex(8))))
    no(lambda:s.call(dict(op='setup',job='demoTeacher',pw=pw)))
    student=dict(op='student',name='小禾',id='00000001')
    S=s.call(student)['token']
    S2=s.call(student)['token']
    no(lambda:s.call(dict(student,name='小川')))
    def req(op,token=T,room=1,**opts):
        return s.call(dict({'op':op,'room':room,'rid':secrets.token_hex(10)},**opts),token)
    def view(token=T,room=1):return req('read',token,room)
    P=req('screen')['token']
    no(lambda:req('gate',P,on=True));no(lambda:req('publish',S));no(lambda:req('archive',S))
    assert not {'qs','roster','asks','log'}&set(view(P))
    print('36-01 PASS 教师首次设置、错误密码、名单不匹配、学生与投屏无管理权限')
    d=view();q=d['qs'][0]
    assert (q['n'],q['counts'],q['rate'])==(5,[4,1],20)
    assert d['roster'][2]['mark']['loss']==.5 and d['roster'][4]['mark']['loss']==0
    print('36-02 PASS Q1 改答后 5 人，4:1，正确率 20%；恰好 5 分钟正常，第 7 分钟迟到')
    req('in',S,rid='check-in')
    assert req('in',S,rid='check-in')['duplicate']
    no(lambda:req('in',S2));assert view(S)['mark']['loss']==.5
    req('publish',stem='两次签到要记几次？',opts=['一次','两次'],key=0,sec=60)
    assert view()['qs'][-1]['n']==0 and view()['qs'][-1]['rate'] is None
    assert 'key' not in view(S)['qs'][-1]
    req('answer',S,q=2,v=1,rid='reply1')
    req('answer',S2,q=2,v=0)
    req('answer',S,q=2,v=1,rid='reply1')
    q=view()['qs'][-1];assert q['counts']==[1,0] and q['n']==1
    now[0]+=60000
    no(lambda:req('answer',S,q=2,v=1))
    assert view(S)['qs'][-1]['key']==0 and view(S)['score']['points']==44.5
    print('36-03 PASS 重试不重复，跨会话按学号最后有效作答；提前不返回答案，准点拒交；30−0.5+7.5+7.5=44.5')
    req('flag',S,page=view()['page']);assert list(view()['counts'].values())==[1]
    req('flag',S2,page=view()['page']);assert list(view()['counts'].values())==[0]
    req('ask',S,text='私信测试');req('reply',i=0,text='已收到')
    B=s.call(dict(op='student',name='小川',id='00000003'))['token']
    assert '私信测试' not in dump(view(B))+dump(view(P))
    req('gate',on=True);e=view()['epoch'];req('msg',S,text='请再讲一次',epoch=e)
    assert len(view(P)['msgs'])==1
    no(lambda:req('msg',S,text='请再讲一次',epoch=e))
    req('hide',id=1);assert not view(P)['msgs'];req('clear')
    no(lambda:req('msg',S,text='旧页',epoch=e))
    now[0]+=2000;req('msg',S,text='请再讲一次',epoch=view()['epoch']);req('page',page='本章小结');assert view(P)['page']=='本章小结'
    print('36-04 PASS 本页反馈可撤销，私信隔离，弹幕限频、撤下、清屏、过期消息拦截')
    req('out',S);req('stop')
    assert view(B)['mark']['pending'] and not view(S)['mark']['pending']
    req('verify',id='00000003',reason='核实在场')
    assert not view(B)['mark']['pending'] and 'out' not in view(B)['mark']
    req('correct',id='00000001',reason='已核实',status='正常');assert view(S)['score']['points']==45
    req('correct',id='00000003',reason='虚拟事假',status='请假');assert view(B)['score']['due']==0
    print('36-05 PASS 本人签退、待核实、更正留痕、免计请假、分数重算')
    archive=req('archive');text=dump(archive)
    for term in ['00000001','小禾','私信测试','已收到','核实在场',pw,T,S]:assert term not in text
    assert len(archive['answers'])==8 and archive['manifest']['counts']['roster']==6
    assert sum(x['final'] for x in archive['answers'])==6
    if '--sample' in sys.argv:
        out=Path(__file__).resolve().parents[2]/'data/demo/CF36-001'
        out.mkdir(parents=True,exist_ok=True)
        for k,v in archive.items():(out/(k+'.json')).write_text(dump(v)+'\n',encoding='utf8')
    print('36-06 PASS 匿名名单、题目、答卷、统计、弹幕、考勤、清单；无私信、姓名、学号或登录材料')
    req('roster',rows=[{'姓名':'小禾','学号':'00000001','专业':'未填写'}])
    req('next',start=now[0],end=now[0]+300001)
    assert len(view()['roster'])==6 and len(view(T,2)['roster'])==1
    no(lambda:view(B,2));now[0]+=300001
    assert view(S,2)['mark']['kind']=='缺勤' and view(S,2)['score']['points']==44
    s.db.close();s=School(db,lambda:now[0])
    T2=s.call(dict(op='teacher',job='demoTeacher',pw=pw))['token']
    assert view(T2,2)['closed'] and len(view(T2)['roster'])==6
    s.db.close()
    print('36-07 PASS 跨节换名单不影响历史分母；未签到扣 1；SQLite 重开保留记录')
with TemporaryDirectory(ignore_cleanup_errors=True) as folder:test(folder)

