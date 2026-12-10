  function switchView(name){
    $$(".view").forEach(function(v){ v.classList.toggle("active", v.id === "view-" + name); });
    $$(".tab").forEach(function(t){ t.classList.toggle("active", t.dataset.view === name); });
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (name === "bank") renderBank();
    if (name === "paper") renderPaper();
    if (name === "stats") renderStats();
    var pp = $("#paperPreview");
    if (pp) pp.classList.toggle("show", name === "paper" && paperPreviewOpen);
  }

  function bindEvents(){
    $("#brandMascot").innerHTML = mascotSVG();
    $("#heroMascot").innerHTML = mascotSVG();
    renderAvatarPicker();

    $$(".tab").forEach(function(t){
      t.onclick = function(){ switchView(t.dataset.view); };
    });

    $("#profileChip").onclick = function(){ renderProfileList(); openModal("#profileModal"); };
    $("#settingsBtn").onclick = function(){ loadSettingsForm(); openModal("#settingsModal"); };
    $("#openSettingsFromCapture").onclick = function(){ loadSettingsForm(); openModal("#settingsModal"); };

    $("#fileInput").onchange = function(e){
      var f = e.target.files && e.target.files[0];
      if (f) loadImageFile(f);
      e.target.value = "";
    };

    var dz = $("#dropZone");
    dz.addEventListener("dragover", function(e){ e.preventDefault(); dz.style.outline = "4px dashed #5aa9ff"; });
    dz.addEventListener("dragleave", function(){ dz.style.outline = ""; });
    dz.addEventListener("drop", function(e){
      e.preventDefault();
      dz.style.outline = "";
      var f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadImageFile(f);
    });

    var cv = $("#editorCanvas");
    cv.addEventListener("pointerdown", function(e){
      if (!editor.imgCanvas) return;
      e.preventDefault();
      editor.drawing = true;
      editor.start = editorPos(e);
      editor.current = editor.start;
      try { cv.setPointerCapture(e.pointerId); } catch (err){}
      editorRedraw();
    });
    cv.addEventListener("pointermove", function(e){
      if (!editor.drawing) return;
      e.preventDefault();
      editor.current = editorPos(e);
      editorRedraw();
    });
    function endDraw(e){
      if (!editor.drawing) return;
      editor.drawing = false;
      if (editor.start && editor.current) {
        var b = normRect(editor.start, editor.current);
        if (b.w >= 14 && b.h >= 14) {
          if (editor.figMode) {
            if (editor.boxes.length) {
              editor.boxes[editor.boxes.length - 1].fig = b;
              editor.figMode = false;
              updateFigModeUI();
            } else {
              toast("请先框选一道题目，再框图示", "err");
            }
          } else {
            editor.boxes.push(b);
          }
        }
      }
      editor.start = null;
      editor.current = null;
      editorRedraw();
      updateBoxCount();
    }
    cv.addEventListener("pointerup", endDraw);
    cv.addEventListener("pointercancel", endDraw);

    $("#rot90").onclick = function(){ rotateEditorImage(1); };
    $("#rot-90").onclick = function(){ rotateEditorImage(-1); };
    $("#figModeBtn").onclick = function(){
      if (!editor.boxes.length) { toast("请先框选一道题目，再框图示", "err"); return; }
      editor.figMode = !editor.figMode;
      updateFigModeUI();
    };
    $("#undoBox").onclick = function(){ editor.boxes.pop(); editorRedraw(); updateBoxCount(); };
    $("#clearBoxes").onclick = function(){ editor.boxes = []; editorRedraw(); updateBoxCount(); };
    $("#recognizeBtn").onclick = recognize;

    $("#aiResults").addEventListener("click", function(e){
      var reaiBtn = e.target.closest("[data-reai]");
      if (reaiBtn) {
        var rcard = reaiBtn.closest(".result-card");
        var rimg = rcard && rcard.querySelector(".result-thumb img");
        var textEl = rcard && rcard.querySelector('[data-f="text"]');
        var subjEl = rcard && rcard.querySelector('[data-f="subject"]');
        var extraEl = document.getElementById("recogExtra");
        var qtext = textEl ? textEl.value.trim() : "";
        if (!qtext) { toast("题目文字为空，请先补全题目文字", "err"); return; }
        reaiBtn.disabled = true;
        var oldLabel = reaiBtn.textContent;
        reaiBtn.textContent = "分析中…";
        analyzeQuestion({
          text: qtext,
          subject: subjEl ? subjEl.value : "",
          imageDataUrl: rimg ? rimg.src : "",
          extraInfo: extraEl ? extraEl.value.trim() : ""
        }).then(function(r){
          var er = rcard.querySelector('[data-f="errorReason"]');
          var an = rcard.querySelector('[data-f="answer"]');
          var cz = rcard.querySelector('[data-f="cause"]');
          if (er) er.value = r.errorReason || "";
          if (an) an.value = r.answer || "";
          if (cz && r.cause) cz.value = r.cause;
          toast("已重新分析错因并生成答案解析，请检查", "ok");
        }).catch(function(err){
          toast("重新生成失败：" + (err && err.message ? err.message : err), "err");
        }).then(function(){
          reaiBtn.disabled = false;
          reaiBtn.textContent = oldLabel;
        });
        return;
      }
      if (e.target.closest("[data-remove]")) {
        var card = e.target.closest(".result-card");
        if (card) card.remove();
      }
      if (e.target.id === "saveAllBtn") saveAllResults();
    });

    $("#bankList").addEventListener("click", function(e){
      var btn = e.target.closest("button[data-act]");
      if (!btn) return;
      var card = btn.closest(".q-card");
      if (!card) return;
      var id = card.dataset.id;
      var q = null;
      for (var i = 0; i < state.questions.length; i++) if (state.questions[i].id === id) q = state.questions[i];
      if (!q) return;
      if (btn.dataset.act === "edit") openEdit(q);
      else if (btn.dataset.act === "ask") openFollowup(id);
      else if (btn.dataset.act === "del") deleteQuestion(id);
      else if (btn.dataset.act === "wrong") bumpWrong(q);
      else if (btn.dataset.act === "review") reviewQuestion(q);
    });

    $("#statsBody").addEventListener("click", function(e){
      var redoBtn = e.target.closest("[data-start-redo]");
      if (redoBtn) { startRedo(); return; }
      var repBtn = e.target.closest("#weeklyReportBtn");
      if (repBtn) { $("#reportText").value = weeklyReportText(); openModal("#reportModal"); return; }
      var bfBtn = e.target.closest("#backfillCauseBtn");
      if (bfBtn) {
        var oldTxt = bfBtn.textContent;
        bfBtn.disabled = true;
        backfillCauses(function(done, total){ bfBtn.textContent = "归类中 " + done + "/" + total + "…"; })
          .then(function(n){
            toast(n ? "已归类 " + n + " 道题" : "没有需要归类的题", "ok");
            renderStatsList(); renderBank();
          })
          .catch(function(err){
            toast(err && err.message === "NO_CONFIG" ? "请先在设置里配置 AI 接口" : "归类失败：" + (err && err.message ? err.message : err), "err");
            bfBtn.disabled = false; bfBtn.textContent = oldTxt;
          });
        return;
      }
      var noteBtn = e.target.closest("[data-kp-note]");
      if (noteBtn) { openKPNote(noteBtn.dataset.kpNote); return; }
      var kpRow = e.target.closest(".kp-row[data-kp]");
      if (kpRow) {
        bankFilter.kp = kpRow.dataset.kp;
        bankFilter.subject = statsFilter.subject;
        bankFilter.review = "全部";
        switchView("bank");
        return;
      }
      var genBtn = e.target.closest("[data-gen-variants]");
      if (genBtn) {
        var q = findQuestion(genBtn.dataset.genVariants);
        if (!q) return;
        fillAltVariants(genBtn.closest(".attack-block"), q);
        return;
      }
      var regenVBtn = e.target.closest("[data-regen-variants]");
      if (regenVBtn) {
        var qv = findQuestion(regenVBtn.dataset.regenVariants);
        if (!qv) return;
        fillAltVariants(regenVBtn.closest(".attack-block"), qv, true);
        return;
      }
      var kpBtn = e.target.closest("[data-review-kp]");
      if (kpBtn) { startRedo(kpBtn.dataset.reviewKp); return; }
    });

    $("#statsBody").addEventListener("change", function(e){
      if (e.target.id === "dailyGoalSet") {
        setDailyGoal(e.target.value);
        renderStatsList();
        toast("已设置每日目标 " + e.target.value + " 题", "ok");
      }
    });

    $("#paperPickList").addEventListener("change", function(e){
      var cb = e.target.closest('input[type="checkbox"][data-id]');
      if (!cb) return;
      var id = cb.dataset.id;
      if (cb.checked) state.paperSelected[id] = true;
      else delete state.paperSelected[id];
      updatePaperCount();
    });
    $("#paperSelectAll").onchange = function(){
      var on = this.checked;
      paperFiltered().forEach(function(q){
        if (on) state.paperSelected[q.id] = true;
        else delete state.paperSelected[q.id];
      });
      renderPaperList();
    };
    $("#genPaperBtn").onclick = generatePaper;
    $("#printBtn").onclick = doPrint;
    $("#downloadPaperBtn").onclick = downloadPaper;

    $("#saveCfgBtn").onclick = saveAIConfigFromForm;
    $("#testAiBtn").onclick = testAI;
    $("#aiCancelEdit").onclick = clearAiForm;
    $("#aiConfigList").addEventListener("click", function(e){
      var act = e.target.closest("[data-ai-activate]");
      var ed = e.target.closest("[data-ai-edit]");
      var del = e.target.closest("[data-ai-del]");
      if (act) activateAIConfig(act.dataset.aiActivate);
      else if (ed) editAiForm(ed.dataset.aiEdit);
      else if (del) deleteAIConfig(del.dataset.aiDel);
    });
    $("#exportFullBtn").onclick = function(){ exportData(); };
    $("#exportSlimBtn").onclick = function(){ exportData({ includeImages: false }); };
    $("#backupBannerExport").onclick = function(){ exportData(); };
    $("#optimizeStorageBtn").onclick = function(){
      var btn = this, old = btn.textContent;
      btn.disabled = true;
      backfillThumbs(function(done, total){ btn.textContent = "生成中 " + done + "/" + total + "…"; })
        .then(function(n){
          toast(n ? "已为 " + n + " 道题生成缩略图" : "所有图片都已有缩略图", "ok");
          btn.disabled = false; btn.textContent = old;
          renderStorageInfo();
        })
        .catch(function(err){
          toast("优化失败：" + (err && err.message ? err.message : err), "err");
          btn.disabled = false; btn.textContent = old;
        });
    };
    $("#backupBannerLater").onclick = function(){ snoozeBackupReminder(); renderBackupBanner(); };
    $("#loadDemoBtn").onclick = function(){
      $("#loadDemoBtn").disabled = true;
      loadDemo().catch(function(err){ toast("载入演示数据失败：" + (err && err.message ? err.message : err), "err"); })
        .then(function(){ $("#loadDemoBtn").disabled = false; closeModal("#settingsModal"); });
    };
    $("#importBtn").onclick = function(){ $("#importInput").click(); };
    $("#importInput").onchange = function(e){
      var f = e.target.files && e.target.files[0];
      if (f) importData(f);
      e.target.value = "";
    };

    $("#avatarPicker").addEventListener("click", function(e){
      var b = e.target.closest("[data-avatar]");
      if (!b) return;
      state.newAvatar = b.dataset.avatar;
      renderAvatarPicker();
    });
    $("#addChildBtn").onclick = addChild;
    $("#profileList").addEventListener("click", function(e){
      var sel = e.target.closest("[data-select]");
      var del = e.target.closest("[data-del]");
      if (sel) switchProfile(sel.dataset.select).then(function(){ renderProfileList(); closeModal("#profileModal"); });
      if (del) deleteProfile(del.dataset.del);
    });

    $("#saveEditBtn").onclick = saveEdit;
    $("#followupSendBtn").onclick = sendFollowup;
    $("#kpNoteRegen").onclick = function(){ loadKPNote(kpNoteKp, true); };

    $("#reportCopyBtn").onclick = function(){
      var txt = $("#reportText").value;
      function done(){ toast("报告已复制", "ok"); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done, function(){ fallbackCopy(txt, done); });
      } else fallbackCopy(txt, done);
    };

    $$("[data-start-redo]").forEach(function(b){ b.onclick = function(){ startRedo(); }; });
    $("#redoBody").addEventListener("click", function(e){
      var g = e.target.closest("[data-grade]");
      if (g) handleRedoGrade(g.dataset.grade);
    });

    document.addEventListener("click", function(e){
      if (e.target.closest("[data-close]")) {
        var bd = e.target.closest(".modal-backdrop");
        if (bd) bd.classList.remove("open");
      }
    });
    $$(".modal-backdrop").forEach(function(bd){
      bd.addEventListener("click", function(e){ if (e.target === bd) bd.classList.remove("open"); });
    });
  }

  function init(){
    bindEvents();
    ensurePersistentStorage();
    updateAiHint();
    loadProfiles().then(function(){
      var saved = localStorage.getItem(CURRENT_KEY);
      var id = null;
      if (saved) {
        for (var i = 0; i < state.profiles.length; i++) if (state.profiles[i].id === saved) id = state.profiles[i].id;
      }
      if (!id && state.profiles.length) id = state.profiles[0].id;
      if (!state.profiles.length) {
        renderChip();
        renderProfileList();
        openModal("#profileModal");
        renderBank();
        renderPaper();
        renderStats();
        return;
      }
      return switchProfile(id);
    }).catch(function(err){
      toast("初始化失败：" + (err && err.message ? err.message : err), "err");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
