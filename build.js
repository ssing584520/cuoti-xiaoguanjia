// 错题小管家 · 构建脚本（零依赖）
// 把 src/*.js 按顺序拼成单个 IIFE，注入 src/shell.html，产出 错题小管家.html。
// 用法： node build.js
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const SRC = path.join(ROOT, "src");
const SHELL = path.join(SRC, "shell.html");
const OUT = path.join(ROOT, "错题小管家.html");

// 拼接顺序固定；core 在前（共享状态/工具），app 在后（含启动 bootstrap）。
const MODULES = ["core", "storage", "ai", "editor", "stats", "views", "app"];
const PLACEHOLDER = "/*__BUNDLE__*/";

function read(p) {
  return fs.readFileSync(p, "utf8").replace(/\r\n?/g, "\n");
}

function main() {
  if (!fs.existsSync(SHELL)) {
    console.error("缺少 src/shell.html，无法构建。");
    process.exit(1);
  }
  const parts = MODULES.map(function (m) {
    const p = path.join(SRC, m + ".js");
    if (!fs.existsSync(p)) { console.error("缺少 src/" + m + ".js"); process.exit(1); }
    const code = read(p).replace(/\s+$/, "");
    return { name: m, code: code, lines: code.split("\n").length };
  });

  const bundle = [
    "(function(){",
    '  "use strict";',
    "",
    parts.map(function (p) { return p.code; }).join("\n\n"),
    "})();"
  ].join("\n");

  let html = read(SHELL);
  if (html.indexOf(PLACEHOLDER) < 0) {
    console.error("src/shell.html 中找不到占位符 " + PLACEHOLDER);
    process.exit(1);
  }
  // 用函数作为替换值，避免 bundle 里的 $ 被 replace 当作特殊令牌（如 $$ → $）。
  html = html.replace(PLACEHOLDER, function () { return bundle; });

  // 在 <!DOCTYPE html> 之后插入「自动生成」注释
  const gen = "<!-- 自动生成，请勿手改；改 src/ 后运行 node build.js -->";
  html = html.replace(/^(<!DOCTYPE html>\r?\n)/i, "$1" + gen + "\n");

  fs.writeFileSync(OUT, html, "utf8");
  // 同时输出 index.html：GitHub Pages 等静态托管用它做入口，内容与产物一致
  fs.writeFileSync(path.join(ROOT, "index.html"), html, "utf8");

  console.log("错题小管家.html 已生成（同步输出 index.html）");
  parts.forEach(function (p) { console.log("  src/" + (p.name + ".js").padEnd(14) + p.lines + " 行"); });
  const totalLines = html.split("\n").length - 1;
  const bytes = Buffer.byteLength(html, "utf8");
  console.log("  合计 " + totalLines + " 行 / " + bytes + " 字节");
}

main();
