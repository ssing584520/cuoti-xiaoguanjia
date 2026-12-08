# 错题小管家 · 中小学生错题本

拍照上传错题 → AI 识别并分析错因 → 归类错题本 → 组卷打印 → 学情分析。
纯前端、零第三方依赖，**双击单个 HTML 即可离线使用**。

## 交付形态

- `错题小管家.html` 是**构建产物**（顶部有「自动生成」注释），**请勿手改**。
- 源码在 `src/`，改完运行 `node build.js`（或双击 `build.bat`）重新生成。

## 目录结构

```
错题小管家.html      构建产物（双击使用）
build.js             构建脚本：按序拼 src/*.js，注入 shell.html
build.bat            双击运行构建
src/
  shell.html         HTML/CSS 外壳（脚本处为 /*__BUNDLE__*/ 占位）
  core.js            常量 / 共享 state / 通用工具
  storage.js         IndexedDB 读写、档案切换、导入导出
  ai.js              多 AI 配置、调用、识别/变式/错因分析
  editor.js          图片框选、旋转、裁剪、并发识别流水线
  stats.js           掌握度算法 + 学情页渲染
  views.js           错题本 / 组卷 / 档案渲染、题目编辑
  app.js             路由、事件绑定、启动 bootstrap（必须最后）
tests/               纯 Node 单元测试（无第三方依赖）
proxy.js             (可选) 本地 CORS 代理，端口 8787
start-proxy.bat      双击启动代理
test.bat             双击跑全部测试
```

## 开发流程

1. 只改 `src/` 下的模块（HTML/CSS 在 `src/shell.html`）。
2. 运行 `node build.js` 或双击 `build.bat`。
3. 双击 `错题小管家.html` 验证。

拼接顺序固定为 `core → storage → ai → editor → stats → views → app`，合并进同一个 IIFE 共享闭包。
由于函数声明提升，中间模块顺序不影响运行，但 **`app.js` 必须最后**（含启动 bootstrap）。
构建是幂等的（UTF-8 无 BOM、LF 换行），连跑两次产物一致。

## 测试

```
node tests/stats.test.js     # 掌握度 / 聚合 / 趋势
node tests/core.test.js      # esc / normalizeKP / 去重 等工具
node tests/ai.test.js        # endpointOf / JSON 清洗 / 结果解析
```

或双击 `test.bat` 一次跑全部。

## 数据与备份

- 数据存在浏览器 `IndexedDB`（库 `cuoti_db`，表 `profiles` / `questions`），**不会上传**。
- AI 接口配置存在 `localStorage`（键 `cuoti_ai_settings`），**不随备份导出**，换设备需重新配置。
- 导出的备份 JSON 含全部档案与错题（图片以 base64 内嵌，体积较大）。
- 若 AI 接口受浏览器 CORS 限制，可双击 `start-proxy.bat` 起本地代理（`http://127.0.0.1:8787/`）后再填接口地址。
