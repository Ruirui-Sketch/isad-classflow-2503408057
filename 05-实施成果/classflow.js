/* ===========================================================
   ClassFlow · 《信息系统分析与设计》课堂悬浮条
   功能：名单导入 / 考勤状态标记 / 选课名单.json 生成 · 弹幕 · 练习入口
   依赖：无（原生 JS）；样式见 style.css 末尾 ClassFlow 段
   =========================================================== */
(function(){
  "use strict";

  var STORE_KEY  = "cf_demo_roster_v2";
  var SESSION_KEY = "isad_classflow_prompted_v1";
  var ROSTER_URL = "/api/contents/选课名单.json";
  var REPO_FILE = "选课名单.json";
  var XLSX_LIB = "/vendor/xlsx.full.min.js";
  var DB_NAME = "isad-classflow";
  var GH_API = "/api";
  var GH_BRANCH = "main";
  
  var STATUS = ["正常", "请假", "缺勤", "迟到", "早退", "其他"];
  var STATUS_CODE = {"正常":"normal", "请假":"leave", "缺勤":"absent", "迟到":"late", "早退":"early", "其他":"other"};
  var SEEDS = [
    "欢迎来到《信息系统分析与设计》课堂",
    "ClassFlow 弹幕已开启，请文明发言",
    "有疑问可以课后在课程仓库提 Issue",
    "第 1—9 章实验共用同一项目主线",
    "记得保存学习进度与练习证据"
  ];

  var state = {
    roster: {课程:"信息系统分析与设计", 更新时间:"", 学生:[]},
    modal: null,
    lastFocus: null,
    toastTimer: null,
    danmakuOn: false,
    danmakuTimer: null,
    rosterView: {filter:"全部", keyword:""},
    xlsxPromise: null,

    live: {dmStop:null, qStop:null, lastDm:0, lastQ:0, currentQ:0, dmList:[]}
  };

  function cloud(){ return window.ClassFlowCloud || null; }

  /* ---------------- 通用工具 ---------------- */
  function esc(v){
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function trim(v){ return String(v == null ? "" : v).trim(); }
  function byId(id){ return document.getElementById(id); }
  function baseHref(){return "https://dsdh-ar.github.io/ISAD/html%E6%95%99%E6%9D%90/";}
  function isHomepage(){
    return /index\.html$/.test(location.pathname) && decodeURIComponentSafe(location.pathname).indexOf("html教材") > -1;
  }
  function decodeURIComponentSafe(s){
    try { return decodeURIComponent(s); } catch(e){ return s; }
  }
  function toast(msg, type){
    var t = byId("cfToast");
    if(!t){
      t = document.createElement("div");
      t.id = "cfToast";
      t.className = "cf-toast";
      t.setAttribute("role", "status");
      t.setAttribute("aria-live", "polite");
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.className = "cf-toast show" + (type ? " " + type : "");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function(){ t.className = "cf-toast"; }, 3200);
  }

  /* ---------------- 名单解析 ---------------- */
  function detectDelimiter(line){
    var s = String(line || "");
    s=s.replace(/"(?:[^"]|"")*"/g, "");
    var tabs = (s.match(/\t/g) || []).length;
    var commas = (s.match(/,/g) || []).length;
    var cn = (s.match(/，/g) || []).length;
    var semi = (s.match(/;/g) || []).length;
    var best = null, max = 0;
    if(tabs > max){ best = "\t"; max = tabs; }
    if(commas > max){ best = ","; max = commas; }
    if(cn > max){ best = "，"; max = cn; }
    if(semi > max){ best = ";"; max = semi; }
    return best;
  }
  function pick(o, keys){
    for(var i = 0; i < keys.length; i++){
      var v = o[keys[i]];
      if(v !== undefined && v !== null && v !== "") return v;
    }
    return "";
  }
  function normalizeData(data){
    var arr = Array.isArray(data) ? data : ((data && (data.学生 || data.students || data.data)) || []);
    if(!Array.isArray(arr)) return [];
    return arr.map(function(o){
      return {
        序号: pick(o, ["序号", "no", "NO", "index", "order"]),
        学号: pick(o, ["学号", "studentId", "student_id", "sid", "id", "ID"]),
        姓名: pick(o, ["姓名", "name", "Name"]),
        专业: pick(o, ["专业", "major", "Major", "院系"]),
        状态: pick(o, ["状态", "status", "statusText"]),
        备注: pick(o, ["备注", "note", "remark"])
      };
    });
  }
  // 保留源文件物理行号。引号内的换行属于同一个 CSV 单元格。
  function parseRosterText(text){
    const src=String(text||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    const keys=['序号','学号','姓名','专业','状态','备注'];
    if(/^[\[{]/.test(src.trim())){
      const records=normalizeData(JSON.parse(src));
      if(!records.length) throw Error('JSON 中没有学生记录');
      const rows=[], lines=[];
      records.forEach((o,i)=>{
        const row=keys.map(k=>trim(o[k]));
        if(row.some(Boolean)){rows.push(row);lines.push(i+1);}
      });
      return {header:keys,rows,lines,hasHeader:true,json:true};
    }
    const delim=detectDelimiter(src.split('\n').find(l=>l.trim())||'');
    let data=[], lines=[], row=[], field='', quoted=false, num=1, start=1;
    for(let i=0;i<=src.length;i++){
      const ch=src[i];
      if(ch==='"' && (quoted||!field)){
        if(quoted&&src[i+1]==='"'){field+='"';i++;}
        else quoted=!quoted;
      }else if(!quoted && ch===delim){
        row.push(trim(field));field='';
      }else if(ch===undefined || (ch==='\n'&&!quoted)){
        if(quoted) throw Error('源行 '+start+' 的引号没有闭合');
        if(delim)row.push(trim(field));else row=trim(field).split(/\s{2,}/);
        if(row.some(Boolean)){data.push(row);lines.push(start);}
        start=num+1;row=[];field='';
      }else field+=ch;
      if(ch==='\n')num++;
    }
    const first=data[0]||[];
    const hasHeader=first.some(v=>/^(学号|姓名|专业|院系|序号|student[ _]?id|name|major|id|no\.?)$/i.test(v));
    const width=data.reduce((m,r)=>Math.max(m,r.length),0);
    const header=Array.from({length:width},(_,i)=>(hasHeader&&first[i])||'第'+(i+1)+'列');
    if(hasHeader){data.shift();lines.shift();}
    return {rows:data,header,lines,hasHeader,delimiter:delim,sourceWidth:hasHeader?first.length:0};
  }

  function guessMapping(parsed){
    var g = {};
    var patterns = {
      学号: /学号|^student[ _]*id$|^id$|^sno$|^sid$/i,
      姓名: /姓名|名字|^name$/i,
      专业: /专业|major|院系/i,
      状态: /状态|考勤|status/i,
      备注: /备注|说明|note|remark/i,
      序号: /序号|^no\.?$|编号|index|序/i
    };
    ["学号", "姓名", "专业", "状态", "备注", "序号"].forEach(function(k){
      for(var i = 0; i < parsed.header.length; i++){
        if(g[k] === undefined && patterns[k].test(trim(parsed.header[i]))) g[k] = i;
      }
    });
    // No. 指序号，遇到明确的学号字段优先采用。无表头时按列数推断。
    if(!parsed.hasHeader){
      if(parsed.header.length === 1)g.学号=0;
      if(parsed.header.length >= 4){ g.序号 = 0; g.学号 = 1; g.姓名 = 2; g.专业 = 3; }
      else if(parsed.header.length === 3){ g.学号 = 0; g.姓名 = 1; g.专业 = 2; }
      else if(parsed.header.length === 2){ g.学号 = 0; g.姓名 = 1; }
    }
    return g;
  }

  /* ---------------- 存取与 JSON ---------------- */
  function loadLocal(){
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var data = raw ? JSON.parse(raw) : null;
      return data && Array.isArray(data.学生) ? data : null;
    } catch(e){ return null; }
  }
  function saveLocal(){
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state.roster));
      return true;
    } catch(e){
      toast("本机存储不可用，状态可能无法保留", "warn");
      return false;
    }
  }
  function hasRoster(){ return state.roster.学生.length > 0; }
  function rosterJson(){
    return JSON.stringify({
      课程: state.roster.课程 || "信息系统分析与设计",
      更新时间: state.roster.更新时间 || "",
      学生: state.roster.学生.map(function(s){
        return {
          序号: Number(s.序号) || 0,
          学号: String(s.学号 || ""),
          姓名: String(s.姓名 || ""),
          专业: String(s.专业 || ""),
          状态: STATUS.indexOf(s.状态) > -1 ? s.状态 : "正常",
          备注: String(s.备注 || "")
        };
      })
    }, null, 2);
  }
  function downloadJson(text){
    try {
      var blob = new Blob([text], {type:"application/json;charset=utf-8"});
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "选课名单.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 1500);
      return true;
    } catch(e){ return false; }
  }
  /* ---- 导出到仓库：绑定目录后可一键写入 ---- */
  function openDb(){
    return new Promise(function(resolve, reject){
      if(!window.indexedDB){ reject(new Error("浏览器不支持目录记忆")); return; }
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function(){ req.result.createObjectStore("settings"); };
      req.onsuccess = function(){ resolve(req.result); };
      req.onerror = function(){ reject(req.error || new Error("数据库打开失败")); };
    });
  }
  function getRepoHandle(){
    return openDb().then(function(db){
      return new Promise(function(resolve, reject){
        var req = db.transaction("settings", "readonly").objectStore("settings").get("repoDir");
        req.onsuccess = function(){ resolve(req.result || null); };
        req.onerror = function(){ reject(req.error); };
      });
    }).catch(function(){ return null; });
  }
  function setRepoHandle(handle){
    return openDb().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction("settings", "readwrite");
        tx.objectStore("settings").put(handle, "repoDir");
        tx.oncomplete = function(){ resolve(true); };
        tx.onerror = function(){ reject(tx.error); };
      });
    }).catch(function(){ return false; });
  }
  function canWrite(handle){
    if(!handle || !handle.queryPermission) return Promise.resolve(false);
    return handle.queryPermission({mode:"readwrite"}).then(function(p){ return p === "granted"; }).catch(function(){ return false; });
  }
  function askWrite(handle){
    if(!handle || !handle.requestPermission) return Promise.resolve(false);
    return handle.requestPermission({mode:"readwrite"}).then(function(p){ return p === "granted"; }).catch(function(){ return false; });
  }
  function writeToDir(handle, text){
    return handle.getFileHandle(REPO_FILE, {create:true})
      .then(function(fh){ return fh.createWritable(); })
      .then(function(w){ return w.write(text).then(function(){ return w.close(); }); });
  }
  function updateRepoState(){
    var el = byId("cfRepoState");
    if(!el) return;
    if(!window.showDirectoryPicker){ el.textContent = "本地目录：当前浏览器不支持直接写入，可使用下载方式。"; return; }
    getRepoHandle().then(function(h){
      if(!h){ el.textContent = "本地目录：尚未绑定，点「写入本地目录」时选择本机私有目录。"; return; }
      canWrite(h).then(function(ok){
        el.textContent = ok ? "本地目录：已绑定，可一键写入 " + REPO_FILE + "。" : "本地目录：已绑定，写入时会请求重新授权。";
      });
    });
  }
  function saveToRepo(forcePick){
    var text = rosterJson();
    if(!hasRoster()){ openImport(); return; }
    if(!window.showDirectoryPicker){
      downloadJson(text);
      toast("当前浏览器不支持直接写入目录，已下载 " + REPO_FILE);
      return;
    }
    getRepoHandle().then(function(handle){
      if(forcePick || !handle) return null;
      return canWrite(handle).then(function(ok){
        if(ok) return handle;
        return askWrite(handle).then(function(ok2){ return ok2 ? handle : null; });
      });
    }).then(function(handle){
      if(handle) return handle;
      return window.showDirectoryPicker({id:"isad-repo", mode:"readwrite"}).then(function(picked){
        return setRepoHandle(picked).then(function(){ return picked; });
      });
    }).then(function(handle){
      if(!handle) return;
      return writeToDir(handle, text).then(function(){
        toast("已写入本机目录：" + REPO_FILE);
        updateRepoState();
      });
    }).catch(function(e){
      if(e && e.name === "AbortError"){ toast("已取消导出", "warn"); return; }
      downloadJson(text);
      toast("直接写入失败，已改为下载 JSON", "warn");
    });
  }
  function loadXlsxLib(){
    if(window.XLSX) return Promise.resolve(window.XLSX);
    if(state.xlsxPromise) return state.xlsxPromise;
    state.xlsxPromise = new Promise(function(resolve, reject){
      var s = document.createElement("script");
      s.src = XLSX_LIB;
      s.onload = function(){ window.XLSX ? resolve(window.XLSX) : reject(new Error("解析库未就绪")); };
      s.onerror = function(){ state.xlsxPromise = null; reject(new Error("解析库加载失败")); };
      document.head.appendChild(s);
    });
    return state.xlsxPromise;
  }
  function loadFromRepo(silent){
    return fetch(ROSTER_URL + "?t=" + Date.now(), {cache:"no-store"})
      .then(function(r){ if(!r.ok) throw new Error("HTTP " + r.status); return r.json().then(function(j){return j.data;}); })
      .then(function(data){
        var arr = normalizeData(data);
        if(!arr.length) throw new Error("仓库名单为空");
        state.roster.学生 = arr.map(function(s, i){
          return {
            序号: s.序号 || (i + 1),
            学号: trim(s.学号),
            姓名: trim(s.姓名),
            专业: trim(s.专业),
            状态: STATUS.indexOf(s.状态) > -1 ? s.状态 : "正常",
            备注: trim(s.备注)
          };
        });
        state.roster.更新时间 = (data && data.更新时间) || new Date().toLocaleString("zh-CN");
        saveLocal();
        refreshRosterRows();
        if(!silent) toast("已从仓库载入 " + arr.length + " 人");
        return arr.length;
      })
      .catch(function(e){
        if(!silent) toast("读取仓库名单失败：" + e.message, "warn");
        throw e;
      });
  }

  /* ---------------- 上传到模拟仓库（GitHub Contents API） ---------------- */
  function toBase64(str){
    if(window.TextEncoder){
      var bytes = new TextEncoder().encode(str), bin = "";
      for(var i = 0; i < bytes.length; i += 0x8000){
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      return btoa(bin);
    }
    return btoa(unescape(encodeURIComponent(str)));
  }
  function ghHeaders(){
    return {"X-ClassFlow":"local","Content-Type":"application/json"};
  }
  function ghPath(){ return encodeURIComponent(REPO_FILE); }
  function getOnlineSha(){
    return fetch(GH_API + "/contents/" + ghPath() + "?ref=" + GH_BRANCH, {headers:ghHeaders()})
      .then(function(r){
        if(r.status === 200) return r.json().then(function(j){ return j.sha || null; });
        if(r.status === 404) return null;
        if(r.status === 401) throw new Error("令牌无效或已过期");
        if(r.status === 403) throw new Error("没有访问权限或请求过于频繁");
        throw new Error("HTTP " + r.status);
      });
  }
  function putOnline(text, sha){
    var payload = {message:"ClassFlow: 更新选课名单", content:toBase64(text), branch:GH_BRANCH};
    if(sha) payload.sha = sha;
    return fetch(GH_API + "/contents/" + ghPath(), {
      method:"PUT", headers:ghHeaders(), body:JSON.stringify(payload)
    }).then(function(r){
      return r.json().then(function(j){
        var failed = (typeof r.status === "number") ? (r.status >= 400) : !r.ok;
        if(failed) throw new Error(j.error || j.message || ("HTTP " + (r.status || "")));
        return j;
      });
    });
  }
  // 保留原版先读版本、再创建或更新的协议。考试版固定为本机模拟仓库。
  function openUploadModal(){
    if(!hasRoster()){openImport();return;}
    openModal('上传 · 本机模拟仓库',
      '<p>将当前 '+state.roster.学生.length+' 行虚构名单写入本机临时仓库，重启服务后清空。</p>'+
      '<p class="cf-sub">演示 Contents 的创建与更新，不连接 GitHub，无需输入令牌。请勿使用真实名单。</p><p id="cfUploadStatus" role="status"></p>',
      '<button class="cf-btn ghost" data-cf-modal="close">取消</button><button class="cf-btn" data-cf-modal="doUpload">上传到模拟仓库</button>');
    // 仅当服务明确配置私有测试仓库、使用教师会话时，显示独立的真实备份操作。
    const box=byId('cfUploadStatus');
    if(liveIdentity()?.role==='teacher'){
      fetch('/api/private-target').then(r=>r.json()).then(({repo})=>{
        if(!repo || !box.isConnected)return;
        const send=document.createElement('button');
        send.className='cf-btn ghost';
        send.textContent='另存到已配置的私有测试仓库 '+repo;
        send.onclick=async()=>{
          if(!confirm('这会真实更新 '+repo+' 的选课名单.json。确认仅含虚构数据并提交？'))return;
          send.disabled=true;
          try {
            const r=await fetch('/api/private-upload',{method:'POST',headers:{'Content-Type':'application/json','X-ClassFlow':'local'},
              body:JSON.stringify({repo,roster:JSON.parse(rosterJson())})});
            const j=await r.json();
            box.textContent=r.ok?'私有备份已提交 '+j.commit.slice(0,8):j.error;
          }catch(e){box.textContent='未确认提交结果，请检查远端状态。';}
          finally{send.disabled=false;}
        };
        box.after(send);
      }).catch(()=>{box.textContent='仅本地模拟可用';});
    }
  }
  async function performUpload(){
    const status=byId('cfUploadStatus'), btn=document.querySelector('[data-cf-modal="doUpload"]');
    btn.disabled=true;
    try {
      const text=rosterJson(), sha=await getOnlineSha();
      const r=await putOnline(text,sha);
      status.textContent='本机模拟仓库已'+(sha?'更新':'创建')+' · '+r.count+' 行';
    }catch(e){status.textContent='上传失败 · '+e.message;}
    finally{btn.disabled=false;}
  }

  /* ---------------- 悬浮条 ---------------- */
  function initDock(){
    if(byId("cfDock")) return;
    var dock = document.createElement("aside");
    dock.id = "cfDock";
    dock.className = "cf-dock";
    dock.setAttribute("aria-label", "ClassFlow 课堂工具");
    dock.innerHTML =
      '<div class="cf-tools" id="cfTools" hidden>' +
        '<button type="button" class="cf-tool" data-cf="roster"><span class="cf-ico">名</span><span>名单</span></button>' +
        '<button type="button" class="cf-tool" data-cf="live"><span class="cf-ico">互</span><span>互动</span></button>' +
        '<button type="button" class="cf-tool" data-cf="danmaku" aria-pressed="false"><span class="cf-ico">弹</span><span>弹幕</span></button>' +
        '<button type="button" class="cf-tool" data-cf="practice"><span class="cf-ico">练</span><span>练习</span></button>' +
        '<button type="button" class="cf-tool" data-cf="export" title="上传到本机模拟仓库"><span class="cf-ico">云</span><span>上传</span></button>' +
      '</div>' +
      '<button type="button" class="cf-toggle" id="cfToggle" aria-expanded="false" aria-controls="cfTools" aria-label="展开 ClassFlow 课堂工具">' +
        '<span class="cf-mark">CF</span><span class="cf-name">ClassFlow</span><span class="cf-arrow" aria-hidden="true">›</span>' +
      '</button>';
    document.body.appendChild(dock);

    byId("cfToggle").addEventListener("click", function(){
      var tools = byId("cfTools");
      var open = tools.hidden;
      tools.hidden = !open;
      dock.classList.toggle("open", open);
      this.setAttribute("aria-expanded", String(open));
      this.setAttribute("aria-label", (open ? "收起" : "展开") + " ClassFlow 课堂工具");
      if(open && !hasRoster() && isHomepage()){
        var prompted = false;
        try { prompted = sessionStorage.getItem(SESSION_KEY) === "1"; } catch(e){}
        if(!prompted){
          try { sessionStorage.setItem(SESSION_KEY, "1"); } catch(e){}
          openImport();
        }
      }
    });

    dock.addEventListener("click", function(e){
      var btn = e.target.closest ? e.target.closest(".cf-tool") : null;
      if(!btn) return;
      var action = btn.getAttribute("data-cf");
      if(action === "roster"){ hasRoster() ? openRoster() : openImport(); }
      else if(action === "live") openLiveEntry();
      else if(action === "danmaku") toggleDanmaku(btn);
      else if(action === "practice") openPractice();
      else if(action === "export") openUploadModal();
    });
  }

  /* ---------------- 弹窗 ---------------- */
  function ensureModal(){
    if(state.modal) return state.modal;
    var m = document.createElement("div");
    m.className = "cf-modal";
    m.id = "cfModal";
    m.hidden = true;
    m.setAttribute("role", "dialog");
    m.setAttribute("aria-modal", "true");
    m.setAttribute("aria-labelledby", "cfModalTitle");
    m.innerHTML =
      '<div class="cf-modal-card">' +
        '<header class="cf-modal-head"><h3 class="cf-modal-title" id="cfModalTitle"></h3>' +
        '<button type="button" class="cf-modal-close" data-cf-modal="close" aria-label="关闭弹窗">×</button></header>' +
        '<div class="cf-modal-body"></div><footer class="cf-modal-foot"></footer>' +
      '</div>';
    document.body.appendChild(m);
    state.modal = m;
    m.addEventListener("click", function(e){
      if(e.target === m) closeModal();
    });
    m.querySelector(".cf-modal-close").addEventListener("click", closeModal);
    document.addEventListener("keydown", function(e){
      if(!state.modal || state.modal.hidden) return;
      if(e.key === "Escape"){ closeModal(); return; }
      if(e.key !== "Tab") return;
      var f = state.modal.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]');
      if(!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
    });
    return m;
  }
  function wireFoot(){
    var foot = state.modal.querySelector(".cf-modal-foot");
    function handle(e){
      var b = e.target.closest ? e.target.closest("[data-cf-modal]") : null;
      if(!b) return;
      var a = b.getAttribute("data-cf-modal");
      if(a === "close") closeModal();
      else if(a === "liveEnter") enterLive();
      else if(a === "liveSwitch"){ stopLiveSync(); cloud().clearIdentity().then(()=>{closeModal();openLiveEntry();}).catch(e=>toast(e.message,"warn")); }
      else if(a === "archive"){cloud().archive().then(x=>toast('已在本地归档 '+x.total+' 条弹幕的汇总')).catch(e=>toast(e.message,'warn'));}
      else if(a === "livePublish"){
        var stem = byId("cfQStem"), opts = byId("cfQOpts"), ans = byId("cfQAnswer");
        if(!stem || !stem.value.trim()){ toast("请输入题干", "warn"); return; }
        var list = opts.value.split(/\r?\n/).map(function(x){ return x.trim(); }).filter(Boolean);
        if(list.length < 2){ toast("至少填写两个选项", "warn"); return; }
        cloud().publishQuestion({stem:stem.value, options:list, answer_index:ans.value}).then(function(){
          toast("题目已发布给学生端"); stem.value = ""; opts.value = ""; refreshTeacherList();
        }).catch(function(err){ toast(err.message, "warn"); });
      }
      else if(a === "liveSend") sendLive();
      else if(a === "liveBack") openLiveEntry();
      else if(a === "save") openUploadModal();
      else if(a === "doUpload") performUpload();
      else if(a === "localSave") saveToRepo();
      else if(a === "download"){ downloadJson(rosterJson()); toast("已下载 选课名单.json"); }
      else if(a === "roster") openRoster();
      else if(a === "import") openImport();
      else if(a === "reload") loadFromRepo(false).catch(function(){});
      else if(a === "rebind") saveToRepo(true);  /* 本地目录备用路径 */
      else if(a === "send"){
        var input = byId("cfDanmakuText");
        if(input && input.value.trim()){ shoot(input.value.trim()); input.value = ""; input.focus(); }
        else toast("请输入弹幕内容", "warn");
      }
      else if(a === "stop"){
        var dockBtn = document.querySelector('#cfDock [data-cf="danmaku"]');
        closeModal();
        toggleDanmaku(dockBtn);
      }
      else if(a === "clear"){
        if(confirm("确定清空本机名单吗？仓库中的 JSON 文件不会被删除。")){
          state.roster.学生 = [];
          state.roster.更新时间 = "";
          saveLocal();
          closeModal();
          toast("名单已清空");
        }
      }
    }
    foot.onclick = handle;
    var mb = state.modal.querySelector(".cf-modal-body");
    if(mb) mb.addEventListener("click", handle);
  }
  function openModal(title, bodyHtml, footHtml){
    var m = ensureModal();
    state.lastFocus = document.activeElement;
    m.querySelector(".cf-modal-title").textContent = title;
    var oldBody = m.querySelector(".cf-modal-body");
    var freshBody = oldBody.cloneNode(false);
    oldBody.parentNode.replaceChild(freshBody, oldBody);
    freshBody.innerHTML = bodyHtml;
    m.querySelector(".cf-modal-foot").innerHTML = footHtml || "";
    m.hidden = false;
    document.body.classList.add("cf-lock");
    wireFoot();
    var f = m.querySelector(".cf-modal-body button, .cf-modal-body input, .cf-modal-body textarea, .cf-modal-body select");
    if(f) f.focus();
    return m;
  }
  function closeModal(){
    if(!state.modal || state.modal.hidden) return;
    state.modal.hidden = true;
    state.modal.querySelector('.cf-modal-body').innerHTML='';

    document.body.classList.remove("cf-lock");
    if(state.lastFocus && typeof state.lastFocus.focus === "function") state.lastFocus.focus();
    state.lastFocus = null;
  }

  /* ---------------- 导入名单 ---------------- */
  function openImport(){
    var body =
      '<div id="cfSource"><button class="cf-btn ghost" id="cfSample">填入四行示例</button><p class="cf-sub">支持 Excel 复制粘贴（制表符分隔）、<b>.xls / .xlsx</b> 工作簿、CSV / TSV / TXT / JSON 文件；首行可以是表头。导入后生成 <code>选课名单.json</code>。</p>' +
      '<label class="cf-field"><span>粘贴名单</span><textarea id="cfInput" rows="8" spellcheck="false" placeholder="序号,学号,姓名,专业&#10;1,2503408001,张三,信息资源管理&#10;2,2503408002,李四,图书馆学"></textarea></label>' +
      '<label class="cf-field"><span>或选择文件（.xls / .xlsx / .csv / .tsv / .txt / .json）</span><input type="file" id="cfFile" accept=".xls,.xlsx,.csv,.tsv,.txt,.json,text/csv,application/json,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>' +
      '<p class="cf-sub" id="cfRepoState"></p>' +
      '</div><div id="cfPreview" class="cf-preview" hidden></div>';
    var foot =
      '<label class="cf-check"><input type="radio" name="cfMode" value="replace" checked> 替换现有名单</label>' +
      '<label class="cf-check"><input type="radio" name="cfMode" value="append"' + (hasRoster() ? "" : " disabled") + '> 追加到现有名单</label>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="close">取消</button>' +
      '<button class="cf-btn ghost" id="cfEdit" hidden>返回修改</button><button class="cf-btn" id="cfConfirm" hidden>确认导入</button>'+
      '<button type="button" class="cf-btn" id="cfParse" >解析并预览</button>';
    var m = openModal("导入选课名单", body, foot);
    updateRepoState();

    byId('cfSample').onclick=()=>{byId('cfInput').value='姓名,学号,专业\n甲,00000001,信息资源管理\n乙,00000001,信息资源管理\n丙,abc,图书馆学\n丁,00000002,';};
    byId('cfEdit').onclick=()=>{
      byId('cfSource').hidden=false;byId('cfParse').hidden=false;
      byId('cfConfirm').hidden=true;byId('cfEdit').hidden=true;byId('cfPreview').hidden=true;
    };
    byId("cfFile").addEventListener("change", function(e){
      var file = e.target.files && e.target.files[0];
      if(!file) return;
      var name = file.name.toLowerCase();
      var reader = new FileReader();
      if(/\.(xls|xlsx)$/.test(name)){
        reader.onload = function(){
          loadXlsxLib().then(function(XLSX){
            var wb = XLSX.read(new Uint8Array(reader.result), {type:"array"});
            var sheet = wb.SheetNames[0];
            if(!sheet) throw new Error("工作簿中没有工作表");
            const ws=wb.Sheets[sheet];
            if(!ws['!ref'])throw Error('空工作表');
            const offset=XLSX.utils.decode_range(ws['!ref']).s.r;
            var csv = '\n'.repeat(offset)+XLSX.utils.sheet_to_csv(ws, {blankrows:true});
            byId("cfInput").value = csv;
            toast("已读取工作表“" + sheet + "”，请点击“解析并预览”");
          }).catch(function(err){
            toast("Excel 读取失败：" + err.message + "；可另存为 CSV 后导入", "warn");
          });
        };
        reader.onerror = function(){ toast("文件读取失败", "warn"); };
        reader.readAsArrayBuffer(file);
        return;
      }
      reader.onload = function(){ byId("cfInput").value = String(reader.result || ""); toast("文件已读入，请点击“解析并预览”"); };
      reader.onerror = function(){ toast("文件读取失败", "warn"); };
      reader.readAsText(file, "UTF-8");
    });
    byId("cfParse").addEventListener("click", function(){
      var text = byId("cfInput").value;
      if(!text.trim()){ toast("请先粘贴名单或选择文件", "warn"); return; }
      var parsed;
      try { parsed = parseRosterText(text); }
      catch(err){ toast(err.message, "warn"); return; }
      if(!parsed.rows.length){ toast("没有读到数据行", "warn"); return; }
      renderPreview(parsed);
    });
  }
  // 预览和确认只用这一个判定函数。警告不等于跳过。
  // 分两遍处理。先收集每个学号的所有来源行，再决定保留对象，保持源文件行序。
  function validateRoster(parsed,mapping,mode,existing,picks=new Map(),strict=false){
    if(mapping.学号===undefined)throw Error('请指定学号列');
    const groups=new Map(), prior=new Map(), accepted=[], skipped=[];
    if(mode==='append')existing.forEach((s,i)=>prior.set(trim(s.学号),'原名单第 '+(i+1)+' 行'));
    const counts={重复:0,非法:0,专业缺失:0,其他错误:0};
    const rows=parsed.rows.map((r,i)=>{
      const get=k=>trim(r[mapping[k]]),sid=get('学号'),major=get('专业');
      const pos=parsed.json?'第 '+parsed.lines[i]+' 条':'第 '+parsed.lines[i]+' 行';
      const item={pos,sid,sourceIndex:i,related:[],name:get('姓名')||'（未填）',major:major||'未填写',notes:[],skip:false};
      const status=get('状态');
      // 3.7 以姓名和学号登录，不能让无效姓名占据重复组的保留位。
      if(strict && (item.name==='（未填）'||Array.from(item.name).length>30||Array.from(item.major).length>100)){
        item.skip=true;item.notes.push('姓名须为 1–30 字，专业不超过 100 字');
      }
      // 异常字段不能抢占同组有效行的保留位置，也不能静默丢弃多出来的列。
      if(parsed.sourceWidth && r.slice(parsed.sourceWidth).some(v=>trim(v))){
        item.notes.push('超出表头列数，请检查原表中的分隔符后重新导入');item.skip=true;
      }
      if(status&&!STATUS.includes(status)){
        item.notes.push('考勤状态无法识别，请更正');item.skip=true;
      }
      if(!/^[0-9]{8,12}$/.test(sid)){
        item.skip=true;item.notes.push(sid?'学号应为 8–12 位数字':'学号为空，须补齐 8–12 位数字');counts.非法++;
      }else{
        if(item.skip){counts.其他错误++;item.blocked=true;}
        if(!groups.has(sid))groups.set(sid,[]);
        groups.get(sid).push(item);
      }
      if(!major||major==='未填写'){item.notes.push('专业待补录');counts.专业缺失++;}
      if(!get('姓名'))item.notes.push('姓名待核对');
      return item;
    });
    for(const [sid,group] of groups){
      const old=prior.get(sid);
      if(!old&&group.length===1)continue;
      const eligible=group.filter(x=>!x.blocked);
      const keep=old?null:eligible.find(x=>x.sourceIndex===picks.get(sid))||eligible[0];
      for(const x of group){
        x.duplicate=true;x.existing=!!old;x.skip=keep!==x;
        if(x.skip){
          if(!x.blocked)counts.重复++;
          x.related=old||keep?[old||keep.pos]:[];
          x.notes.push(x.related.length?'重复，保留'+x.related[0]:'重复，本组无可保留行');
        }else{
          x.related=group.filter(y=>y!==x).map(y=>y.pos);
          x.notes.push('与'+x.related.join('、')+'重复');
        }
      }
    }
    rows.forEach(x=>{
      const get=k=>trim(parsed.rows[x.sourceIndex][mapping[k]]);
      if(x.skip)skipped.push(x);
      else accepted.push({学号:x.sid,姓名:x.name,专业:x.major,
        状态:STATUS.includes(get('状态'))?get('状态'):'正常',备注:get('备注')});
    });
    return {rows,accepted,skipped,counts,issues:rows.filter(x=>x.notes.length)};
  }
  function renderPreview(parsed){
    const box=byId('cfPreview'), original=byId('cfInput').value, guess=guessMapping(parsed);
    const keys=['序号','学号','姓名','专业','状态','备注'];
    const selects=parsed.header.map((h,i)=>'<label>'+esc(h)+'<select data-col="'+i+'"><option value="">不使用</option>'+
      keys.map(k=>'<option value="'+k+'"'+(guess[k]===i?' selected':'')+'>'+k+'</option>').join('')+'</select></label>');
    box.innerHTML='<div class="maps">'+selects.join('')+'</div>'+
      '<div id="cfSummary" role="status"></div><label class="cf-check"><input type="checkbox" id="onlyIssue">只看异常行</label>'+
      '<div id="cfReview" class="cf-table-scroll"></div>';
    box.hidden=false;
    const modal=state.modal, confirm=byId('cfConfirm');
    byId('cfEdit').hidden=false;confirm.hidden=false;byId('cfParse').hidden=true;
    byId('cfSource').hidden=true;
    function read(){
      if(original!==byId('cfInput').value)throw Error('原始数据已经改变，请返回修改并重新预览');
      const map={};
      box.querySelectorAll('select[data-col]').forEach(s=>{
        if(!s.value)return;
        if(map[s.value]!==undefined)throw Error('请勿重复指定“'+s.value+'”列');
        map[s.value]=Number(s.dataset.col);
      });
      const mode=modal.querySelector('input[name="cfMode"]:checked').value;
      const version=JSON.stringify([mode,map,state.roster.学生]);
      return {mode,version,...validateRoster(parsed,map,mode,state.roster.学生)};
    }
    let displayed;
    function draw(){
      const summary=byId('cfSummary'), review=byId('cfReview');
      confirm.disabled=true;
      try{
        displayed=read();
        const r=displayed;
        summary.textContent='共 '+r.rows.length+' 行 · 可导入 '+r.accepted.length+' 行 · 跳过 '+r.skipped.length+
          ' 行　｜　重复 '+r.counts.重复+' · 非法 '+r.counts.非法+' · 专业缺失 '+r.counts.专业缺失+' · 其他错误 '+r.counts.其他错误;
        const rows=byId('onlyIssue').checked?r.issues:r.rows;
        review.innerHTML='<table class="cf-table review"><thead><tr><th>源位置</th><th>姓名</th><th>学号</th><th>专业</th><th>核对结果</th></tr></thead><tbody>'+
          rows.map(x=>'<tr class="'+(x.duplicate?'duplicate':x.skip?'invalid':'')+'"><td>'+x.pos+'</td><td>'+esc(x.name)+'</td><td>'+
            esc(x.sid||'空白')+'</td><td>'+esc(x.major)+'</td><td><strong class="'+(x.skip?'warning':'keep')+'">'+
            (x.skip?'跳过':'保留')+'</strong> '+esc(x.notes.join(' · '))+'</td></tr>').join('')+'</tbody></table>'+
          (!rows.length?'<p>没有异常行</p>':'');
        confirm.disabled=!r.accepted.length;
        confirm.textContent=confirm.disabled?'没有可导入的记录':'确认导入 '+r.accepted.length+' 行';
      }catch(e){summary.textContent=e.message;review.innerHTML='';}
    }
    box.onchange=draw;
    modal.querySelectorAll('[name=cfMode]').forEach(el=>el.onchange=draw);
    confirm.onclick=()=>{
      try{
        const r=read();
        if(r.version!==displayed.version){draw();toast('名单或映射变化，请重新核对','warn');return;}
        confirmImport(r);
      }catch(e){toast(e.message,'warn');}
    };
    draw();
  }
  function confirmImport(r){
    if(!r.accepted.length || r.accepted.length+r.skipped.length!==r.rows.length)return;
    if(typeof window.confirm==='function' && (r.skipped.length || (r.mode==='replace'&&hasRoster())) &&
       !window.confirm('写入 '+r.accepted.length+' 行，跳过 '+r.skipped.length+' 行。'+(r.mode==='replace'?'替换将覆盖原名单。':'')+'已核对异常行并继续？'))return;
    const current=loadLocal();
    if(JSON.stringify(current?current.学生:[])!==JSON.stringify(state.roster.学生)){
      toast('其他窗口修改了名单，请刷新后重试','warn');return;
    }
    const old=state.roster;
    const base=r.mode==='append'?old.学生:[];
    state.roster={...old,更新时间:new Date().toLocaleString('zh-CN'),
      学生:base.concat(r.accepted).map((s,i)=>({...s,序号:i+1}))};
    if(!saveLocal()){state.roster=old;return;}
    const json=rosterJson();
    downloadJson(json);
    showImportSuccess(r.accepted.length,json,r.skipped.length);
  }

  function showImportSuccess(added, json, skipped){
    var m = state.modal;
    var oldBody=m.querySelector('.cf-modal-body');
    oldBody.replaceWith(oldBody.cloneNode(false));
    m.querySelector(".cf-modal-title").textContent = "导入完成";
    m.querySelector(".cf-modal-body").innerHTML =
      '<div class="cf-ok"><b>✓ 成功 ' + added + " 行 / 跳过 " + skipped + " 行</b>" +
      "<p>已生成 <code>选课名单.json</code> 并请求下载。如浏览器拦截，可点击“重新下载 JSON”。</p>" +
      '<p class="cf-sub">名单只用于虚构演示，请勿提交到公共仓库。</p></div>' +

      '<pre class="cf-json-preview">' + esc(json.slice(0, 1200)) + (json.length > 1200 ? "\n…" : "") + "</pre>";
    m.querySelector(".cf-modal-foot").innerHTML =
      '<button type="button" class="cf-btn" data-cf-modal="save">上传到模拟仓库</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="localSave">写入本地目录</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="download">重新下载 JSON</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="roster">查看全班名单</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="close">关闭</button>';
    wireFoot();
  }

  /* ---------------- 全班名单与考勤状态 ---------------- */
  function statsHtml(){
    var c = {全部:state.roster.学生.length};
    STATUS.forEach(function(s){ c[s] = 0; });
    state.roster.学生.forEach(function(s){
      var k = STATUS.indexOf(s.状态) > -1 ? s.状态 : "正常";
      c[k]++;
    });
    var keys = ["全部"].concat(STATUS);
    return '<div class="cf-stats">' + keys.map(function(k){
      return '<span class="cf-stat">' + k + " <b>" + c[k] + "</b></span>";
    }).join("") + "</div>";
  }
  function rowsHtml(){
    var kw = state.rosterView.keyword.toLowerCase();
    var filter = state.rosterView.filter;
    var rows = [];
    state.roster.学生.forEach(function(s, i){
      if(filter !== "全部" && (STATUS.indexOf(s.状态) > -1 ? s.状态 : "正常") !== filter) return;
      var hay = [s.序号, s.学号, s.姓名, s.专业, s.备注].join(" ").toLowerCase();
      if(kw && hay.indexOf(kw) < 0) return;
      rows.push({i:i, s:s});
    });
    if(!rows.length) return '<tr><td colspan="6" class="cf-empty">没有符合条件的学生</td></tr>';
    return rows.map(function(r){
      var s = r.s, st = STATUS.indexOf(s.状态) > -1 ? s.状态 : "正常";
      return "<tr>" +
        "<td>" + esc(s.序号) + "</td>" +
        "<td>" + esc(s.学号) + "</td>" +
        "<td><b>" + esc(s.姓名) + "</b></td>" +
        "<td>" + esc(s.专业) + "</td>" +
        '<td><select class="cf-status cf-s-' + STATUS_CODE[st] + '" data-status="' + r.i + '" aria-label="' + esc(s.姓名) + '的考勤状态">' +
          STATUS.map(function(k){ return '<option value="' + k + '"' + (k === st ? " selected" : "") + ">" + k + "</option>"; }).join("") +
        "</select></td>" +
        '<td><input class="cf-remark" data-remark="' + r.i + '" value="' + esc(s.备注) + '" placeholder="备注" aria-label="' + esc(s.姓名) + '的备注"></td>' +
      "</tr>";
    }).join("");
  }
  function refreshRosterRows(){
    var m = state.modal;
    if(!m || m.hidden) return;
    var body = m.querySelector(".cf-modal-body");
    var tbody = byId("cfRosterRows");
    if(!body || !tbody) return;
    tbody.innerHTML = rowsHtml();
    var stats = byId("cfStats");
    if(stats) stats.innerHTML = statsHtml();
    Array.prototype.forEach.call(body.querySelectorAll(".cf-chip"), function(chip){
      chip.classList.toggle("on", chip.getAttribute("data-filter") === state.rosterView.filter);
    });
  }
  function openRoster(){
    state.rosterView = {filter:"全部", keyword:""};
    var body =
      '<div id="cfStats">' + statsHtml() + "</div>" +
      '<div class="cf-toolbar"><input id="cfSearch" class="cf-search" type="search" placeholder="搜索学号 / 姓名 / 专业" aria-label="搜索名单">' +
      '<div class="cf-chips">' + ["全部"].concat(STATUS).map(function(k){
        return '<button type="button" class="cf-chip' + (k === "全部" ? " on" : "") + '" data-filter="' + k + '">' + k + "</button>";
      }).join("") + "</div></div>" +
      '<div class="cf-table-scroll"><table class="cf-table"><thead><tr>' +
        "<th>序号</th><th>学号</th><th>姓名</th><th>专业</th><th>状态</th><th>备注</th>" +
      "</tr></thead><tbody id=\"cfRosterRows\">" + rowsHtml() + "</tbody></table></div>" +
      '<p class="cf-sub" id="cfRepoState"></p>' +
      '<p class="cf-sub">状态与备注保存在本机浏览器；模拟仓库与本机浏览器绑定。更新时间：' + esc(state.roster.更新时间 || "—") + "</p>";
    var foot =
      '<button type="button" class="cf-btn" data-cf-modal="save">上传到模拟仓库</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="localSave">写入本地目录</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="download">下载 JSON</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="rebind">换本地目录</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="reload">从仓库载入</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="import">重新导入</button>' +
      '<button type="button" class="cf-btn danger" data-cf-modal="clear">清空名单</button>';
    var m = openModal("全班名单 · 考勤标记", body, foot);
    updateRepoState();
    var mb = m.querySelector(".cf-modal-body");
    mb.addEventListener("input", function(e){
      if(e.target.id === "cfSearch"){
        state.rosterView.keyword = e.target.value.trim();
        refreshRosterRows();
      }
      if(e.target.matches && e.target.matches("[data-remark]")){
        var i = parseInt(e.target.getAttribute("data-remark"), 10);
        if(state.roster.学生[i]){
          state.roster.学生[i].备注 = e.target.value;
          state.roster.更新时间 = new Date().toLocaleString("zh-CN");
          saveLocal();
        }
      }
    });
    mb.addEventListener("change", function(e){
      if(!e.target.matches || !e.target.matches("[data-status]")) return;
      var i = parseInt(e.target.getAttribute("data-status"), 10);
      var s = state.roster.学生[i];
      if(!s) return;
      s.状态 = e.target.value;
      s.备注 = s.备注 || "";
      state.roster.更新时间 = new Date().toLocaleString("zh-CN");
      saveLocal();
      e.target.className = "cf-status cf-s-" + (STATUS_CODE[s.状态] || "other");
      refreshRosterRows();
      toast(s.姓名 + " 已标记为“" + s.状态 + "”");
    });
    mb.addEventListener("click", function(e){
      var chip = e.target.closest ? e.target.closest("[data-filter]") : null;
      if(!chip) return;
      state.rosterView.filter = chip.getAttribute("data-filter");
      refreshRosterRows();
    });
  }

  /* ---------------- 云端师生互动 ---------------- */
  function hasCloud(){ return !!cloud(); }
  function liveIdentity(){ return hasCloud() ? cloud().getIdentity() : null; }

  function openLiveEntry(){
    if(!hasCloud()){ toast("互动模块未加载", "warn"); return; }
    var id = liveIdentity();
    if(id){ openLivePanel(); return; }
    var body =
      '<p class="cf-sub">输入课堂号与昵称即可进入；同一课堂号内学生弹幕与答题实时汇聚到教师端（约 2 秒同步）。</p>' +
      '<label class="cf-field"><span>身份</span><select id="cfLiveRole">' +
        '<option value="student">学生（发弹幕 / 答题）</option>' +
        '<option value="teacher">教师（发布题目 / 管理弹幕）</option>' +
      '</select></label>' +
      '<label class="cf-field"><span>课堂号</span><input id="cfLiveRoom" type="text" maxlength="24" value="' + esc(cloud().config.defaultRoom) + '" placeholder="ISAD"></label>' +
      '<label class="cf-field"><span>昵称 / 姓名</span><input id="cfLiveName" type="text" maxlength="40" placeholder="例如：张三"></label>' +
      '<div id="cfTeacherGate" hidden><label class="cf-field"><span>教师登录码</span><input id="cfTeacherCode" type="password" autocomplete="off" placeholder="打开 local-only / 教师登录码.txt"></label>' +
      '<p class="cf-sub">请打开运行目录下 local-only 中的教师登录码.txt。登录码每 2 分钟更新，用后失效。</p></div>';
    var foot =
      '<button type="button" class="cf-btn ghost" data-cf-modal="close">取消</button>' +
      '<button type="button" class="cf-btn" data-cf-modal="liveEnter">进入课堂</button>';
    openModal("进入课堂互动", body, foot);
    var role = byId("cfLiveRole");
    role.addEventListener("change", function(){ byId("cfTeacherGate").hidden = role.value !== "teacher"; });
  }
  async function enterLive(){
    const role=byId('cfLiveRole').value, room=trim(byId('cfLiveRoom').value), nick=trim(byId('cfLiveName').value);
    const button=document.querySelector('[data-cf-modal="liveEnter"]');
    button.disabled=true;
    try {
      const id=await cloud().login(role,room,nick,byId('cfTeacherCode').value);
      byId('cfTeacherCode').value='';
      openLivePanel();startLiveSync();
    }catch(err){toast(err.message,'warn');}
    finally{button.disabled=false;}
  }
  function stopLiveSync(){
    if(state.live.dmStop){ state.live.dmStop(); state.live.dmStop = null; }
    if(state.live.qStop){ state.live.qStop(); state.live.qStop = null; }
  }
  function startLiveSync(){
    stopLiveSync();
    var id = liveIdentity();
    if(!id || !hasCloud()) return;
    state.live.lastDm = 0;
    state.live.lastQ = 0;
    state.live.dmStop = cloud().poll(function(){
      return cloud().fetchDanmaku(state.live.lastDm).then(function(rows){
        if(id!==liveIdentity() || !rows.length) return;
        rows.forEach(function(r){
          state.live.lastDm = Math.max(state.live.lastDm, r.id);
          // 经典入口只更新管理列表，不把本课弹幕投到其他页面。
        });
        if(id.role === "teacher") refreshTeacherList();
      });
    });
    state.live.qStop = cloud().poll(function(){
      return cloud().fetchQuestions(state.live.lastQ).then(function(rows){
        if(id!==liveIdentity() || !rows.length) return;
        rows.forEach(function(r){ state.live.lastQ = Math.max(state.live.lastQ, r.id); });
        if(id.role === "student") showIncomingQuestion(rows[rows.length - 1]);
        else refreshTeacherList();
      });
    });
  }
  function refreshTeacherList(){
    var m = state.modal;
    if(!m || m.hidden) return;
    var box = byId("cfLiveDmList");
    if(box){
      cloud().fetchDanmaku(0, 100).then(function(rows){
        box.innerHTML = rows.length ? rows.slice().reverse().map(function(r){
          return '<div class="cf-dm-row"><span class="cf-dm-nick">' + esc(r.nickname) + "</span>" +
            '<span class="cf-dm-text">' + esc(r.content) + "</span>" +
            (r.visible !== false ? '<button type="button" class="cf-dm-hide" data-hide="' + r.id + '">隐藏</button>' : '<span class="cf-dm-hidden">已隐藏</span>') +
            "</div>";
        }).join("") : '<div class="cf-empty">暂无弹幕</div>';
      }).catch(function(){});
    }
    var qbox = byId("cfLiveQuestionList");
    if(qbox){
      cloud().fetchQuestions(0).then(function(rows){
        qbox.innerHTML = rows.length ? rows.slice().reverse().map(function(r){
          var opts = parseOptions(r.options);
          return '<div class="cf-q-row"><b>#' + r.id + " " + esc(r.stem) + "</b>" +
            '<span class="cf-sub">' + opts.map(function(o, i){ return "ABCD"[i] + ". " + esc(o); }).join(" · ") + "</span>" +
            '<button type="button" class="cf-btn ghost" data-stats="' + r.id + '">答题统计</button>' +
            '<button type="button" class="cf-btn ghost" data-withdraw="' + r.id + '">撤回</button></div>';
        }).join("") : '<div class="cf-empty">暂无已发布题目</div>';
      }).catch(function(){});
    }
  }
  function parseOptions(raw){
    if(Array.isArray(raw)) return raw;
    try { var a = JSON.parse(raw || "[]"); return Array.isArray(a) ? a : []; } catch(e){ return []; }
  }
  function openLivePanel(){
    var id = liveIdentity();
    if(!id) return openLiveEntry();
    if(id.role === "teacher") openTeacherPanel(id);
    else openStudentPanel(id);
  }
  function openTeacherPanel(id){
    var body =
      '<div class="cf-live-head"><span class="cf-badge teacher">教师端</span> 课堂 ' + esc(id.room || cloud().config.defaultRoom) + ' · ' + esc(id.nickname) +
      ' <button type="button" class="cf-btn ghost" data-cf-modal="liveSwitch">切换身份</button></div>' +
      '<h4 class="cf-h4">发布随堂题</h4>' +
      '<label class="cf-field"><span>题干</span><textarea id="cfQStem" rows="2" maxlength="500" placeholder="例如：需求分析阶段的核心产出是什么？"></textarea></label>' +
      '<label class="cf-field"><span>选项（每行一个，A/B/C/D）</span><textarea id="cfQOpts" rows="4" placeholder="需求规格说明书&#10;项目计划&#10;测试报告&#10;用户手册"></textarea></label>' +
      '<label class="cf-field"><span>正确答案</span><select id="cfQAnswer"><option value="0">A</option><option value="1">B</option><option value="2">C</option><option value="3">D</option></select></label>' +
      '<button type="button" class="cf-btn" data-cf-modal="livePublish">发布题目</button>' +
      '<h4 class="cf-h4">弹幕管理</h4><div id="cfLiveDmList" class="cf-live-list"><div class="cf-empty">加载中…</div></div>' +
      '<h4 class="cf-h4">已发布题目</h4><div id="cfLiveQuestionList" class="cf-live-list"><div class="cf-empty">加载中…</div></div>';
    var foot = '<button type="button" class="cf-btn ghost" data-cf-modal="close">关闭</button>';
    body+='<button class="cf-btn ghost" data-cf-modal="archive">本地归档弹幕计数</button>';
    openModal("课堂互动 · 教师端", body, foot);
    refreshTeacherList();
    var mb = state.modal.querySelector(".cf-modal-body");
    mb.addEventListener("click", function(e){
      var t = e.target;
      if(t.matches && t.matches("[data-hide]")){
        cloud().hideDanmaku(t.getAttribute("data-hide")).then(function(){ toast("已隐藏该弹幕"); refreshTeacherList(); }).catch(function(err){ toast(err.message, "warn"); });
      }
      if(t.matches && t.matches("[data-withdraw]")){
        cloud().withdrawQuestion(t.getAttribute("data-withdraw")).then(function(){ toast("题目已撤回"); refreshTeacherList(); }).catch(function(err){ toast(err.message, "warn"); });
      }
      if(t.matches && t.matches("[data-stats]")) showStats(t.getAttribute("data-stats"));
    });
  }
  // 下载使用本次快照编号，新增答卷只有主动刷新后才改变面板。
  async function showStats(qid){
    const id=liveIdentity();
    if(!id || id.role!=='teacher'){openLiveEntry();return;}
    openModal('答题统计','<p id="statsPending">正在核对作答…</p>','<button class="cf-btn ghost" data-cf-modal="close">取消</button>');
    const pending=byId('statsPending');
    try{
      const result=await cloud().getStats(id.room,qid);
      if(!pending.isConnected || state.modal.hidden)return;
      const r=result.summary, title='Q'+String(qid).padStart(2,'0');
      const head='<p class="eyebrow">'+title+'　/　单选题　 · 　'+esc(result.asOf)+'</p><h3>'+esc(result.stem)+'</h3>';
      const metrics='<div class="metrics"><div>有效作答<b>'+r.total+' '+r.unit+'</b></div><div>正确率<b>'+
        esc(r.correctRate)+'</b></div><div>统计状态<b>'+esc(r.status)+'</b></div></div>';
      const rows=r.options.map(o=>'<div class="option-result"><div><b>'+o.label+'</b> '+esc(o.text)+
        (o.isCorrect?' <strong class="keep">正确选项</strong>':'')+'</div><progress max="'+r.total+'" value="'+o.count+'"></progress>'+
        '<span>'+o.count+' '+r.unit+' · '+o.ratio+'</span></div>').join('');
      const details='<p class="cf-sub">'+(r.unit==='人'?'每人仅计最后一次有效选择':'无稳定参与者编号，按有效答卷份数统计')+
        '。已排除 '+r.excluded+' 条。</p><details><summary>查看排除原因</summary>'+
        Object.entries(r.reasons).map(([k,n])=>esc(k)+' '+n+' 条').join('　')+'</details>';
      const empty='<div class="cf-empty"><h3>'+r.status+'</h3><p>正确率暂不可计算，已排除 '+r.excluded+' 条。收到有效答案后请刷新。</p></div>';
      openModal('答题统计 · '+esc(id.room),head+(r.total?metrics+rows+details:empty)+'<p id="csvState" role="status"></p>',
        '<button class="cf-btn ghost" data-cf-modal="liveBack">教师面板</button>'+
        '<button class="cf-btn ghost" id="statsRefresh">刷新统计</button>'+
        '<button class="cf-btn" id="csvExport" '+(result.snapshotId?'':'disabled')+'>导出本次汇总 CSV</button>');
      byId('statsRefresh').onclick=()=>showStats(qid);
      const button=byId('csvExport'), info=byId('csvState');
      button.onclick=async()=>{
        button.disabled=true;
        try{
          const file=await cloud().exportStats(result.snapshotId);
          if(!button.isConnected || state.modal.hidden)return;
          const url=URL.createObjectURL(file), a=document.createElement('a');
          a.href=url;a.download='stats.csv';document.body.appendChild(a);a.click();a.remove();
          setTimeout(()=>URL.revokeObjectURL(url),3000);
          info.textContent='已请求下载 stats.csv，请核对文件与当前汇总时间。';
        }catch(e){info.textContent=e.message;}
        finally{button.disabled=false;}
      };
    }catch(e){
      if(pending.isConnected && !state.modal.hidden){
        openModal('获取统计失败','<p>'+esc(e.message)+'</p>',
          '<button class="cf-btn ghost" data-cf-modal="close">关闭</button><button class="cf-btn" id="statsRetry">重试</button>');
        byId('statsRetry').onclick=()=>showStats(qid);
      }
    }
  }

  function openStudentPanel(id){
    var body =
      '<div class="cf-live-head"><span class="cf-badge">学生端</span> 课堂 ' + esc(id.room || cloud().config.defaultRoom) + ' · ' + esc(id.nickname) +
      ' <button type="button" class="cf-btn ghost" data-cf-modal="liveSwitch">切换身份</button></div>' +
      '<label class="cf-field"><span>发送弹幕到教师端</span><input id="cfLiveDmText" type="text" maxlength="200" placeholder="教师开放后直接上屏，回车发送"></label>' +
      '<button type="button" class="cf-btn" data-cf-modal="liveSend">发送弹幕</button>' +
      '<h4 class="cf-h4">当前题目</h4><div id="cfLiveQuestion" class="cf-q-card"><div class="cf-empty">等待教师发布题目…</div></div>' +
      '<p class="cf-sub">弹幕只在新版授课和投屏页飘过。教师可撤下。题目约每 2 秒同步。</p>';
    openModal("课堂互动 · 学生端", body, '<button type="button" class="cf-btn ghost" data-cf-modal="close">关闭</button>');
    state.live.currentQ=0;
    cloud().fetchQuestions(0).then(qs=>{if(qs.length)showIncomingQuestion(qs[qs.length-1]);}).catch(e=>toast(e.message,'warn'));
    var f = byId("cfLiveDmText");
    f.addEventListener("keydown", function(e){ if(e.key === "Enter"){ e.preventDefault(); sendLive(); } });
  }
  function sendLive(){
    state.live.currentQ=0;
    cloud().fetchQuestions(0).then(qs=>{if(qs.length)showIncomingQuestion(qs[qs.length-1]);}).catch(e=>toast(e.message,'warn'));
    var f = byId("cfLiveDmText");
    if(!f || !f.value.trim()){ toast("请输入弹幕内容", "warn"); return; }
    var text = f.value.trim();
    cloud().sendDanmaku(text).then(function(){ f.value = ""; toast("已发送至教师课件与投屏"); f.focus(); }).catch(function(err){ toast(err.message, "warn"); });
  }
  function showIncomingQuestion(q){
    if(q.seats){toast('本题使用模拟席位，请从新版学生课堂进入作答。');return;}
    var box = byId("cfLiveQuestion");
    if(!box) return;
    if(state.live.currentQ > q.id && box.querySelector("[data-answer]"))return;
    if(state.live.currentQ === q.id && box.querySelector("[data-answer]")) return;
    state.live.currentQ = q.id;
    var opts = parseOptions(q.options);
    box.innerHTML = '<div class="cf-q-stem">#' + q.id + " " + esc(q.stem) + "</div>" +
      opts.map(function(o, i){
        return '<button type="button" class="cf-q-opt" data-answer="' + q.id + ":" + i + '">' + "ABCD"[i] + ". " + esc(o) + "</button>";
      }).join("");
    var mb = state.modal && state.modal.querySelector(".cf-modal-body");
    if(!mb) return;
    mb.onclick = function(e){
      var b = e.target.closest ? e.target.closest("[data-answer]") : null;
      if(!b) return;
      var parts = b.getAttribute("data-answer").split(":");
      cloud().submitAnswer(parts[0], parts[1]).then(function(){
        toast("已提交答案 " + "ABCD"[parseInt(parts[1], 10)]);
        Array.prototype.forEach.call(box.querySelectorAll(".cf-q-opt"), function(x){ x.classList.remove("picked"); });
        b.classList.add("picked");
      }).catch(function(err){ toast(err.message, "warn"); });
    };
  }

  /* ---------------- 弹幕 ---------------- */
  function shoot(text){
    var layer = byId("cfDanmaku");
    if(!layer || layer.hidden || !text) return;
    var item = document.createElement("span");
    item.className = "cf-danmaku-item";
    item.textContent = text;
    item.style.top = (6 + Math.random() * 76) + "%";
    item.style.animationDuration = (10 + Math.random() * 5) + "s";
    layer.appendChild(item);
    item.addEventListener("animationend", function(){ item.remove(); });
  }
  function toggleDanmaku(btn){
    state.danmakuOn = !state.danmakuOn;
    var layer = byId("cfDanmaku");
    if(!layer){
      layer = document.createElement("div");
      layer.id = "cfDanmaku";
      layer.className = "cf-danmaku";
      layer.hidden = true;
      layer.setAttribute("aria-hidden", "true");
      document.body.appendChild(layer);
    }
    layer.hidden = !state.danmakuOn;
    if(btn){
      btn.classList.toggle("on", state.danmakuOn);
      btn.setAttribute("aria-pressed", String(state.danmakuOn));
    }
    if(state.danmakuOn){
      shoot("ClassFlow 弹幕已开启");
      state.danmakuTimer = setInterval(function(){
        shoot(SEEDS[Math.floor(Math.random() * SEEDS.length)]);
      }, 2800);
      openDanmakuInput();
    }else{
      clearInterval(state.danmakuTimer);
      state.danmakuTimer = null;
      layer.innerHTML = "";
      toast("弹幕已关闭");
    }
  }
  function openDanmakuInput(){
    var body =
      '<p class="cf-sub">弹幕仅在本机显示，不上传、不共享。输入内容后点击发送。</p>' +
      '<label class="cf-field"><span>弹幕内容</span><input id="cfDanmakuText" type="text" maxlength="60" placeholder="例如：这道题我选 B，对吗？"></label>';
    var foot =
      '<button type="button" class="cf-btn" data-cf-modal="send">发送弹幕</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="stop">关闭弹幕</button>' +
      '<button type="button" class="cf-btn ghost" data-cf-modal="close">关闭面板</button>';
    openModal("课堂弹幕", body, foot);
    var f = byId("cfDanmakuText");
    f.addEventListener("keydown", function(e){
      if(e.key === "Enter"){
        e.preventDefault();
        if(f.value.trim()){ shoot(f.value.trim()); f.value = ""; f.focus(); }
        else toast("请输入弹幕内容", "warn");
      }
    });
  }

  /* ---------------- 练习入口 ---------------- */
  function openPractice(){
    var titles = [
      "信息系统与智能体概述", "规划与可行性", "需求分析", "总体设计与架构",
      "知识库与提示词", "记忆与多模态", "工作流与多智能体", "低代码与 AI 编程", "实施测试与项目管理"
    ];
    var cards = titles.map(function(t, i){
      var n = i + 1 < 10 ? "0" + (i + 1) : String(i + 1);
      return '<a class="cf-practice-card" href="' + baseHref() + 'ch' + n + '.html"><b>第 ' + n + " 章</b>" + esc(t) + "</a>";
    }).join("");
    var body =
      '<p class="cf-sub">九章练习与实验入口均来自教材现有页面，点击即可打开。</p>' +
      '<div class="cf-practice-grid">' + cards +
        '<a class="cf-practice-card" href="' + baseHref() + 'lab-redesign.html"><b>实验体系</b>抗 AI 代做四机制</a>' +
        '<a class="cf-practice-card" href="' + baseHref() + 'project-packs.html"><b>场景项目包</b>三套贯穿式项目</a>' +
        '<a class="cf-practice-card" href="' + baseHref() + '课程实验环境.html"><b>实验环境</b>平台与工具说明</a>' +
      "</div>";
    openModal("练习入口", body, '<button type="button" class="cf-btn ghost" data-cf-modal="close">关闭</button>');
  }

  /* ---------------- 启动 ---------------- */
  document.addEventListener("DOMContentLoaded", function(){
    var local = loadLocal();
    if(local) state.roster = local;
    // 工作台改用独立页面，共享原有解析、保存和模拟上传逻辑。经典入口仍单独运行。
    if(byId('workspace')){
      window.startWorkspace({esc,toast,loadXlsxLib,loadLocal,saveLocal,roster:state.roster,
        downloadJson,rosterJson,getOnlineSha,putOnline,loadFromRepo,saveToRepo,STATUS,shoot});
      return;
    }
    initDock();
    document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
      const action=b.dataset.open;
      if(action==='sample'){openImport();byId('cfSample').click();byId('cfParse').click();}
      else if(action==='teacher'){
        if(liveIdentity())openLivePanel();
        else {openLiveEntry();byId('cfLiveRole').value='teacher';byId('cfTeacherGate').hidden=false;byId('cfLiveName').value='演示教师';}
      }else if(action==='student'){
        if(liveIdentity())openLivePanel();
        else {openLiveEntry();byId('cfLiveName').value='演示同学';}
      }else document.querySelector('[data-cf="'+action+'"]').click();
    });
    window.addEventListener('cf-offline',()=>toast('同步暂停，请检查本地服务并重新进入课堂','warn'));
    if(cloud())cloud().ready().then(id=>{if(id)startLiveSync();}).catch(()=>toast('无法连接本机服务，请运行启动脚本','warn'));

  });

  /* 供自动化检查使用 */
  window.ClassFlow = {
    parseText: parseRosterText, validateRoster,
    guessMapping: guessMapping,
    rosterJson: rosterJson,
    getRoster: function(){ return state.roster; }
  };
})();
