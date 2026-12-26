"""本机课堂模拟服务。Python 3.10+，SQLite 3.38+，仅标准库。"""
import os
import base64
import json
import re
import secrets
import sqlite3
import sys
import threading
import time
import webbrowser
from pathlib import Path
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, unquote
from stats import build_stats, csv_bytes, stamp, FieldError, percent

ROOT = Path(__file__).resolve().parent
ROOM = 'DEMO01'
PUBLIC = {'/':'index.html','/index.html':'index.html','/classflow.js':'classflow.js',
          '/style.css':'style.css','/classflow-cloud.js':'classflow-cloud.js',
          '/vendor/xlsx.full.min.js':'vendor/xlsx.full.min.js'}
# 多页工作台只公开固定路由，用户输入不参与文件路径拼接。
PAGES = ('/v33','/teacher/lesson','/teacher/screen','/teacher','/teacher/import','/teacher/attendance','/teacher/storage',
         '/teacher/questions','/teacher/create','/teacher/stats','/teacher/wall',
         '/student','/student/answer','/student/wall','/lessons')
PUBLIC.update({page:'index.html' for page in PAGES})
PUBLIC.update({'/classic':'classic.html','/workspace.css':'workspace.css','/workspace.js':'workspace.js','/flow.js':'flow.js'})
TYPES = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript'}


def now():
    return time.time_ns() // 1000000


def token():
    return secrets.token_urlsafe(24)


class Failure(Exception):
    def __init__(self, code, msg):
        self.code, self.msg = code, msg


def need(ok, msg, code=422):
    if not ok:
        raise Failure(code, msg)


def number(x):
    need(type(x) in (str, int) and re.fullmatch('[0-9]{1,12}',str(x)), '编号或选项无效')
    return int(x)


