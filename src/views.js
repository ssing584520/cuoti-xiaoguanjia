  function renderChip(){
    var p = currentProfile();
    if (p){
      $("#chipAvatar").textContent = p.avatar || "🐣";
      $("#chipName").textContent = p.name || "孩子";
    } else {
      $("#chipAvatar").textContent = "🐣";
      $("#chipName").textContent = "选择孩子";
    }
  }

  function renderSourceDatalist(){
    var el = $("#sourceOptions");
    el.innerHTML = uniqueSources(state.questions).map(function(s){
      return '<option value="' + esc(s) + '"></option>';
    }).join("");
  }

  function renderSubjectPills(container, filter, onChange){
    var subs = uniqueSubjects(state.questions);
    if (filter.subject !== "全部" && subs.indexOf(filter.subject) < 0) filter.subject = "全部";
    var html = '<button class="pill ' + (filter.subject === "全部" ? "active" : "") + '" data-subject="全部">全部</button>';
    html += subs.map(function(s){
      return '<button class="pill ' + (filter.subject === s ? "active" : "") + '" data-subject="' + esc(s) + '">' +
        (SUBJECT_EMOJI[s] || "") + " " + esc(s) + "</button>";
    }).join("");
    container.innerHTML = html;
    container.onclick = function(e){
      var b = e.target.closest("button[data-subject]");
      if (!b) return;
      filter.subject = b.dataset.subject;
      onChange();
    };
  }
  function renderSubjectSelect(select, filter, onChange){
    if (!select) return;
    var subs = uniqueSubjects(state.questions);
    if (filter.subject !== "全部" && subs.indexOf(filter.subject) < 0) filter.subject = "全部";
    var html = '<option value="全部">全部科目</option>';
    html += subs.map(function(s){
      return '<option value="' + esc(s) + '"' + (s === filter.subject ? " selected" : "") + ">" + (SUBJECT_EMOJI[s] || "") + " " + esc(s) + "</option>";
    }).join("");
    select.innerHTML = html;
    select.value = filter.subject;
    select.onchange = function(){ filter.subject = select.value; if (onChange) onChange(); };
  }
  function renderStatusPills(container, filter, onChange){
    var html = '<button class="pill ' + (filter.review === "全部" ? "active" : "") + '" data-review="全部">全部</button>';
    html += '<button class="pill ' + (filter.review === "due" ? "active" : "") + '" data-review="due">⏰ 待复习</button>';
    html += '<button class="pill ' + (filter.review === "mastered" ? "active" : "") + '" data-review="mastered">✅ 已掌握</button>';
    container.innerHTML = html;
    container.onclick = function(e){
      var b = e.target.closest("button[data-review]");
      if (!b) return;
      filter.review = b.dataset.review;
      onChange();
    };
  }
  function updateReviewBanner(){
    var el = $("#reviewBanner");
    if (!el) return;
    var due = state.questions.filter(isDueQ);
    if (!due.length) {
      el.classList.remove("show");
      return;
    }
    el.innerHTML = '⏰ 有 <b>' + due.length + '</b> 道错题已到复习时间' +
      ' <button class="mini-btn" id="reviewBannerGo">查看待复习</button>';
    el.classList.add("show");
    var btn = $("#reviewBannerGo");
    if (btn) btn.onclick = function(){
      bankFilter.review = "due";
      renderBank();
    };
  }
  function renderKnowledgePointSelect(select, filter, onChange){
    var kps = uniqueKnowledgePoints(state.questions);
    if (filter.kp !== "全部" && kps.indexOf(filter.kp) < 0) filter.kp = "全部";
    var html = '<option value="全部">全部知识点</option>';
    html += kps.map(function(k){
      return '<option value="' + esc(k) + '"' + (k === filter.kp ? " selected" : "") + ">" + esc(k) + "</option>";
    }).join("");
    select.innerHTML = html;
    select.value = filter.kp;
    select.onchange = function(){ filter.kp = select.value; if (onChange) onChange(); };
  }
  function renderSourceSelect(select, filter, onChange){
    var srcs = uniqueSources(state.questions);
    var cur = filter.source;
    var html = '<option value="全部">全部来源</option>';
    html += srcs.map(function(s){
      return '<option value="' + esc(s) + '"' + (s === cur ? " selected" : "") + ">" + esc(s) + "</option>";
    }).join("");
    select.innerHTML = html;
    if (srcs.indexOf(cur) < 0) filter.source = "全部";
    select.value = filter.source;
    select.onchange = function(){ filter.source = select.value; onChange(); };
  }
  function causeOptionsHTML(selected){
    var html = '<option value="">未归类</option>';
    html += ERROR_CAUSES.map(function(c){
      return '<option value="' + c.key + '"' + (c.key === selected ? " selected" : "") + ">" + c.emoji + " " + c.label + "</option>";
    }).join("");
    return html;
  }
  function renderCauseSelect(select, filter, onChange){
    if (!select) return;
    var used = {};
    state.questions.forEach(function(q){ if (q.cause) used[q.cause] = 1; });
    var html = '<option value="全部">全部错因</option>';
    html += ERROR_CAUSES.filter(function(c){ return used[c.key]; }).map(function(c){
      return '<option value="' + c.key + '"' + (c.key === filter.cause ? " selected" : "") + ">" + c.emoji + " " + c.label + "</option>";
    }).join("");
    if (filter.cause !== "全部" && !used[filter.cause]) filter.cause = "全部";
    select.innerHTML = html;
    select.value = filter.cause;
    select.onchange = function(){ filter.cause = select.value; onChange(); };
  }

  function bankFiltered(){
    return state.questions.filter(function(q){
      if (bankFilter.subject !== "全部" && q.subject !== bankFilter.subject) return false;
      if (bankFilter.source !== "全部" && (q.source || "") !== bankFilter.source) return false;
      if (bankFilter.review === "due" && !isDueQ(q)) return false;
      if (bankFilter.review === "mastered" && isDueQ(q)) return false;
      if (bankFilter.kp !== "全部" && (q.knowledgePoints || []).indexOf(bankFilter.kp) < 0) return false;
      if (bankFilter.cause && bankFilter.cause !== "全部" && (q.cause || "") !== bankFilter.cause) return false;
      return true;
    }).sort(function(a, b){ return (b.createdAt || 0) - (a.createdAt || 0); });
  }

  function qCardHTML(q){
    var kp = (q.knowledgePoints || []).map(function(k){ return '<span class="tag">' + esc(k) + "</span>"; }).join("");
    var txt = q.text || "";
    var shortTxt = txt.length > 120 ? txt.slice(0, 120) + "…" : txt;
    var thumb = q.thumbDataUrl || q.cropDataUrl || "";
    return '<article class="q-card" data-id="' + q.id + '">' +
      '<div class="q-thumb">' + (thumb ? '<img src="' + thumb + '" loading="lazy" decoding="async" alt="题目图片">' : '<span class="no-img">无图片</span>') + "</div>" +
      '<div class="q-body">' +
        '<div class="q-top"><span class="badge" style="background:' + subjectColor(q.subject) + '">' + esc(q.subject || "其他") + "</span>" +
        (q.source ? '<span class="q-source">📍 ' + esc(q.source) + "</span>" : "") +
        (q.cause && causeInfo(q.cause) ? '<span class="q-cause" style="background:' + causeInfo(q.cause).color + '22;color:' + causeInfo(q.cause).color + '">' + causeInfo(q.cause).emoji + " " + esc(causeInfo(q.cause).label) + "</span>" : "") +
        (isDueQ(q) ? '<span class="q-status due">⏰ 待复习</span>' : '<span class="q-status mastered">✅ 已掌握</span>') + "</div>" +
        (shortTxt ? '<p class="q-text">' + esc(shortTxt) + "</p>" : "") +
        (kp ? '<div class="tags">' + kp + "</div>" : "") +
        (q.errorReason ? '<p class="q-reason">💡 ' + esc(q.errorReason) + "</p>" : "") +
        '<div class="q-foot"><span class="wrong-count">错 ' + (q.wrongCount || 1) + " 次</span></div>" +
      "</div>" +
      '<div class="q-actions">' +
        '<button class="mini-btn" data-act="edit">编辑</button>' +
        '<button class="mini-btn" data-act="ask">追问</button>' +
        '<button class="mini-btn" data-act="wrong">+1 错</button>' +
        '<button class="mini-btn ok" data-act="review">复习</button>' +
        '<button class="mini-btn danger" data-act="del">删除</button>' +
      "</div>" +
    "</article>";
  }

  function emptyState(text){
    return '<div class="panel empty"><div class="em">' + mascotSVG() + "</div><p>" + esc(text) + "</p></div>";
  }

  function renderBank(){
    renderStatusPills($("#bankStatusPills"), bankFilter, renderBank);
    renderSubjectPills($("#bankSubjectPills"), bankFilter, renderBankList);
    renderSourceSelect($("#bankSource"), bankFilter, renderBankList);
    renderKnowledgePointSelect($("#bankKP"), bankFilter, renderBankList);
    renderCauseSelect($("#bankCause"), bankFilter, renderBankList);
    updateReviewBanner();
    renderBankList();
  }

  function renderBankList(){
    var list = bankFiltered();
    $("#bankCount").textContent = list.length + " 道";
    var el = $("#bankList");
    if (!state.currentProfileId) {
      el.innerHTML = emptyState("先点右上角，添加一个孩子的档案吧～");
      return;
    }
    if (!list.length) {
      el.innerHTML = emptyState(state.questions.length ? "没有符合条件的错题" : "还没有错题，去录入第一道吧～");
      return;
    }
    el.innerHTML = '<div class="card-grid">' + list.map(qCardHTML).join("") + "</div>";
  }

  function paperFiltered(){
    return state.questions.filter(function(q){
      if (paperFilter.subject !== "全部" && q.subject !== paperFilter.subject) return false;
      if (paperFilter.source !== "全部" && (q.source || "") !== paperFilter.source) return false;
      if (paperFilter.kp !== "全部" && (q.knowledgePoints || []).indexOf(paperFilter.kp) < 0) return false;
      return true;
    }).sort(function(a, b){ return (a.createdAt || 0) - (b.createdAt || 0); });
  }

  function renderPaper(){
    renderSubjectPills($("#paperSubjectPills"), paperFilter, renderPaper);
    renderSourceSelect($("#paperSource"), paperFilter, renderPaperList);
    renderKnowledgePointSelect($("#paperKP"), paperFilter, renderPaperList);
    renderPaperList();
  }

  function renderPaperList(){
    var list = paperFiltered();
    var sa = $("#paperSelectAll");
    if (sa) sa.checked = list.length > 0 && list.every(function(q){ return !!state.paperSelected[q.id]; });
    var el = $("#paperPickList");
    if (!state.currentProfileId) {
      el.innerHTML = '<p class="hint">先添加孩子档案～</p>';
      updatePaperCount();
      return;
    }
    if (!list.length) {
      el.innerHTML = '<p class="hint">没有符合条件的题目</p>';
      updatePaperCount();
      return;
    }
    el.innerHTML = list.map(function(q){
      var checked = state.paperSelected[q.id] ? " checked" : "";
      return '<label class="pick-row">' +
        '<input type="checkbox" data-id="' + q.id + '"' + checked + ">" +
        (q.thumbDataUrl || q.cropDataUrl ? '<img class="pick-thumb" loading="lazy" decoding="async" src="' + (q.thumbDataUrl || q.cropDataUrl) + '" alt="">' : "") +
        '<span class="badge" style="background:' + subjectColor(q.subject) + '">' + esc(q.subject || "其他") + "</span>" +
        '<span class="pick-text">' + (esc((q.text || "").slice(0, 80)) || "（无文字）") + "</span>" +
        (q.source ? '<span class="pick-src">' + esc(q.source) + "</span>" : "") +
      "</label>";
    }).join("");
    updatePaperCount();
  }

  function updatePaperCount(){
    var n = Object.keys(state.paperSelected).filter(function(k){ return state.paperSelected[k]; }).length;
    $("#paperSelCount").textContent = "已选 " + n + " 道";
  }

  function subjectOptionsHTML(selected){
    return SUBJECTS.map(function(s){
      return '<option value="' + s + '"' + (s === selected ? " selected" : "") + ">" + (SUBJECT_EMOJI[s] || "") + " " + s + "</option>";
    }).join("");
  }

  function openEdit(q){
    $("#editId").value = q.id;
    $("#editSubject").innerHTML = subjectOptionsHTML(q.subject || "其他");
    $("#editSubject").value = q.subject || "其他";
    $("#editCause").innerHTML = causeOptionsHTML(q.cause || "");
    $("#editCause").value = q.cause || "";
    $("#editSource").value = q.source || "";
    $("#editText").value = q.text || "";
    $("#editReason").value = q.errorReason || "";
    $("#editKP").value = (q.knowledgePoints || []).join("，");
    $("#editAnswer").value = q.answer || "";
    var figChk = $("#editHasFig");
    if (figChk) figChk.checked = !!q.hasFigure;
    $("#editThumb").innerHTML = (q.figDataUrl || q.cropDataUrl) ? '<img src="' + (q.figDataUrl || q.cropDataUrl) + '" loading="lazy" decoding="async" alt="">' : "";
    openModal("#editModal");
  }
  function saveEdit(){
    var id = $("#editId").value;
    var q = null;
    for (var i = 0; i < state.questions.length; i++) if (state.questions[i].id === id) q = state.questions[i];
    if (!q) return;
    var oldSig = [q.text, q.answer, q.subject, (q.knowledgePoints || []).join(","), q.hasFigure].join("");
    q.subject = $("#editSubject").value || "其他";
    q.cause = $("#editCause").value || "";
    q.source = $("#editSource").value.trim();
    q.text = $("#editText").value.trim();
    q.errorReason = $("#editReason").value.trim();
    q.knowledgePoints = normalizeKP($("#editKP").value);
    q.answer = $("#editAnswer").value.trim();
    var figChk = $("#editHasFig");
    if (figChk) q.hasFigure = !!figChk.checked;
    var newSig = [q.text, q.answer, q.subject, (q.knowledgePoints || []).join(","), q.hasFigure].join("");
    if (newSig !== oldSig) { q.redoSet = null; q.altVariants = null; q.detectVariants = null; }   // 题目变了，重做/变式/检测缓存需重生成
    dbPut("questions", q).then(function(){
      closeModal("#editModal");
      renderBank();
      renderPaper();
      renderSourceDatalist();
      toast("已保存", "ok");
    }).catch(function(err){ toast("保存失败：" + err.message, "err"); });
  }
  function deleteQuestion(id){
    if (!window.confirm("确定删除这道错题吗？")) return;
    dbDelete("questions", id).then(function(){
      state.questions = state.questions.filter(function(q){ return q.id !== id; });
      delete state.paperSelected[id];
      renderBank();
      renderPaper();
      renderSourceDatalist();
      toast("已删除");
    });
  }
  function bumpWrong(q){
    q.wrongCount = (q.wrongCount || 1) + 1;
    q.lastWrongAt = Date.now();
    q.nextReviewAt = Date.now();
    dbPut("questions", q).then(function(){
      renderBank();
      toast("已记录一次错误，继续加油！", "ok");
    });
  }

  function buildPaperDoc(qs, mode, title, variantsMap, gapMm){
    var prof = currentProfile();
    var date = new Date().toLocaleDateString("zh-CN");
    var gap = Number(gapMm) || 0;
    var blank = gap > 0 ? '<div class="p-blank" style="height:' + gap + 'mm"></div>' : "";
    var items = qs.map(function(q, i){
      var showImg = questionImageUrl(q);
      var img = showImg ? '<div class="p-img"><img src="' + showImg + '" alt=""></div>' : "";
      var text = '<div class="p-text">' + (q.text ? esc(q.text) : "（此题暂无文字，请先在错题本中补全）") + img + "</div>";
      var ans = "";
      if (mode === "review") {
        ans = '<div class="p-ans">' +
          (q.errorReason ? "<p><b>错因：</b>" + esc(q.errorReason) + "</p>" : "") +
          ((q.knowledgePoints && q.knowledgePoints.length) ? "<p><b>知识点：</b>" + q.knowledgePoints.map(function(k){ return esc(k); }).join("、") + "</p>" : "") +
          (q.answer ? "<p><b>参考：</b>" + esc(q.answer) + "</p>" : "") +
        "</div>";
      }
      var vs = (variantsMap && variantsMap[q.id]) || [];
      var vhtml = "";
      if (vs.length) {
        vhtml = '<div class="p-variants"><div class="p-vtitle">举一反三</div>' + vs.map(function(v, j){
          return '<div class="p-vitem">' +
            '<div class="p-vq"><b>变式' + (j + 1) + '：</b>' + esc(v.question) + "</div>" + blank +
            (mode === "review" && v.answer ? '<div class="p-vans">答案：' + esc(v.answer) + "</div>" : "") +
          "</div>";
        }).join("") + "</div>";
      }
      return '<div class="p-item"><div class="p-q"><span class="p-num">' + (i + 1) + ".</span>" + text + "</div>" + blank + ans + vhtml + "</div>";
    }).join("");
    var header = '<div class="paper-title">' + esc(title) + "</div>" +
      '<div class="paper-meta">' +
        "<span>姓名：__________</span>" +
        "<span>" + esc(prof ? (prof.name || "") + " " + (prof.grade || "") : "") + "</span>" +
        "<span>日期：" + date + "</span>" +
        "<span>用时：______　得分：______</span>" +
      "</div>";
    return '<div class="paper">' + header + items + "</div>";
  }

  function selectedQuestions(){
    var qs = state.questions.filter(function(q){ return state.paperSelected[q.id]; });
    qs.sort(function(a, b){ return (a.createdAt || 0) - (b.createdAt || 0); });
    return qs;
  }

  function showPaperPreview(html){
    lastPaperHTML = html;
    var preview = $("#paperPreview");
    preview.innerHTML = '<div class="preview-bar no-print"><span>📄 预览（打印时自动隐藏本栏）</span>' +
      '<div class="editor-tools">' +
        '<button class="btn btn-sm btn-primary" id="previewPrint">🖨️ 打印</button>' +
        '<button class="btn btn-sm" id="previewClose">关闭预览</button>' +
      "</div></div>" + lastPaperHTML;
    paperPreviewOpen = true;
    var paperTab = document.querySelector('.tab[data-view="paper"]');
    var onPaper = !!(paperTab && paperTab.classList.contains("active"));
    preview.classList.toggle("show", onPaper);
    $("#previewPrint").onclick = doPrint;
    $("#previewClose").onclick = function(){ preview.classList.remove("show"); paperPreviewOpen = false; };
    if (onPaper) preview.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function generatePaper(){
    var qs = selectedQuestions();
    if (!qs.length) { toast("先勾选要组卷的题目吧", "err"); return Promise.resolve(false); }
    var mode = $("#paperModeInput").value;
    var title = $("#paperTitleInput").value.trim() || "错题练习卷";
    var gap = $("#paperGapInput") ? $("#paperGapInput").value : 0;
    var withVariants = $("#paperVariants") && $("#paperVariants").checked;
    if (!withVariants) {
      showPaperPreview(buildPaperDoc(qs, mode, title, null, gap));
      toast("试卷已生成，可打印或下载", "ok");
      return Promise.resolve(true);
    }
    if (!hasAIConfig(getAIConfig())) {
      toast("生成举一反三需要先设置 AI 接口", "err");
      openModal("#settingsModal");
      return Promise.resolve(false);
    }
    var btn = $("#genPaperBtn");
    var status = $("#paperGenStatus");
    var map = {};
    var i = 0;
    function setStatus(t){ if (status) status.textContent = t; }
    if (btn) btn.disabled = true;
    return new Promise(function(resolve){
      function step(){
        if (i >= qs.length) {
          if (btn) btn.disabled = false;
          setStatus("");
          showPaperPreview(buildPaperDoc(qs, mode, title, map, gap));
          toast("试卷已生成，可打印或下载", "ok");
          resolve(true);
          return;
        }
        var q = qs[i];
        if (!q.text) {
          map[q.id] = [];
          i++;
          step();
          return;
        }
        setStatus("正在生成举一反三 " + (i + 1) + " / " + qs.length + "…");
        getAltVariants(q, 2).then(function(list){
          map[q.id] = list;
        }).catch(function(err){
          console.warn("[variants] 生成失败", err);
          map[q.id] = [];
        }).then(function(){
          i++;
          step();
        });
      }
      step();
    });
  }

  function doPrint(){
    if (!lastPaperHTML) {
      generatePaper().then(function(ok){
        if (ok) setTimeout(function(){ window.print(); }, 120);
      });
      return;
    }
    $("#paperPreview").classList.add("show");
    paperPreviewOpen = true;
    setTimeout(function(){ window.print(); }, 80);
  }

  function downloadPaper(){
    if (!lastPaperHTML) {
      generatePaper().then(function(ok){ if (ok) downloadPaperNow(); });
      return;
    }
    downloadPaperNow();
  }

  var PAPER_DOC_CSS = "<style>" +
    "body{font-family:'Microsoft YaHei',sans-serif;color:#111;margin:24px;line-height:1.7}" +
    ".paper-title{text-align:center;font-size:24px;font-weight:900;letter-spacing:2px;margin-bottom:6px}" +
    ".paper-meta{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px 18px;font-size:13px;border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:18px}" +
    ".p-item{padding:14px 0;border-bottom:1px dashed #cfcfcf;page-break-inside:avoid}" +
    ".p-q{display:flex;gap:10px;align-items:flex-start}" +
    ".p-num{font-weight:900}" +
    ".p-text{white-space:pre-wrap;font-size:14px;flex:1}" +
    ".p-img img{max-width:100%;max-height:75mm;object-fit:contain;display:block;margin:6px 0}" +
    ".p-ans{margin-top:8px;padding:9px 12px;background:#f7f7f7;border-left:4px solid #5aa9ff;border-radius:6px;font-size:13px}" +
    ".p-variants{margin-top:10px;padding:10px 12px;background:#fbfdff;border:1px dashed #b9d3f5;border-radius:8px}" +
    ".p-vtitle{font-weight:900;font-size:13px;color:#2b6cd4;margin-bottom:4px}" +
    ".p-vitem{margin-top:6px}" +
    ".p-vq{white-space:pre-wrap;font-size:13.5px;line-height:1.7}" +
    ".p-vans{margin-top:3px;font-size:12.5px;color:#555;white-space:pre-wrap}" +
    ".p-blank{display:block;width:100%}" +
    "@media print{@page{size:A4;margin:14mm}}" +
    "</style>";

  function downloadPaperNow(){
    var title = $("#paperTitleInput").value.trim() || "错题练习卷";
    var css = PAPER_DOC_CSS;
    var doc = "<!DOCTYPE html><html lang='zh-CN'><head><meta charset='utf-8'><title>" + esc(title) + "</title>" + css + "</head><body>" + lastPaperHTML + "</body></html>";
    downloadBlob(new Blob([doc], { type: "text/html;charset=utf-8" }), title + ".html");
  }

  function renderProfileList(){
    dbGetAll("questions").then(function(all){
      var counts = {};
      all.forEach(function(q){ counts[q.profileId] = (counts[q.profileId] || 0) + 1; });
      var el = $("#profileList");
      if (!state.profiles.length) {
        el.innerHTML = '<p class="hint">还没有孩子档案，先在下面添加一个吧～</p>';
        return;
      }
      el.innerHTML = state.profiles.map(function(p){
        var active = p.id === state.currentProfileId;
        return '<div class="profile-item' + (active ? " active" : "") + '">' +
          '<div class="pi-avatar">' + esc(p.avatar || "🐣") + "</div>" +
          '<div class="pi-info"><b>' + esc(p.name) + "</b><span>" + esc(p.grade || "") + " · " + (counts[p.id] || 0) + " 道错题</span></div>" +
          '<button class="mini-btn" data-select="' + p.id + '">' + (active ? "使用中" : "切换") + "</button>" +
          '<button class="mini-btn danger" data-del="' + p.id + '">删除</button>' +
        "</div>";
      }).join("");
    });
  }
  function renderAvatarPicker(){
    var el = $("#avatarPicker");
    el.innerHTML = AVATARS.map(function(a){
      return '<button class="avatar-opt' + (a === state.newAvatar ? " active" : "") + '" data-avatar="' + a + '">' + a + "</button>";
    }).join("");
  }
  function addChild(){
    var name = $("#newChildName").value.trim();
    if (!name) { toast("给孩子起个名字吧", "err"); return; }
    var p = {
      id: genId(),
      name: name,
      grade: $("#newChildGrade").value,
      avatar: state.newAvatar,
      createdAt: Date.now()
    };
    dbPut("profiles", p).then(function(){
      state.profiles.push(p);
      $("#newChildName").value = "";
      closeModal("#profileModal");
      toast("已添加 " + name, "ok");
      celebrate();
      return switchProfile(p.id);
    }).catch(function(err){ toast("添加失败：" + err.message, "err"); });
  }
  function deleteProfile(id){
    var p = null;
    for (var i = 0; i < state.profiles.length; i++) if (state.profiles[i].id === id) p = state.profiles[i];
    if (!p) return;
    if (!window.confirm("删除孩子「" + p.name + "」会同时删除其所有错题，确定吗？")) return;
    dbGetAll("questions").then(function(all){
      var tasks = all.filter(function(q){ return q.profileId === id; }).map(function(q){ return dbDelete("questions", q.id); });
      tasks.push(dbDelete("profiles", id));
      return Promise.all(tasks);
    }).then(function(){
      state.profiles = state.profiles.filter(function(x){ return x.id !== id; });
      if (state.currentProfileId === id) {
        state.currentProfileId = state.profiles[0] ? state.profiles[0].id : null;
        localStorage.setItem(CURRENT_KEY, state.currentProfileId || "");
        state.paperSelected = {};
        bankFilter = { subject: "全部", source: "全部", kp: "全部", review: "全部", cause: "全部" };
        paperFilter = { subject: "全部", source: "全部", kp: "全部" };
      }
      renderChip();
      renderProfileList();
      return loadQuestions().then(function(){ renderBank(); renderPaper(); renderSourceDatalist(); });
    }).catch(function(err){ toast("删除失败：" + err.message, "err"); });
  }

  var followupQId = null;
  function findQuestion(id){
    for (var i = 0; i < state.questions.length; i++) if (state.questions[i].id === id) return state.questions[i];
    return null;
  }
  function renderFollowup(){
    var q = findQuestion(followupQId);
    var box = $("#followupList");
    if (!q) { box.innerHTML = ""; return; }
    $("#followupQText").textContent = (q.text || "（这道题没有文字）").slice(0, 120);
    var list = q.followups || [];
    box.innerHTML = list.length ? list.map(function(h){
      return '<div class="qa-item q"><span class="qa-role">你</span>' + esc(h.q) + "</div>" +
        '<div class="qa-item a"><span class="qa-role">小老师</span>' + esc(h.a) + "</div>";
    }).join("") : '<div class="qa-empty">还没有追问，问问这道题吧～</div>';
    box.scrollTop = box.scrollHeight;
  }
  function openFollowup(id){
    followupQId = id;
    $("#followupInput").value = "";
    renderFollowup();
    openModal("#followupModal");
  }
  function sendFollowup(){
    var q = findQuestion(followupQId);
    if (!q) return;
    var input = $("#followupInput");
    var text = input.value.trim();
    if (!text) { toast("先输入你的问题", "err"); return; }
    if (!hasAIConfig(getAIConfig())) { toast("请先在设置里配置 AI 接口", "err"); openModal("#settingsModal"); return; }
    var btn = $("#followupSendBtn");
    btn.disabled = true;
    var box = $("#followupList");
    box.insertAdjacentHTML("beforeend",
      '<div class="qa-item q"><span class="qa-role">你</span>' + esc(text) + "</div>" +
      '<div class="qa-item pending" id="followupPending">小老师正在思考…</div>');
    box.scrollTop = box.scrollHeight;
    input.value = "";
    var history = (q.followups || []).slice();
    askFollowup(q, text, history).then(function(ans){
      if (!q.followups) q.followups = [];
      q.followups.push({ q: text, a: ans, at: Date.now() });
      return dbPut("questions", q).then(renderFollowup);
    }).catch(function(err){
      var pend = $("#followupPending");
      if (pend) pend.remove();
      box.insertAdjacentHTML("beforeend",
        '<div class="qa-item a" style="border-color:#ffc9d6"><span class="qa-role">小老师</span>追问失败：' + esc(err && err.message ? err.message : String(err)) + "</div>");
      box.scrollTop = box.scrollHeight;
    }).then(function(){ btn.disabled = false; });
  }

  var kpNoteKp = "";
  function openKPNote(kp){
    kp = String(kp || "").trim();
    if (!kp) return;
    kpNoteKp = kp;
    $("#kpNoteKp").textContent = kp;
    openModal("#kpNoteModal");
    loadKPNote(kp, false);
  }
  function loadKPNote(kp, force){
    var body = $("#kpNoteBody");
    var cached = force ? null : getKPNote(kp);
    if (cached){
      body.innerHTML = '<div class="kpnote-text">' + esc(cached.text) + "</div>";
      return;
    }
    if (!hasAIConfig(getAIConfig())){
      body.innerHTML = '<p class="err-note">还没有配置 AI 接口，暂时无法生成讲解。请先在设置里添加一个 AI 接口。</p>';
      return;
    }
    body.innerHTML = '<div class="qa-empty" style="display:flex;align-items:center;gap:10px;justify-content:center"><span class="spinner"></span>正在生成讲解…</div>';
    var samples = state.questions.filter(function(q){
      return q.text && (q.knowledgePoints || []).indexOf(kp) >= 0;
    }).map(function(q){ return q.text; });
    explainKP(kp, samples).then(function(text){
      if (kpNoteKp !== kp) return;
      saveKPNote(kp, text);
      body.innerHTML = '<div class="kpnote-text">' + esc(text) + "</div>";
    }).catch(function(err){
      if (kpNoteKp !== kp) return;
      body.innerHTML = '<p class="err-note">生成失败：' + esc(err && err.message ? err.message : String(err)) + "</p>";
    });
  }

  var redoQueue = [], redoIndex = 0, redoRevealed = false, redoKp = "";
  var redoSet = null;       // { original:{options,answer,explanation}, variants:[...] } —— 一次 AI 调用产出
  var redoSetErr = "";      // 选项生成失败提示
  var redoGrade = "";       // good | again —— 原题选择结果
  var redoPicked = false;   // 原题是否已作答
  var redoVarToken = 0;     // 异步防串台

  function resetRedoCard(){
    redoRevealed = false;
    redoSet = null;
    redoSetErr = "";
    redoGrade = "";
    redoPicked = false;
    redoVarToken++;
  }

  function startRedo(kp){
    var qs = kp
      ? statsBase().filter(function(q){ return isDueQ(q) && (q.knowledgePoints || []).indexOf(kp) >= 0; })
      : reviewSchedule(10);
    if (!qs.length) { toast("暂时没有可重做的错题", "err"); return; }
    redoQueue = qs.map(function(q){ return q.id; });
    redoIndex = 0;
    resetRedoCard();
    redoKp = kp || "";
    renderRedo();
    openModal("#redoModal");
  }
  function renderRedo(){
    var body = $("#redoBody");
    if (redoIndex >= redoQueue.length) {
      $("#redoHead").textContent = "";
      var src = detectSource();
      var done = '<div class="qa-empty">这一轮重做完成，真棒！🎉</div>';
      if (src) {
        done += '<p class="modal-note" style="text-align:center;margin-top:6px">要不要再来几道同类题，测测是不是真的会了？</p>' +
          '<div class="modal-actions" style="justify-content:center"><button class="btn btn-green" id="redoDetect">✏️ 出题检测一下</button></div>';
      }
      body.innerHTML = done;
      if (src) $("#redoDetect").onclick = function(){ startDetection(); };
      return;
    }
    var q = findQuestion(redoQueue[redoIndex]);
    if (!q) { redoIndex++; return renderRedo(); }
    $("#redoHead").textContent = (redoIndex + 1) + " / " + redoQueue.length;
    if (hasAIConfig(getAIConfig()) && !redoRevealed) renderRedoAI(q);
    else renderRedoLegacy(q);
  }

  // 没配 AI（或点了「直接看答案」）时的兜底：看答案 + 四档自评
  function renderRedoLegacy(q){
    var body = $("#redoBody");
    var html = '<div class="redo-q">';
    var imgUrl = questionImageUrl(q);
    if (imgUrl) html += '<img src="' + imgUrl + '" loading="lazy" decoding="async" alt="">';
    html += '<div class="redo-text">' + esc(q.text || "（这道题没有文字）") + "</div></div>";
    if (!redoRevealed) {
      html += '<div class="modal-actions"><button class="btn btn-green" id="redoShow">👀 显示答案</button></div>';
    } else {
      html += '<div class="redo-ans">' +
        (q.errorReason ? "<p><b>错因：</b>" + esc(q.errorReason) + "</p>" : "") +
        (q.answer ? "<p><b>参考：</b>" + esc(q.answer) + "</p>" : "") +
        "</div>" +
        '<div class="redo-grade"><span class="hint">这道题掌握得怎么样？</span><div class="redo-grade-btns">' +
          '<button class="mini-btn danger" data-grade="again">😵 忘了</button>' +
          '<button class="mini-btn warn" data-grade="hard">🤔 模糊</button>' +
          '<button class="mini-btn ok" data-grade="good">🙂 记得</button>' +
          '<button class="mini-btn" data-grade="easy">😎 简单</button>' +
        "</div></div>";
    }
    body.innerHTML = html;
    if (!redoRevealed) $("#redoShow").onclick = function(){ redoRevealed = true; renderRedo(); };
  }

  // 配了 AI 时：把原题做成单选题，点选即时判对错（判对错不调用 AI）
  function renderRedoAI(q){
    var body = $("#redoBody");
    var head = '<div class="redo-q">';
    var imgUrl = questionImageUrl(q);
    if (imgUrl) head += '<img src="' + imgUrl + '" loading="lazy" decoding="async" alt="">';
    head += '<div class="redo-text">' + esc(q.text || "（这道题没有文字）") + "</div></div>";

    if (redoSetErr) {
      body.innerHTML = head +
        '<p class="err-note">选项生成失败：' + esc(redoSetErr) + "</p>" +
        '<div class="modal-actions"><button class="btn" id="redoAnswerSkip">直接看答案</button><button class="btn btn-green" id="redoRetry">🔄 重试</button></div>';
      $("#redoAnswerSkip").onclick = function(){ redoRevealed = true; renderRedo(); };
      $("#redoRetry").onclick = function(){ redoSetErr = ""; renderRedo(); };
      return;
    }
    if (!redoSet) {
      body.innerHTML = head + '<div class="qa-empty" style="display:flex;align-items:center;gap:8px;justify-content:center;margin-top:12px"><span class="spinner"></span>正在生成选项…</div>';
      loadRedoSet(q);
      return;
    }
    var orig = redoSet.original;
    var last = redoIndex + 1 >= redoQueue.length;
    var variants = (redoSet.variants && redoSet.variants.length)
      ? renderVariantChoices(redoSet.variants)
      : '<p class="hint" style="margin:0">暂时没有生成出同类题。</p>';
    body.innerHTML = head +
      '<p class="hint" style="margin:6px 0 0">选出你认为正确的答案：</p>' +
      '<div id="redoOriginal"><div class="detect-item" data-vq-item="0">' + optionsHtml(orig.options, 0) +
        '<div class="vq-explain hidden" data-vq-explain="0"></div></div></div>' +
      '<h4 class="sched-sub" style="margin-top:16px">🔁 换道同类题巩固</h4>' +
      '<p class="hint" style="margin:0 0 6px">别在原题上背答案，选一选试试～</p>' +
      '<div id="redoVariants">' + variants + "</div>" +
      '<div class="modal-actions">' +
        '<button class="mini-btn" id="redoRegen"' + (redoPicked ? " disabled" : "") + ">🔄 重新生成</button>" +
        '<button class="btn" id="redoAnswerSkip">不会，看答案</button>' +
        '<button class="btn btn-green" id="redoNext"' + (redoPicked ? "" : " disabled") + ">" + (last ? "完成本轮 ▶" : "下一题 ▶") + "</button>" +
      "</div>";
    $("#redoAnswerSkip").onclick = function(){ redoRevealed = true; renderRedo(); };
    $("#redoRegen").onclick = function(){
      if (redoPicked) return;
      q.redoSet = null;
      redoSet = null;
      dbPut("questions", q);
      renderRedo();
    };
    $("#redoNext").onclick = function(){ if (redoPicked) nextRedoCard(); };
    wireVariantChoices($("#redoOriginal"), [orig], onOriginalPick);
    wireVariantChoices($("#redoVariants"), redoSet.variants || [], function(i, j, correct){
      if (correct < 0 || j !== correct) saveWrongVariant(redoSet.variants[i], q);
    });
  }
  // 原题选择后：按对错定档入 SRS，并允许进入下一题
  function onOriginalPick(i, j, correct, item){
    if (redoPicked) return;
    redoPicked = true;
    var q = findQuestion(redoQueue[redoIndex]);
    if (q) {
      redoGrade = (correct >= 0 && j === correct) ? "good" : "again";
      applyReview(q, redoGrade);
      logReviewDay(1);
      dbPut("questions", q);
      renderBank();
      renderStatsList();
    } else {
      redoGrade = "again";
    }
    var ex = item && item.querySelector('[data-vq-explain="0"]');
    if (ex) ex.insertAdjacentHTML("beforeend", '<div style="margin-top:4px;font-weight:800">' +
      (redoGrade === "good" ? "已记一次「记得」，下次复习间隔会拉长。" : "已记一次「忘了」，明天再复习一次。") + "</div>");
    var nx = $("#redoNext");
    if (nx) nx.disabled = false;
  }
  function nextRedoCard(){
    redoIndex++;
    resetRedoCard();
    renderRedo();
  }
  // 原题固定 → 选项也固定：首次生成后固化到题目上，之后直接复用（不再调用 AI）
  function loadRedoSet(q){
    if (q.redoSet && q.redoSet.original && q.redoSet.original.options && q.redoSet.original.options.length >= 2){
      redoSet = q.redoSet;
      renderRedo();
      return;
    }
    var token = redoVarToken;
    generateRedoSet(q).then(function(set){
      if (token !== redoVarToken) return;
      redoSet = set;
      q.redoSet = set;              // 固化，下次不再生成
      dbPut("questions", q);
      renderRedo();
    }).catch(function(err){
      if (token !== redoVarToken) return;
      redoSetErr = (err && err.message) ? err.message : String(err);
      renderRedo();
    });
  }

  // 把选择题渲染成点选式：有选项的即时判定；无选项的退回「看答案」
  function optionsHtml(options, group){
    return '<div class="vq-opt-list">' + (options || []).map(function(o, j){
      return '<button class="vq-opt" data-vq-opt="' + group + ":" + j + '"><b>' + "ABCD"[j] + ".</b> " + esc(o) + "</button>";
    }).join("") + "</div>";
  }
  function normalizeAnswerIndex(v, options){
    options = options || [];
    if (typeof v === "number") return (v >= 0 && v < options.length) ? v : -1;
    var s = String(v == null ? "" : v).trim();
    if (!s) return -1;
    if (/^[0-9]+$/.test(s)) { var n = parseInt(s, 10); return (n >= 0 && n < options.length) ? n : -1; }
    var m = s.match(/^[A-Da-d]/);
    if (m) { var idx = m[0].toUpperCase().charCodeAt(0) - 65; return (idx >= 0 && idx < options.length) ? idx : -1; }
    return options.indexOf(s);
  }
  // 变式题做错 → 自动收录进错题本（继承原题科目/知识点，按题干去重）
  function saveWrongVariant(v, src){
    if (!v) return;
    var text = String(v.question || "").trim();
    if (!text) return;
    if (!state.currentProfileId) { toast("先选择孩子档案", "err"); return; }
    for (var i = 0; i < state.questions.length; i++){
      if ((state.questions[i].text || "").trim() === text) return;   // 已在错题本，不重复收录
    }
    var correct = normalizeAnswerIndex(v.answer, v.options);
    var answerText = (correct >= 0 && v.options && v.options[correct]) ? v.options[correct] : (v.answer != null ? String(v.answer) : "");
    var q = {
      id: genId(),
      profileId: state.currentProfileId,
      createdAt: Date.now(),
      subject: (src && src.subject) || "其他",
      source: "变式题",
      text: text,
      errorReason: "",
      cause: "",
      knowledgePoints: (src && src.knowledgePoints) ? src.knowledgePoints.slice() : [],
      answer: answerText,
      cropDataUrl: "",
      thumbDataUrl: "",
      hasFigure: false,
      figDataUrl: "",
      wrongCount: 1
    };
    if (v.options && v.options.length >= 2){
      // 已是选择题：固化选项，之后重做这道题不再调用 AI
      q.redoSet = { original: { options: v.options.slice(), answer: (v.answer != null ? v.answer : correct), explanation: v.explanation || "" }, variants: [] };
    }
    ensureReviewFields(q);
    state.questions.push(q);
    dbPut("questions", q).then(function(){
      renderBank();
      toast("变式题做错了，已加入错题本", "ok");
    });
  }

  // 为已有图片的题补生成列表缩略图（存量数据一次性优化）
  function backfillThumbs(onProgress){
    var todo = state.questions.filter(function(q){ return q.cropDataUrl && !q.thumbDataUrl; });
    var total = todo.length, done = 0;
    return todo.reduce(function(chain, q){
      return chain.then(function(){
        return squashDataUrl(q.cropDataUrl, 320, 0.7).then(function(t){
          q.thumbDataUrl = t;
          return dbPut("questions", q);
        }).then(function(){ done++; if (onProgress) onProgress(done, total); });
      });
    }, Promise.resolve()).then(function(){
      if (done) renderBank();
      return done;
    });
  }
  // 重点攻克 / 组卷「举一反三」共用：同类变式题同题只生成一次，缓存于 q.altVariants
  function getAltVariants(q, n, force){
    n = n || 2;
    if (!force && q.altVariants && q.altVariants.length) return Promise.resolve(q.altVariants);
    return generateVariants(q, n).then(function(list){
      q.altVariants = list;
      dbPut("questions", q);
      return list;
    });
  }
  function fillAltVariants(block, q, force){
    if (!block) return Promise.resolve();
    var box = block.querySelector(".variant-out");
    if (!box){ box = document.createElement("div"); box.className = "variant-out"; block.appendChild(box); }
    box.innerHTML = '<div class="qa-empty" style="padding:6px;display:flex;align-items:center;gap:8px"><span class="spinner"></span>生成中…</div>';
    return getAltVariants(q, 2, force).then(function(list){
      box.innerHTML = list.map(function(v, j){
        return '<div class="vo-item"><b>变式' + (j + 1) + "：</b>" + esc(v.question) +
          '<div style="color:#555;margin-top:4px">答案：' + esc(v.answer) + "</div></div>";
      }).join("") + '<button class="mini-btn" data-regen-variants="' + q.id + '">🔄 重新生成</button>';
    }).catch(function(err){
      box.innerHTML = '<p class="err-note">生成失败：' + esc(err && err.message ? err.message : err) + "</p>" +
        '<button class="mini-btn" data-regen-variants="' + q.id + '">🔄 重试</button>';
      toast("生成失败：" + (err && err.message ? err.message : err), "err");
    });
  }
  function renderVariantChoices(list){
    return (list || []).map(function(v, i){
      if (!v.options || v.options.length < 2){
        return '<div class="detect-item">' +
          '<div class="detect-q"><b>变式 ' + (i + 1) + "　</b>" + esc(v.question) + "</div>" +
          '<button class="mini-btn" data-detect-ans="' + i + '">👀 看答案</button>' +
          '<div class="detect-a hidden">' + esc(v.answer || "（暂无答案）") + "</div></div>";
      }
      return '<div class="detect-item" data-vq-item="' + i + '">' +
        '<div class="detect-q"><b>变式 ' + (i + 1) + "　</b>" + esc(v.question) + "</div>" +
        optionsHtml(v.options, i) +
        '<div class="vq-explain hidden" data-vq-explain="' + i + '"></div></div>';
    }).join("");
  }
  function wireVariantChoices(scope, list, onPick){
    if (!scope) return;
    scope.querySelectorAll("[data-detect-ans]").forEach(function(b){
      b.onclick = function(){
        var a = b.parentNode.querySelector(".detect-a");
        var hidden = a.classList.toggle("hidden");
        b.textContent = hidden ? "👀 看答案" : "🙈 收起答案";
      };
    });
    scope.querySelectorAll("[data-vq-opt]").forEach(function(btn){
      btn.onclick = function(){
        var parts = btn.getAttribute("data-vq-opt").split(":");
        var i = +parts[0], j = +parts[1];
        var v = (list || [])[i];
        if (!v) return;
        var item = scope.querySelector('[data-vq-item="' + i + '"]');
        if (!item || item.getAttribute("data-vq-locked")) return;
        item.setAttribute("data-vq-locked", "1");
        item.querySelectorAll("[data-vq-opt]").forEach(function(b){ b.disabled = true; });
        var correct = normalizeAnswerIndex(v.answer, v.options);
        if (correct >= 0){
          var cb = item.querySelector('[data-vq-opt="' + i + ":" + correct + '"]');
          if (cb) cb.classList.add("vq-correct");
        }
        btn.classList.add(j === correct ? "vq-correct" : "vq-wrong");
        var ex = item.querySelector('[data-vq-explain="' + i + '"]');
        if (ex){
          var head = j === correct
            ? '<b class="vq-ok">✅ 答对了！</b>'
            : (correct >= 0 ? '<b class="vq-bad">❌ 答错了，正确答案是 ' + "ABCD"[correct] + "</b>" : '<b class="vq-bad">❌ 未判定出正确项</b>');
          var exp = v.explanation ? "<br>" + esc(v.explanation) : (correct < 0 && v.answer ? "<br>" + esc(String(v.answer)) : "");
          ex.innerHTML = head + exp;
          ex.classList.remove("hidden");
        }
        if (onPick) onPick(i, j, correct, item);
      };
    });
  }
  function handleRedoGrade(grade){
    if (redoIndex >= redoQueue.length) return;
    var q = findQuestion(redoQueue[redoIndex]);
    if (!q) return;
    applyReview(q, grade);
    logReviewDay(1);
    dbPut("questions", q).then(function(){
      nextRedoCard();
      renderBank();
    });
  }

  // 出题检测的同类题：按源题缓存，同题只生成一次（force 时重生成）
  function getDetectVariants(src, n, force){
    n = n || 3;
    if (!force && src.detectVariants && src.detectVariants.length) return Promise.resolve(src.detectVariants);
    return generateVariantChoices(src, n).then(function(list){
      src.detectVariants = list;
      dbPut("questions", src);
      return list;
    });
  }
  // 复习完成后的「出题检测」：挑一道有文字的题，用 AI 出几道同类题当场检测
  function detectSource(){
    for (var i = 0; i < redoQueue.length; i++){
      var q = findQuestion(redoQueue[i]);
      if (q && q.text) return q;
    }
    return null;
  }
  function startDetection(force){
    var src = detectSource();
    if (!src) return;
    if (!hasAIConfig(getAIConfig())) { toast("请先在设置里配置 AI 接口", "err"); openModal("#settingsModal"); return; }
    $("#redoHead").textContent = "出题检测";
    var body = $("#redoBody");
    body.innerHTML = '<div class="qa-empty" style="display:flex;align-items:center;gap:10px;justify-content:center"><span class="spinner"></span>正在生成同类题…</div>';
    getDetectVariants(src, 3, force).then(function(list){
      renderDetection(list, src);
    }).catch(function(err){
      body.innerHTML = '<p class="err-note">生成失败：' + esc(err && err.message ? err.message : String(err)) + "</p>" +
        '<div class="modal-actions"><button class="btn" id="redoDetectBack">返回</button></div>';
      $("#redoDetectBack").onclick = function(){ renderRedo(); };
    });
  }
  function renderDetection(list, src){
    $("#redoHead").textContent = list.length + " 道检测题";
    var body = $("#redoBody");
    var html = '<p class="modal-note" style="margin-top:0">先独立选一选，再看解析核对。加油！</p>';
    html += renderVariantChoices(list);
    html += '<div class="modal-actions">' +
      '<button class="mini-btn" id="redoDetectRegen">🔄 重新生成</button>' +
      (redoKp ? '<button class="btn" id="redoDetectAgain">🔁 再复习一轮</button>' : "") +
      '<button class="btn btn-green" id="redoDetectDone">完成</button></div>';
    body.innerHTML = html;
    wireVariantChoices(body, list, function(i, j, correct){
      if (correct < 0 || j !== correct) saveWrongVariant(list[i], src || detectSource());
    });
    $("#redoDetectRegen").onclick = function(){ startDetection(true); };
    $("#redoDetectDone").onclick = function(){ closeModal("#redoModal"); };
    var again = $("#redoDetectAgain");
    if (again) again.onclick = function(){ startRedo(redoKp); };
  }
