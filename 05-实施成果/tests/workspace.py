"""本机多页联调，合成数据，独立临时服务。"""
import subprocess
import sys
import threading
import tempfile
from pathlib import Path
base = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base))
from server import make_server
with tempfile.TemporaryDirectory() as d:
    http=make_server(0,Path(d))
    thread=threading.Thread(target=http.serve_forever,daemon=True)
    thread.start()
    try:
        subprocess.run(['node','tests/workspace.mjs',str(http.server_port),str(http.cf.code_file)]+sys.argv[1:],
                       cwd=base,check=True,timeout=55)
    finally:
        http.shutdown()
        http.server_close()
        thread.join()
        http.cf.db.close()
