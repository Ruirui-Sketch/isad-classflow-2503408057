"""实际启动 server.py 并验证本机入口与静态资源白名单，独立路径不干扰正在运行的课堂。"""
import shutil
import subprocess
import sys
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from http.client import HTTPConnection

src=Path(__file__).resolve().parents[1]
with TemporaryDirectory() as work:
    dest=Path(work)/"05-实施成果"
    shutil.copytree(src,dest,ignore=shutil.ignore_patterns('local-only','__pycache__'))
    p=subprocess.Popen([sys.executable,'server.py','--no-open'],cwd=dest)
    try:
        for _ in range(60):
            if p.poll() is not None:
                raise RuntimeError('请先关闭 8770 端口的演示服务')
            if (dest/'local-only/教师登录码.txt').exists():
                break
            time.sleep(.1)
        else:
            raise RuntimeError('启动超时')
        for url,code in [('/',200),('/v33',200),('/teacher/lesson',200),('/teacher/screen',200),('/teacher/wall',200),('/student/wall',200),('/classflow.js',200),('/classflow-cloud.js',200),('/style.css',200),
                         ('/vendor/xlsx.full.min.js',200),('/flow.js',200),('/workspace.js',200),('/workspace.css',200),('/classic',200),('/teacher',200),('/student',200),('/server.py',404),('/schema.sql',404),('/local-only/test',404)]:
            c=HTTPConnection('127.0.0.1',8770,timeout=4)
            c.request('GET',url)
            r=c.getresponse()
            assert r.status==code and r.read(),url
            c.close()
        print('PASS  实际启动 server.py --no-open；首页、师生入口、经典入口与六个静态资源 200；服务源码、库结构和私有路径 404')
    finally:
        p.terminate()
        p.wait(timeout=4)
