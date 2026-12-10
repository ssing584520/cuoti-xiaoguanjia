  function loadAISettings(){
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(AI_KEY) || "null"); } catch (e){ raw = null; }
    var s = { configs: [], activeId: null };
    if (!raw) return s;
    if (Array.isArray(raw.configs)) {
      s.configs = raw.configs.filter(function(c){ return c && c.id; });
      s.activeId = raw.activeId || (s.configs[0] ? s.configs[0].id : null);
      return s;
    }
    if (raw.baseURL || raw.apiKey || raw.model) {
      var c = { id: genId(), name: raw.name || "默认 AI", baseURL: raw.baseURL || "", apiKey: raw.apiKey || "", model: raw.model || "" };
      s.configs.push(c);
      s.activeId = c.id;
      saveAISettings(s);
      return s;
    }
    return s;
  }
  function saveAISettings(s){ localStorage.setItem(AI_KEY, JSON.stringify(s)); }
  function getAIConfig(){
    var s = loadAISettings();
    for (var i = 0; i < s.configs.length; i++) if (s.configs[i].id === s.activeId) return s.configs[i];
    return s.configs[0] || {};
  }
  function hasAIConfig(c){
    c = c || getAIConfig();
    return !!(c.baseURL && c.apiKey && c.model);
  }
  function updateAiHint(){
    var el = $("#currentAiHint");
    if (!el) return;
    var c = getAIConfig();
    if (hasAIConfig(c)) el.textContent = "当前 AI：" + (c.name || "未命名") + "（" + c.model + "）";
    else el.textContent = "还没有配置 AI，点「设置 AI」添加一个吧～";
  }
  function renderAIConfigList(){
    var s = loadAISettings();
    var el = $("#aiConfigList");
    if (!el) return;
    if (!s.configs.length) {
      el.innerHTML = '<p class="hint" style="margin:0">还没有 AI 配置，在下面添加一个吧～</p>';
      return;
    }
    el.innerHTML = s.configs.map(function(c){
      var active = c.id === s.activeId;
      return '<div class="ai-item' + (active ? " active" : "") + '">' +
        '<div class="ai-info"><b>' + esc(c.name || "未命名 AI") + "</b><span>" + esc(c.model || "未填模型") + "</span></div>" +
        (active
          ? '<span class="ai-active-badge">✓ 当前</span>'
          : '<button class="mini-btn" data-ai-activate="' + c.id + '">设为当前</button>') +
        '<button class="mini-btn" data-ai-edit="' + c.id + '">编辑</button>' +
        '<button class="mini-btn danger" data-ai-del="' + c.id + '">删除</button>' +
      "</div>";
    }).join("");
  }
  function clearAiForm(){
    $("#aiEditId").value = "";
    $("#aiName").value = "";
    $("#cfgBase").value = "";
    $("#cfgKey").value = "";
    $("#cfgModel").value = "";
    $("#aiFormTitle").textContent = "➕ 新增 AI";
    var cancel = $("#aiCancelEdit");
    if (cancel) cancel.classList.add("hidden");
  }
  function editAiForm(id){
    var s = loadAISettings();
    var c = null;
    for (var i = 0; i < s.configs.length; i++) if (s.configs[i].id === id) c = s.configs[i];
    if (!c) return;
    $("#aiEditId").value = c.id;
    $("#aiName").value = c.name || "";
    $("#cfgBase").value = c.baseURL || "";
    $("#cfgKey").value = c.apiKey || "";
    $("#cfgModel").value = c.model || "";
    $("#aiFormTitle").textContent = "✏️ 编辑 AI";
    var cancel = $("#aiCancelEdit");
    if (cancel) cancel.classList.remove("hidden");
    $("#aiName").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function saveAIConfigFromForm(){
    var id = $("#aiEditId").value;
    var name = $("#aiName").value.trim() || "未命名 AI";
    var baseURL = $("#cfgBase").value.trim();
    var apiKey = $("#cfgKey").value.trim();
    var model = $("#cfgModel").value.trim();
    if (!baseURL || !apiKey || !model) { toast("请把 Base URL、Key、模型都填上", "err"); return; }
    var s = loadAISettings();
    if (id) {
      var found = null;
      for (var i = 0; i < s.configs.length; i++) if (s.configs[i].id === id) found = s.configs[i];
      if (found) {
        found.name = name; found.baseURL = baseURL; found.apiKey = apiKey; found.model = model;
      } else {
        s.configs.push({ id: id, name: name, baseURL: baseURL, apiKey: apiKey, model: model });
      }
    } else {
      var cfg = { id: genId(), name: name, baseURL: baseURL, apiKey: apiKey, model: model };
      s.configs.push(cfg);
      s.activeId = cfg.id;
    }
    if (!s.activeId) s.activeId = s.configs[0] ? s.configs[0].id : null;
    saveAISettings(s);
    renderAIConfigList();
    clearAiForm();
    updateAiHint();
    toast("已保存 AI 配置", "ok");
  }
  function deleteAIConfig(id){
    var s = loadAISettings();
    var c = null;
    for (var i = 0; i < s.configs.length; i++) if (s.configs[i].id === id) c = s.configs[i];
    if (!c) return;
    if (!window.confirm("确定删除 AI「" + (c.name || "未命名") + "」吗？")) return;
    s.configs = s.configs.filter(function(x){ return x.id !== id; });
    if (s.activeId === id) s.activeId = s.configs[0] ? s.configs[0].id : null;
    saveAISettings(s);
    renderAIConfigList();
    if ($("#aiEditId").value === id) clearAiForm();
    updateAiHint();
    toast("已删除");
  }
  function activateAIConfig(id){
    var s = loadAISettings();
    var ok = false;
    for (var i = 0; i < s.configs.length; i++) if (s.configs[i].id === id) ok = true;
    if (!ok) return;
    s.activeId = id;
    saveAISettings(s);
    renderAIConfigList();
    updateAiHint();
    var c = getAIConfig();
    toast("已切换到 " + (c.name || "该 AI"), "ok");
  }
  function endpointOf(base){
    base = String(base || "").trim().replace(/\/+$/, "");
    if (/^https?:\/\/openrouter\.ai\/api$/i.test(base)) base += "/v1";
    if (/^https?:\/\/token\.sensenova\.cn$/i.test(base)) base += "/v1";
    if (/\/chat\/completions$/i.test(base)) return base;
    return base + "/chat/completions";
  }
  function friendlyFetchError(err){
    var m = err && err.message ? err.message : String(err);
    if (/Failed to fetch|NetworkError|Load failed|fetch failed|Network request failed/i.test(m)) {
      return "无法连接：可能是网络问题，或该接口不允许浏览器直接访问（CORS 限制）。请换用支持跨域的接口，或使用本地代理。";
    }
    return m;
  }

  var SYSTEM_PROMPT = "你是一位严谨、经验丰富的中小学老师，擅长讲透错题。请仔细阅读图片，只输出一个 JSON 对象，不要输出任何解释或 Markdown 代码块。要求：\n" +
    "1. 先独立、完整地解题。answer 要给出关键步骤和最终答案：数学题写清运算过程，选择题写清正确选项及理由，语文/英语给出参考答案要点。不要编造教材原文或所谓标准答案；信息不全时在 answer 中说明缺少什么条件。\n" +
    "2. error_reason：图片中能清楚看到学生的作答或批改痕迹时，指出具体错在哪一步、为什么错；看不到时，给出这道题最常见的易错点，并以「（未见学生作答，以下为常见易错点）」开头，不要假装看到了。\n" +
    "3. knowledge_points 用规范、简短的知识点名称，2~4 个。\n" +
    "4. cause 从 concept(概念不清)/method(思路方法)/formula(公式法则)/careless(计算粗心)/reading(审题不清)/memory(记忆遗忘)/other(其他) 中，选一个最主要的原因，只填英文关键词。\n" +
    "5. 如果用户补充了孩子的答案、老师讲评或标准答案，以补充信息为准来修正 error_reason 和 answer。\n" +
    "JSON 字段如下：\n" +
    "{\n" +
    "  \"subject\": \"从 语文/数学/英语/科学/物理/化学/生物/历史/地理/道德与法治/其他 中选一个\",\n" +
    "  \"text\": \"完整题目文字，包含选项，保留换行\",\n" +
    "  \"error_reason\": \"具体错因；或「（未见学生作答，以下为常见易错点）……」\",\n" +
    "  \"cause\": \"concept / method / formula / careless / reading / memory / other\",\n" +
    "  \"knowledge_points\": [\"相关知识点1\", \"相关知识点2\"],\n" +
    "  \"answer\": \"参考解答与关键步骤（AI 生成，供核对）\"\n" +
    "}";

  function cleanJSONText(content){
    if (Array.isArray(content)) {
      content = content.map(function(c){ return (c && (c.text || c.content)) || ""; }).join("");
    }
    content = String(content || "").trim();
    var fence = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) content = fence[1].trim();
    var s = content.indexOf("{"), e = content.lastIndexOf("}");
    if (s >= 0 && e > s) content = content.slice(s, e + 1);
    return content;
  }
  function extractJSON(content){
    try { return JSON.parse(cleanJSONText(content)); } catch (err) { return null; }
  }
  function parseAIResult(content){
    var o = extractJSON(content);
    if (!o) {
      return { subject: "其他", text: cleanJSONText(content), errorReason: "", knowledgePoints: [], answer: "", cause: "" };
    }
    return {
      subject: normalizeSubject(o.subject || o["科目"]),
      text: o.text || o["题目"] || o.question || "",
      errorReason: o.error_reason || o.errorReason || o["错因"] || "",
      knowledgePoints: normalizeKP(o.knowledge_points || o.knowledgePoints || o["知识点"]),
      answer: o.answer || o["答案"] || "",
      cause: normalizeCause(o.cause || o["错因类别"] || "")
    };
  }

  function callAIChat(messages, opts){
    opts = opts || {};
    var cfg = opts.config || getAIConfig();
    if (!hasAIConfig(cfg)) return Promise.reject(new Error("NO_CONFIG"));
    var ctrl = new AbortController();
    var timer = setTimeout(function(){ ctrl.abort(); }, opts.timeout || 60000);
    if (opts.signal) {
      if (opts.signal.aborted) ctrl.abort();
      else opts.signal.addEventListener("abort", function(){ clearTimeout(timer); ctrl.abort(); });
    }
    var body = {
      model: cfg.model,
      messages: messages,
      temperature: opts.temperature != null ? opts.temperature : 0.2,
      max_tokens: opts.maxTokens || 4096
    };
    if (/sensenova/i.test(cfg.baseURL)) body.reasoning_effort = "none";
    return fetch(endpointOf(cfg.baseURL), {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + cfg.apiKey },
      body: JSON.stringify(body),
      signal: ctrl.signal
    }).then(function(res){
      clearTimeout(timer);
      if (!res.ok) {
        return res.text().then(function(t){
          var hint = res.status === 404 ? "（地址路径或模型名可能不对）" : "";
          if (/support image input|image input|vision/i.test(t)) hint = "（该模型不支持图片输入，请换支持看图的模型）";
          throw new Error("接口返回 " + res.status + hint + "：" + t.slice(0, 180));
        });
      }
      return res.json();
    }).then(function(data){
      if (opts.meter !== false) {
        var u = data && data.usage;
        var tk = u ? (u.total_tokens || ((u.prompt_tokens || 0) + (u.completion_tokens || 0))) : 0;
        meterAICall(tk || 0);
      }
      return data;
    }).catch(function(err){
      clearTimeout(timer);
      if (err.name === "AbortError") throw new Error("请求超时");
      console.error("[AI] 请求失败:", endpointOf(cfg.baseURL), err);
      throw new Error(friendlyFetchError(err));
    });
  }

  function extractAIContent(data){
    if (data && data.error && !data.choices) {
      var em = (data.error && (data.error.message || data.error.msg)) || JSON.stringify(data.error);
      throw new Error("接口返回错误：" + String(em).slice(0, 200));
    }
    var choice = data && data.choices && data.choices[0];
    var msg = choice && choice.message;
    var content = msg && msg.content;
    if (Array.isArray(content)) {
      content = content.map(function(c){ return (c && (c.text || c.content)) || ""; }).join("");
    }
    if (!content && choice && typeof choice.text === "string") content = choice.text;
    if (!content && msg) {
      var think = msg.reasoning || msg.reasoning_content;
      if (think) {
        var ts = String(think), a = ts.indexOf("{"), b = ts.lastIndexOf("}");
        if (a >= 0 && b > a) {
          var cand = ts.slice(a, b + 1);
          try {
            var obj = JSON.parse(cand);
            if (obj && (obj.text || obj.subject || obj.error_reason || obj.answer || obj.knowledge_points || obj.variants)) content = cand;
          } catch (e) {}
        }
      }
    }
    if (!content) {
      var raw = "";
      try { raw = JSON.stringify(data); } catch (e) { raw = String(data); }
      raw = (raw || "").slice(0, 320);
      var extra = "";
      if (data && data.data) extra = " 这看起来是图片生成/其它接口的返回，请确认用的是「支持看图的对话模型」。";
      else if (choice && choice.finish_reason === "length") extra = " 输出被截断了，可能是模型先输出了思考内容或 max_tokens 太小。";
      else if (msg && (msg.reasoning || msg.reasoning_content)) extra = " 模型只返回了思考内容，没有最终答案，建议调大输出长度或换非推理模型。";
      else if (msg && msg.refusal) extra = " 模型拒绝回答：" + msg.refusal;
      throw new Error("接口没有返回可用的文字内容。" + extra + " 原始返回：" + raw);
    }
    return content;
  }

  function callAI(imageDataUrl, extraInfo, figImageUrl, opts){
    var userText = "请识别这道错题，并按要求返回 JSON。";
    if (extraInfo) userText += "\n补充信息（优先参考）：" + extraInfo;
    var content = [{ type: "text", text: userText }];
    if (figImageUrl) {
      content[0].text += "\n（有两张图：第一张是题目，第二张是这道题的图形，请一起参考）";
      content.push({ type: "image_url", image_url: { url: imageDataUrl } });
      content.push({ type: "image_url", image_url: { url: figImageUrl } });
    } else {
      content.push({ type: "image_url", image_url: { url: imageDataUrl } });
    }
    return callAIChat([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: content }
    ], opts).then(extractAIContent).then(parseAIResult);
  }

  var VARIANT_SYSTEM = "你是一位中小学老师，擅长根据错题出同类变式练习题。只输出 JSON，不要输出解释或 Markdown 代码块。";
  function generateVariants(q, n){
    n = n || 2;
    var base = "原题：\n" + (q.text || "") + "\n";
    if (q.subject) base += "学科：" + q.subject + "\n";
    if (q.knowledgePoints && q.knowledgePoints.length) base += "知识点：" + q.knowledgePoints.join("、") + "\n";
    base += "\n请出 " + n + " 道与它考点相同、难度相当的变式练习题，不要照抄原题的数字和表述。只输出：\n" +
      "{\"variants\":[{\"question\":\"题目\",\"answer\":\"答案与简要解析\"}]}";
    return callAIChat([
      { role: "system", content: VARIANT_SYSTEM },
      { role: "user", content: base }
    ], { maxTokens: 1800, temperature: 0.4 }).then(extractAIContent).then(function(content){
      var o = extractJSON(content);
      var list = o && o.variants;
      if (!Array.isArray(list)) throw new Error("AI 没有返回变式题");
      return list.map(function(v){
        return {
          question: String((v && (v.question || v.q)) || "").trim(),
          answer: String((v && (v.answer || v.a)) || "").trim()
        };
      }).filter(function(v){ return v.question; });
    });
  }

  var VARIANT_MC_SYSTEM = "你是一位中小学老师，擅长根据错题出同类变式单选题。每题 4 个选项、只有一个正确答案，考点与原题相同、难度相当，不要照抄原题的数字和表述。只输出 JSON，不要输出解释或 Markdown 代码块。";
  function generateVariantChoices(q, n){
    n = n || 2;
    var base = "原题：\n" + (q.text || "") + "\n";
    if (q.subject) base += "学科：" + q.subject + "\n";
    if (q.knowledgePoints && q.knowledgePoints.length) base += "知识点：" + q.knowledgePoints.join("、") + "\n";
    base += "\n请出 " + n + " 道与它考点相同、难度相当的单选题，每题 4 个选项，不要照抄原题的数字和表述。只输出：\n" +
      "{\"variants\":[{\"question\":\"题干\",\"options\":[\"选项A\",\"选项B\",\"选项C\",\"选项D\"],\"answer\":\"正确选项的下标(0-3)\",\"explanation\":\"一句简短解析\"}]}";
    return callAIChat([
      { role: "system", content: VARIANT_MC_SYSTEM },
      { role: "user", content: base }
    ], { maxTokens: 2000, temperature: 0.4 }).then(extractAIContent).then(function(content){
      var o = extractJSON(content);
      var list = o && o.variants;
      if (!Array.isArray(list)) throw new Error("AI 没有返回变式题");
      return list.map(function(v){
        var options = (v && (v.options || v.choices) || []).map(function(x){ return String(x).trim(); }).filter(Boolean);
        return {
          question: String((v && (v.question || v.q)) || "").trim(),
          options: options,
          answer: (v && (v.answer != null ? v.answer : v.answerIndex)),
          explanation: String((v && (v.explanation || v.explain)) || "").trim()
        };
      }).filter(function(v){ return v.question; });
    });
  }

  var ANALYZE_SYSTEM = "你是一位严谨、经验丰富的中小学老师。题目文字已经由用户确认，不要重新识别或修改题目文字。请结合题目文字和图片中学生的作答/批改痕迹，重新分析错因，并给出参考答案与解析。只输出一个 JSON 对象，不要输出解释或 Markdown 代码块：\n" +
    "{\"error_reason\":\"具体错因；若看不到学生作答，给出常见易错点并注明「（未见学生作答，以下为常见易错点）」\",\"cause\":\"concept / method / formula / careless / reading / memory / other 之一\",\"answer\":\"参考答案与关键步骤\"}\n" +
    "cause 从 concept(概念不清)/method(思路方法)/formula(公式法则)/careless(计算粗心)/reading(审题不清)/memory(记忆遗忘)/other(其他) 中选最主要的一个。\n" +
    "如果用户补充了孩子的答案、老师讲评或标准答案，以补充信息为准。";
  function analyzeQuestion(opts){
    opts = opts || {};
    var text = String(opts.text || "").trim();
    if (!text) return Promise.reject(new Error("题目文字为空，请先补全题目文字"));
    var userText = "题目文字（已确定，请勿修改）：\n" + text + "\n";
    if (opts.subject) userText += "学科：" + opts.subject + "\n";
    if (opts.extraInfo) userText += "补充信息（优先参考）：" + opts.extraInfo + "\n";
    userText += "\n请重新分析错因并给出答案解析，按要求返回 JSON。";
    var content = [{ type: "text", text: userText }];
    if (opts.imageDataUrl) content.push({ type: "image_url", image_url: { url: opts.imageDataUrl } });
    return callAIChat([
      { role: "system", content: ANALYZE_SYSTEM },
      { role: "user", content: content }
    ]).then(extractAIContent).then(function(raw){
      var o = extractJSON(raw);
      if (!o) throw new Error("AI 没有返回可解析的结果");
      return {
        errorReason: o.error_reason || o.errorReason || o["错因"] || "",
        answer: o.answer || o["答案"] || "",
        cause: normalizeCause(o.cause || o["错因类别"] || "")
      };
    });
  }

  var CAUSE_SYSTEM = "你是中小学错因分析助手。只回复一个英文关键词，不要任何解释。";
  function classifyCause(q){
    var text = String((q && q.text) || "").trim();
    var reason = String((q && q.errorReason) || "").trim();
    if (!text && !reason) return Promise.resolve("");
    var msg = "请判断下面这道错题最主要的原因类别，只回复一个词：\n" +
      "concept=概念不清  method=思路方法  formula=公式法则  careless=计算粗心  reading=审题不清  memory=记忆遗忘  other=其他\n\n" +
      "题目：" + text + "\n错因：" + reason;
    return callAIChat([
      { role: "system", content: CAUSE_SYSTEM },
      { role: "user", content: msg }
    ], { maxTokens: 8, temperature: 0 }).then(extractAIContent).then(function(raw){
      var low = String(raw || "").toLowerCase();
      for (var i = 0; i < CAUSE_KEYS.length; i++) if (low.indexOf(CAUSE_KEYS[i]) >= 0) return CAUSE_KEYS[i];
      return normalizeCause(raw) || "other";
    });
  }
  // 顺序回填未归类的错题（避免并发过高触发限流）
  function backfillCauses(onProgress){
    var pending = state.questions.filter(function(q){ return !q.cause; });
    if (!pending.length) return Promise.resolve(0);
    if (!hasAIConfig(getAIConfig())) return Promise.reject(new Error("NO_CONFIG"));
    var done = 0;
    return pending.reduce(function(chain, q){
      return chain.then(function(){
        return classifyCause(q).then(function(k){
          if (k) { q.cause = k; return dbPut("questions", q); }
        }).catch(function(){ /* 单题失败跳过 */ }).then(function(){
          done++;
          if (onProgress) onProgress(done, pending.length);
        });
      });
    }, Promise.resolve()).then(function(){ return done; });
  }

  var FOLLOWUP_SYSTEM = "你是一位耐心、善于引导的中小学老师，正在就一道具体的错题回答学生的问题。请结合题目文字、参考答案和错因，用学生听得懂的方式讲解，可以分步骤、举例子、指出易错点。回答简洁清晰，不要输出 Markdown 代码块。";
  function askFollowup(q, question, history){
    question = String(question || "").trim();
    if (!question) return Promise.reject(new Error("请输入问题"));
    var ctx = "这道题：\n" + (q.text || "（无文字）") + "\n";
    if (q.subject) ctx += "学科：" + q.subject + "\n";
    if (q.knowledgePoints && q.knowledgePoints.length) ctx += "知识点：" + q.knowledgePoints.join("、") + "\n";
    if (q.answer) ctx += "参考答案 / 解析：" + q.answer + "\n";
    if (q.errorReason) ctx += "错因：" + q.errorReason + "\n";
    var firstContent = [{ type: "text", text: ctx + "\n先了解这道题，接下来用对话回答学生的问题。" }];
    if (q.cropDataUrl) firstContent.push({ type: "image_url", image_url: { url: q.cropDataUrl } });
    var messages = [
      { role: "system", content: FOLLOWUP_SYSTEM },
      { role: "user", content: firstContent }
    ];
    (history || []).forEach(function(h){
      if (h && h.q) messages.push({ role: "user", content: String(h.q) });
      if (h && h.a) messages.push({ role: "assistant", content: String(h.a) });
    });
    messages.push({ role: "user", content: question });
    return callAIChat(messages, { maxTokens: 1500, temperature: 0.3 }).then(extractAIContent);
  }

  var KP_NOTE_SYSTEM = "你是一位善于启发的中小学老师。请针对一个知识点给学生讲清楚：1) 它是什么（用生活化的例子或图示化的说法）；2) 核心方法或公式；3) 最常见的易错点；4) 一个记忆小技巧。语言通俗、分点、简明，总字数控制在 300 字以内。不要输出 Markdown 代码块。";
  function explainKP(kp, sampleTexts){
    kp = String(kp || "").trim();
    var ctx = "知识点：" + kp + "\n";
    if (sampleTexts && sampleTexts.length){
      ctx += "\n学生最近错过的相关题目（可参考其考法与难度）：\n" +
        sampleTexts.slice(0, 3).map(function(t, i){ return (i + 1) + ". " + String(t).slice(0, 120); }).join("\n");
    }
    ctx += "\n请给这个知识点做一段讲解。";
    return callAIChat([
      { role: "system", content: KP_NOTE_SYSTEM },
      { role: "user", content: ctx }
    ], { maxTokens: 1000, temperature: 0.3 }).then(extractAIContent);
  }

  var REDO_SET_SYSTEM = "你是一位中小学老师，正在帮学生巩固错题。请针对下面这道错题：1) 保留原题的题意，把它做成一道单选题（给 4 个选项，只有一个正确）；2) 再出 2 道考点相同、难度相当的同类单选题。所有题都只给单选，不要照抄原题的数字和表述。只输出 JSON，不要输出解释或 Markdown 代码块：\n" +
    "{\"answer_options\":[\"选项A\",\"选项B\",\"选项C\",\"选项D\"],\"answer\":\"原题正确选项的下标(0-3)\",\"explanation\":\"一句解析\",\"variants\":[{\"question\":\"题干\",\"options\":[\"选项A\",\"选项B\",\"选项C\",\"选项D\"],\"answer\":\"正确选项下标(0-3)\",\"explanation\":\"一句解析\"}]}";
  // 一次调用同时拿原题的选项 + 两道同类选择题；判对错靠选项匹配，无需再调用 AI 判卷
  function generateRedoSet(q){
    var ctx = "题目：\n" + (q.text || "（见图片）") + "\n";
    if (q.subject) ctx += "学科：" + q.subject + "\n";
    if (q.knowledgePoints && q.knowledgePoints.length) ctx += "知识点：" + q.knowledgePoints.join("、") + "\n";
    if (q.answer) ctx += "参考答案（用它可以确定原题的正确项）：" + q.answer + "\n";
    ctx += "\n请把这道题做成单选题，并再出 2 道同类单选题。";
    var content = [{ type: "text", text: ctx }];
    var imgUrl = q.hasFigure ? (q.figDataUrl || q.cropDataUrl) : "";
    if (imgUrl) content.push({ type: "image_url", image_url: { url: imgUrl } });
    return callAIChat([
      { role: "system", content: REDO_SET_SYSTEM },
      { role: "user", content: content }
    ], { maxTokens: 2000, temperature: 0.4 }).then(extractAIContent).then(function(text){
      var o = extractJSON(text);
      if (!o) throw new Error("AI 返回无法解析");
      function pickOptions(v){ return (v || []).map(function(x){ return String(x).trim(); }).filter(Boolean); }
      var original = {
        options: pickOptions(o.answer_options || o.options),
        answer: (o.answer != null ? o.answer : o.answerIndex),
        explanation: String(o.explanation || "").trim()
      };
      if (original.options.length < 2) throw new Error("AI 没有生成原题选项");
      var variants = (o.variants || []).map(function(v){
        return {
          question: String((v && (v.question || v.q)) || "").trim(),
          options: pickOptions(v && (v.options || v.choices)),
          answer: (v && (v.answer != null ? v.answer : v.answerIndex)),
          explanation: String((v && (v.explanation || v.explain)) || "").trim()
        };
      }).filter(function(v){ return v.question; });
      return { original: original, variants: variants };
    });
  }

  function renderAIUsage(){
    var box = $("#aiUsageBox");
    if (!box) return;
    var u = loadAIUsage();
    var now = new Date();
    var todayE = u[dayKey(now)] || { calls: 0, tokens: 0 };
    var bars = [], maxC = 1, total7 = 0, token7 = 0;
    for (var i = 6; i >= 0; i--){
      var d = new Date(now);
      d.setDate(d.getDate() - i);
      var e = u[dayKey(d)] || { calls: 0, tokens: 0 };
      if (e.calls > maxC) maxC = e.calls;
      total7 += e.calls;
      token7 += e.tokens || 0;
      bars.push({ label: (d.getMonth() + 1) + "/" + d.getDate(), calls: e.calls, tokens: e.tokens || 0 });
    }
    var summary = "今天 <b>" + todayE.calls + "</b> 次调用" +
      (todayE.tokens ? " · 约 <b>" + todayE.tokens + "</b> tokens" : "") +
      "；近 7 天共 <b>" + total7 + "</b> 次" + (token7 ? " · 约 " + token7 + " tokens" : "") + "。";
    box.innerHTML = '<div class="ai-usage-summary">' + summary + "</div>" +
      '<div class="ai-usage-spark">' + bars.map(function(b){
        var h = Math.round(b.calls / maxC * 44);
        return '<div class="au-col" title="' + b.label + "：" + b.calls + " 次" + (b.tokens ? " / " + b.tokens + " tokens" : "") + '">' +
          '<span class="au-num">' + b.calls + "</span>" +
          '<span class="au-bar" style="height:' + h + 'px"></span>' +
          '<span class="au-x">' + b.label + "</span></div>";
      }).join("") + "</div>";
  }

  function fmtMB(bytes){ return (bytes / 1048576).toFixed(1); }
  function renderStorageInfo(){
    var box = $("#storageBox");
    if (!box) return;
    var n = state.questions.length;
    var withImg = state.questions.filter(function(q){ return q.cropDataUrl; }).length;
    var head = "当前档案：" + n + " 道错题，其中 " + withImg + " 道含图片。";
    box.innerHTML = '<div class="ai-usage-summary">' + head + "</div>";
    storageEstimate().then(function(est){
      if (!box) return;
      if (!est || !est.quota) return;
      var used = est.usage || 0, quota = est.quota;
      var pct = Math.round(used / quota * 100);
      box.innerHTML = '<div class="ai-usage-summary">' + head +
        "<br>本机存储占用约 <b>" + fmtMB(used) + " MB</b> / 可用 " + fmtMB(quota) + " MB（约 " + pct + "%）。" +
        (pct >= 80 ? "<br>⚠️ 占用偏高，建议导出备份后删除部分旧图片。" : "") +
        "</div>";
    });
  }

  function loadSettingsForm(){
    renderAIConfigList();
    clearAiForm();
    renderAIUsage();
    renderStorageInfo();
    var hint = $("#backupHint");
    if (hint) {
      var last = Number(localStorage.getItem(BACKUP_KEY) || 0);
      if (!last) hint.textContent = "还没有备份过，建议现在就导出一次（含图片，不含 AI 接口配置）。";
      else {
        var days = Math.floor((Date.now() - last) / 86400000);
        hint.textContent = days <= 0 ? "上次备份：今天（不含 AI 接口配置）。"
          : (days < 30 ? "上次备份：约 " + days + " 天前。"
            : "⚠️ 上次备份已是 " + days + " 天前，建议尽快导出一次（含图片，不含 AI 接口配置）。");
      }
    }
  }
  function testAI(){
    var c = {
      baseURL: $("#cfgBase").value.trim(),
      apiKey: $("#cfgKey").value.trim(),
      model: $("#cfgModel").value.trim()
    };
    if (!hasAIConfig(c)) { toast("请先填写完整的三项信息", "err"); return; }
    var btn = $("#testAiBtn");
    btn.disabled = true;
    var tc = document.createElement("canvas");
    tc.width = 240; tc.height = 80;
    var tx = tc.getContext("2d");
    tx.fillStyle = "#ffffff"; tx.fillRect(0, 0, 240, 80);
    tx.fillStyle = "#000000"; tx.font = "bold 28px sans-serif"; tx.textAlign = "center"; tx.textBaseline = "middle";
    tx.fillText("测试图片", 120, 40);
    var testImg = tc.toDataURL("image/png");
    callAIChat([
      { role: "user", content: [
        { type: "text", text: "请只回复：连接成功" },
        { type: "image_url", image_url: { url: testImg } }
      ] }
    ], { config: c, maxTokens: 20, timeout: 30000, meter: false }).then(function(data){
      var choice = data && data.choices && data.choices[0];
      if (!choice) {
        var raw = "";
        try { raw = JSON.stringify(data); } catch (e) { raw = String(data); }
        var extra = (data && data.data) ? "（返回像图片生成接口，不是对话模型）" : "";
        throw new Error("已连通，但返回的不是对话结果" + extra + "：" + (raw || "").slice(0, 180));
      }
      toast("连接成功 🎉", "ok");
    }).catch(function(err){
      console.error("[AI test] 请求失败:", endpointOf(c.baseURL), err);
      toast("连接失败：" + friendlyFetchError(err), "err");
    }).then(function(){ btn.disabled = false; });
  }
