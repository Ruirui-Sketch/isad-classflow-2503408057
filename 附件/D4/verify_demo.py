"""仅在 SQLite 内存库验证 D4 约束，不读取任何课堂数据。"""
from pathlib import Path
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript(Path(__file__).with_name('classflow-demo.sql').read_text(encoding='utf-8'))
print("SQLite",sqlite3.sqlite_version)
passed=[]
def check(label, condition):
    if not condition:
        raise AssertionError(label)
    print("PASS",label)
    passed.append(label)
def reject(label, sql, args, part):
    try:
        db.execute(sql,args)
    except sqlite3.IntegrityError as err:
        check(label,part in str(err))
    else:
        raise AssertionError(label)
check("外键已启用",db.execute("PRAGMA foreign_keys").fetchone()==(1,))
db.executemany("INSERT INTO cf_classroom VALUES(?,?,?,?)",[("DEMO01","t1",1,None),("DEMO02","t2",1,None)])
reject("结束时间不得早于开始时间","INSERT INTO cf_classroom VALUES(?,?,?,?)",("DEMO03","t1",20,10),"CHECK")
qsql="INSERT INTO cf_questions(id,room,request_id,stem,options,answer_index,created_ms,deadline_ms) VALUES(?,?,?,?,?,?,?,?)"
q=(7,"DEMO01","q1","模拟题",'["甲","乙"]',1,20,1000)
db.execute(qsql,q)
reject("拒绝重复发布",qsql,(8,)+q[1:],"UNIQUE")
reject("拒绝越界标准答案",qsql,(9,"DEMO01","q2",q[3],q[4],2,20,1000),"CHECK")
dm="INSERT INTO cf_danmaku(room,actor_key,request_id,nickname,content,created_ms) VALUES(?,?,?,?,?,?)"
d=("DEMO01","u1","dm1","演示甲","请再讲一次",31)
db.execute(dm,d)
reject("拒绝重复弹幕",dm,d,"UNIQUE")
a="INSERT INTO cf_answers(room,question_id,actor_key,request_id,participant_key,display_name,choice,created_ms) VALUES(?,?,?,?,?,?,?,?)"
def row(i,k,c,t):
    return ("DEMO01",7,"u"+str(i),k,"p"+str(i),"同名",c,t)
db.executemany(a,[row(i,"first",0,40+i) for i in range(5)])
r=row(4,"revise",1,60)
db.execute(a,r)
reject("拒绝重复答卷",a,r,"UNIQUE")
reject("禁止跨场次绑定同一题",a,("DEMO02",)+row(7,"new",0,50)[1:],"FOREIGN KEY")
agg=db.execute("""WITH ranked AS (
    SELECT a.choice, row_number() OVER (
        PARTITION BY a.participant_key ORDER BY a.created_ms DESC,a.id DESC
    ) AS rn FROM cf_answers a JOIN cf_questions q
    ON a.room=q.room AND a.question_id=q.id
    WHERE a.room=? AND a.question_id=? AND a.created_ms BETWEEN q.created_ms AND q.deadline_ms
    AND a.choice >= 0 AND a.choice < json_array_length(q.options)
) SELECT choice,count(*) FROM ranked WHERE rn=1 GROUP BY choice ORDER BY choice""",("DEMO01",7)).fetchall()
check("同名不合并，改答保留最后一次，分布为 A 4、B 1",agg==[(0,4),(1,1)])
snap="INSERT INTO cf_stats_snapshot VALUES(?,?,?,?,?,?,?,?,?,?,?)"
s=("s1","DEMO01",7,"t1",1100,901100,"人",5,"[4,1]",1,1)
db.execute(snap,s)
check("正确率 20%",db.execute("SELECT 100.0*correct_count/total FROM cf_stats_snapshot").fetchone()==(20.0,))
for label,idx,bad,msg in [("快照有效期",5,1099,"CHECK"),("计数合计不符",8,"[4,2]","invalid option"),("负数计数",8,"[-1,6]","invalid option"),("选项数量不符",8,"[4,1,0]","invalid option"),("答对数超过总数",9,6,"CHECK")]:
    sample=list(s)
    sample[0]="s2"
    sample[idx]=bad
    reject(label,snap,sample,msg)
reject("禁止原地覆盖快照","UPDATE cf_stats_snapshot SET total=7",(),"create a new snapshot")
columns={col[0] for col in db.execute("SELECT * FROM v_student_questions").description}
check("学生视图不含答案与解析",not columns.intersection({"answer_index","explanation"}))
check("外键一致性",not db.execute("PRAGMA foreign_key_check").fetchall())
print("通过",len(passed),"项，仅限本地模拟数据。")
db.close()
