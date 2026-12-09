// 错题小管家 · 统计引擎单元测试
// 运行： node tests/stats.test.js
// 说明：从 错题小管家.html 中抽取「学情分析」纯逻辑块，注入最小桩后断言，
// 保证统计/掌握度逻辑改动后不回退。纯 Node，无第三方依赖。

const fs = require("fs");
const path = require("path");

const STATS = path.join(__dirname, "..", "src", "stats.js");
// 统计引擎已拆分到 src/stats.js，直接整块加载（不再从 HTML 切片）。
const engine = fs.readFileSync(STATS, "utf8");

// ---- 最小桩：仅提供引擎运行所需的最小环境 ----
const prelude = `
  var state = { questions: [], currentProfileId: "p1" };
  var statsFilter = { subject: "全部" };
  function ensureReviewFields(q){
    if (typeof q.nextReviewAt !== "number") q.nextReviewAt = q.createdAt || 0;
    if (typeof q.reviewCount !== "number") q.reviewCount = 0;
    if (typeof q.lastWrongAt !== "number") q.lastWrongAt = q.createdAt || 0;
    return q;
  }
  function isDueQ(q){ ensureReviewFields(q); return !!(q.nextReviewAt && q.nextReviewAt <= Date.now()); }
  function subjectColor(){ return "#000"; }
  var SUBJECT_EMOJI = {};
  function emptyState(t){ return "EMPTY:" + t; }
  function renderSubjectPills(){}
  function renderSubjectSelect(){}
  function $(sel){ return { innerHTML: "" }; }
  function esc(v){ return String(v == null ? "" : v); }
  function generateVariants(){ return Promise.resolve([]); }
  function toast(){}
  var _CAUSE = {concept:{key:'concept',label:'概念不清',advice:'x'},careless:{key:'careless',label:'计算粗心',advice:'y'}};
  function causeLabel(k){ return _CAUSE[k] ? _CAUSE[k].label : '未归类'; }
  function causeInfo(k){ return _CAUSE[k] || null; }
`;

const factory = new Function("fnow", prelude + engine + "\n return { qMastery, kpAgg, subjectAgg, overview, weeklyInflow, renderStatsList, masteryLevel, clampScore, srsNext, reviewStreak, dayKey, composeReport };");

// ---- 断言工具 ----
let passed = 0, failed = 0;
function eq(actual, expected, msg) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) { passed++; }
  else { failed++; console.error("  ✗ " + msg + "\n      期望 " + JSON.stringify(expected) + "，实际 " + JSON.stringify(actual)); }
}
function ok(cond, msg) { if (cond) passed++; else { failed++; console.error("  ✗ " + msg); } }

const now = Date.now();
const DAY = 86400000;
const api = factory(now);

// 每次需要不同数据时，把数据作为表达式注入工厂。
function makeWith(questionsExpr) {
  return new Function("fnow", "day", "var state={questions:[],currentProfileId:'p1'};" +
    "var statsFilter={subject:'全部'};" +
    "function ensureReviewFields(q){if(typeof q.nextReviewAt!=='number')q.nextReviewAt=q.createdAt||0;if(typeof q.reviewCount!=='number')q.reviewCount=0;if(typeof q.lastWrongAt!=='number')q.lastWrongAt=q.createdAt||0;return q;}" +
    "function isDueQ(q){ensureReviewFields(q);return !!(q.nextReviewAt&&q.nextReviewAt<=Date.now());}" +
    "function subjectColor(){return '#000';}var SUBJECT_EMOJI={};function emptyState(t){return 'EMPTY:'+t;}" +
    "function renderSubjectPills(){}function renderSubjectSelect(){}function $(sel){return {innerHTML:''};}function esc(v){return String(v==null?'':v);}" +
    "function generateVariants(){return Promise.resolve([]);}function toast(){}" +
    "function loadReviewLog(){return {};}function getDailyGoal(){return 5;}" +
    "var _C={concept:{label:'概念不清',advice:'x'},careless:{label:'计算粗心',advice:'y'}};" +
    "function causeLabel(k){return _C[k]?_C[k].label:'未归类';}function causeInfo(k){return _C[k]||null;}" +
    engine +
    "\n state.questions = (" + questionsExpr + ");" +
    "\n return { qMastery, kpAgg, subjectAgg, overview, weeklyInflow, reviewSchedule, renderStatsList, masteryLevel, clampScore, stateGetter: function(){ return state; }, kpSchedule, causeAgg };")(now, DAY);
}

