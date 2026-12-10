  function showProgress(done, total, onCancel){
    var el = $("#recognizeProgress");
    el.classList.remove("hidden");
    var pct = total ? Math.round((done / total) * 100) : 0;
    el.innerHTML = '<div class="spinner"></div>' +
      '<div style="font-weight:800;font-size:14px">AI 正在识别… 已完成 <b>' + done + "</b> / " + total + " 道</div>" +
      '<div class="progress-bar"><i style="width:' + pct + '%"></i></div>' +
      (onCancel ? '<button class="btn btn-sm" id="cancelRecognize" style="margin-top:10px">取消识别</button>' : "");
    var cb = $("#cancelRecognize");
    if (cb && onCancel) cb.onclick = onCancel;
  }
  function hideProgress(){ $("#recognizeProgress").classList.add("hidden"); }

  function loadImageFile(file){
    if (!file || !file.type || file.type.indexOf("image/") !== 0) { toast("请选择图片文件", "err"); return; }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function(){
      URL.revokeObjectURL(url);
      var max = 1600;
      var w = img.naturalWidth, h = img.naturalHeight;
      var scale = Math.min(1, max / Math.max(w, h));
      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));
      var src = document.createElement("canvas");
      src.width = w; src.height = h;
      src.getContext("2d").drawImage(img, 0, 0, w, h);
      editor.imgCanvas = src;
      editor.boxes = [];
      editor.drawing = false;
      editor.start = null;
      editor.current = null;
      editor.figMode = false;
      updateFigModeUI();
      var c = $("#editorCanvas");
      c.width = w; c.height = h;
      editor.canvas = c;
      editor.ctx = c.getContext("2d");
      editorRedraw();
      $("#editorWrap").classList.remove("hidden");
      $("#aiResults").innerHTML = "";
      updateBoxCount();
      $("#editorWrap").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    img.onerror = function(){ URL.revokeObjectURL(url); toast("图片读取失败", "err"); };
    img.src = url;
  }

  function normRect(a, b){
    var x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    var w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y);
    var W = editor.canvas.width, H = editor.canvas.height;
    x = Math.max(0, Math.min(x, W)); y = Math.max(0, Math.min(y, H));
    w = Math.min(w, W - x); h = Math.min(h, H - y);
    return { x: x, y: y, w: w, h: h };
  }
  function drawBox(b, label, lw, dashed){
    var ctx = editor.ctx;
    ctx.save();
    ctx.fillStyle = dashed ? "rgba(255,143,191,.18)" : "rgba(90,169,255,.20)";
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.lineWidth = lw;
    ctx.strokeStyle = dashed ? "#ff8fbf" : "#2b2a3a";
    if (dashed) ctx.setLineDash([lw * 2, lw * 2]);
    ctx.strokeRect(b.x + lw / 2, b.y + lw / 2, b.w - lw, b.h - lw);
    ctx.setLineDash([]);
    var r = Math.max(11, editor.canvas.width * 0.012);
    var cx = b.x + r + 2, cy = b.y + r + 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd23f"; ctx.fill();
    ctx.lineWidth = Math.max(2, lw * 0.5);
    ctx.strokeStyle = "#2b2a3a"; ctx.stroke();
    ctx.fillStyle = "#2b2a3a";
    ctx.font = "bold " + Math.round(r * 1.1) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(label), cx, cy + 1);
    ctx.restore();
  }
  function editorRedraw(){
    if (!editor.imgCanvas) return;
    var c = editor.canvas, ctx = editor.ctx;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(editor.imgCanvas, 0, 0);
    var lw = Math.max(3, c.width * 0.004);
    editor.boxes.forEach(function(b, i){
      drawBox(b, i + 1, lw, false);
      if (b.fig) drawBox(b.fig, "图", lw, true);
    });
    if (editor.drawing && editor.current && editor.start) {
      var nb = normRect(editor.start, editor.current);
      if (editor.figMode) drawBox(nb, "图", lw, true);
      else drawBox(nb, editor.boxes.length + 1, lw, true);
    }
  }
  function editorPos(e){
    var c = editor.canvas, rect = c.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(c.width, (e.clientX - rect.left) * (c.width / rect.width))),
      y: Math.max(0, Math.min(c.height, (e.clientY - rect.top) * (c.height / rect.height)))
    };
  }
  function updateBoxCount(){
    var n = editor.boxes.length;
    var figs = editor.boxes.filter(function(b){ return !!b.fig; }).length;
    $("#boxCount").textContent = n;
    var fc = $("#figCount");
    if (fc) fc.textContent = figs ? "，含 " + figs + " 个图示" : "";
  }
  function updateFigModeUI(){
    var b = $("#figModeBtn");
    if (!b) return;
    b.classList.toggle("active", !!editor.figMode);
    b.textContent = editor.figMode ? "📐 图示模式（点此取消）" : "📐 框图示";
  }
  function rotateCanvasBy90(src, dir){
    var w = src.width, h = src.height;
    var c = document.createElement("canvas");
    c.width = h; c.height = w;
    var ctx = c.getContext("2d");
    if (dir > 0) ctx.setTransform(0, 1, -1, 0, h, 0);
    else ctx.setTransform(0, -1, 1, 0, 0, w);
    ctx.drawImage(src, 0, 0);
    return c;
  }
  function rotateBoxBy90(b, dir){
    var W = b.x + b.w;
    function map(p){
      if (dir > 0) return { x: (b.y + b.h) - p.y, y: p.x };
      return { x: p.y, y: W - p.x };
    }
    var pts = [
      { x: b.x, y: b.y },
      { x: b.x + b.w, y: b.y },
      { x: b.x + b.w, y: b.y + b.h },
      { x: b.x, y: b.y + b.h }
    ];
    var xs = pts.map(function(p){ return map(p).x; });
    var ys = pts.map(function(p){ return map(p).y; });
    return {
      x: Math.min.apply(null, xs),
      y: Math.min.apply(null, ys),
      w: Math.max.apply(null, xs) - Math.min.apply(null, xs),
      h: Math.max.apply(null, ys) - Math.min.apply(null, ys)
    };
  }
  function rotateEditorImage(dir){
    if (!editor.imgCanvas) return;
    var c = rotateCanvasBy90(editor.imgCanvas, dir);
    var boxes = editor.boxes.map(function(b){
      var nb = rotateBoxBy90(b, dir);
      if (b.fig) nb.fig = rotateBoxBy90(b.fig, dir);
      return nb;
    });
    editor.imgCanvas = c;
    editor.boxes = boxes;
    editor.canvas.width = c.width;
    editor.canvas.height = c.height;
    editorRedraw();
  }
  function cropBox(b){
    var pad = Math.round(Math.min(b.w, b.h) * 0.05) + 6;
    var x = Math.max(0, b.x - pad);
    var y = Math.max(0, b.y - pad);
    var x2 = Math.min(editor.imgCanvas.width, b.x + b.w + pad);
    var y2 = Math.min(editor.imgCanvas.height, b.y + b.h + pad);
    var w = Math.max(1, Math.round(x2 - x));
    var h = Math.max(1, Math.round(y2 - y));
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(editor.imgCanvas, x, y, w, h, 0, 0, w, h);
    return c.toDataURL("image/jpeg", 0.85);
  }
  function squashDataUrl(dataUrl, maxEdge, quality){
    maxEdge = maxEdge || 1000; quality = quality || 0.75;
    return new Promise(function(resolve){
      if (!dataUrl) { resolve(""); return; }
      var img = new Image();
      img.onload = function(){
        var w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, maxEdge / Math.max(w, h));
        if (scale >= 1 && dataUrl.length < 60000) { resolve(dataUrl); return; }
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(w * scale));
        c.height = Math.max(1, Math.round(h * scale));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        try { resolve(c.toDataURL("image/jpeg", quality)); } catch (e) { resolve(dataUrl); }
      };
      img.onerror = function(){ resolve(dataUrl); };
      img.src = dataUrl;
    });
  }

  function renderResults(results){
    var wrap = $("#aiResults");
    var html = '<p class="hint" style="margin:14px 4px 0">AI 生成的错因和解析仅供参考，请结合老师讲评核对、修改后再保存。</p>';
    html += results.map(function(r, i){
      return '<article class="result-card panel" data-i="' + i + '">' +
        '<div class="result-head"><span class="badge" style="background:' + subjectColor(r.subject) + '">第 ' + (i + 1) + " 题</span>" +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button class="mini-btn" data-reai title="保留题目文字，只重新分析错因并生成答案解析">重新生成答案</button>' +
          '<button class="mini-btn danger" data-remove>移除</button>' +
        "</div></div>" +
        '<div class="result-body">' +
          '<div class="result-thumb"><img src="' + (r._crop || "") + '" loading="lazy" decoding="async" alt="题目"></div>' +
          '<div class="result-fields">' +
            '<div class="grid2">' +
              '<label class="field"><span>科目</span><select data-f="subject">' + subjectOptionsHTML(r.subject) + "</select></label>" +
              '<label class="field"><span>来源</span><input data-f="source" list="sourceOptions" value="' + esc(r.source) + '" placeholder="如：期中试卷"></label>' +
            "</div>" +
            '<label class="field"><span>题目文字</span><textarea data-f="text" rows="3">' + esc(r.text) + "</textarea></label>" +
            '<label class="check" style="margin:2px 0"><input type="checkbox" data-f="hasFigure"' + (r._figCrop ? " checked" : "") + '> 含图示（重做时显示图片）</label>' +
            '<input type="hidden" data-f="figDataUrl" value="' + esc(r._figCrop || "") + '">' +
            '<label class="field"><span>错因分析</span><textarea data-f="errorReason" rows="2">' + esc(r.errorReason) + "</textarea></label>" +
            '<label class="field"><span>错因类别（AI 判断，可修改）</span><select data-f="cause">' + causeOptionsHTML(r.cause || "") + "</select></label>" +
            '<label class="field"><span>知识点（用逗号分隔）</span><input data-f="knowledgePoints" value="' + esc((r.knowledgePoints || []).join("，")) + '"></label>' +
            '<label class="field"><span>参考答案 / 解析（AI 生成，可修改）</span><textarea data-f="answer" rows="2">' + esc(r.answer) + "</textarea></label>" +
          "</div>" +
        "</div>" +
        (r._error ? '<p class="err-note">⚠️ 识别出错：' + esc(r._error) + "（可以手动填写上面的内容）</p>" : "") +
      "</article>";
    }).join("");
    html += '<div class="panel save-bar"><button class="btn btn-green btn-lg" id="saveAllBtn">💾 保存到错题库</button></div>';
    wrap.innerHTML = html;
  }

  function callAIWithRetry(crop, extra, figCrop, attempts, signal){
    return callAI(crop, extra, figCrop, { signal: signal }).catch(function(err){
      if (signal && signal.aborted) throw err;
      if (attempts > 1) {
        return new Promise(function(res){ setTimeout(res, 500); }).then(function(){
          return callAIWithRetry(crop, extra, figCrop, attempts - 1, signal);
        });
      }
      throw err;
    });
  }
  function recognize(){
    if (!state.currentProfileId) { toast("先添加/选择孩子档案哦", "err"); openModal("#profileModal"); return; }
    if (!editor.boxes.length) { toast("先在图片上框选题目吧", "err"); return; }
    var cfg = getAIConfig();
    if (!hasAIConfig(cfg)) { toast("请先填写 AI 接口信息", "err"); openModal("#settingsModal"); return; }
    var boxes = editor.boxes.slice();
    var results = new Array(boxes.length);
    var extraEl = document.getElementById("recogExtra");
    var extra = extraEl ? extraEl.value.trim() : "";
    var btn = $("#recognizeBtn");
    btn.disabled = true;
    var runCtrl = new AbortController();
    var cancelled = false;
    var next = 0, active = 0, done = 0;
    var CONC = 3;
    function onCancel(){
      cancelled = true;
      runCtrl.abort();
      finish();
    }
    function finish(){
      btn.disabled = false;
      hideProgress();
      var out = [];
      for (var j = 0; j < results.length; j++) if (results[j]) out.push(results[j]);
      if (!out.length) { toast(cancelled ? "已取消识别" : "没有识别到结果", "err"); return; }
      renderResults(out);
      toast(cancelled ? "已取消，保留了已识别的部分" : "识别完成，请检查并保存", cancelled ? "err" : "ok");
      $("#aiResults").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function pump(){
      if (cancelled) return;
      if (next >= boxes.length && active === 0) { finish(); return; }
      while (active < CONC && next < boxes.length){
        (function(i){
          active++;
          var crop = cropBox(boxes[i]);
          var figCrop = boxes[i].fig ? cropBox(boxes[i].fig) : "";
          callAIWithRetry(crop, extra, figCrop, 2, runCtrl.signal).then(function(r){
            r._crop = crop;
            r._figCrop = figCrop;
            results[i] = r;
          }).catch(function(err){
            if (!cancelled) results[i] = { subject: "其他", text: "", errorReason: "", knowledgePoints: [], answer: "", _crop: crop, _figCrop: figCrop, _error: err.message || String(err) };
          }).then(function(){
            active--;
            done++;
            if (!cancelled) showProgress(done, boxes.length, onCancel);
            pump();
          });
        })(next++);
      }
    }
    showProgress(0, boxes.length, onCancel);
    pump();
  }

  function saveAllResults(){
    if (!state.currentProfileId) { toast("先选择孩子档案", "err"); return; }
    var cards = $$("#aiResults .result-card");
    if (!cards.length) { toast("没有可保存的题目", "err"); return; }
    var items = [];
    cards.forEach(function(card){
      function g(k){ var el = card.querySelector('[data-f="' + k + '"]'); return el ? el.value : ""; }
      function gc(k){ var el = card.querySelector('[data-f="' + k + '"]'); return el ? !!el.checked : false; }
      var img = card.querySelector(".result-thumb img");
      items.push({
        id: genId(),
        profileId: state.currentProfileId,
        createdAt: Date.now(),
        subject: g("subject") || "其他",
        source: g("source").trim(),
        text: g("text").trim(),
        errorReason: g("errorReason").trim(),
        cause: normalizeCause(g("cause")),
        knowledgePoints: normalizeKP(g("knowledgePoints")),
        answer: g("answer").trim(),
        cropDataUrl: img ? img.src : "",
        thumbDataUrl: "",
        hasFigure: gc("hasFigure"),
        figDataUrl: g("figDataUrl"),
        wrongCount: 1
      });
    });
    Promise.all(items.map(function(q){
      return Promise.all([
        squashDataUrl(q.cropDataUrl).then(function(s){ q.cropDataUrl = s; }),
        squashDataUrl(q.figDataUrl).then(function(s){ q.figDataUrl = s; })
      ]).then(function(){
        // 列表用小缩略图，避免重绘时解码大图
        return squashDataUrl(q.cropDataUrl, 320, 0.7).then(function(t){ q.thumbDataUrl = t; });
      }).then(function(){ return dbPut("questions", q); });
    })).then(function(){
      toast("已保存 " + items.length + " 道错题", "ok");
      celebrate();
      $("#aiResults").innerHTML = "";
      editor.boxes = [];
      editor.figMode = false;
      updateFigModeUI();
      if (editor.ctx) editorRedraw();
      updateBoxCount();
      return loadQuestions().then(function(){
        renderBank();
        renderPaper();
        renderSourceDatalist();
      });
    }).catch(function(err){
      toast("保存失败：" + (err && err.message ? err.message : err), "err");
    });
  }
