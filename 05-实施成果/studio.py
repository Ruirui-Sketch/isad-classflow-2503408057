"""ClassFlow 单班教学试验。每次写入在同一事务内核验身份、课次和幂等键。"""
import base64, csv, hashlib, io, json, mimetypes, os, re, secrets, sqlite3, sys, threading, time, webbrowser
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parent
def ms():return time.time_ns()//1000000
def dump(x):return json.dumps(x,ensure_ascii=False,indent=2)
def check(cond,why='请求不正确'):
    if not cond:raise ValueError(why)
def txt(x,n=100):
    check(isinstance(x,str) and 0<len(x.strip())<=n,'请检查输入的内容与长度')
    return x.strip()
QTYPES={'single':'单选题','multiple':'多选题','judge':'判断题','blank':'填空题','essay':'简答 / 论述','feedback':'意见反馈 · 不计分'}
PUNCT='，。；：！？、（）【】《》“”‘’.,;:!?()[]{}"\''
def norm(s):return re.sub(r'\s+','',str(s).strip().lower().translate(str.maketrans('','',PUNCT)))
def qtype(q):return q.get('type','single')
def counted(q):
    t=qtype(q)
    return t!='feedback' and not (t in ('single','judge') and q['key']<0)
def graded(q):return counted(q) and qtype(q)!='essay'
def is_right(q,v):
    t=qtype(q);k=q['key']
    if v is None or t=='essay' or not graded(q):return False
    if t=='blank':
        accepted=[norm(x) for x in re.split(r'[/|｜]',str(k)) if norm(x)]
        return isinstance(v,str) and norm(v) in accepted
    if t=='multiple':return isinstance(v,list) and v==sorted(k)
    return v==k
def answer_mark(q,v):
    t=qtype(q)
    if t=='multiple' and isinstance(v,list):return '、'.join(chr(65+x) for x in v)
    if t in ('blank','essay'):return '文字作答'
    return chr(65+v) if isinstance(v,int) and 0<=v<26 else str(v)
def key_mark(q):
    t=qtype(q);k=q['key']
    if t=='blank':return str(k)
    if t=='multiple':return '、'.join(chr(65+x) for x in k)
    if t=='essay':return '教师人工评阅'
    if t=='feedback' or k<0:return '不计分'
    return chr(65+k)
def enc(p,s):return hashlib.pbkdf2_hmac('sha256',p.encode(),bytes.fromhex(s),600000).hex()
def room(k,start,end,roster):
    return dict(k=k,start=start,end=end,roster=roster,gate=False,epoch=1,page='第3章 · 需求分析 / 1',qs=[],msgs=[],log=[],asks=[],marks={},rates={},confused={},seen={},closed=False)
def change(r,u,what,t,detail=''):
    r['log'].append(dict(at=t,who=u,what=what,detail=detail))
def attend(r,u,t):
    m=r['marks'].get(u,{})
    kind=m.get('status') or ('缺勤' if t>=r['end'] else '未签') if 'in' not in m else ('迟到' if m['in']>r['start']+300000 else '正常')
    kind=m.get('status',kind)
    return dict(**m,kind=kind,loss={'迟到':.5,'缺勤':1}.get(kind,0),
        pending=bool(t>=r['end'] and 'in' in m and not m.get('out') and not m.get('verify')))
def latest(q):
    # 每个名单成员只保留最后一次答案，原始记录仍用于复核。
    return {x['u']:x['v'] for x in q['events']}
def stat(q):
    a=latest(q);n=len(a);t=qtype(q);opts=q['opts']
    if t in ('blank','essay'):
        counts=[]
        ok=sum(1 for v in a.values() if is_right(q,v))
        rate=round(100*ok/n,2) if n and t=='blank' else None
        note=('暂无作答' if not n else '简答论述题，需教师人工评阅，已收集 %d 份文字作答' % n if t=='essay' else
            '填空按参考答案自动比对，支持多个答案用 / 分隔' + ('，建议核对术语写法' if rate<60 else ''))
        return dict(n=n,counts=counts,rate=rate,alert=note)
    if t=='multiple':
        counts=[sum(1 for v in a.values() if isinstance(v,list) and i in v) for i in range(len(opts))]
        ok=sum(1 for v in a.values() if is_right(q,v))
        rate=round(100*ok/n,2) if n else None
        wrong=[i for i,c in enumerate(counts) if i not in q['key'] and c]
        note=('暂无作答' if not n else '不足 5 人，先收集更多反馈' if n<5 else
            '建议重讲，多选全对率低，集中误选 '+chr(65+max(wrong,key=lambda i:counts[i])) if rate is not None and rate<60 and wrong else '结合未答人数判断是否继续')
        return dict(n=n,counts=counts,rate=rate,alert=note)
    counts=[sum(1 for v in a.values() if v==i) for i in range(len(opts))]
    rate=round(100*counts[q['key']]/n,2) if n and graded(q) else None
    wrong=[i for i,c in enumerate(counts) if i!=q['key'] and c]
    note=('暂无作答' if not n else '意见反馈，免计分' if not graded(q) else '不足 5 人，先收集更多反馈' if n<5 else
        '建议重讲，集中误选 '+chr(65+max(wrong,key=lambda i:counts[i])) if rate<60 and wrong else '结合未答人数判断是否继续')
    return dict(n=n,counts=counts,rate=rate,alert=note)
