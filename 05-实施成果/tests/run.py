"""从实施目录运行 python tests/run.py，全部数据位于临时目录和内存库。"""
import csv
import io
import json
import os
import subprocess
import sys
import tempfile
import threading
from pathlib import Path
from http.client import HTTPConnection

BASE=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(BASE))
from server import make_server,ROOM,now
from stats import build_stats,csv_bytes


class User:
    def __init__(self,port):
        self.port=port
        self.cookie=''

    def request(self,path,body=None,expected=200):
        client=HTTPConnection('127.0.0.1',self.port,timeout=6)
        headers={'X-ClassFlow':'local','Origin':'http://127.0.0.1:'+str(self.port),'Cookie':self.cookie}
        client.request('GET' if body is None else 'POST',path,json.dumps(body) if body is not None else None,headers)
        response=client.getresponse()
        raw=response.read()
        if response.getheader('Set-Cookie'):
            self.cookie=response.getheader('Set-Cookie').split(';')[0]
        client.close()
        assert response.status==expected,(response.status,expected,raw[:80])
        return raw if 'csv' in response.getheader('Content-Type','') else json.loads(raw)

    def login(self,role='student',code='',status=200):
        return self.request('/api/login',dict(role=role,code=code,nickname='模拟用户',room=ROOM),status)


