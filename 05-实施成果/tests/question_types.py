"""新增题型回归：单选、多选、判断、填空、简答论述、意见反馈。全部使用构造数据。"""
import sys, secrets, re
from pathlib import Path
from tempfile import TemporaryDirectory
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from studio import School, dump

def no(f):
    try:f()
    except ValueError:return
    raise AssertionError('本应拒绝')

def test(folder):
    now=[1800000000000]
    s=School(Path(folder)/'types.sqlite',lambda:now[0])
    pw=secrets.token_hex(16)
    T=s.call(dict(op='setup',job='demoTeacher',pw=pw))['token']
    students={}
    for i in range(1,5):
        students[i]=s.call(dict(op='student',name=['小禾','小棠','小川','小满'][i-1],id=str(i).zfill(8)))['token']
    def req(op,token=T,**opts):
        return s.call(dict({'op':op,'room':1,'rid':secrets.token_hex(10)},**opts),token)
    def view(token=T):return req('read',token)
    def pub(**opts):return req('publish',sec=120,**opts)
    def ans(i,v,who=1):return req('answer',q=i,v=v,rid=secrets.token_hex(10),token=students[who])
    assert view()['qs'][0]['type']=='single'  # 旧题无 type 字段时按单选处理
    print('QT-01 PASS 兼容旧题（无 type 字段默认单选）')

    pub(type='single',stem='单选题',opts=['甲','乙','丙'],key=1)
    ans(2,1,1);ans(2,0,2)
    q=view()['qs'][-1]
    assert (q['n'],q['counts'],q['rate'])==(2,[1,1,0],50.0)
    assert 'key' not in view(students[1])['qs'][-1]
    no(lambda:ans(2,3,3))
    print('QT-02 PASS 单选题：选项、正确率、未截止不泄题、越界拒答')

    pub(type='multiple',stem='多选题',opts=['需求','设计','编码','测试'],key=[0,2])
    ans(3,[2,0],1);ans(3,[0],2);ans(3,[0,1,2],3)
    q=view()['qs'][-1]
    assert (q['n'],q['counts'],q['rate'])==(3,[3,1,2,0],round(100/3,2))
    no(lambda:ans(3,[0,0],4));no(lambda:ans(3,[],4));no(lambda:ans(3,0,4));no(lambda:ans(3,[9],4))
    print('QT-03 PASS 多选题：乱序等价、逐项统计、全对率、重复/空选/越界拒答')

    pub(type='judge',stem='判断题',key=0)
    ans(4,0,1);ans(4,1,2)
    q=view()['qs'][-1]
    assert q['opts']==['正确','错误'] and q['rate']==50.0 and q['counts']==[1,1]
    no(lambda:pub(type='judge',stem='错答案',key=2))
    print('QT-04 PASS 判断题：固定选项与答案校验')

    pub(type='blank',stem='填空题',key='需求规格说明书 / 需求文档')
    ans(5,'需求规格说明书',1);ans(5,'  需求文档 ',2);ans(5,'系统分析',3);ans(5,'需求规格说明书。',4)
    q=view()['qs'][-1]
    assert q['rate']==75.0 and len(q['texts'])==4
    assert sum(x['right'] for x in q['texts'])==3
    assert all('v' in x and 'name' in x for x in q['texts'])
    assert 'texts' not in view(students[1])['qs'][-1]
    no(lambda:pub(type='blank',stem='缺答案',key='   '))
    no(lambda:ans(5,'',1));no(lambda:ans(5,'字'*201,1))
    print('QT-05 PASS 填空题：多答案、空白/标点归一化、教师可见文字作答、学生不可见')

    pub(type='essay',stem='简答 / 论述题')
    secret='论述原文示例-不应进入归档'
    ans(6,secret,1);ans(6,'另一份作答',2)
    q=view()['qs'][-1]
    assert q['rate'] is None and q['key']=='' and len(q['texts'])==2
    assert 'texts' not in view(students[1])['qs'][-1]
    no(lambda:ans(6,'',1));no(lambda:ans(6,'字'*2001,1))
    print('QT-06 PASS 简答论述：人工评阅、只计参与分、作答内容仅教师可见')

    pub(type='feedback',stem='意见反馈',opts=['有帮助','需改进'],key=-1)
    ans(7,0,1)
    assert view()['qs'][-1]['rate'] is None
    print('QT-07 PASS 意见反馈：不计分且公布统计')

    # 分数核对：Q1 已截止（5人，1人答对）+ 新题 6 道
    now[0]+=121000
    d=view()
    closed=[q for q in d['qs'] if q['closed']]
    assert len(closed)==7
    q1,q2,q3,q4,q5,q6,q7=closed
    assert (q1['rate'],q2['rate'],q3['rate'],q4['rate'],q5['rate'],q6['rate'],q7['rate'])==(20.0,50.0,round(100/3,2),50.0,75.0,None,None)
    sc=view(students[1])['score']
    # 应计分题：Q1,Q2,Q3,Q4,Q5,Q6（反馈不计）；小禾未答示例题 Q1，答对 Q2~Q5，论述 Q6 只计参与
    assert (sc['due'],sc['done'],sc['right'])==(6,5,4),sc
    print('QT-08 PASS 截止后统一公布答案；单选/多选/判断/填空自动判分，论述只计参与，反馈不设分母')

    req('stop');now[0]+=1
    archive=req('archive');text=dump(archive)
    assert '00000001' not in text and '小禾' not in text and secret not in text and '需求规格说明书' not in text
    assert [q['type'] for q in archive['questions']]==['single','single','multiple','judge','blank','essay','feedback']
    assert [q['graded'] for q in archive['questions']]==[True,True,True,True,True,False,False]
    assert any(a['choice']=='文字作答' for a in archive['answers'] if a['q']==6)
    assert all(a['choice'] in ('正确','有误') for a in archive['answers'] if a['q']==5)
    print('QT-09 PASS 脱敏归档保留题型与判定，不导出学生自由文本')
    s.db.close()

with TemporaryDirectory(ignore_cleanup_errors=True) as folder:test(folder)