def settle(r,t):
    for q in r['qs']:
        if q['until']<=t and not q['closed']:
            q['closed']=True;change(r,'','答题截止',q['until'],'Q'+str(q['id']))
    if t>=r['end'] and not r['closed']:
        r['closed']=True;r['gate']=False;r['epoch']+=1
        for s in r['roster']:
            u=s['id'];m=attend(r,u,t)
            change(r,u,'考勤结算',r['end'],m['kind']+(' · 签退待核实' if m['pending'] else ''))
def score(rooms,u,t):
    due=done=right=objective=0;loss=0
    for r in rooms:
        if not any(x['id']==u for x in r['roster']):continue
        m=attend(r,u,t)
        if m['kind']=='请假':continue
        loss+=m['loss']
        for q in r['qs']:
            if not counted(q) or not q['closed']:continue
            due+=1;objective+=int(graded(q));v=latest(q).get(u)
            valid=v is not None and not (isinstance(v,str) and not v.strip())
            done+=valid
            if graded(q) and valid and is_right(q,v):right+=1
    # 简答只计参与。未作答的客观题仍在答对分母中。
    part=15*done/due if due else 0
    accuracy=15*right/objective if objective else 0
    return dict(due=due,objective=objective,done=done,right=right,loss=loss,points=round(max(0,30-loss+part+accuracy),2))
def seed(t):
    ls=[dict(id=str(i+1).zfill(8),name=n,major='未填写') for i,n in enumerate(['小禾','小棠','小川','小满','小北','小南'])]
    start=t//60000*60000-480000
    r=room(1,start,start+2700000,ls)
    for i,delay in enumerate([1,7,3,5],1):
        u=ls[i]['id'];at=start+delay*60000
        r['marks'][u]={'in':at};change(r,u,'签到',at,attend(r,u,at)['kind'])
    events=[dict(u=s['id'],v=int(i==4),at=start+450000+i) for i,s in enumerate(ls[1:])]
    events.insert(0,dict(u=ls[-1]['id'],v=0,at=start+445000))
    r['marks'][ls[-1]['id']]={'in':start+10000};change(r,ls[-1]['id'],'签到',start+10000,'正常')
    r['qs']=[dict(id=1,stem='两行名单学号相同，先做什么？',opts=['自动覆盖','标记并核对'],key=1,events=events,closed=False,at=start+430000,until=start+470000,page=r['page'])]
    change(r,'','发布随堂题',start+430000,'Q1 · 示例')
    for e in events:change(r,e['u'],'作答',e['at'],'Q1 · '+chr(65+e['v']))
    settle(r,t)
    return dict(rooms=[r],roster=ls,seq=0)
