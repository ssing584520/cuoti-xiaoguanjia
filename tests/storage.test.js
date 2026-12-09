// 错题小管家 · storage 演示数据单元测试
// 运行： node tests/storage.test.js
// 说明：加载 src/storage.js；仅调用不触碰 DOM/IndexedDB 的纯函数 buildDemoQuestions。
// 纯 Node，无第三方依赖。

const fs = require("fs");
const path = require("path");

const STORAGE = path.join(__dirname, "..", "src", "storage.js");
const engine = fs.readFileSync(STORAGE, "utf8");

// 最小桩：buildDemoQuestions 依赖 genId / ensureReviewFields。
const api = new Function(
  "var _idc=0; function genId(){ return 'id' + (++_idc); }" +
  "function ensureReviewFields(q){ if(typeof q.nextReviewAt!=='number')q.nextReviewAt=q.createdAt||0; if(typeof q.reviewCount!=='number')q.reviewCount=0; if(typeof q.lastWrongAt!=='number')q.lastWrongAt=q.createdAt||0; return q; }" +
  engine +
  "\n return { buildDemoQuestions };"
)();

let passed = 0, failed = 0;
function ok(cond, msg) { if (cond) passed++; else { failed++; console.error("  ✗ " + msg); } }

console.log("storage 演示数据测试\n");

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

console.log("\n通过 " + passed + "，失败 " + failed);
process.exit(failed ? 1 : 0);
