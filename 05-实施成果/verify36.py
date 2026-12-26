"""从解压后的项目运行，测试使用独立的临时数据库。"""
import sys,subprocess,shutil
from pathlib import Path
home=Path(__file__).resolve().parent
node=shutil.which('node')
if not node:sys.exit('需要 Node.js 22 或更新版本。')
steps=[[node,'--check',p] for p in ['classflow.js','classflow-cloud.js','sync.js','studio.js','reports.js']]
steps+=[[sys.executable,'tests/course36.py'],[sys.executable,'tests/question_types.py'],[sys.executable,'tests/check37.py'],[node,'tests/reports37.mjs'],[node,'tests/reliable.mjs'],[node,'tests/contrast.mjs']]
steps+=[[sys.executable,'tests/'+s+'.py'] for s in ['smoke','run','workspace']]
steps.append([node,'tests/flow.mjs'])
for i,cmd in enumerate(steps,1):
    print(f'[{i}/{len(steps)}]', 'python' if cmd[0]==sys.executable else 'node',' '.join(cmd[1:]),flush=True)
    subprocess.run(cmd,cwd=home,check=True)
print('全部脚本已通过。未连接生产课堂或 GitHub。')