def snapshot(r,allr,u,t,since=0):
    teacher=u=='T';screen=u=='P'
    d={k:r[k] for k in ('k','start','end','gate','epoch','page','closed')}
    d.update(now=t,msgs=[m for m in r['msgs'] if m['epoch']==r['epoch'] and m['id']>since and m['show']],
             visible=[m['id'] for m in r['msgs'] if m['epoch']==r['epoch'] and m['show']])
    if screen:return d
    d['qs']=[]
    for q in r['qs']:
        item={k:q[k] for k in ('id','stem','opts','page','at','until','closed')}
        item['type']=qtype(q)
        if teacher or q['closed']:item['key']=q['key']
        if not teacher and q['closed'] and (item['type']=='feedback' or (item['type']=='single' and q['key']==-1)):
            totals=stat(q)
            item['poll']=dict(counts=totals['counts'],n=totals['n'])
        if teacher:
            item.update(stat(q))
            respondents=latest(q)
            item['absent']=[s['name']+('（请假）' if attend(r,s['id'],t)['kind']=='请假' else '') for s in r['roster'] if s['id'] not in respondents]
            if qtype(q) in ('blank','essay'):
                a=latest(q);last={e['u']:e for e in q['events']};names={s['id']:s['name'] for s in r['roster']}
                item['texts']=[dict(u=x,name=names.get(x,''),v=a[x],at=last[x]['at'],right=is_right(q,a[x])) for x in a]
        else:item['answer']=latest(q).get(u)
        d['qs'].append(item)
    d['rooms']=[dict(k=x['k'],start=x['start'],end=x['end']) for x in allr if teacher or any(y['id']==u for y in x['roster'])]
    if teacher:
        d['roster']=[dict(**s,mark=attend(r,s['id'],t),score=score(allr,s['id'],t)) for s in r['roster']]
        d['check']=[x['name'] for x in r['roster'] if attend(r,x['id'],t)['kind'] in ('缺勤','未签') and any(x['id'] in latest(q) for q in r['qs'])]
        d['counts']={key:len(v) for key,v in r['confused'].items()}
        d['asks']=r['asks']
    else:
        d.update(mark=attend(r,u,t),score=score(allr,u,t),flag=u in r['confused'].get(r['page'],[]),
            log=sorted([x for x in r['log'] if x['who'] in ('',u)],key=lambda x:x['at']))
    return d
def archive(r,t):
    """导出白名单。标识只在一个归档目录内有效。文本内容默认只保留类别或选项编号。"""
    check(r['closed'],'请下课后归档')
    ids={s['id']:'S%03d'%(i+1) for i,s in enumerate(r['roster'])}
    data={}
    data['roster']=[dict(ref=v) for v in ids.values()]
    data['attendance']=[]
    for u,ref in ids.items():
        m=attend(r,u,t)
        data['attendance'].append(dict(ref=ref,status=m['kind'],loss=m['loss'],pending=m['pending'],signin=m.get('in'),signout=m.get('out'),verified=bool(m.get('verify'))))
    data['questions']=[dict(id=q['id'],start=q['at'],end=q['until'],type=qtype(q),options=len(q['opts']),graded=graded(q)) for q in r['qs']]
    data['answers']=[dict(q=q['id'],ref=ids[e['u']],at=e['at'],choice=(e['v'] if qtype(q) not in ('blank','essay') else ('正确' if is_right(q,e['v']) else '有误' if qtype(q)=='blank' else '文字作答')),final=not any(b['u']==e['u'] for b in q['events'][i+1:])) for q in r['qs'] for i,e in enumerate(q['events'])]
    data['messages']=[dict(id=m['id'],at=m['at'],visible=m['show'],length=len(m['text'])) for m in r['msgs']]
    data['statistics']=[dict(q=q['id'],**stat(q)) for q in r['qs']]
    data['corrections']=[dict(ref=ids[e['who']],at=e['at'],action=e['what']) for e in r['log'] if e['what'] in ['核实签退','考勤更正']]
    # 只保留明确安全的示例文本。名单代号按课次生成，自由文本不直接入仓。
    safe={'两行名单学号相同，先做什么？','主键应满足哪些条件？','唯一','非空','颜色统一','用例图展示参与者与系统的交互。','描述数据实体关系的图是什么？','如何处理名单重号？','这页是否清楚？','清楚','再讲一次','正确','错误','请再讲一次','名单出现重复学号时，优先做什么？','两次签到要记几次？','一次','两次','自动覆盖','标记并核对'}
    for row,q in zip(data['questions'],r['qs']):
        row['stem']=q['stem'] if q['stem'] in safe else '已省略'
        row['labels']=[v if v in safe else '选项 '+chr(i+65) for i,v in enumerate(q['opts'])]
    for row,m in zip(data['messages'],r['msgs']):
        row['content']=m['text'] if m['show'] and m['text'] in safe else '已省略'
    data['changes']=[dict(ref=ids[e['u']],at=e['at'],old=e['old'],new=e['new']) for e in r.get('audit',[])]
    data['feedback']=[dict(page=i+1,count=len(v)) for i,v in enumerate(r['confused'].values())]
    for row,q,summary in zip(data['questions'],r['qs'],data['statistics']):
        row['participation']=counted(q)
        summary['rosterSize']=len(ids)
        summary['participationPct']=round(100*summary['n']/len(ids),2) if ids else None
        if graded(q) and qtype(q)!='blank':row['keyIndex']=q['key']
    data['manifest']=dict(session=r['k'],start=r['start'],end=r['end'],version=2,counts={k:len(v) for k,v in data.items()})
    return data
