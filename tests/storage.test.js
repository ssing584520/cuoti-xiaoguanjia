// 错题小管家 · storage 单元测试
// 运行： node tests/storage.test.js
// 覆盖：演示数据 buildDemoQuestions；精简导出 exportData/slimQuestion；dbPut 配额错误映射。
// 纯 Node，无第三方依赖。

const fs = require("fs");
const path = require("path");

const STORAGE = path.join(__dirname, "..", "src", "storage.js");
const engine = fs.readFileSync(STORAGE, "utf8");

// ---- 桩：IndexedDB（可配置数据与 put 失败）----
const dbData = { profiles: [], questions: [] };
let failPut = false;
function makeReq(getResult, err) {
  const req = {};
  setTimeout(() => {
    if (err) { req.error = err; req.onerror && req.onerror(); }
    else { req.result = getResult(); req.onsuccess && req.onsuccess(); }
  }, 0);
  return req;
}
function makeStore(store) {
  return {
    createIndex() { return {}; },
    getAll() { return makeReq(() => dbData[store] || []); },
    getAll_keys() { return makeReq(() => (dbData[store] || []).map(x => x.id)); },
    put(val) {
      if (failPut) return makeReq(() => null, { name: "QuotaExceededError", code: 22 });
      return makeReq(() => (val && val.id));
    },
    delete() { return makeReq(() => undefined); },
    index() { return { getAll() { return makeReq(() => []); } }; }
  };
}
const fakeDb = {
  objectStoreNames: { contains() { return true; }, },
  createObjectStore() { return makeStore("x"); },
  transaction(store) { return { objectStore() { return makeStore(store); } }; }
};
global.window = { indexedDB: { open() { return makeReq(() => fakeDb); } } };
global.indexedDB = global.window.indexedDB;

// ---- 桩：storage.js 依赖 core.js 的几个工具 ----
let capturedBlob = null, capturedName = null;
const api = new Function(
  "var _idc=0; function genId(){ return 'id' + (++_idc); }" +
  "function ensureReviewFields(q){ if(typeof q.nextReviewAt!=='number')q.nextReviewAt=q.createdAt||0; if(typeof q.reviewCount!=='number')q.reviewCount=0; if(typeof q.lastWrongAt!=='number')q.lastWrongAt=q.createdAt||0; return q; }" +
  "function normalizeKP(v){ return v||[]; }" +
  "function dateStr(){ return 'D'; }" +
  "function toast(){}" +
  "function renderBackupBanner(){}" +
  "var state={ questions:[], profiles:[], currentProfileId:null };" +
  "globalThis.__capture = function(b, n){ globalThis.__blob = b; globalThis.__name = n; };" +
  "function downloadBlob(b, n){ globalThis.__capture(b, n); }" +
  "globalThis.Blob = function(parts){ this.parts = parts; };" +
  engine +
  "\n return { buildDemoQuestions, exportData, dbPut, slimQuestion };"
)();

let passed = 0, failed = 0;
function ok(cond, msg) { if (cond) passed++; else { failed++; console.error("  ✗ " + msg); } }
const delay = ms => new Promise(r => setTimeout(r, ms));
function getBlobText() { return globalThis.__blob ? globalThis.__blob.parts[0] : ""; }

(async function main() {
  console.log("storage 测试\n");

  // ---- 演示数据 ----
  const qs = api.buildDemoQuestions("pid1");
  ok(Array.isArray(qs) && qs.length >= 6, "演示数据至少 6 道题（实际 " + qs.length + "）");
  ok(qs.every(q => q.profileId === "pid1"), "全部题目归属演示档案");
  ok(qs.every(q => q.id), "每道题都有 id");
  ok(qs.every(q => q.subject), "每道题都有学科");
  ok(qs.every(q => Array.isArray(q.knowledgePoints) && q.knowledgePoints.length), "每道题都带知识点");
  ok(qs.every(q => typeof q.nextReviewAt === "number"), "每道题都有复习时间");
  ok(qs.some(q => q.nextReviewAt <= Date.now()), "至少有一道题已到期（可复习）");
  ok(qs.some(q => q.nextReviewAt > Date.now()), "至少有一道题未到期");
  ok(new Set(qs.map(q => q.subject)).size >= 3, "覆盖至少 3 个学科");
  ok(qs.every(q => q.wrongCount >= 1), "wrongCount ≥ 1");
  ok(qs.every(q => q.cause), "每道演示题都带错因类别");
  ok(new Set(qs.map(q => q.cause)).size >= 3, "演示题覆盖多种错因");

  // ---- slimQuestion 纯函数 ----
  const src = {
    id: "q1", text: "题干",
    cropDataUrl: "data:image/jpeg;base64,AAAA",
    figDataUrl: "data:image/jpeg;base64,BBBB",
    thumbDataUrl: "data:image/jpeg;base64,CCCC",
    redoSet: { original: {}, variants: [] },
    altVariants: [{ question: "x", answer: "y" }],
    detectVariants: [{ question: "z" }],
    answer: "答案", knowledgePoints: ["k"]
  };
  const slim = api.slimQuestion(src);
  ok(slim.cropDataUrl === "" && slim.figDataUrl === "" && slim.thumbDataUrl === "", "精简题图片字段被清空");
  ok(!("redoSet" in slim) && !("altVariants" in slim) && !("detectVariants" in slim), "精简题剔除可再生 AI 缓存");
  ok(slim.text === "题干" && slim.answer === "答案", "精简题保留文字与答案");
  ok(src.cropDataUrl === "data:image/jpeg;base64,AAAA" && src.redoSet, "slimQuestion 不改动原对象");

  // ---- exportData 精简档 ----
  dbData.profiles = [{ id: "p1", name: "小明" }];
  dbData.questions = [
    Object.assign({}, src, { id: "q1", profileId: "p1" }),
    { id: "q2", profileId: "p1", text: "无图题", cropDataUrl: "", answer: "a", knowledgePoints: [] }
  ];
  api.exportData({ includeImages: false });
  await delay(30);
  let parsed = JSON.parse(getBlobText());
  ok(parsed.app === "cuoti-xiaoguanjia", "精简导出 app 标识正确");
  ok(parsed.questions.length === 2, "精简导出含全部题目");
  ok(parsed.questions.every(q => !q.cropDataUrl && !q.figDataUrl && !q.thumbDataUrl), "精简导出图片字段为空");
  ok(parsed.questions.every(q => !q.redoSet && !q.altVariants && !q.detectVariants), "精简导出无 AI 缓存");
  ok(/精简/.test(globalThis.__name), "精简导出文件名带「精简」");

  // ---- exportData 完整档 ----
  api.exportData();
  await delay(30);
  parsed = JSON.parse(getBlobText());
  ok(parsed.questions[0].cropDataUrl === "data:image/jpeg;base64,AAAA", "完整导出保留图片");
  ok(!!parsed.questions[0].redoSet, "完整导出保留 AI 缓存");
  ok(!/精简/.test(globalThis.__name), "完整导出文件名不带「精简」");

  // ---- dbPut 配额错误映射 ----
  failPut = true;
  let err = null;
  await api.dbPut("questions", { id: "q3" }).catch(e => { err = e; });
  ok(err && /存储空间不足/.test(err.message), "dbPut 遇配额错误返回友好提示");
  failPut = false;
  let putErr = null;
  const res = await api.dbPut("questions", { id: "q4" }).catch(e => { putErr = e; });
  ok(!putErr && res === "q4", "dbPut 正常写入返回 id");

  console.log("\n通过 " + passed + "，失败 " + failed);
  process.exit(failed ? 1 : 0);
})();