// ---- 用例 ----
console.log("统计引擎测试\n");

// 1. 单个知识点掌握度 qMastery
{
  const q1 = { reviewCount: 0, wrongCount: 4, lastWrongAt: now - 1 * DAY, createdAt: now };
  const q2 = { reviewCount: 3, wrongCount: 1, lastWrongAt: now - 10 * DAY, createdAt: now - 10 * DAY };
  const q3 = { reviewCount: 1, wrongCount: 2, lastWrongAt: now - 40 * DAY, createdAt: now - 40 * DAY };
  eq(api.qMastery(q1), 5, "未复习且错4次：掌握度压到下限 5");
  eq(api.qMastery(q2), 85, "复习3次、仅错1次且久远：85");
  eq(api.qMastery(q3), 37, "复习1次、错2次：45-8=37");
}

// 2. 知识点聚合与排序
{
  const A = makeWith("[" +
    "{id:'1',subject:'数学',knowledgePoints:['分数加减','通分'],wrongCount:4,reviewCount:0,createdAt:fnow-2*day,lastWrongAt:fnow-1*day}," +
    "{id:'2',subject:'数学',knowledgePoints:['分数加减'],wrongCount:1,reviewCount:3,createdAt:fnow-10*day,lastWrongAt:fnow-10*day,nextReviewAt:fnow+5*day}," +
    "{id:'3',subject:'英语',knowledgePoints:['时态'],wrongCount:2,reviewCount:1,createdAt:fnow-40*day,lastWrongAt:fnow-40*day,nextReviewAt:fnow-1*day}]");
  const kp = A.kpAgg();
  eq(kp.map(e => e.kp), ["通分", "时态", "分数加减"], "薄弱知识点按 weakScore 降序");
  const frac = kp.find(e => e.kp === "分数加减");
  eq({ c: frac.count, w: frac.wrong, m: frac.mastery }, { c: 2, w: 5, m: 45 }, "分数加减：2 题/错5次/掌握度45");
  ok(kp.every(e => e.weakScore === 100 - e.mastery), "weakScore = 100 - mastery");

  // 3. 科目聚合
  const sub = A.subjectAgg();
  eq(sub.map(e => e.subject), ["英语", "数学"], "科目按掌握度升序");
  eq(sub.map(e => e.count), [1, 2], "科目题数正确");
}

// 4. 总览
{
  const A = makeWith("[" +
    "{id:'1',subject:'数学',knowledgePoints:['分数加减'],wrongCount:4,reviewCount:0,createdAt:fnow-2*day,lastWrongAt:fnow-1*day}," +
    "{id:'2',subject:'数学',knowledgePoints:['分数加减'],wrongCount:1,reviewCount:3,createdAt:fnow-10*day,lastWrongAt:fnow-10*day,nextReviewAt:fnow+5*day}," +
    "{id:'3',subject:'英语',knowledgePoints:['时态'],wrongCount:2,reviewCount:1,createdAt:fnow-40*day,lastWrongAt:fnow-40*day,nextReviewAt:fnow-1*day}]");
  const ov = A.overview();
  eq({ total: ov.total, due: ov.due, mastered: ov.mastered, kpCount: ov.kpCount }, { total: 3, due: 2, mastered: 1, kpCount: 2 }, "总览计数正确");
  eq(ov.mastery, 42, "整体掌握度 42");
}

// 5. 周新增趋势：本周进最后一格，超范围剔除
{
  const A = makeWith("[" +
    "{id:'1',subject:'数学',knowledgePoints:[],wrongCount:1,reviewCount:0,createdAt:fnow-2*day,lastWrongAt:fnow-2*day}," +
    "{id:'2',subject:'数学',knowledgePoints:[],wrongCount:1,reviewCount:0,createdAt:fnow-10*day,lastWrongAt:fnow-10*day}," +
    "{id:'3',subject:'英语',knowledgePoints:[],wrongCount:1,reviewCount:0,createdAt:fnow-400*day,lastWrongAt:fnow-400*day}]");
  const wk = A.weeklyInflow(6);
  eq(wk.length, 6, "6 个周桶");
  eq(wk[5].count, 1, "本周（2天前）落在最后一格");
  eq(wk[4].count, 1, "上周（10天前）落在倒数第二格");
  eq(wk.slice(0, 4).map(x => x.count), [0, 0, 0, 0], "第 0-3 格为空");
}