class School:
    def __init__(self,p,clock=ms):
        self.clock=clock;self.lock=threading.Lock();self.sessions={};self.bad=[]
        self.db=sqlite3.connect(p,check_same_thread=False)
        self.db.executescript('CREATE TABLE IF NOT EXISTS course(id INTEGER PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS teacher(job TEXT PRIMARY KEY,salt TEXT,digest TEXT);')
        if not self.db.execute('SELECT 1 FROM course').fetchone():
            with self.db:self.db.execute('INSERT INTO course VALUES(1,?)',(dump(seed(clock())),))
    def call(self,b,key=''):
        with self.lock,self.db:
            state=json.loads(self.db.execute('SELECT data FROM course').fetchone()[0])
            t=self.clock();orig=dump(state);rooms=state['rooms']
            for r in rooms:settle(r,t)
            data=self.handle(state,b,key,t)
            if dump(state)!=orig:self.db.execute('UPDATE course SET data=? WHERE id=1',(dump(state),))
            return data
    def handle(self,state,b,key,t):
        rooms=state['rooms'];r=rooms[-1];op=b['op']
        name=state.get('className','2025班')
        if op=='ready':return {'className':name,'setup':not self.db.execute('SELECT 1 FROM teacher').fetchone()}
        if op in ['setup','teacher','student']:
            self.bad=[a for a in self.bad if a>t-60000];check(len(self.bad)<8,'尝试次数过多，请一分钟后重试')
            if op=='student':
                u=b.get('id')
                ok=any(x['id']==u and x['name']==b.get('name') for x in r['roster'])
            else:
                u='T';job=txt(b['job'],32);pw=txt(b['pw'],128)
                rec=self.db.execute('SELECT * FROM teacher').fetchone()
                if op=='setup':
                    check(not rec and len(pw)>=8,'仅首次设置，密码至少 8 位')
                    salt=secrets.token_hex(16);self.db.execute('INSERT INTO teacher VALUES(?,?,?)',(job,salt,enc(pw,salt)));ok=True
                else:ok=rec and job==rec[0] and secrets.compare_digest(enc(pw,rec[1]),rec[2])
            if not ok:self.bad.append(t);raise ValueError('信息不匹配，请检查账号或本节名单')
            token=secrets.token_urlsafe(32);self.sessions[token]=(u,t+7200000)
            return dict(token=token)
        u,until=self.sessions.get(key,('',0));check(u and t<until,'请重新登录')
        teacher=u=='T';student=u not in ['T','P']
        if op=='exit':
            self.sessions.pop(key,None)
            if teacher:self.sessions={k:v for k,v in self.sessions.items() if v[0]!='P'}
            return {}
        if op=='screen':
            check(teacher);token=secrets.token_urlsafe(32);self.sessions[token]=('P',min(until,t+3600000));return dict(token=token)
        if op=='read':
            if b.get('room'):r=next(x for x in rooms if x['k']==b['room'])
            check(not student or any(x['id']==u for x in r['roster']),'不在本课名单，请重新登录')
            data=snapshot(r,rooms,u,t,b.get('since',0))
            data['className']=name
            return data
        check(u!='P','仅教师或学生操作')
        check(b.get('room')==r['k'],'请返回最新课次操作')
        if op=='archive':check(teacher);return archive(r,t)
        rid=txt(b['rid'],90);k=u+':'+rid
        if k in r['seen']:return dict(duplicate=True)
        r['seen'][k]=1
        live=r['start']<=t<r['end']
        if teacher:
            if op=='rename':
                label=txt(b.get('name'),24)
                check(not re.search(r'[<>\x00-\x1f]',label),'请检查班级名称')
                state['className']=label
            elif op=='schedule':
                check(t<r['start'] and not r['closed'],'仅可修改未开课的课次')
                start,end=b['start'],b['end']
                check(type(start)==type(end)==int and max(t,rooms[-2]['end'] if len(rooms)>1 else 0)<=start<end<8640000000000000,'请安排未来的起止时间')
                r.update(start=start,end=end)
            elif op=='roster':
                new=[];seen=set()
                for v in b['rows']:
                    sid=v['学号'];name=txt(v['姓名'],30)
                    check(re.fullmatch('[0-9]{8,12}',sid) and sid not in seen and name!='（未填）','需要唯一学号和有效姓名')
                    seen.add(sid);new.append(dict(id=sid,name=name,major=txt(v['专业'] or '未填写')))
                check(0<len(new)<=500,'请选择 1 至 500 条虚拟记录');state['roster']=new
            elif op=='next':
                check(r['closed'],'请先结束当前课次')
                start,end=b['start'],b['end'];check(type(start)==type(end)==int and r['end']<=start<end<8640000000000000 and t<end,'请检查课表，不可重叠或过期')
                rooms.append(room(r['k']+1,start,end,state['roster']))
            elif op=='stop':
                check(live,'当前未上课');r['end']=t
                for q in r['qs']:q['until']=min(t,q['until'])
                settle(r,t)
            elif op in ['correct','verify']:
                uid=b['id'];check(any(x['id']==uid for x in r['roster']));m=r['marks'].setdefault(uid,{})
                reason=txt(b['reason']);before=attend(r,uid,t)
                if op=='verify':
                    check(before['pending']);m['verify']=reason;change(r,uid,'核实签退',t,reason)
                else:
                    status=b['status'];check(status in ['请假','迟到','正常','缺勤']);check(status!='缺勤' or r['closed'],'下课后才能判缺勤')
                    m['status']=status;change(r,uid,'考勤更正',t,before['kind']+' → '+status+' · '+reason)
                    r.setdefault('audit',[]).append(dict(u=uid,at=t,old=before['kind'],new=status))
            elif op=='reply':
                ask=r['asks'][b['i']];ask['reply']=txt(b['text'],200);change(r,ask['u'],'教师回复',t,ask['reply'])
            else:
                check(live,'当前未上课')
                if op=='gate':r['gate']=bool(b['on']);r['epoch']+=1
                elif op=='clear':r['epoch']+=1
                elif op=='hide':next(x for x in r['msgs'] if x['id']==b['id'])['show']=False
                elif op=='page':r['page']=txt(b['page'],200);r['epoch']+=1
                elif op=='publish':
                    qt=b.get('type','single');check(qt in QTYPES,'题型不正确')
                    sec=b['sec'];check(type(sec)==int and 1<=sec<=3600,'核对作答时限')
                    stem=txt(b['stem'],200)
                    if qt=='judge':
                        opts=['正确','错误'];ans=b['key']
                        check(type(ans)==int and 0<=ans<2,'核对判断题答案')
                    elif qt=='blank':
                        opts=[];ans=txt(b['key'],200)
                        check(any(norm(x) for x in re.split(r'[/|｜]',ans)),'请填写参考答案')
                    elif qt=='essay':
                        opts=[];ans=''
                    else:
                        opts=[txt(x,120) for x in b['opts']]
                        check(2<=len(opts)<=6 and len(opts)==len(set(opts)),'核对选项，需 2 至 6 个且不重复')
                        ans=b['key']
                        if qt=='single' and type(ans)==int and ans==-1:qt='feedback'
                        if qt=='single':check(type(ans)==int and -1<=ans<len(opts),'核对单选题答案')
                        elif qt=='multiple':
                            check(type(ans)==list and 1<=len(ans)<=len(opts) and all(type(x)==int and 0<=x<len(opts) for x in ans) and len(set(ans))==len(ans),'核对多选题答案')
                            ans=sorted(ans)
                        else:ans=-1
                    n=len(r['qs'])+1
                    r['qs'].append(dict(id=n,stem=stem,type=qt,opts=opts,key=ans,events=[],closed=False,at=t,until=min(t+sec*1000,r['end']),page=r['page']))
                    change(r,'','发布随堂题',t,'Q'+str(n)+' · '+QTYPES[qt])
                elif op=='end':
                    q=r['qs'][b['q']-1];check(not q['closed']);q['until']=t;settle(r,t)
                else:raise ValueError('无此操作')
        else:
            check(live and any(x['id']==u for x in r['roster']),'课堂未开放或不在本节名单')
            m=r['marks'].setdefault(u,{})
            if op=='in':
                check('in' not in m and not m.get('status'),'已签到或教师已处理')
                m['in']=t;change(r,u,'签到',t,attend(r,u,t)['kind'])
            elif op=='out':
                check('in' in m and not m.get('out'),'请先签到，不能重复签退');m['out']=t;change(r,u,'本人签退',t)
            elif op=='answer':
                q=next(x for x in r['qs'] if x['id']==b['q']);v=b['v'];qt=qtype(q)
                check(not q['closed'],'本题已截止')
                if qt=='multiple':
                    check(type(v)==list and 1<=len(v)<=len(q['opts']) and all(type(x)==int and 0<=x<len(q['opts']) for x in v) and len(set(v))==len(v),'无效选项')
                    v=sorted(v)
                elif qt in ('blank','essay'):
                    check(type(v)==str and 0<len(v.strip())<=(200 if qt=='blank' else 2000),'请填写作答内容（填空不超过 200 字，论述不超过 2000 字）')
                    v=v.strip()
                else:
                    check(type(v)==int and 0<=v<len(q['opts']),'已截止或无效选项')
                check(attend(r,u,t)['kind']!='请假','请假课次免答')
                last=latest(q).get(u)
                if last!=v:
                    q['events'].append(dict(u=u,v=v,at=t))
                    change(r,u,'作答' if last is None else '改答',t,'Q%d · %s'%(q['id'],answer_mark(q,v)))
            elif op=='flag':
                check(b['page']==r['page'],'已经翻页，请刷新')
                ids=r['confused'].setdefault(r['page'],[])
                if u in ids:ids.remove(u)
                else:ids.append(u)
            elif op in ['ask','msg']:
                msg=txt(b['text'],100)
                if op=='ask':r['asks'].append(dict(at=t,text=msg,u=u));change(r,u,'私下提问',t,msg)
                else:
                    check(r['gate'] and r['epoch']==b['epoch'],'弹幕未开放或已翻页')
                    check(t-r['rates'].get(u,0)>=1500,'请稍后再发')
                    check(not re.search(r'[0-9]{8,}|@|https?://',msg),'请勿发送号码、邮箱或外链')
                    r['rates'][u]=t;state['seq']+=1
                    r['msgs'].append(dict(id=state['seq'],text=msg,show=True,at=t,epoch=r['epoch']));change(r,u,'公开弹幕',t,msg)
            else:raise ValueError('无权操作')
        return dict(ok=True)


