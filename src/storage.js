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
        r.onerror = function(){ rej(r.error); };
      });
    });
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
    bankFilter = { subject: "全部", source: "全部", kp: "全部", review: "全部" };
    paperFilter = { subject: "全部", source: "全部", kp: "全部" };
    state.paperSelected = {};
    renderChip();
    return loadQuestions().then(function(){
      renderBank();
      renderPaper();
      renderSourceDatalist();
      renderStats();
    });
  }

  function exportData(){
    Promise.all([dbGetAll("profiles"), dbGetAll("questions")]).then(function(arr){
      var data = {
        app: "cuoti-xiaoguanjia",
        version: 2,
        exportedAt: new Date().toISOString(),
        profiles: arr[0],
        questions: arr[1]
      };
      downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" }), "错题备份_" + dateStr() + ".json");
      try { localStorage.setItem(BACKUP_KEY, String(Date.now())); } catch (e) {}
      toast("备份已导出", "ok");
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