// 6. 边界：无错题
{
  const A = makeWith("[]");
  eq(A.overview(), { total: 0, due: 0, mastered: 0, weak: 0, kpCount: 0, mastery: 0 }, "空数据总览全 0");
  eq(A.kpAgg(), [], "空数据知识点为空");
  eq(A.weeklyInflow(6).map(x => x.count), [0, 0, 0, 0, 0, 0], "空数据趋势全 0");
}

// 7. 等级阈值
{
  eq(api.masteryLevel(80), "good", "80 → 已掌握");
  eq(api.masteryLevel(79), "mid", "79 → 巩固中");
  eq(api.masteryLevel(50), "mid", "50 → 巩固中");
  eq(api.masteryLevel(49), "weak", "49 → 薄弱");
}

// 8. renderStatsList 不抛异常（无档案分支）
{
  const A = makeWith("[]");
  A.stateGetter().currentProfileId = null;
  try { A.renderStatsList(); ok(true, "renderStatsList 无档案分支可执行"); }
  catch (e) { ok(false, "renderStatsList 无档案分支抛异常：" + e.message); }
}

// 9. 复习计划：按 nextReviewAt 升序（最紧急在前）
{
  const A = makeWith("[" +
    "{id:'1',subject:'数学',knowledgePoints:[],wrongCount:1,reviewCount:0,createdAt:fnow,nextReviewAt:fnow+5*day}," +
    "{id:'2',subject:'数学',knowledgePoints:[],wrongCount:1,reviewCount:0,createdAt:fnow,nextReviewAt:fnow-1*day}," +
    "{id:'3',subject:'英语',knowledgePoints:[],wrongCount:1,reviewCount:0,createdAt:fnow,nextReviewAt:fnow+2*day}]");
  eq(A.reviewSchedule(2).map(q => q.id), ["2", "3"], "复习计划按到期时间升序取前 2 条");
  eq(A.reviewSchedule().length, 3, "默认列出全部（不足 8 条）");
}

// 10. SRS 间隔（SM-2 简化版）
{
  eq(api.srsNext({}, "good"), { ease: 2.5, interval: 1, reps: 1 }, "首次 good → 1 天");
  eq(api.srsNext({ ease: 2.5, interval: 1, reps: 1 }, "good"), { ease: 2.5, interval: 6, reps: 2 }, "二次 good → 6 天");
  eq(api.srsNext({ ease: 2.5, interval: 6, reps: 2 }, "good"), { ease: 2.5, interval: 15, reps: 3 }, "三次 good → 6×2.5=15 天");
  eq(api.srsNext({ ease: 2.5, interval: 15, reps: 3 }, "again"), { ease: 2.3, interval: 1, reps: 0 }, "again → 重置为 1 天、ease-0.2");
  eq(api.srsNext({ ease: 2.5, interval: 10, reps: 3 }, "hard"), { ease: 2.35, interval: 12, reps: 4 }, "hard → 间隔×1.2、ease-0.15");
  eq(api.srsNext({}, "easy"), { ease: 2.65, interval: 2, reps: 1 }, "首次 easy → 2 天、ease+0.15");
  eq(api.srsNext({ ease: 1.3, interval: 5, reps: 2 }, "again"), { ease: 1.3, interval: 1, reps: 0 }, "ease 下限 1.3");
  eq(api.srsNext({ ease: 2.95, interval: 5, reps: 2 }, "easy"), { ease: 3, interval: 20, reps: 3 }, "ease 上限 3.0");
}

// 11. 连续复习天数 reviewStreak
{
  const D = api.dayKey;
  const ref = new Date(2026, 11, 9, 10, 0, 0); // 2026-12-09
  const log = {};
  // 今天、昨天、前天各复习过 → 连续 3 天
  [0, 1, 2].forEach(function(i){ const d = new Date(2026, 11, 9 - i); log[D(d)] = 1; });
  eq(api.reviewStreak(log, ref), 3, "今天起连续 3 天");
  // 今天没复习，昨天/前天有 → 仍算 2 天（今天尚未中断）
  const log2 = {}; [1, 2].forEach(function(i){ log2[D(new Date(2026, 11, 9 - i))] = 1; });
  eq(api.reviewStreak(log2, ref), 2, "今天未复习不立即断签");
  // 中间断开 → 只数到断点
  const log3 = {}; [0, 1, 3, 4].forEach(function(i){ log3[D(new Date(2026, 11, 9 - i))] = 1; });
  eq(api.reviewStreak(log3, ref), 2, "第 3 天缺口处中断");
  eq(api.reviewStreak({}, ref), 0, "空日志 0 天");
}

