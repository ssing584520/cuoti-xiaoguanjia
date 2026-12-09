  /* ===================== 学情分析 ===================== */
  function clampScore(n){ return Math.max(0, Math.min(100, Math.round(n))); }
  function dayKey(d){
    d = d || new Date();
    function p(n){ return n < 10 ? "0" + n : "" + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  // 连续复习天数：从今天（若今天已复习）或昨天往前数，遇到空白天即中断。
  function reviewStreak(log, ref){
    log = log || {};
    var d = ref ? new Date(ref) : new Date();
    d.setHours(12, 0, 0, 0);
    if (!log[dayKey(d)]) d.setDate(d.getDate() - 1);
    var streak = 0;
    while (log[dayKey(d)]) { streak++; d.setDate(d.getDate() - 1); }
    return streak;
  }
  // SM-2 简化版：根据自评等级调整难度因子 ease 与间隔 interval（天）。
  // grade: "again"（忘了）/ "hard"（模糊）/ "good"（记得）/ "easy"（简单）
  function srsNext(st, grade){
    st = st || {};
    var ease = typeof st.ease === "number" ? st.ease : 2.5;
    var interval = typeof st.interval === "number" ? st.interval : 0;
    var reps = typeof st.reps === "number" ? st.reps : 0;
    if (grade === "again") {
      reps = 0;
      interval = 1;
      ease = Math.max(1.3, ease - 0.2);
    } else if (grade === "hard") {
      ease = Math.max(1.3, ease - 0.15);
      interval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
      reps += 1;
    } else if (grade === "easy") {
      ease = Math.min(3.0, ease + 0.15);
      interval = reps === 0 ? 2 : (reps === 1 ? 8 : Math.round(interval * ease * 1.3));
      reps += 1;
    } else {
      interval = reps === 0 ? 1 : (reps === 1 ? 6 : Math.round(interval * ease));
      reps += 1;
    }
    interval = Math.max(1, Math.min(interval, 365));
    return { ease: ease, interval: interval, reps: reps };
  }
  function qMastery(q){
    ensureReviewFields(q);
    var rc = Math.min(q.reviewCount || 0, 3);
    var base = [18, 45, 65, 85][rc];
    var penalty = Math.min(35, Math.max(0, (q.wrongCount || 1) - 1) * 8);
    var s = base - penalty;
    var lw = q.lastWrongAt || 0;
    if (lw && (Date.now() - lw) < 3 * 86400000) s -= 12;
    return clampScore(Math.max(5, s));
  }
  function masteryLevel(m){ return m >= 80 ? "good" : (m >= 50 ? "mid" : "weak"); }
  var LEVEL_LABEL = { good: "已掌握", mid: "巩固中", weak: "薄弱" };
  function masteryColor(m){ return m >= 80 ? "var(--green)" : (m >= 50 ? "var(--yellow)" : "var(--pink)"); }
  function levelTag(m){
    var lv = masteryLevel(m);
    return '<span class="level-tag lvl-' + lv + '">' + LEVEL_LABEL[lv] + "</span>";
  }
  function statCard(num, lbl, color){
    return '<div class="stat-card"><div class="stat-num" style="color:' + color + '">' + num +
      '</div><div class="stat-lbl">' + lbl + "</div></div>";
  }
  function statsBase(){
    return state.questions.filter(function(q){
      return statsFilter.subject === "全部" || q.subject === statsFilter.subject;
    });
  }
  function kpAgg(){
    var map = {};
    statsBase().forEach(function(q){
      (q.knowledgePoints || []).forEach(function(kp){
        kp = String(kp).trim();
        if (!kp) return;
        var e = map[kp];
        if (!e) e = map[kp] = { kp: kp, count: 0, wrong: 0, sumMastery: 0 };
        e.count += 1;
        e.wrong += (q.wrongCount || 1);
        e.sumMastery += qMastery(q);
      });
    });
    var arr = Object.keys(map).map(function(k){
      var e = map[k];
      e.mastery = clampScore(e.sumMastery / e.count);
      e.level = masteryLevel(e.mastery);
      e.weakScore = 100 - e.mastery;
      return e;
    });
    arr.sort(function(a, b){ return b.weakScore - a.weakScore; });
    return arr;
  }
  function subjectAgg(){
    var map = {};
    statsBase().forEach(function(q){
      var s = q.subject || "其他";
      var e = map[s];
      if (!e) e = map[s] = { subject: s, count: 0, sumMastery: 0 };
      e.count += 1;
      e.sumMastery += qMastery(q);
    });
    var arr = Object.keys(map).map(function(k){
      var e = map[k];
      e.mastery = clampScore(e.sumMastery / e.count);
      e.level = masteryLevel(e.mastery);
      return e;
    });
    arr.sort(function(a, b){ return a.mastery - b.mastery; });
    return arr;
  }
  function causeAgg(){
    var map = {};
    statsBase().forEach(function(q){
      var k = q.cause || "";
      var e = map[k] || (map[k] = { key: k, count: 0 });
      e.count += 1;
    });
    var arr = Object.keys(map).map(function(k){
      var e = map[k];
      e.label = e.key ? causeLabel(e.key) : "未归类";
      e.info = e.key ? causeInfo(e.key) : null;
      return e;
    });
    arr.sort(function(a, b){ return b.count - a.count; });
    return arr;
  }
  function overview(){
    var qs = statsBase();
    var due = 0, mastered = 0, sum = 0;
    qs.forEach(function(q){
      if (isDueQ(q)) due++; else mastered++;
      sum += qMastery(q);
    });
    var kps = kpAgg();
    return {
      total: qs.length,
      due: due,
      mastered: mastered,
      weak: kps.filter(function(e){ return e.level === "weak"; }).length,
      kpCount: kps.length,
      mastery: qs.length ? clampScore(sum / qs.length) : 0
    };
  }
  function weeklyInflow(n){
    n = n || 6;
    var week = 7 * 86400000;
    var now = Date.now();
    var buckets = [];
    for (var j = 0; j < n; j++){
      var wstart = new Date(now - (n - j) * week);
      buckets.push({ label: (wstart.getMonth() + 1) + "/" + wstart.getDate(), count: 0 });
    }
    statsBase().forEach(function(q){
      var k = Math.floor((now - (q.createdAt || 0)) / week);
      if (k < 0 || k >= n) return;
      buckets[n - 1 - k].count++;
    });
    return buckets;
  }
  function reviewSchedule(limit){
    limit = limit || 8;
    return statsBase().slice().sort(function(a, b){
      return (a.nextReviewAt || 0) - (b.nextReviewAt || 0);
    }).slice(0, limit);
  }
  // 知识点维度的复习日程：把单题的 nextReviewAt 聚合到知识点
  function kpSchedule(now){
    now = now || Date.now();
    var map = {};
    statsBase().forEach(function(q){
      (q.knowledgePoints || []).forEach(function(kp){
        kp = String(kp).trim();
        if (!kp) return;
        var e = map[kp];
        if (!e) e = map[kp] = { kp: kp, total: 0, dueCount: 0, sumMastery: 0, nextAt: Infinity };
        e.total += 1;
        e.sumMastery += qMastery(q);
        var at = q.nextReviewAt || 0;
        if (at && at < e.nextAt) e.nextAt = at;
        if (at && at <= now) e.dueCount += 1;
      });
    });
    var arr = Object.keys(map).map(function(k){
      var e = map[k];
      e.mastery = clampScore(e.sumMastery / e.total);
      e.level = masteryLevel(e.mastery);
      e.weakScore = 100 - e.mastery;
      if (e.nextAt === Infinity) e.nextAt = 0;
      return e;
    });
    arr.sort(function(a, b){
      if (b.dueCount !== a.dueCount) return b.dueCount - a.dueCount;
      return b.weakScore - a.weakScore;
    });
    return arr;
  }
  function statsPanel(title, body, full){
    return '<div class="panel stat-block' + (full ? " span-all" : "") + '"><h3>' + title + "</h3>" + body + "</div>";
  }
  function renderTodayInner(){
    var log = loadReviewLog();
    var done = log[dayKey(new Date())] || 0;
    var goal = getDailyGoal();
    var streak = reviewStreak(log, new Date());
    var pct = Math.min(100, Math.round(done / goal * 100));
    var opts = [3, 5, 8, 10, 15].map(function(g){
      return '<option value="' + g + '"' + (g === goal ? " selected" : "") + ">" + g + " 题/天</option>";
    }).join("");
    return '<div class="streak-banner">' +
        '<div class="streak-flame"><span class="sf-num">' + streak + "</span><span class=\"sf-lbl\">🔥 连续复习</span></div>" +
        '<div class="streak-goal">' +
          '<div class="streak-goal-top"><span>今日复习目标</span><b>' + done + " / " + goal + "</b></div>" +
          '<div class="bar"><i style="width:' + pct + "%;background:" + (done >= goal ? "var(--green)" : "var(--orange)") + '"></i></div>' +
        "</div>" +
        '<select class="streak-goal-set" id="dailyGoalSet" title="设置每日目标">' + opts + "</select>" +
      "</div>";
  }

  // 家长周报：纯文本，便于复制到微信/存档
  function composeReport(f){
    var lines = [];
    lines.push("【错题小管家 · 本周学习报告】");
    lines.push("孩子：" + f.name + "    日期：" + f.date);
    lines.push("");
    lines.push("📊 概览");
    lines.push("· 错题共 " + f.total + " 道，覆盖 " + f.kpCount + " 个知识点");
    lines.push("· 整体掌握度 " + f.mastery + "%（" + f.levelText + "）");
    lines.push("· 本周复习 " + f.weekDays + " 天，共 " + f.weekDone + " 次");
    lines.push("");
    lines.push("🎯 需要加强的知识点");
    if (f.weak.length) f.weak.forEach(function(k, i){ lines.push("  " + (i + 1) + ". " + k.kp + "（掌握度 " + k.mastery + "%）"); });
    else lines.push("  暂无薄弱知识点，表现很棒！");
    lines.push("");
    lines.push("📚 各科目掌握度");
    if (f.subs.length) f.subs.forEach(function(s){ lines.push("· " + s.subject + " " + s.mastery + "% · " + s.count + "题"); });
    else lines.push("· 暂无数据");
    if (f.topCause) {
      lines.push("");
      lines.push("🔎 主要错因");
      lines.push("· " + f.topCause.label + "（" + f.topCause.count + " 道）" + (f.topCause.advice ? "——" + f.topCause.advice : ""));
    }
    lines.push("");
    lines.push("🗓️ 还有 " + f.due + " 道错题待复习。");
    lines.push("");
    lines.push("每天进步一点点，加油！💪");
    return lines.join("\n");
  }
  function weeklyReportText(){
    var log = loadReviewLog();
    var now = new Date();
    var weekDone = 0, weekDays = 0;
    for (var i = 0; i < 7; i++){
      var d = new Date(now);
      d.setDate(d.getDate() - i);
      var c = log[dayKey(d)] || 0;
      if (c > 0) { weekDays++; weekDone += c; }
    }
    var ov = overview();
    var p = currentProfile();
    var topC = causeAgg().filter(function(e){ return e.key; })[0];
    return composeReport({
      name: p ? p.name : "孩子",
      date: dayKey(now),
      total: ov.total, kpCount: ov.kpCount, mastery: ov.mastery,
      levelText: LEVEL_LABEL[masteryLevel(ov.mastery)],
      weekDays: weekDays, weekDone: weekDone,
      weak: kpAgg().filter(function(e){ return e.level !== "good"; }).slice(0, 5),
      subs: subjectAgg(),
      due: ov.due,
      topCause: topC ? { label: topC.label, count: topC.count, advice: topC.info ? topC.info.advice : "" } : null
    });
  }
  function renderStats(){
    renderStatsList();
  }
  function renderStatsList(){
    var el = $("#statsBody");
    var header =
      '<div class="panel stat-block">' +
        "<h3>📊 学情分析</h3>" +
        '<label class="field" style="margin-bottom:12px"><span>科目筛选</span><select id="statsSubject"></select></label>' +
        '<div class="modal-actions" style="justify-content:flex-start;margin-top:12px">' +
          '<button class="btn btn-sm btn-green" data-start-redo>🔁 开始重做（到期错题）</button>' +
          '<button class="btn btn-sm" id="weeklyReportBtn">📝 生成周报</button>' +
        "</div>" +
      "</div>";
    function fillPills(){ renderSubjectSelect($("#statsSubject"), statsFilter, renderStatsList); }

    if (!state.currentProfileId){
      el.innerHTML = header + emptyState("先添加孩子档案，才能看到学情分析哦～");
      fillPills();
      return;
    }
    if (!state.questions.length || !statsBase().length){
      el.innerHTML = header + emptyState("还没有错题，去录入几道再来看看吧～");
      fillPills();
      return;
    }
    var ov = overview();
    var kps = kpAgg();

    var cards = '<div class="stat-cards">' +
        statCard(ov.total, "错题总数", "var(--blue)") +
        statCard(ov.due, "待复习", "var(--orange)") +
        statCard(ov.mastered, "已掌握", "var(--green)") +
        statCard(ov.weak, "薄弱知识点", "var(--pink)") +
      "</div>" +
      '<div style="margin-top:14px">' +
        '<div style="display:flex;justify-content:space-between;font-weight:800;font-size:13px;margin-bottom:6px"><span>整体掌握度</span><span>' + ov.mastery + '%</span></div>' +
        '<div class="bar"><i style="width:' + ov.mastery + '%;background:' + masteryColor(ov.mastery) + '"></i></div>' +
      "</div>";

    var weakRows = kps.filter(function(e){ return e.level !== "good"; }).slice(0, 12);
    var rankInner = weakRows.length ? weakRows.map(function(e){
        return '<div class="kp-row" data-kp="' + esc(e.kp) + '">' +
          '<div class="kp-name">' + esc(e.kp) + levelTag(e.mastery) + "</div>" +
          '<div class="kp-bar"><div class="bar"><i style="width:' + e.mastery + '%;background:' + masteryColor(e.mastery) + '"></i></div></div>' +
          '<div class="kp-metrics">错' + e.count + "题 · 错" + e.wrong + "次</div>" +
          '<button class="mini-btn" data-kp-note="' + esc(e.kp) + '">📖 讲解</button>' +
        "</div>";
      }).join("") : '<p class="hint" style="margin:0">太棒了，暂时没有薄弱知识点！</p>';

    var subInner = subjectAgg().map(function(e){
      return '<div style="margin-bottom:10px">' +
        '<div style="display:flex;justify-content:space-between;font-weight:800;font-size:13px;margin-bottom:5px">' +
          "<span>" + (SUBJECT_EMOJI[e.subject] || "") + " " + esc(e.subject) + "</span>" +
          "<span>" + e.mastery + "% · " + e.count + "题</span></div>" +
        '<div class="bar"><i style="width:' + e.mastery + '%;background:' + subjectColor(e.subject) + '"></i></div></div>';
    }).join("");

    var causeInner = "";
    var causes = causeAgg();
    if (causes.length) {
      var tot2 = causes.reduce(function(s, e){ return s + e.count; }, 0) || 1;
      var unclassified = causes.reduce(function(s, e){ return s + (e.key ? 0 : e.count); }, 0);
      var top = causes.filter(function(e){ return e.key; })[0];
      var causeBars = causes.map(function(e){
        var c = e.info ? e.info.color : "#b2bec3";
        var em = e.info ? e.info.emoji : "❔";
        return '<div style="margin-bottom:10px">' +
          '<div style="display:flex;justify-content:space-between;font-weight:800;font-size:13px;margin-bottom:5px">' +
            "<span>" + em + " " + esc(e.label) + "</span>" +
            "<span>" + Math.round(e.count / tot2 * 100) + "% · " + e.count + "题</span></div>" +
          '<div class="bar"><i style="width:' + Math.round(e.count / tot2 * 100) + "%;background:" + c + '"></i></div></div>';
      }).join("");
      var insight = top ? '<p class="hint" style="margin:10px 0 0">💡 最常见错因：<b>' + esc(top.label) + "</b>（" + top.count + " 道）。" + esc(top.info.advice || "") + "</p>" : "";
      var backfill = unclassified ? '<button class="mini-btn" id="backfillCauseBtn" style="margin-top:10px">🤖 归类未标注的 ' + unclassified + " 道题</button>" : "";
      causeInner = causeBars + insight + backfill;
    }

    var good = 0, mid = 0, weak = 0;
    kps.forEach(function(e){ if (e.level === "good") good++; else if (e.level === "mid") mid++; else weak++; });
    var tot = kps.length || 1;
    var distInner = '<div class="dist-bar">' +
        '<i style="width:' + (good / tot * 100) + '%;background:var(--green)"></i>' +
        '<i style="width:' + (mid / tot * 100) + '%;background:var(--yellow)"></i>' +
        '<i style="width:' + (weak / tot * 100) + '%;background:var(--pink)"></i>' +
      "</div>" +
      '<div class="dist-legend">' +
        '<span><span class="dot" style="background:var(--green)"></span>已掌握 ' + good + "</span>" +
        '<span><span class="dot" style="background:var(--yellow)"></span>巩固中 ' + mid + "</span>" +
        '<span><span class="dot" style="background:var(--pink)"></span>薄弱 ' + weak + "</span>" +
      "</div>";

    var wk = weeklyInflow(6);
    var maxC = Math.max(1, Math.max.apply(null, wk.map(function(b){ return b.count; })));
    var sparkInner = '<div class="spark">' + wk.map(function(b){
        var h = Math.round(b.count / maxC * 80);
        return '<div class="spark-col"><span class="spark-num">' + b.count + "</span>" +
          '<span class="spark-bar" style="height:' + h + 'px"></span>' +
          '<span class="spark-x">' + b.label + "</span></div>";
      }).join("") + "</div>";

    var DAY = 86400000;
    var nowT = Date.now();
    var sched = kpSchedule(nowT);
    var dueKps = sched.filter(function(e){ return e.dueCount > 0; });
    var todayRows = dueKps.length ? dueKps.map(function(e){
        return '<div class="kp-row" style="cursor:default">' +
          '<div class="kp-name">' + esc(e.kp) + levelTag(e.mastery) + "</div>" +
          '<div class="kp-metrics">' + e.dueCount + " 道待复习 · 共 " + e.total + " 题</div>" +
          '<button class="mini-btn" data-kp-note="' + esc(e.kp) + '">📖 讲解</button>' +
          '<button class="mini-btn ok" data-review-kp="' + esc(e.kp) + '">开始复习</button>' +
        "</div>";
      }).join("") : '<p class="hint" style="margin:0">今天没有到期的知识点，继续保持！</p>';
    var upMap = {};
    sched.forEach(function(e){
      if (e.dueCount > 0 || !e.nextAt || e.nextAt > nowT + 7 * DAY) return;
      var k = dayKey(new Date(e.nextAt));
      (upMap[k] = upMap[k] || []).push(e.kp);
    });
    var wd = "日一二三四五六";
    var upKeys = Object.keys(upMap).sort();
    var upInner = upKeys.length ? upKeys.map(function(k){
        var dt = new Date(k + "T12:00:00");
        return '<div class="sched-line"><span class="sched-day">' + (dt.getMonth() + 1) + "/" + dt.getDate() + " 周" + wd[dt.getDay()] + "</span>" +
          '<span class="sched-kps">' + upMap[k].map(esc).join("、") + "</span></div>";
      }).join("") : '<p class="hint" style="margin:0">未来 7 天暂无安排</p>';

    var attackQ = statsBase().filter(function(q){ return (q.wrongCount || 1) >= 3; })
      .sort(function(a, b){ return (b.wrongCount || 1) - (a.wrongCount || 1); }).slice(0, 8);
    var attackInner = attackQ.length ? attackQ.map(function(q){
        var t = q.text ? (q.text.length > 40 ? q.text.slice(0, 40) + "…" : q.text) : "（无文字）";
        return '<div class="attack-block" data-attack="' + q.id + '">' +
          '<div class="attack-item">' +
            '<div class="attack-txt"><div class="t">' + esc(t) + "</div>" +
            '<div class="kp-metrics">' + esc(q.subject || "其他") + " · 错 " + (q.wrongCount || 1) + " 次</div></div>" +
            '<button class="mini-btn" data-gen-variants="' + q.id + '">生成同类题</button>' +
          "</div></div>";
      }).join("") : '<p class="hint" style="margin:0">暂时没有反复出错的题，很不错！</p>';

    var row1 = '<div class="stats-row">' + header +
        statsPanel("🔥 今日复习", renderTodayInner()) +
        statsPanel("💪 重点攻克（反复出错的题）", attackInner) +
      "</div>";
    var overviewPanel = statsPanel("📈 学情总览", cards);
    var row2 = '<div class="stats-row">' +
        statsPanel("🔁 复习掌握分布（共 " + kps.length + " 个知识点）", distInner) +
        statsPanel("📚 各科目掌握度", subInner) +
        statsPanel("🔎 错因分布", causeInner) +
      "</div>";
    var trendPanel = statsPanel("📅 近 6 周错题新增趋势", sparkInner);
    var rankPanel = statsPanel("🎯 薄弱知识点排行（点一下去复习）", rankInner);
    var schedPanel = statsPanel("🗓️ 知识点复习日程",
      '<h4 class="sched-sub">今天要复习</h4>' + todayRows +
      '<h4 class="sched-sub" style="margin-top:14px">未来 7 天</h4>' + upInner);

    el.innerHTML = row1 + overviewPanel + row2 + trendPanel + rankPanel + schedPanel;
    fillPills();
  }
