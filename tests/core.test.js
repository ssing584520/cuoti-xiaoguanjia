// 错题小管家 · core 工具函数单元测试
// 运行： node tests/core.test.js
// 说明：直接加载 src/core.js（顶层无 DOM 调用），断言纯工具函数行为。
// 纯 Node，无第三方依赖。

const fs = require("fs");
const path = require("path");

const CORE = path.join(__dirname, "..", "src", "core.js");
const engine = fs.readFileSync(CORE, "utf8");

// localStorage 桩（backupReminderInfo / 每日打卡用）
const _ls = {};
global.localStorage = {
  getItem: function(k){ return k in _ls ? _ls[k] : null; },
  setItem: function(k, v){ _ls[k] = String(v); },
  removeItem: function(k){ delete _ls[k]; },
  clear: function(){ for (var k in _ls) delete _ls[k]; }
};

const api = new Function(
  "function dayKey(d){ d=d||new Date(); function p(n){return n<10?'0'+n:''+n;} return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()); }" +
  engine +
  "\n return { esc, normalizeKP, normalizeSubject, uniqueSubjects, uniqueSources, uniqueKnowledgePoints, backupReminderInfo, meterAICall, loadAIUsage, dayKey, normalizeCause, causeLabel, causeInfo, questionImageUrl, ERROR_CAUSES, state, BACKUP_KEY };"
)();

let passed = 0, failed = 0;
function eq(actual, expected, msg) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) { passed++; }
  else { failed++; console.error("  ✗ " + msg + "\n      期望 " + JSON.stringify(expected) + "，实际 " + JSON.stringify(actual)); }
}
function ok(cond, msg) { if (cond) passed++; else { failed++; console.error("  ✗ " + msg); } }

console.log("core 工具测试\n");

// esc
eq(api.esc('<a href="x">&\''), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;", "esc 转义 & < > \" '");
eq(api.esc(null), "", "esc(null) → 空串");
eq(api.esc(undefined), "", "esc(undefined) → 空串");
eq(api.esc(0), "0", "esc(0) → \"0\"");
eq(api.esc(12), "12", "esc(数字) → 字符串");

// normalizeKP
eq(api.normalizeKP("分数，通分、约分; 小数"), ["分数", "通分", "约分", "小数"], "normalizeKP 拆分中英标点");
eq(api.normalizeKP("  a ， b ；c、d;e "), ["a", "b", "c", "d", "e"], "normalizeKP 去空白");
eq(api.normalizeKP([" a ", "", "b"]), ["a", "b"], "normalizeKP 数组去空");
eq(api.normalizeKP(""), [], "normalizeKP 空串");
eq(api.normalizeKP(null), [], "normalizeKP null");

// normalizeSubject
eq(api.normalizeSubject("数学"), "数学", "已知科目原样保留");
eq(api.normalizeSubject(" 数学 "), "数学", "科目去空白");
eq(api.normalizeSubject("其它"), "其他", "「其它」→「其他」");
eq(api.normalizeSubject("计算机"), "其他", "未知科目 → 其他");

// unique* 去重
const qs = [
  { subject: "数学", source: "期中", knowledgePoints: ["A", "B"] },
  { subject: "数学", source: "期中", knowledgePoints: ["B", "C"] },
  { subject: "英语", knowledgePoints: [] },
  { subject: "", source: "   ", knowledgePoints: ["", "A"] }
];
eq(api.uniqueSubjects(qs), ["数学", "英语"], "去重科目（忽略空）");
eq(api.uniqueSources(qs), ["期中"], "去重来源（忽略空与空格）");
eq(api.uniqueKnowledgePoints(qs), ["A", "B", "C"], "去重知识点并保序");

// backupReminderInfo
const DAY = 86400000;
api.state.profiles = [];
eq(api.backupReminderInfo(), null, "无档案不提醒备份");
api.state.profiles = [{ id: "a", createdAt: Date.now() - 10 * DAY }];
localStorage.removeItem(api.BACKUP_KEY);
ok(api.backupReminderInfo() && /备份/.test(api.backupReminderInfo().text), "有档案且从未备份 → 提醒");
api.state.profiles = [{ id: "a", createdAt: Date.now() - 1 * DAY }];
eq(api.backupReminderInfo(), null, "新建当天不打扰");
localStorage.setItem(api.BACKUP_KEY, String(Date.now()));
api.state.profiles = [{ id: "a", createdAt: Date.now() - 100 * DAY }];
eq(api.backupReminderInfo(), null, "近期已备份不提醒");
localStorage.setItem(api.BACKUP_KEY, String(Date.now() - 30 * DAY));
ok(api.backupReminderInfo() && /已 30 天/.test(api.backupReminderInfo().text), "备份超 14 天 → 提醒");

// AI 用量统计
localStorage.removeItem("cuoti_ai_usage");
eq(api.loadAIUsage(), {}, "初始用量为空");
api.meterAICall(120);
api.meterAICall(0);
const usage = api.loadAIUsage();
const todayKey = api.dayKey(new Date());
eq(usage[todayKey], { calls: 2, tokens: 120 }, "今日累计 2 次 / 120 tokens");

// 错因归类 normalizeCause
eq(api.normalizeCause("concept"), "concept", "英文 key 原样");
eq(api.normalizeCause("概念不清"), "concept", "中文标签 → key");
eq(api.normalizeCause("Careless"), "careless", "大小写不敏感");
eq(api.normalizeCause("计算粗心吧"), "careless", "包含关键词 → 归类");
eq(api.normalizeCause("乱七八糟"), "", "无法识别 → 空");
eq(api.normalizeCause(""), "", "空串 → 空");
eq(api.causeLabel("memory"), "记忆遗忘", "causeLabel 映射");
eq(api.causeLabel(""), "未归类", "空 key → 未归类");
ok(api.causeInfo("careless") && api.causeInfo("careless").color, "causeInfo 带颜色");

// questionImageUrl：展示题目（重做/组卷）时该显示哪张图
eq(api.questionImageUrl({ hasFigure: true, figDataUrl: "FIG", cropDataUrl: "CROP", text: "题" }), "FIG", "图形题优先显示图示");
eq(api.questionImageUrl({ hasFigure: true, cropDataUrl: "CROP", text: "题" }), "CROP", "图形题无图示则回退整题图");
eq(api.questionImageUrl({ hasFigure: false, cropDataUrl: "CROP", text: "题" }), "", "非图形题且有文字 → 不显示图片");
eq(api.questionImageUrl({ cropDataUrl: "CROP", text: "" }), "CROP", "无文字 → 显示整题图");
eq(api.questionImageUrl({ text: "只有文字" }), "", "无图可显示 → 空");
eq(api.questionImageUrl(null), "", "null → 空");

console.log("\n通过 " + passed + "，失败 " + failed);
process.exit(failed ? 1 : 0);
