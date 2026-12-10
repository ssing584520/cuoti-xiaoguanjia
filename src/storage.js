  var _dbp = null;
  function openDB(){
    if (_dbp) return _dbp;
    if (!window.indexedDB) {
      _dbp = Promise.reject(new Error("当前浏览器不支持或禁用了本地存储（IndexedDB）。请用普通窗口打开本页，不要使用隐私/无痕模式。"));
      return _dbp;
    }
    _dbp = new Promise(function(res, rej){
      var req = indexedDB.open("cuoti_db", 1);
      req.onupgradeneeded = function(){
        var d = req.result;
        if (!d.objectStoreNames.contains("profiles")) d.createObjectStore("profiles", { keyPath: "id" });
        if (!d.objectStoreNames.contains("questions")) {
          var s = d.createObjectStore("questions", { keyPath: "id" });
          s.createIndex("profileId", "profileId");
        }
      };
      req.onsuccess = function(){ res(req.result); };
      req.onerror = function(){ rej(req.error); };
    });
    return _dbp;
  }
  function dbGetAll(store){
    return openDB().then(function(d){
      return new Promise(function(res, rej){
        var r = d.transaction(store).objectStore(store).getAll();
        r.onsuccess = function(){ res(r.result); };
        r.onerror = function(){ rej(r.error); };
      });
    });
  }
  function dbGetByIndex(store, indexName, key){
    return openDB().then(function(d){
      return new Promise(function(res, rej){
        var r = d.transaction(store).objectStore(store).index(indexName).getAll(IDBKeyRange.only(key));
        r.onsuccess = function(){ res(r.result); };
        r.onerror = function(){ rej(r.error); };
      });
    });
  }
  function dbPut(store, val){
    return openDB().then(function(d){
      if (store === "questions" && val) val = ensureReviewFields(val);
      return new Promise(function(res, rej){
        var r = d.transaction(store, "readwrite").objectStore(store).put(val);
        r.onsuccess = function(){ res(r.result); };
        r.onerror = function(){
          var e = r.error;
          if (e && (e.name === "QuotaExceededError" || e.code === 22)) {
            rej(new Error("存储空间不足：请先导出备份，再删除部分旧错题或图片后重试。"));
          } else rej(e);
        };
      });
    });
  }

  // 请求持久化存储，降低 IndexedDB 被浏览器在空间紧张时清理的概率（best-effort）
  function ensurePersistentStorage(){
    try {
      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().then(function(){}, function(){});
      }
    } catch (e){}
  }
  function storageEstimate(){
    if (navigator.storage && navigator.storage.estimate) {
      return navigator.storage.estimate().catch(function(){ return null; });
    }
    return Promise.resolve(null);
  }
  function dbDelete(store, key){
    return openDB().then(function(d){
      return new Promise(function(res, rej){
        var r = d.transaction(store, "readwrite").objectStore(store).delete(key);
        r.onsuccess = function(){ res(); };
        r.onerror = function(){ rej(r.error); };
      });
    });
  }

  function loadProfiles(){
    return dbGetAll("profiles").then(function(list){
      list.sort(function(a, b){ return (a.createdAt || 0) - (b.createdAt || 0); });
      state.profiles = list;
    });
  }
  function currentProfile(){
    for (var i = 0; i < state.profiles.length; i++){
      if (state.profiles[i].id === state.currentProfileId) return state.profiles[i];
    }
    return null;
  }
  function loadQuestions(){
    if (!state.currentProfileId) { state.questions = []; return Promise.resolve(); }
    return dbGetByIndex("questions", "profileId", state.currentProfileId).then(function(list){
      state.questions = list.map(function(q){ return ensureReviewFields(q); });
    });
  }

  function switchProfile(id){
    state.currentProfileId = id;
    localStorage.setItem(CURRENT_KEY, id || "");
    bankFilter = { subject: "全部", source: "全部", kp: "全部", review: "全部", cause: "全部" };
    paperFilter = { subject: "全部", source: "全部", kp: "全部" };
    state.paperSelected = {};
    renderChip();
    return loadQuestions().then(function(){
      renderBank();
      renderPaper();
      renderSourceDatalist();
      renderStats();
      renderBackupBanner();
    });
  }

  // 精简档：剔除图片与可再生的 AI 缓存（导入后按需重新生成）
  function slimQuestion(q){
    var c = {};
    for (var k in q) c[k] = q[k];
    c.cropDataUrl = ""; c.figDataUrl = ""; c.thumbDataUrl = "";
    delete c.redoSet; delete c.altVariants; delete c.detectVariants;
    return c;
  }
  function exportData(opts){
    opts = opts || {};
    var includeImages = opts.includeImages !== false;
    Promise.all([dbGetAll("profiles"), dbGetAll("questions")]).then(function(arr){
      var questions = includeImages ? arr[1] : arr[1].map(slimQuestion);
      var data = {
        app: "cuoti-xiaoguanjia",
        version: 2,
        exportedAt: new Date().toISOString(),
        profiles: arr[0],
        questions: questions
      };
      var name = "错题备份_" + dateStr() + (includeImages ? "" : "_精简") + ".json";
      downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" }), name);
      if (includeImages) { try { localStorage.setItem(BACKUP_KEY, String(Date.now())); } catch (e) {} }
      toast(includeImages ? "备份已导出" : "精简备份已导出（不含图片）", "ok");
      renderBackupBanner();
    });
  }
  function importData(file){
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(){
      var data;
      try { data = JSON.parse(reader.result); }
      catch (e){ toast("文件格式不正确", "err"); return; }
      if (!data || !Array.isArray(data.profiles) || !Array.isArray(data.questions)) {
        toast("不是有效的备份文件", "err"); return;
      }
      var profiles = data.profiles.filter(function(p){ return p && p.id; });
      var questions = data.questions.filter(function(q){ return q && q.id; }).map(function(q){
        q.knowledgePoints = normalizeKP(q.knowledgePoints || []);
        if (!q.subject) q.subject = "其他";
        if (!q.profileId) q.profileId = profiles[0] && profiles[0].id;
        return q;
      });
      if (!profiles.length) { toast("备份里没有可用的孩子档案", "err"); return; }
      var skipped = (data.profiles.length - profiles.length) + (data.questions.length - questions.length);
      Promise.all([dbGetAll("profiles"), dbGetAll("questions")]).then(function(ex){
        var pids = {}, qids = {};
        ex[0].forEach(function(p){ pids[p.id] = 1; });
        ex[1].forEach(function(q){ qids[q.id] = 1; });
        var dupP = profiles.filter(function(p){ return pids[p.id]; }).length;
        var dupQ = questions.filter(function(q){ return qids[q.id]; }).length;
        var msg = "将导入 " + profiles.length + " 个孩子档案、共 " + questions.length + " 道错题" +
          (skipped ? "（已跳过 " + skipped + " 条无效数据）" : "") +
          "，其中新增 " + (profiles.length - dupP) + " 个档案 / " + (questions.length - dupQ) + " 道错题" +
          ((dupP || dupQ) ? "，覆盖已有 " + dupP + " 个档案 / " + dupQ + " 道错题（相同 ID 会被替换）" : "") +
          (data.version && data.version > 2 ? "。⚠️ 该备份版本较新，部分内容可能无法识别" : "") + "，继续吗？";
        if (!window.confirm(msg)) return;
        var tasks = [];
        profiles.forEach(function(p){ tasks.push(dbPut("profiles", p)); });
        questions.forEach(function(q){ tasks.push(dbPut("questions", q)); });
        return Promise.all(tasks).then(function(){
          toast("导入完成", "ok");
          return loadProfiles().then(function(){
            renderChip();
            renderProfileList();
            var id = state.currentProfileId || (state.profiles[0] && state.profiles[0].id);
            if (id) return switchProfile(id);
          });
        });
      }).catch(function(err){ toast("导入失败：" + err.message, "err"); });
    };
    reader.readAsText(file);
  }

  // ---- 演示模式：一键生成一套带复习进度的示例数据 ----
  function buildDemoQuestions(profileId){
    var now = Date.now(), D = 86400000;
    function mk(subject, src, text, kps, errText, answer, wrong, reviews, nextInDays, ageDays, cause){
      var created = now - ageDays * D;
      return ensureReviewFields({
        id: genId(), profileId: profileId, createdAt: created,
        subject: subject, source: src, text: text, errorReason: errText,
        answer: answer, knowledgePoints: kps, cropDataUrl: "",
        wrongCount: wrong, reviewCount: reviews,
        lastWrongAt: now - ageDays * D,
        nextReviewAt: now + nextInDays * D,
        ease: 2.5, interval: 1, reps: reviews,
        cause: cause || ""
      });
    }
    return [
      mk("数学", "第三单元测验", "计算：3/4 + 1/6 = ？", ["分数加减", "通分"],
        "通分时只把分子相加，分母直接相加了", "通分到 12：9/12 + 2/12 = 11/12", 4, 0, -1, 2, "concept"),
      mk("数学", "课后练习", "把下列分数通分并比较大小：2/3 和 5/8", ["通分", "分数比较"],
        "没找到最小公倍数，通分后分母很大", "24 为公分母：16/24 与 15/24，所以 2/3 更大", 3, 0, -1, 3, "concept"),
      mk("数学", "单元测验", "解方程：2x + 5 = 17", ["一元一次方程"],
        "移项时忘记变号", "2x = 12，x = 6", 1, 3, 6, 9, "careless"),
      mk("数学", "期中试卷", "甲车每小时行 60 千米，3 小时后乙车出发追甲车，乙车每小时 90 千米，几小时追上？",
        ["追及问题", "应用题"], "把速度差算成了速度和", "速度差 30 千米/时，甲车已领先 180 千米，180÷30 = 6 小时", 2, 0, -1, 5, "method"),
      mk("英语", "语法专项", "She ___ (go) to school yesterday.", ["一般过去时"],
        "没有注意 yesterday 这个过去时间标志", "went", 2, 1, 0, 4, "reading"),
      mk("英语", "单词听写", "根据中文写单词：图书馆", ["单词拼写"],
        "元音字母记混了", "library", 1, 2, 8, 12, "memory"),
      mk("语文", "单元测验", "修改病句：通过这次活动，使我懂得了团结的重要性。", ["修改病句"],
        "滥用介词导致句子缺少主语", "删去「通过」或「使」：这次活动使我懂得了团结的重要性。", 3, 0, -1, 6, "concept"),
      mk("语文", "课文默写", "给多音字注音并组词：长", ["多音字"],
        "没有区分不同读音的用法", "cháng（长短）/ zhǎng（长大）", 1, 1, 10, 14, "memory")
    ];
  }
  function loadDemo(){
    var pid = genId();
    var p = { id: pid, name: "演示·小明", grade: "小学五年级", avatar: "🦊", createdAt: Date.now() };
    var qs = buildDemoQuestions(pid);
    var tasks = [dbPut("profiles", p)];
    qs.forEach(function(q){ tasks.push(dbPut("questions", q)); });
    return Promise.all(tasks).then(function(){
      return loadProfiles().then(function(){
        renderChip();
        celebrate();
        toast("已载入演示数据，看看学情分析吧～", "ok");
        return switchProfile(pid);
      });
    });
  }
