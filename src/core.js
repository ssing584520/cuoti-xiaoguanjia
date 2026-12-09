  var SUBJECTS = ["语文","数学","英语","科学","物理","化学","生物","历史","地理","道德与法治","其他"];
  var SUBJECT_EMOJI = {"语文":"📖","数学":"🔢","英语":"🔤","科学":"🔬","物理":"⚛️","化学":"🧪","生物":"🌱","历史":"🏛️","地理":"🌍","道德与法治":"⚖️","其他":"📌"};
  var SUBJECT_COLORS = {"语文":"#ff8fbf","数学":"#5aa9ff","英语":"#a78bfa","科学":"#5fd36f","物理":"#4a90e2","化学":"#ff9f43","生物":"#4caf7d","历史":"#c98a4b","地理":"#3fb8af","道德与法治":"#e0578a","其他":"#8a90a2"};
  var AVATARS = ["🦊","🐼","🐯","🐰","🐨","🐸","🐵","🦄","🐧","🐳","🦖","🐙","🐤","🌟"];
  var ERROR_CAUSES = [
    { key: "concept",  label: "概念不清", emoji: "🧠", color: "#5aa9ff", advice: "建议先把概念、定义讲透，再练习巩固。" },
    { key: "method",   label: "思路方法", emoji: "🧩", color: "#a78bfa", advice: "多总结这类题的解题套路与步骤。" },
    { key: "formula",  label: "公式法则", emoji: "📐", color: "#3fb8af", advice: "把公式/法则抄成小卡片，常看常默。" },
    { key: "careless", label: "计算粗心", emoji: "✏️", color: "#ff9f43", advice: "提醒做完先检查，计算放慢一点。" },
    { key: "reading",  label: "审题不清", emoji: "👀", color: "#ee5253", advice: "先圈关键词、读两遍题再动笔。" },
    { key: "memory",   label: "记忆遗忘", emoji: "💤", color: "#8395a7", advice: "增加复习频率，用零碎时间回忆。" },
    { key: "other",    label: "其他",     emoji: "❓", color: "#b2bec3", advice: "" }
  ];
  var CAUSE_KEYS = ERROR_CAUSES.map(function(c){ return c.key; });
  var CAUSE_BY_KEY = {};
  ERROR_CAUSES.forEach(function(c){ CAUSE_BY_KEY[c.key] = c; });
  function causeInfo(key){ return CAUSE_BY_KEY[key] || null; }
  function causeLabel(key){ var c = CAUSE_BY_KEY[key]; return c ? c.label : "未归类"; }
  function normalizeCause(key){
    key = String(key || "").trim();
    if (!key) return "";
    if (CAUSE_BY_KEY[key]) return key;
    var lower = key.toLowerCase();
    if (CAUSE_BY_KEY[lower]) return lower;
    for (var i = 0; i < ERROR_CAUSES.length; i++){
      var c = ERROR_CAUSES[i];
      if (key.indexOf(c.label) >= 0 || c.label.indexOf(key) >= 0) return c.key;
    }
    for (var j = 0; j < CAUSE_KEYS.length; j++){
      if (lower.indexOf(CAUSE_KEYS[j]) >= 0) return CAUSE_KEYS[j];
    }
    return "";
  }
  var AI_KEY = "cuoti_ai_settings";
  var CURRENT_KEY = "cuoti_current_profile";
  var BACKUP_KEY = "cuoti_last_backup";

  var state = {
    profiles: [],
    currentProfileId: null,
    questions: [],
    newAvatar: AVATARS[0],
    paperSelected: {}
  };
  var bankFilter = { subject: "全部", source: "全部", kp: "全部", review: "全部", cause: "全部" };
  var paperFilter = { subject: "全部", source: "全部", kp: "全部" };
  var statsFilter = { subject: "全部" };
  var editor = { canvas: null, ctx: null, imgCanvas: null, boxes: [], drawing: false, start: null, current: null, figMode: false };
  var lastPaperHTML = "";
  var paperPreviewOpen = false;

  function $(sel){ return document.querySelector(sel); }
  function $$(sel){ return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function genId(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function esc(v){
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function subjectColor(s){ return SUBJECT_COLORS[s] || "#8a90a2"; }

  function mascotSVG(){
    return '<svg viewBox="0 0 120 120" class="mascot-svg" aria-hidden="true">' +
      '<g class="mascot-bob">' +
      '<path d="M60 30 L60 16" stroke="#2b2a3a" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="60" cy="13" r="7" fill="#ff8fbf" stroke="#2b2a3a" stroke-width="4"/>' +
      '<circle cx="60" cy="66" r="37" fill="#ffd23f" stroke="#2b2a3a" stroke-width="5"/>' +
      '<ellipse cx="47" cy="61" rx="7" ry="9" fill="#fff" stroke="#2b2a3a" stroke-width="3"/>' +
      '<ellipse cx="73" cy="61" rx="7" ry="9" fill="#fff" stroke="#2b2a3a" stroke-width="3"/>' +
      '<circle cx="48" cy="63" r="3.4" fill="#2b2a3a"/>' +
      '<circle cx="72" cy="63" r="3.4" fill="#2b2a3a"/>' +
      '<ellipse cx="37" cy="78" rx="6" ry="4" fill="#ff8fbf" opacity="0.75"/>' +
      '<ellipse cx="83" cy="78" rx="6" ry="4" fill="#ff8fbf" opacity="0.75"/>' +
      '<path d="M50 79 Q60 89 70 79" fill="none" stroke="#2b2a3a" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="46" cy="52" r="3" fill="#fff" opacity="0.9"/>' +
      '</g></svg>';
  }

  function toast(msg, type){
    var w = $("#toastWrap");
    var el = document.createElement("div");
    el.className = "toast" + (type ? " " + type : "");
    el.textContent = msg;
    w.appendChild(el);
    setTimeout(function(){
      el.style.transition = "opacity .3s, transform .3s";
      el.style.opacity = "0";
      el.style.transform = "translateY(-8px)";
      setTimeout(function(){ el.remove(); }, 320);
    }, 2200);
  }
  function celebrate(){
    var emos = ["⭐","✨","🎉","🌟","💯","🉑"];
    for (var i = 0; i < 16; i++){
      var el = document.createElement("span");
      el.className = "confetti";
      el.textContent = emos[Math.floor(Math.random() * emos.length)];
      el.style.left = (50 + (Math.random() * 40 - 20)) + "vw";
      el.style.bottom = "18vh";
      el.style.fontSize = (16 + Math.random() * 18) + "px";
      el.style.setProperty("--dx", (Math.random() * 200 - 100) + "px");
      el.style.setProperty("--rot", (Math.random() * 360 - 180) + "deg");
      document.body.appendChild(el);
      setTimeout(function(n){ return function(){ n.remove(); }; }(el), 1400);
    }
  }

  function openModal(sel){ var m = $(sel); if (m) m.classList.add("open"); }
  function closeModal(sel){ var m = $(sel); if (m) m.classList.remove("open"); }

  function normalizeKP(v){
    if (!v) return [];
    if (Array.isArray(v)) return v.map(function(x){ return String(x).trim(); }).filter(Boolean);
    return String(v).split(/[，,、;；]/).map(function(x){ return x.trim(); }).filter(Boolean);
  }
  function normalizeSubject(s){
    s = String(s || "").trim();
    if (SUBJECTS.indexOf(s) >= 0) return s;
    if (s === "其它" || s === "其他") return "其他";
    return "其他";
  }
  function ensureReviewFields(q){
    if (!q) return q;
    if (typeof q.nextReviewAt !== "number") q.nextReviewAt = (typeof q.createdAt === "number" ? q.createdAt : Date.now());
    if (typeof q.reviewCount !== "number") q.reviewCount = 0;
    if (typeof q.lastWrongAt !== "number") q.lastWrongAt = (typeof q.createdAt === "number" ? q.createdAt : Date.now());
    if (typeof q.cause !== "string") q.cause = "";
    return q;
  }
  function isDueQ(q){
    ensureReviewFields(q);
    return !!(q.nextReviewAt && q.nextReviewAt <= Date.now());
  }
  // 给学习者展示题目时该用哪张图（重做、组卷共用）：图形题显示图示（或整题），
  // 无文字的题显示整题，其余不显示图片（避免把框选到的做题痕迹带出来）
  function questionImageUrl(q){
    if (!q) return "";
    if (q.hasFigure) return q.figDataUrl || q.cropDataUrl || "";
    if (!q.text) return q.cropDataUrl || "";
    return "";
  }
  function applyReview(q, grade){
    ensureReviewFields(q);
    var st = srsNext({ ease: q.ease, interval: q.interval, reps: q.reps }, grade || "good");
    q.ease = st.ease;
    q.interval = st.interval;
    q.reps = st.reps;
    q.reviewCount = (q.reviewCount || 0) + 1;
    if (grade === "again") {
      q.wrongCount = (q.wrongCount || 1) + 1;
      q.lastWrongAt = Date.now();
    }
    q.lastReviewAt = Date.now();
    q.nextReviewAt = Date.now() + st.interval * 86400000;
    return q;
  }
  function reviewQuestion(q, grade){
    applyReview(q, grade || "good");
    logReviewDay(1);
    var days = q.interval;
    return dbPut("questions", q).then(function(){
      renderBank();
      toast(grade === "again" ? "已标记「忘了」，明天再复习" : "已复习，下次 " + days + " 天后提醒", "ok");
    });
  }
  function uniqueSubjects(qs){
    var seen = {}, out = [];
    qs.forEach(function(q){
      if (q.subject && !seen[q.subject]) { seen[q.subject] = 1; out.push(q.subject); }
    });
    return out;
  }
  function uniqueSources(qs){
    var seen = {}, out = [];
    qs.forEach(function(q){
      var s = (q.source || "").trim();
      if (s && !seen[s]) { seen[s] = 1; out.push(s); }
    });
    return out;
  }
  function uniqueKnowledgePoints(qs){
    var seen = {}, out = [];
    qs.forEach(function(q){
      (q.knowledgePoints || []).forEach(function(k){
        if (k && !seen[k]) { seen[k] = 1; out.push(k); }
      });
    });
    return out;
  }
  function downloadBlob(blob, filename){
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 500);
  }

  // 复制到剪贴板兜底（file:// 或非安全上下文下 clipboard API 不可用）
  function fallbackCopy(text, onDone){
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var okc = false;
    try { okc = document.execCommand("copy"); } catch (e){}
    ta.remove();
    if (okc && onDone) onDone();
    else toast("复制失败，请手动选择文本复制", "err");
  }

  function dateStr(){
    var d = new Date();
    function p(n){ return n < 10 ? "0" + n : "" + n; }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "_" + p(d.getHours()) + p(d.getMinutes());
  }

  // 每日复习打卡：log = { "YYYY-MM-DD": 当日复习次数 }，仅保留最近 180 天
  var REVIEW_LOG_KEY = "cuoti_review_log";
  var DAILY_GOAL_KEY = "cuoti_daily_goal";
  function loadReviewLog(){
    try { return JSON.parse(localStorage.getItem(REVIEW_LOG_KEY) || "{}") || {}; }
    catch (e){ return {}; }
  }
  function logReviewDay(n){
    var log = loadReviewLog();
    var t = dayKey(new Date());
    log[t] = (log[t] || 0) + (n || 1);
    var keys = Object.keys(log).sort();
    while (keys.length > 180){ delete log[keys.shift()]; }
    try { localStorage.setItem(REVIEW_LOG_KEY, JSON.stringify(log)); } catch (e){}
    return log;
  }
  function getDailyGoal(){
    var g = parseInt(localStorage.getItem(DAILY_GOAL_KEY) || "5", 10);
    return g > 0 ? g : 5;
  }
  function setDailyGoal(n){
    n = parseInt(n, 10);
    if (n > 0) { try { localStorage.setItem(DAILY_GOAL_KEY, String(n)); } catch (e){} }
  }

  // 备份强提醒：数据只存本机，太久没备份时横幅提示
  var BACKUP_SNOOZE_KEY = "cuoti_backup_snooze";
  function backupReminderInfo(){
    if (!state.profiles.length) return null;
    var snooze = parseInt(localStorage.getItem(BACKUP_SNOOZE_KEY) || "0", 10);
    if (snooze && Date.now() - snooze < 86400000) return null;
    var last = parseInt(localStorage.getItem(BACKUP_KEY) || "0", 10);
    var oldest = Math.min.apply(null, state.profiles.map(function(p){ return p.createdAt || Date.now(); }));
    var dataAge = (Date.now() - oldest) / 86400000;
    if (!last) {
      if (dataAge < 3) return null;
      return { text: "已经 " + Math.floor(dataAge) + " 天没备份啦——错题只保存在本机浏览器里。建议现在导出备份，换电脑或清理浏览器都不会丢。" };
    }
    var age = (Date.now() - last) / 86400000;
    if (age < 14) return null;
    return { text: "距离上次备份已 " + Math.floor(age) + " 天，建议重新导出一次备份。" };
  }
  function snoozeBackupReminder(){
    try { localStorage.setItem(BACKUP_SNOOZE_KEY, String(Date.now())); } catch (e){}
  }

  // 知识点讲解缓存：{ "知识点": { text, at } }，存本地省得重复调用 AI
  var KP_NOTES_KEY = "cuoti_kp_notes";
  function loadKPNotes(){
    try { return JSON.parse(localStorage.getItem(KP_NOTES_KEY) || "{}") || {}; }
    catch (e){ return {}; }
  }
  function getKPNote(kp){
    var e = loadKPNotes()[kp];
    return e && e.text ? e : null;
  }
  function saveKPNote(kp, text){
    var m = loadKPNotes();
    m[kp] = { text: text, at: Date.now() };
    var keys = Object.keys(m);
    while (keys.length > 200){
      keys.sort(function(a, b){ return (m[a].at || 0) - (m[b].at || 0); });
      delete m[keys.shift()];
    }
    try { localStorage.setItem(KP_NOTES_KEY, JSON.stringify(m)); } catch (e){}
    return m;
  }
  function renderBackupBanner(){
    var el = $("#backupBanner");
    if (!el) return;
    var info = backupReminderInfo();
    if (!info) { el.classList.add("hidden"); return; }
    $("#backupBannerText").textContent = info.text;
    el.classList.remove("hidden");
  }

  // 每日 AI 用量：{ "YYYY-MM-DD": { calls, tokens } }，保留最近 180 天
  var AI_USAGE_KEY = "cuoti_ai_usage";
  function loadAIUsage(){
    try { return JSON.parse(localStorage.getItem(AI_USAGE_KEY) || "{}") || {}; }
    catch (e){ return {}; }
  }
  function meterAICall(tokens){
    var u = loadAIUsage();
    var t = dayKey(new Date());
    var e = u[t] || (u[t] = { calls: 0, tokens: 0 });
    e.calls += 1;
    if (tokens > 0) e.tokens += tokens;
    var keys = Object.keys(u).sort();
    while (keys.length > 180){ delete u[keys.shift()]; }
    try { localStorage.setItem(AI_USAGE_KEY, JSON.stringify(u)); } catch (e){}
    return u;
  }
