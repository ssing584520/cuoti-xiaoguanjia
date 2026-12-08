const http = require("http");

const PORT = 8787;

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Max-Age": "86400"
  };
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  let target = req.url.replace(/^\/+/, "");
  try { target = decodeURIComponent(target); } catch (e) {}
  if (!/^https?:\/\//i.test(target)) {
    res.writeHead(400, Object.assign({ "Content-Type": "application/json" }, corsHeaders()));
    res.end(JSON.stringify({ error: "目标地址无效。用法: http://127.0.0.1:" + PORT + "/https://你的接口地址" }));
    return;
  }

  let body = "";
  req.on("data", chunk => { body += chunk; });
  req.on("end", async () => {
    try {
      const headers = { "Content-Type": req.headers["content-type"] || "application/json" };
      if (req.headers["authorization"]) headers["Authorization"] = req.headers["authorization"];
      const upstream = await fetch(target, {
        method: req.method,
        headers: headers,
        body: (req.method === "GET" || req.method === "HEAD") ? undefined : body
      });
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.writeHead(upstream.status, Object.assign({
        "Content-Type": upstream.headers.get("content-type") || "application/json"
      }, corsHeaders()));
      res.end(buf);
    } catch (err) {
      res.writeHead(502, Object.assign({ "Content-Type": "application/json" }, corsHeaders()));
      res.end(JSON.stringify({ error: "代理转发失败: " + (err && err.message ? err.message : String(err)) }));
    }
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("");
  console.log("  错题小管家 · 本地代理已启动");
  console.log("  监听地址: http://127.0.0.1:" + PORT + "/");
  console.log("");
  console.log("  把 AI 设置里的 Base URL 填成:");
  console.log("  http://127.0.0.1:" + PORT + "/https://token.sensenova.cn/v1");
  console.log("");
  console.log("  (把 https://token.sensenova.cn/v1 换成你实际要用的接口地址)");
  console.log("  保持此窗口开着, 用完按 Ctrl+C 关闭。");
  console.log("");
});