PUBLIC={'/':'studio.html','/teach':'studio.html','/learn':'studio.html','/screen':'studio.html','/embed':'studio.html'}
PUBLIC.update({'/'+p:p for p in ('studio.css','reports.js','studio.js','sync.js','classflow.js','vendor/xlsx.full.min.js','lesson.html')})
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def send(self,status,data,mime='application/json'):
        self.send_response(status)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('X-Frame-Options','SAMEORIGIN')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://dsdh-ar.github.io; img-src 'self' blob: data:; media-src 'self' blob:; script-src 'self' blob:; style-src 'self' 'unsafe-inline'; worker-src blob:; frame-src 'self' https://dsdh-ar.github.io; object-src 'none'; base-uri 'none'")
        self.end_headers();self.wfile.write(data)
    def check_host(self):
        return self.headers.get('Host')=='127.0.0.1:'+str(self.server.server_port)
    def do_GET(self):
        f=PUBLIC.get(urlsplit(self.path).path)
        if not f or not self.check_host():return self.send(404,b'{}')
        self.send(200,(ROOT/f).read_bytes(),'text/javascript' if f.endswith('.js') else 'text/css' if f.endswith('.css') else 'text/html')
    def do_POST(self):
        try:
            check(self.check_host() and self.path=='/api36' and self.headers.get('Origin')=='http://'+self.headers['Host'] and self.headers.get('Content-Type')=='application/json','仅限本机工作台')
            n=int(self.headers['Content-Length']);check(0<n<=500000)
            self.connection.settimeout(8)
            b=json.loads(self.rfile.read(n));check(type(b)==dict)
            result=self.server.school.call(b,self.headers.get('X-Session',''))
        except Exception as e:
            note=str(e) if type(e)==ValueError and re.match('[一-龥]',str(e)) else '操作失败，请核对输入'
            return self.send(400,dump(dict(error=note)).encode())
        self.send(200,dump(result).encode())
def make(db,port=0):
    h=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    h.school=School(db);return h
if __name__=='__main__':
    folder=ROOT/'local-only';folder.mkdir(exist_ok=True)
    h=make(folder/'demo36.sqlite',8736)
    url='http://127.0.0.1:8736/'
    print('ClassFlow 3.7 | '+url+' | Ctrl+C 退出')
    if '--no-open' not in sys.argv:webbrowser.open(url)
    try:h.serve_forever()
    except KeyboardInterrupt:pass
    finally:h.server_close();h.school.db.close()