// 12. 家长周报 composeReport
{
  const txt = api.composeReport({
    name: "小明", date: "2026-12-09",
    total: 8, kpCount: 6, mastery: 62, levelText: "巩固中",
    weekDays: 4, weekDone: 9,
    weak: [{ kp: "分数加减", mastery: 30 }, { kp: "通分", mastery: 45 }],
    subs: [{ subject: "数学", mastery: 55, count: 5 }, { subject: "英语", mastery: 80, count: 3 }],
    due: 3
  });
  ok(/小明/.test(txt), "周报包含孩子姓名");
  ok(/整体掌握度 62%/.test(txt), "周报含整体掌握度");
  ok(/1\. 分数加减（掌握度 30%）/.test(txt), "周报列出薄弱知识点");
  ok(/数学 55% · 5题/.test(txt), "周报列出科目");
  ok(/还有 3 道错题待复习/.test(txt), "周报含待复习数");
  const empty = api.composeReport({ name: "宝贝", date: "2026-12-09", total: 0, kpCount: 0, mastery: 0, levelText: "薄弱", weekDays: 0, weekDone: 0, weak: [], subs: [], due: 0 });
  ok(/暂无薄弱知识点/.test(empty) && /暂无数据/.test(empty), "空数据周报有兜底文案");
}

// 13. 知识点维度复习日程 kpSchedule
{
  const A = makeWith("[" +
    "{id:'1',subject:'数学',knowledgePoints:['分数加减','通分'],wrongCount:4,reviewCount:0,createdAt:fnow-2*day,lastWrongAt:fnow-1*day,nextReviewAt:fnow-1*day}," +
    "{id:'2',subject:'数学',knowledgePoints:['分数加减'],wrongCount:1,reviewCount:3,createdAt:fnow-10*day,lastWrongAt:fnow-10*day,nextReviewAt:fnow+5*day}," +
    "{id:'3',subject:'英语',knowledgePoints:['时态'],wrongCount:2,reviewCount:1,createdAt:fnow-40*day,lastWrongAt:fnow-40*day,nextReviewAt:fnow-3*day}]");
  const ks = A.kpSchedule(now);
  eq(ks.map(e => e.kp), ["通分", "时态", "分数加减"], "同到期数下按薄弱度排序");
  const frac = ks.find(e => e.kp === "分数加减");
  eq({ total: frac.total, due: frac.dueCount }, { total: 2, due: 1 }, "分数加减：共2题、1题到期");
  const t = ks.find(e => e.kp === "时态");
  ok(t.nextAt <= now, "时态已到期，nextAt ≤ now");
  const B = makeWith("[" +
    "{id:'1',subject:'数学',knowledgePoints:['方程'],wrongCount:1,reviewCount:2,createdAt:fnow,lastWrongAt:fnow,nextReviewAt:fnow+3*day}]");
  const e0 = B.kpSchedule(now).find(e => e.kp === "方程");
  eq(e0.dueCount, 0, "未到期知识点 dueCount=0");
  ok(e0.nextAt > now, "未到期知识点 nextAt 在未来");
  eq(makeWith("[]").kpSchedule(now), [], "空数据日程为空");
}

// 14. 错因分布 causeAgg
{
  const A = makeWith("[" +
    "{id:'1',subject:'数学',knowledgePoints:[],wrongCount:1,reviewCount:0,createdAt:fnow,lastWrongAt:fnow,cause:'concept'}," +
    "{id:'2',subject:'数学',knowledgePoints:[],wrongCount:1,reviewCount:0,createdAt:fnow,lastWrongAt:fnow,cause:'concept'}," +
    "{id:'3',subject:'英语',knowledgePoints:[],wrongCount:1,reviewCount:0,createdAt:fnow,lastWrongAt:fnow,cause:'careless'}," +
    "{id:'4',subject:'英语',knowledgePoints:[],wrongCount:1,reviewCount:0,createdAt:fnow,lastWrongAt:fnow}]");
  const c = A.causeAgg();
  eq(c.map(e => e.key), ["concept", "careless", ""], "按数量降序，未归类排后");
  eq(c[0].count, 2, "concept 2 道");
  eq(c[0].label, "概念不清", "标签映射正确");
  eq(c[2].label, "未归类", "空 cause 显示未归类");
  eq(makeWith("[]").causeAgg(), [], "空数据错因分布为空");
}

console.log("\n通过 " + passed + "，失败 " + failed);
process.exit(failed ? 1 : 0);