class Classroom:
    def __init__(self, private):
        self.private = private
        private.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()
        # 短时等待只占用各自请求线程；等待时释放课堂锁，不阻塞发言。
        self.events=threading.Condition(self.lock)
        self.version=0
        self.page_cutoff=0
        self.db = sqlite3.connect(':memory:',check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.executescript((ROOT/'schema.sql').read_text(encoding='utf8'))
        self.sessions, self.uploads = {}, {}
        self.backup=None
        self.failures, self.lock_until = 0, 0
        self.code_file = private/'教师登录码.txt'
        self.refresh_code()
        self.page, self.epoch, self.opened, self.revision = 0, 1, False, 1
        self.slides = [
            ['两行名单，一位学生？','同一个学号出现在第 2 行和第 5 行。直接计算行数会怎样影响出勤率？','先确认统计单位。名单的行数不一定等于学生人数。'],
            ['从现象到需求','作为任课教师，我希望在导入前定位重复学号，以便核对来源，避免重复计入出勤。','找出这句话里的使用者、目标和理由。'],
            ['把规则写清楚','先保留学号开头的 0，再比较学号。出现重复时标出所有相关行，默认只导入第一条有效记录。','如果两条记录的姓名不同，教师应先回到原表核对。'],
            ['设计一个验收例子','输入 3 行有效记录，学号依次为 00000001、00000002、00000001。预览应该标出哪些行？','想一想，导入汇总中的成功行数与跳过行数之和应该是多少？']
        ]
        self.tickets = {}  # 模拟席位只留在内存，按题隔离
        self.seed()

    def signal(self):
        with self.events:
            self.version+=1
            self.events.notify_all()

    def refresh_code(self):
        self.pin = secrets.token_hex(4)
        self.pin_until = now()+120000
        temp = self.code_file.with_suffix('.tmp')
        temp.write_text(self.pin+'\n\n仅用于本机 DEMO01，2 分钟内有效，使用一次后自动换码。请勿截图或分享。',encoding='utf-8-sig')
        temp.chmod(0o600)
        temp.replace(self.code_file)

    def one(self,sql,args=()):
        row=self.db.execute(sql,args).fetchone()
        return dict(row) if row else None

    def rows(self,sql,args=()):
        return [dict(r) for r in self.db.execute(sql,args)]

    def seed(self):
        t = now()-60000
        with self.db as db:
            db.execute("INSERT INTO cf_classroom VALUES(?,?,?,NULL)", (ROOM,'teacher',t))
            for qid, stem, opts, answer in [
                    (7,'同名的两位学生，应该合并他们的答卷吗？',['应该','不应该'],1),
                    (8,'哪种数据适合公开归档？',['真实名单','原始答卷','虚构汇总'],2),
                    (9,'本次复习最需要讲解的环节是？',['采集','整理','利用'],None),
                    (10,'仅凭昵称，能否确认实际作答人数？',['能','不能'],1)]:
                db.execute("""INSERT INTO cf_questions
                  (id,room,request_id,stem,options,answer_index,created_ms,deadline_ms)
                  VALUES(?,?,?,?,?,?,?,?)""",
                  (qid,ROOM,token(),stem,json.dumps(opts),answer,t,t+86_400_000))
            for qid, choices in [(7,[0,0,0,0,0,1]),(9,[0,1,1,2]),(10,[0,1,1])]:
                for i,choice in enumerate(choices):
                    user='p'+str(min(i,4))
                    db.execute("""INSERT INTO cf_answers
                       (room,question_id,actor_key,request_id,participant_key,display_name,choice,created_ms)
                       VALUES(?,?,?,?,?,?,?,?)""",
                       (ROOM,qid,user,token(),user if qid!=10 else None,'同学',choice,t+100+i))

    def login(self,body):
        nick=str(body.get('nickname','')).strip()
        role=body.get('role')
        need(body.get('room')==ROOM and 0<len(nick)<=40 and role in ('teacher','student'),'请检查课堂号、昵称或身份')
        if role=='teacher':
            need(now()>=self.lock_until,'尝试次数过多，请稍后重试',429)
            if now()>self.pin_until:
                self.refresh_code()
                raise Failure(401,'登录码已刷新，请重新打开本机登录码文件')
            if not secrets.compare_digest(str(body.get('code','')).encode(),self.pin.encode()):
                self.failures+=1
                if self.failures>=5:
                    self.lock_until=now()+60000
                    self.failures=0
                raise Failure(401,'教师登录码无效，请重新打开登录码文件')
            self.failures=0
            self.refresh_code()
        sid=token()
        identity=dict(role=role,nickname=nick,room=ROOM)
        self.sessions[sid]=dict(**identity,actor=token(),owner='teacher' if role=='teacher' else None,until=now()+3600000)
        return sid,identity

    def user(self,sid,teacher=False):
        u=self.sessions.get(sid)
        need(u and u['until']>now(),'尚未进入课堂或登录已过期',401)
        if teacher:
            room=self.one("SELECT teacher_key FROM cf_classroom WHERE room=?",(u['room'],))
            need(room and u['role']=='teacher' and room['teacher_key']==u['owner'],'仅本场教师可操作',403)
        return u

    def write(self,kind,u,b):
        db=self.db
        rid=b.get('requestId','')
        need(isinstance(rid,str) and 1<=len(rid)<=100,'缺少请求编号')
        key=(ROOM,u['actor'],rid)
        t=now()
        if kind=='publishQuestion':
            seats=number(b.get('seats',0))
            need(seats<=5000,'模拟席位最多 5000 个')
            stem=str(b.get('stem','')).strip()
            opts=b.get('options')
            idx=None if b.get('survey') is True else number(b.get('answer_index'))
            need(stem and len(stem)<=500 and isinstance(opts,list) and 2<=len(opts)<=4 and
                 all(isinstance(x,str) and 0<len(x.strip())<=120 for x in opts) and (idx is None or idx<len(opts)),'请填写 2–4 个选项并选择有效答案')
            old=self.one('SELECT * FROM cf_questions WHERE room=? AND request_id=?',(ROOM,rid))
            if old:
                need((old['stem'],json.loads(old['options']),old['answer_index'],old['seats'])==(stem,opts,idx,seats),'同一请求内容不同',409)
                return [dict(id=old['id'])]
            cur=db.execute("""INSERT INTO cf_questions(room,request_id,stem,options,answer_index,created_ms,deadline_ms,seats)
                 VALUES(?,?,?,?,?,?,?,?)""",(ROOM,rid,stem,json.dumps(opts),idx,t,t+1800000,seats))
        elif kind=='ask':
            need(u['role']=='student','仅学生可提问',403)
            text=str(b.get('text','')).strip()
            need(0<len(text)<=200,'问题须为 1–200 字')
            old=self.one('SELECT id,content FROM cf_private_note WHERE room=? AND actor_key=? AND request_id=?',key)
            if old:
                need(text==old['content'],'同一请求内容不同',409)
                return [dict(id=old['id'])]
            cur=db.execute("""INSERT INTO cf_private_note(room,actor_key,request_id,nickname,content,created_ms)
                         VALUES(?,?,?,?,?,?)""",key+(u['nickname'],text,t))
        elif kind=='sendDanmaku':
            need(u['role']=='student','仅学生可发课堂弹幕',403)
            need(self.opened,'教师尚未开放公开弹幕',403)
            need(number(b.get('epoch',self.epoch))==self.epoch,'弹幕场次已切换，请重新确认',409)
            content=' '.join(str(b.get('text','')).split())
            need(0<len(content)<=200,'弹幕须为 1–200 个字符')
            old=self.one('SELECT id,content,epoch FROM cf_danmaku WHERE room=? AND actor_key=? AND request_id=?',key)
            if old:
                need(content==old['content'] and self.epoch==old['epoch'],'同一请求内容不同或轮次已切换',409)
                return [dict(id=old['id'],content=old['content'])]
            cur=db.execute("""INSERT INTO cf_danmaku(room,actor_key,request_id,nickname,content,created_ms,epoch)
                            VALUES(?,?,?,?,?,?,?)""",key+(u['nickname'],content,t,self.epoch))
            self.signal()
        else:
            need(u['role']=='student','仅学生可提交',403)
            qid,choice=number(b.get('questionId')),number(b.get('choice'))
            old=self.one("""SELECT id,choice FROM cf_answers
                            WHERE room=? AND actor_key=? AND request_id=? AND question_id=?""",key+(qid,))
            if old:
                need(old['choice']==choice,'同一请求内容不同',409)
                return [old]
            q=self.one("SELECT * FROM cf_questions WHERE room=? AND id=?",(ROOM,qid))
            need(q and q['published'] and q['created_ms']<=t<=q['deadline_ms'],'本题已关闭或不存在',409)
            need(choice<len(json.loads(q['options'])),'选项无效')
            participant=u['actor']
            consume=None
            if q['seats']:
                # 一个会话每题只能绑定一个模拟席位，改答沿用原席位。
                prior=self.one('SELECT participant_key FROM cf_answers WHERE room=? AND question_id=? AND actor_key=?',
                               (ROOM,qid,u['actor']))
                if prior:
                    participant=prior['participant_key']
                    need(not b.get('seatCode'),'本题已绑定席位，请刷新后改答',409)
                else:
                    match=re.fullmatch(r'([1-9][0-9]{0,3})-([a-f0-9]{12})',str(b.get('seatCode','')))
                    need(match,'请向教师领取本题席位码',403)
                    seat=int(match[1])
                    consume=(qid,seat)
                    ticket=self.tickets.get(consume)
                    need(ticket and t<ticket[1] and secrets.compare_digest(match[2],ticket[0]),'席位码无效或已过期，请核对题号',403)
                    participant='seat:'+str(seat)
                    need(not self.one('SELECT id FROM cf_answers WHERE room=? AND question_id=? AND participant_key=?',
                                      (ROOM,qid,participant)),'席位已使用',409)
            cur=db.execute("""INSERT INTO cf_answers
               (room,actor_key,request_id,question_id,participant_key,display_name,choice,created_ms)
               VALUES(?,?,?,?,?,?,?,?)""",key+(qid,participant,u['nickname'],choice,t))
            if consume:
                self.tickets.pop(consume,None)
        return [dict(id=cur.lastrowid,created_at=stamp(t))]

    def stats(self,u,qid):
        # 同一服务锁内读取全部答卷，避免统计与导出间新增答卷改变结果。
        q=self.one("SELECT * FROM cf_questions WHERE room=? AND id=?",(ROOM,qid))
        need(q,'题目不存在',404)
        rows=self.rows("SELECT * FROM cf_answers WHERE room=? AND question_id=?",(ROOM,qid))
        info=build_stats(q,rows)
        t=now()
        self.db.execute("DELETE FROM cf_stats_snapshot WHERE expires_ms<=?",(t,))
        snap=token() if info['exportable'] else None
        if snap:
            self.db.execute("INSERT INTO cf_stats_snapshot VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                    (snap,ROOM,qid,u['owner'],t,t+900000,info['unit'],info['total'],
                     json.dumps(info['counts']),info['correctCount'],info['excluded']))
        coverage=None
        if q['seats']:
            # 席位集合在发题时固定，后续名单更正不会改变本题参与率。
            valid={r['participant_key'] for r in rows if q['created_ms']<=r['created_ms']<=q['deadline_ms']
                   and type(r['choice']) is int and 0<=r['choice']<len(info['options'])}
            missing=[i for i in range(1,q['seats']+1) if 'seat:'+str(i) not in valid]
            n=q['seats']-len(missing)
            coverage=dict(expected=q['seats'],answered=n,missing=missing,rate=percent(n,q['seats']),
                          at=stamp(q['created_ms']),open=bool(q['published'] and t<q['deadline_ms']))
        return dict(questionId=qid,coverage=coverage,stem=q['stem'],snapshotId=snap,asOf=stamp(t),summary=info)

    def export(self,u,snap):
        row=self.one("SELECT * FROM cf_stats_snapshot WHERE snapshot_id=?",(snap,))
        need(row and now()<row['expires_ms'],'快照已过期，请刷新统计',410)
        need(row['room']==u['room'] and row['owner_key']==u['owner'],'无权导出此快照',403)
        return csv_bytes(row)

    def api(self,method,path,b,sid):
        if path=='/api/session' and method=='GET':
            if sid not in self.sessions or self.sessions[sid]['until']<=now():
                return None
            u=self.user(sid)
            return {k:u[k] for k in ['role','nickname','room']}
        if path=='/api/private-target' and method=='GET':
            return dict(repo=self.backup.repo if self.backup else None)
        if path=='/api/private-upload' and method=='POST':
            self.user(sid,True)
            need(self.backup and self.backup.repo==b.get('repo'),'未配置私有仓库',403)
            roster=b.get('roster')
            need(isinstance(roster,dict) and isinstance(roster.get('学生'),list) and roster['学生'],'无记录')
            try:
                return dict(commit=self.backup.upload(roster))
            except (ValueError,KeyError,OSError):
                raise Failure(409,'提交未确认。请先核对远端状态、私有仓库授权和版本')
        # 本机版 GitHub Contents 模拟器。按浏览器隔离，不接收真实令牌。
        if path=='/api/contents/选课名单.json':
            browser=b.get('_browser')
            need(browser,'请从本机首页进入',403)
            prev=self.uploads.get(browser)
            if method=='GET':
                need(prev,'尚未上传名单',404)
                return prev
            need(method=='PUT' and b.get('sha')==(prev and prev['sha']),'版本已变更，请先重新读取',409)
            data=json.loads(base64.b64decode(b['content'],validate=True).decode('utf-8'))
            need(isinstance(data.get('学生'),list) and data['学生'],'请先导入虚构名单')
            self.uploads[browser]=dict(sha=token(),data=data)
            return dict(ok=True,count=len(data['学生']))
        m=re.fullmatch(r'/demo/rooms/([^/]+)/questions/([0-9]+)/stats',path)
        if m and method=='GET':
            u=self.user(sid,True)
            need(m[1]==u['room'],'课堂不匹配',403)
            return self.stats(u,number(m[2]))
        m=re.fullmatch(r'/demo/stats/([A-Za-z0-9_-]+)/csv',path)
        if m and method=='GET':
            return self.export(self.user(sid,True),m[1])
        need(method=='POST' and path.startswith('/api/'),'无此路由',404)
        op=path[5:]
        u=self.user(sid,op in ('publishQuestion','hideDanmaku','withdrawQuestion','fetchAnswers','archive'))
        if op in ('control','reply'):
            self.user(sid,True)
        if op=='ticket':
            self.user(sid,True)
            qid,seat=number(b.get('id')),number(b.get('seat'))
            q=self.one('SELECT * FROM cf_questions WHERE room=? AND id=?',(ROOM,qid))
            t=now()
            need(q and q['published'] and t<q['deadline_ms'] and 1<=seat<=q['seats'],'题目已关闭或席位超出范围',409)
            need(not self.one('SELECT id FROM cf_answers WHERE room=? AND question_id=? AND participant_key=?',
                              (ROOM,qid,'seat:'+str(seat))),'席位已答，不能再发码',409)
            code=secrets.token_hex(6)
            self.tickets={k:v for k,v in self.tickets.items() if v[1]>t}
            self.tickets[(qid,seat)]=(code,min(t+300000,q['deadline_ms']))
            return dict(code=str(seat)+'-'+code)
        if op=='control':
            need(number(b['revision'])==self.revision,'另一窗口已调整课堂，请刷新再操作',409)
            if b.get('clear') is True:
                need(self.opened,'弹幕已关闭',409)
                self.db.execute("UPDATE cf_danmaku SET visible=0,decision='hidden' WHERE epoch=?",(self.epoch,))
                self.epoch+=1
            elif 'opened' in b:
                need(type(b['opened']) is bool,'开关无效')
                self.opened=b['opened']
                if not self.opened:
                    self.db.execute("UPDATE cf_danmaku SET visible=0,decision='hidden' WHERE epoch=?",(self.epoch,))
                    self.epoch+=1
            else:
                page=number(b['page'])
                need(page<len(self.slides),'课件页码无效')
                if 'slide' in b:
                    items=b['slide']
                    need(isinstance(items,list) and len(items)==3 and all(isinstance(v,str) and 0<len(v.strip())<=m
                         for v,m in zip(items,[40,180,100])),'课件内容不完整或过长')
                    self.slides[page]=items
                if page!=self.page or 'slide' in b:
                    self.page_cutoff=self.one('SELECT coalesce(max(id),0) AS last FROM cf_danmaku')['last']
                self.page=page
            self.revision+=1
            self.signal()
            return dict(ok=True)
        if op=='presentation':
            # 教师授课与投屏只需当页公开正文。学生课件不返回弹幕。
            posts=[]
            if self.opened and u['role']=='teacher':
                self.user(sid,True)
                posts=self.rows("""SELECT id,content FROM cf_danmaku WHERE room=? AND epoch=?
                      AND id>? AND visible=1 AND created_ms>=? ORDER BY id DESC LIMIT 120""",
                      (ROOM,self.epoch,self.page_cutoff,now()-45000))[::-1]
            return dict(page=self.page,count=len(self.slides),slide=self.slides[self.page],opened=self.opened,
                        epoch=self.epoch,revision=self.revision,version=self.version,posts=posts)
        if op=='inbox':
            teacher=u['role']=='teacher'
            if teacher:
                self.user(sid,True)
            args=(ROOM,teacher,u['actor'])
            notes=self.rows("""SELECT id,nickname,content,created_ms,reply FROM cf_private_note WHERE room=?
                       AND (?=1 OR actor_key=?) ORDER BY id DESC""",args)
            posts=[] if not teacher else self.rows("""SELECT id,nickname,content,created_ms,decision FROM cf_danmaku WHERE room=?
                       AND (?=1 OR actor_key=?) AND epoch=? ORDER BY id DESC""",args+(self.epoch,))
            return dict(notes=notes,posts=posts,opened=self.opened,epoch=self.epoch,revision=self.revision,version=self.version)
        if op=='reply':
            text=str(b.get('text','')).strip()
            need(0<len(text)<=300,'回复须为 1–300 字')
            need(self.db.execute("UPDATE cf_private_note SET reply=? WHERE room=? AND id=? AND reply IS NULL",
                  (text,ROOM,number(b['id']))).rowcount,'问题已回复或不存在',409)
            return dict(ok=True)
        if op in ('publishQuestion','sendDanmaku','submitAnswer','ask'):
            return self.write(op,u,b)
        if op in ('hideDanmaku','withdrawQuestion'):
            query=("UPDATE cf_danmaku SET visible=0,decision='hidden' WHERE epoch=? AND visible=1 AND" if op=='hideDanmaku' else 'UPDATE cf_questions SET published=0 WHERE')
            idx=number(b['id'])
            args=(self.epoch,ROOM,idx) if op=='hideDanmaku' else (ROOM,idx)
            need(self.db.execute(query+' room=? AND id=?',args).rowcount,'记录已撤下或不存在',404)
            if op=='hideDanmaku':
                self.signal()
            return [dict(id=idx)]
        if op=='myChoices':
            need(u['role']=='student','仅学生使用',403)
            return self.rows("""SELECT question_id,choice,created_ms FROM cf_answers
              WHERE room=? AND actor_key=? ORDER BY created_ms,id""",(ROOM,u['actor']))
        if op=='overview':
            self.user(sid,True)
            questions=self.rows("SELECT * FROM cf_questions WHERE room=? AND published=1 ORDER BY id DESC",(ROOM,))
            summaries=[]
            for q in questions:
                rows=self.rows("SELECT * FROM cf_answers WHERE room=? AND question_id=?",(ROOM,q['id']))
                r=build_stats(q,rows)
                summaries.append(dict(id=q['id'],stem=q['stem'],deadline_ms=q['deadline_ms'],
                    total=r['total'],unit=r['unit'],rate=r['correctRate'],status=r['status'],
                    survey=q['answer_index'] is None))
            return summaries
        if op=='fetchDanmaku':
            if u['role']!='teacher':return []
            return self.rows("""SELECT id,room,content,CASE WHEN ? THEN nickname ELSE '同学' END AS nickname,visible,created_ms FROM cf_danmaku
                   WHERE epoch=? AND room=? AND id>? AND (visible=1 OR ?=1) ORDER BY id LIMIT ?""",
                   (u['role']=='teacher',self.epoch,ROOM,number(b.get('sinceId',0)),u['role']=='teacher',min(100,number(b.get('limit',50)))))
        if op=='fetchQuestions':
            return self.rows('SELECT * FROM v_student_questions WHERE room=? AND id>? ORDER BY id LIMIT 100',
                          (ROOM,number(b.get('sinceId',0))))
        if op=='fetchAnswers':
            return self.rows("""SELECT id,question_id,display_name,choice,created_ms FROM cf_answers
                WHERE room=? AND question_id=? ORDER BY id LIMIT 500""",(ROOM,number(b['questionId'])))
        if op=='archive':
            result=self.one("""SELECT coalesce(max(id),0) AS cutoff, count(*) AS total,
              coalesce(sum(visible),0) AS visible FROM cf_danmaku WHERE room=?""",(ROOM,))
            result.update(room=ROOM,at=stamp(now()),hidden=result['total']-result['visible'])
            folder=self.private/ROOM
            folder.mkdir(exist_ok=True)
            tmp=folder/'danmaku-summary.tmp'
            tmp.write_text(json.dumps(result,indent=2),encoding='utf-8')
            tmp.replace(folder/'danmaku-summary.json')
            return result
        raise Failure(404,'未找到操作')


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass  # URL 可能含临时快照编号

    def handle_request(self):
        path=unquote(urlsplit(self.path).path)
        jar=SimpleCookie(self.headers.get('Cookie',''))
        # 同一浏览器中两个工作区各自保存会话。权限仍以服务端查到的会话为准。
        session_name={'student':'cf33_student','teacher':'cf33_teacher'}.get(self.headers.get('X-CF-View'),'cf_v33_classic')
        sid=jar[session_name].value if session_name in jar else ''
        browser=jar['cf_v33_device'].value if 'cf_v33_device' in jar else ''
        host='127.0.0.1:'+str(self.server.server_port)
        cookie=None
        cf=self.server.cf
        self.connection.settimeout(10)
        try:
            need(self.headers.get('Host')==host,'仅允许本机访问',403)
            if self.command=='GET' and path in PUBLIC:
                p=ROOT/PUBLIC[path]
                if p.suffix=='.html' and not browser:
                    cookie='cf_v33_device='+token()
                return self.reply(200,p.read_bytes(),TYPES[p.suffix],cookie)
            data={}
            if self.command!='GET':
                need(self.headers.get('Origin')=='http://'+host and self.headers.get('X-ClassFlow')=='local','请求来源不符',403)
                size=int(self.headers.get('Content-Length',0))
                need(0<=size<=4000000,'请求过大',413)
                data=json.loads(self.rfile.read(size) or b'{}')
                need(isinstance(data,dict),'请求格式无效')
            data['_browser']=browser
            # 等待在数据库事务之外进行。醒来后重新检查会话及权限。
            if path=='/api/presentation' and self.command=='POST' and 'after' in data:
                version=number(data['after'])
                with cf.events:
                    cf.user(sid,True)
                    cf.events.wait_for(lambda:cf.version!=version,timeout=3.0)
            with cf.lock,cf.db:
                if self.command=='POST' and path=='/api/login':
                    new,result=cf.login(data)
                    cf.sessions.pop(sid,None)
                    cookie=session_name+'='+new
                elif self.command=='POST' and path=='/api/logout':
                    cf.sessions.pop(sid,None)
                    result=True
                    cookie=session_name+'=; Max-Age=0'
                else:
                    result=cf.api(self.command,path,data,sid)
            if isinstance(result,bytes):
                return self.reply(200,result,'text/csv')
            self.reply(200,result,cookie=cookie)
        except Failure as e:
            self.reply(e.code,dict(error=e.msg))
        except FieldError as e:
            self.reply(422,dict(error=str(e)))
        except (KeyError,ValueError,TypeError,sqlite3.IntegrityError):
            self.reply(422,dict(error='请核对输入字段、选项或汇总内容'))
        except (OSError,sqlite3.Error):
            self.reply(500,dict(error='本机读写失败，请检查运行目录并重试'))

    do_GET=do_POST=do_PUT=handle_request

    def reply(self,code,data,mime='application/json',cookie=None):
        raw=data if isinstance(data,bytes) else json.dumps(data,ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Content-Length',str(len(raw)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        if cookie:
            self.send_header('Set-Cookie',cookie+'; HttpOnly; SameSite=Strict; Path=/')
        if mime=='text/csv':
            self.send_header('Content-Disposition','attachment; filename="stats.csv"')
        self.end_headers()
        self.wfile.write(raw)


def make_server(port=0,private=None):
    server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    server.cf=Classroom(private or ROOT/'local-only')
    return server


if __name__=='__main__':
    if sqlite3.sqlite_version_info < (3,38,0):
        sys.exit('请使用附带 SQLite 3.38 或更高版本的 Python，建议 Python 3.12+')
    try:
        http=make_server(8770)
    except OSError as err:
        print('ClassFlow 3.3 启动失败。请检查是否已打开新版课堂，或 8770 端口被其他程序占用。')
        print(str(err))
        sys.exit(1)
    if '--private-repo' in sys.argv:
        from private_backup import PrivateBackup
        http.cf.backup=PrivateBackup(sys.argv[sys.argv.index('--private-repo')+1],os.getenv('CLASSFLOW_TOKEN'))
    url='http://127.0.0.1:8770/v33'
    print('ClassFlow 3.3 课程版 · 本机演示',url,'\n教师登录码见 local-only 下的教师登录码.txt，2 分钟更新一次。\n保持本窗口开启，按 Ctrl+C 停止。')
    if '--no-open' not in sys.argv:
        webbrowser.open(url,new=2)
    def rotate():
        with http.cf.lock:
            if now()>=http.cf.pin_until:
                http.cf.refresh_code()
    http.service_actions=rotate
    try:
        http.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        http.server_close()
        http.cf.code_file.unlink(missing_ok=True)