def check_api(server):
    cf=server.cf
    teacher,student,guest=[User(server.server_port) for _ in range(3)]
    get=lambda q:f'/demo/rooms/{ROOM}/questions/{q}/stats'
    first=cf.pin
    teacher.login('teacher',first)
    assert first!=cf.pin
    User(server.server_port).login('teacher',first,401)
    print('PASS  V3-06 使用后服务换码，再次使用旧码被拒绝')
    student.login()
    guest.request(get(7),expected=401)
    student.request(get(7),expected=403)
    teacher.request('/demo/rooms/other/questions/7/stats',expected=403)
    qs=student.request('/api/fetchQuestions',{})
    assert len(qs)==4 and all('answer_index' not in q and 'explanation' not in q for q in qs)
    student.request('/api/fetchAnswers',dict(questionId=7),403)
    print('PASS  未登录 401 / 学生与跨场次 403 / 取题无答案和解析')
    from private_backup import PrivateBackup
    from unittest.mock import Mock
    backup=PrivateBackup('demo/private','offline-test')
    backup.call=Mock(side_effect=[{'private':True,'full_name':'demo/private','default_branch':'main'},
                                  {'sha':'version'}, {'commit':{'sha':'created'}}])
    assert backup.upload({'学生':[]})=='created'
    assert backup.call.call_args.args[2]['sha']=='version'
    assert teacher.request('/api/private-target')['repo'] is None
    print('PASS  可选私有仓库适配器离线模拟：保留更新版本；默认真实上传关闭')
    r=teacher.request(get(7))
    h=r['summary']
    assert (h['counts'],h['total'],h['correctRate'],h['unit'],h['excluded'])==([4,1],5,'20%','人',1)
    print('PASS  Q07：6 条记录，5 人有效，A 4 人 80%，B 1 人 20%，正确率 20%')
    empty=teacher.request(get(8))
    assert empty['summary']['status']=='暂无作答' and empty['snapshotId'] is None
    assert teacher.request(get(9))['summary']['correctRate']=='暂不可计算'
    assert teacher.request(get(10))['summary']['unit']=='份'
    print('PASS  Q08 空状态 / Q09 缺判分依据 / Q10 按份统计')
    export='/demo/stats/'+r['snapshotId']+'/csv'
    student.request(export,expected=403)
    before=teacher.request(export)
    parsed=list(csv.reader(io.StringIO(before.decode('utf-8-sig'))))
    assert len(parsed)==3 and all(len(row)==9 for row in parsed)
    assert parsed[1][1]==r['asOf'] and parsed[1][2:]==['人','5','A','4','80%','20%','已判分']
    assert parsed[2][2:]==['人','5','B','1','20%','20%','已判分']
    print('PASS  CSV：表头 + 两行，九列；题号、时间、计数、占比与页面数据一致')

    student.request('/api/submitAnswer',dict(questionId=7,choice=2,requestId='invalid'),422)
    a=dict(questionId=7,choice=0,requestId='first')
    receipt=student.request('/api/submitAnswer',a)
    for _ in range(10):
        assert student.request('/api/submitAnswer',a)[0]['id']==receipt[0]['id']
    student.request('/api/submitAnswer',dict(a,choice=1),409)
    assert teacher.request(get(7))['summary']['counts']==[5,1]
    student.request('/api/submitAnswer',dict(a,choice=1,requestId='changed'))
    assert teacher.request(get(7))['summary']['counts']==[4,2]
    assert teacher.request(export)==before
    print('PASS  重传 10 次仍只新增 1 份；改答后 4:2，旧快照下载逐字节不变')
    d=dict(text='需要复习',requestId='dm')
    other=User(server.server_port)
    other.login()
    note=dict(text='仅教师可看我的问题',requestId='private1')
    idx=student.request('/api/ask',note)[0]['id']
    assert idx==student.request('/api/ask',note)[0]['id']
    assert other.request('/api/inbox',{})['notes']==[]
    student.request('/api/reply',dict(id=idx,text='回复'),403)
    teacher.request('/api/reply',dict(id=idx,text='私下回复'))
    assert student.request('/api/inbox',{})['notes'][0]['reply']=='私下回复'
    assert other.request('/api/inbox',{})['notes']==[]
    assert '私下回复' not in str(teacher.request('/api/presentation',{}))
    assert note['text'] not in str(teacher.request('/api/presentation',{}))
    print('PASS  V3-01 两个同昵称学生的私下提问和回复按会话隔离，重试去重，投屏不含私信')
    student.request('/api/sendDanmaku',d,403)
    student.request('/api/control',dict(opened=True,revision=1),403)
    teacher.request('/api/control',dict(opened=True,revision=1))
    teacher.request('/api/control',dict(opened=False,revision=1),409)
    import time
    live='/api/presentation'
    view=teacher.request(live,{})
    student.request(live,dict(after=view['version']),403)
    teacher.request('/api/sendDanmaku',d,403)
    pending=[]
    worker=threading.Thread(target=lambda:pending.append(teacher.request(live,dict(after=view['version']))))
    worker.start()
    time.sleep(.08)
    start=time.perf_counter()
    message=student.request('/api/sendDanmaku',d)[0]
    worker.join(2)
    assert pending and pending[0]['posts']==[dict(id=message['id'],content=d['text'])]
    print('PASS V33-01 教师等待请求收到正文和编号，发送至读回 %.1f ms（仅环回接口单次观测，不含绘制）'%((time.perf_counter()-start)*1000))
    for viewer in (student,other):
        assert viewer.request('/api/inbox',{})['posts']==[]
        assert viewer.request('/api/fetchDanmaku',{})==[]
        assert viewer.request(live,{})['posts']==[]
        viewer.request('/api/control',dict(clear=True,revision=2),403)
        viewer.request('/api/hideDanmaku',dict(id=message['id']),403)
    teacher.request('/api/approve',dict(id=message['id']),404)
    student.request('/api/sendDanmaku',d)
    assert len(teacher.request('/api/fetchDanmaku',{}))==1
    teacher.request('/api/hideDanmaku',dict(id=message['id']))
    assert teacher.request(live,{})['posts']==[]
    result=teacher.request('/api/archive',{})
    assert (result['total'],result['hidden'])==(1,1)
    print('PASS V33-02 未开放拒发，学生看不到公开流、不能清屏或撤下。重试不重复，撤下生效。私信不计入归档。')
    student.request('/api/sendDanmaku',dict(text='上一轮',epoch=1,requestId='m2'))
    teacher.request('/api/control',dict(clear=True,revision=2))
    v=teacher.request(live,{})
    assert v['posts']==[] and v['opened']
    student.request('/api/sendDanmaku',dict(text='旧稿',epoch=1,requestId='m3'),409)
    student.request('/api/sendDanmaku',dict(text='新发',epoch=v['epoch'],requestId='m4'))
    assert len(teacher.request(live,{})['posts'])==1
    teacher.request('/api/control',dict(page=1,revision=3))
    assert teacher.request(live,{})['posts']==[]
    teacher.request('/api/control',dict(page=0,revision=4))
    assert teacher.request(live,{})['posts']==[]
    teacher.request('/api/control',dict(opened=False,revision=5))
    student.request('/api/sendDanmaku',dict(text='已关',requestId='m5'),403)
    teacher.request('/api/control',dict(opened=True,revision=6))
    assert teacher.request('/api/inbox',{})['posts']==[]
    assert teacher.request(live,{})['posts']==[]
    print('PASS V33-03 仅清屏保持开放，旧轮次拒发；前后翻页不重播；关闭拒发，再开放不回放。')
    b=dict(stem='测试' ,options=['甲','乙','丙'],answer_index=2,requestId='q')
    qid=teacher.request('/api/publishQuestion',b)[0]['id']
    assert teacher.request('/api/publishQuestion',b)[0]['id']==qid
    assert student.request('/api/fetchQuestions',{'sinceId':10})[0]['id']==qid
    student.request('/api/submitAnswer',dict(questionId=qid,choice=2,requestId='s'))
    assert teacher.request(get(qid))['summary']['correctRate']=='100%'
    teacher.request('/api/withdrawQuestion',dict(id=qid))
    student.request('/api/submitAnswer',dict(questionId=qid,choice=0,requestId='late'),409)
    print('PASS  发题、同步、提交、三选一统计 100%、撤题后拒绝新答卷')
    assert teacher.request(get(7))['coverage'] is None
    seatq=dict(b,requestId='seats',seats=2)
    n=teacher.request('/api/publishQuestion',seatq)[0]['id']
    teacher.request('/api/publishQuestion',dict(seatq,seats=1),409)
    issue=dict(id=n,seat=1)
    student.request('/api/ticket',issue,403)
    teacher.request('/api/ticket',dict(issue,seat=3),409)
    send='/api/submitAnswer'
    msg=dict(questionId=n,choice=0,requestId='seat-one')
    student.request(send,msg,403)
    expired=teacher.request('/api/ticket',issue)['code']
    cf.tickets[(n,1)]=(cf.tickets[(n,1)][0],0)
    student.request(send,dict(msg,seatCode=expired),403)
    replaced=teacher.request('/api/ticket',issue)['code']
    active=teacher.request('/api/ticket',issue)['code']
    assert active not in str(student.request('/api/fetchQuestions',{}))
    student.request(send,dict(msg,seatCode=replaced),403)
    accepted=student.request(send,dict(msg,seatCode=active))
    assert student.request(send,dict(msg,seatCode=active))[0]['id']==accepted[0]['id']
    other.request(send,dict(msg,seatCode=active),403)
    teacher.request('/api/ticket',issue,409)
    student.request(send,dict(msg,requestId='revise-seat',choice=2))
    result=teacher.request(get(n))
    assert result['coverage']['missing']==[2] and result['coverage']['rate']=='50%'
    assert result['summary']['correctRate']=='100%' and result['summary']['total']==1
    print('PASS V31-03 教师发码权限、越界、无效、过期、重发和复用检查。重传不加计，改答后 1/2 席参与，正确率 100%。')
    teacher.request('/api/logout',{})
    teacher.request(export,expected=401)
    print('PASS  撤销会话后无法再次下载')
    q=cf.one('SELECT * FROM cf_questions WHERE id=7')
    rows=cf.rows('SELECT * FROM cf_answers WHERE question_id=7')
    bad=[dict(rows[0],choice=9),dict(rows[1],choice=0.5)]
    assert build_stats(q,bad)['status']=='无有效作答'
    assert not build_stats(q,rows*100,complete=False)['exportable']
    assert build_stats(q,rows+[dict(rows[0],id=9000,created_ms=q['deadline_ms']+1,choice=1)])['counts']==[4,2]
    try:
        csv_bytes({},['姓名'])
        raise AssertionError()
    except ValueError:
        pass
    print('PASS  非法下标、超时、数据不完整、CSV 多余字段拦截')


if __name__=='__main__':
    if not __debug__:
        raise SystemExit('请勿用 -O 跳过断言')
    with tempfile.TemporaryDirectory() as d:
        http=make_server(0,Path(d))
        worker=threading.Thread(target=http.serve_forever,daemon=True)
        worker.start()
        try:
            print('=== Python 本机 HTTP 与 SQLite 检查 ===',flush=True)
            check_api(http)
            http.cf.db.close()
            http.cf=type(http.cf)(Path(d))
            print('=== Node DOM 交互与下载内容检查 ===',flush=True)
            subprocess.run(['node','tests/dom.mjs',str(http.server_port),str(http.cf.code_file)]+sys.argv[1:],
                           cwd=BASE,check=True,timeout=45)
        finally:
            http.shutdown()
            http.server_close()
            worker.join()
            http.cf.db.close()
    print('全部断言通过；未访问真实云端或工作仓库。')
