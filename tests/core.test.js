// 错题小管家 · core 工具函数单元测试
// 运行： node tests/core.test.js
// 说明：直接加载 src/core.js（顶层无 DOM 调用），断言纯工具函数行为。
// 纯 Node，无第三方依赖。

const fs = require("fs");
const path = require("path");

const CORE = path.join(__dirname, "..", "src", "core.js");
const engine = fs.readFileSync(CORE, "utf8");
const api = new Function(
  engine +
  "\n return { esc, normalizeKP, normalizeSubject, reviewIntervalDays, uniqueSubjects, uniqueSources, uniqueKnowledgePoints };"
)();

let passed = 0, failed = 0;
function eq(actual, expected, msg) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) { passed++; }
  else { failed++; console.error("  ✗ " + msg + "\n      期望 " + JSON.stringify(expected) + "，实际 " + JSON.stringify(actual)); }
}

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

// reviewIntervalDays（间隔表 [1,3,7,14,30,60]）
eq(api.reviewIntervalDays(0), 1, "count 0 → 第 1 档 1 天");
eq(api.reviewIntervalDays(1), 1, "count 1 → 1 天");
eq(api.reviewIntervalDays(3), 7, "count 3 → 7 天");
eq(api.reviewIntervalDays(99), 60, "超出封顶 60 天");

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

console.log("\n通过 " + passed + "，失败 " + failed);
process.exit(failed ? 1 : 0);
