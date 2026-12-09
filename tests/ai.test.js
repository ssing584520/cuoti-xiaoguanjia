// 错题小管家 · ai 纯函数单元测试
// 运行： node tests/ai.test.js
// 说明：core.js + ai.js 顶层均无 DOM 调用，直接整块加载，
// 断言 URL 规整、JSON 清洗与 AI 结果解析等不依赖网络/浏览器的逻辑。
// 纯 Node，无第三方依赖。

const fs = require("fs");
const path = require("path");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8");
const engine = read("core.js") + "\n" + read("ai.js");
const api = new Function(
  engine +
  "\n return { endpointOf, cleanJSONText, extractJSON, parseAIResult, friendlyFetchError };"
)();

let passed = 0, failed = 0;
function eq(actual, expected, msg) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) { passed++; }
  else { failed++; console.error("  ✗ " + msg + "\n      期望 " + JSON.stringify(expected) + "，实际 " + JSON.stringify(actual)); }
}

console.log("ai 工具测试\n");

// endpointOf
eq(api.endpointOf("https://api.openai.com/v1"), "https://api.openai.com/v1/chat/completions", "普通 base 补 /chat/completions");
eq(api.endpointOf("https://api.openai.com/v1/"), "https://api.openai.com/v1/chat/completions", "去掉末尾斜杠");
eq(api.endpointOf("https://x/chat/completions"), "https://x/chat/completions", "已是完整端点则原样");
eq(api.endpointOf("https://token.sensenova.cn"), "https://token.sensenova.cn/v1/chat/completions", "sensenova 自动补 /v1");
eq(api.endpointOf("https://openrouter.ai/api"), "https://openrouter.ai/api/v1/chat/completions", "openrouter 自动补 /v1");

// cleanJSONText
eq(api.cleanJSONText("```json\n{\"a\":1}\n```"), "{\"a\":1}", "剥离 ```json 代码块");
eq(api.cleanJSONText("```\n{\"a\":1}\n```"), "{\"a\":1}", "剥离 ``` 代码块");
eq(api.cleanJSONText("好的，结果是 {\"a\":1} 以上"), "{\"a\":1}", "从说明文字中截取 JSON");
eq(api.cleanJSONText([{ text: "{\"a\":" }, { content: "1}" }]), "{\"a\":1}", "拼接分片 content");

// extractJSON
eq(api.extractJSON("{\"a\":1}"), { a: 1 }, "合法 JSON 解析");
eq(api.extractJSON("not json"), null, "非法 JSON → null");

// parseAIResult
eq(
  api.parseAIResult('{"subject":"数学","text":"1+1","error_reason":"算错","cause":"careless","knowledge_points":["加法"],"answer":"2"}'),
  { subject: "数学", text: "1+1", errorReason: "算错", knowledgePoints: ["加法"], answer: "2", cause: "careless" },
  "标准字段映射（含 cause）"
);
eq(
  api.parseAIResult('{"科目":"英语","题目":"abc","错因":"拼写","知识点":"时态，语态","答案":"xyz"}'),
  { subject: "英语", text: "abc", errorReason: "拼写", knowledgePoints: ["时态", "语态"], answer: "xyz", cause: "" },
  "中文键名兼容"
);
eq(
  api.parseAIResult('{"subject":"数学","cause":"概念不清"}'),
  { subject: "数学", text: "", errorReason: "", knowledgePoints: [], answer: "", cause: "concept" },
  "cause 中文标签 → key"
);
eq(
  api.parseAIResult('{"subject":"其它"}'),
  { subject: "其他", text: "", errorReason: "", knowledgePoints: [], answer: "", cause: "" },
  "「其它」归一为「其他」"
);
eq(
  api.parseAIResult("这不是 JSON"),
  { subject: "其他", text: "这不是 JSON", errorReason: "", knowledgePoints: [], answer: "", cause: "" },
  "非 JSON 时退化为纯文本"
);

// friendlyFetchError
eq(/CORS|跨域|代理/.test(api.friendlyFetchError(new Error("Failed to fetch"))), true, "网络错误 → 跨域/代理提示");
eq(api.friendlyFetchError(new Error("boom")), "boom", "其它错误原样返回");

console.log("\n通过 " + passed + "，失败 " + failed);
process.exit(failed ? 1 : 0);
