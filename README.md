# Mini Notes

## 项目结构

```text
mini-notes/
├── app.json
├── manifest.json
├── bundle/
│   ├── index.html
│   ├── app.js
│   └── icon.svg
└── executas/
    └── focus/
        ├── pyproject.toml
        ├── summarize_notes_plugin.py
        └── uv.lock
```

## 安装依赖

### Node.js

```bash
node --version
```

需要 Node.js 22 及以上版本。

### uv

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
uv --version
```

### Anna App CLI

```bash
npm i -g @anna-ai/cli
anna-app --help
anna-app doctor
```

## 校验

请在 `mini-notes/` 目录下执行：

```bash
anna-app validate --strict
```

## 运行本地 Harness

请在 `mini-notes/` 目录下执行：

```bash
anna-app dev
```

## 手动测试 Executa JSON-RPC

### 测试 `describe`

请在 `mini-notes/` 目录下执行：

```bash
echo '{"jsonrpc":"2.0","method":"describe","id":1}' | python3 executas/focus/summarize_notes_plugin.py
```

### 测试 `invoke`

请在 `mini-notes/` 目录下执行：

```bash
echo '{"jsonrpc":"2.0","method":"invoke","id":2,"params":{"tool":"summarize_notes","arguments":{"notes":["修复登录 bug","跟设计沟通需求","准备 workshop 提纲"]}}}' | python3 executas/focus/summarize_notes_plugin.py
```

### 测试单个进程处理多条请求

请在 `mini-notes/` 目录下执行：

```bash
python3 executas/focus/summarize_notes_plugin.py <<'EOF'
{"jsonrpc":"2.0","id":1,"method":"describe"}
{"jsonrpc":"2.0","id":2,"method":"invoke","params":{"tool":"summarize_notes","arguments":{"notes":["明天跟客户 follow up","修复登录 bug"]}}}
{"jsonrpc":"2.0","id":3,"method":"health"}
EOF
```

## 应用如何工作

### `bundle/`

`bundle/` 包含前端界面，是静态的UI。

- `index.html` 定义页面结构
- `app.js` 负责连接 `AnnaAppRuntime`
- 前端通过 `anna.storage.get/set` 保存笔记
- 前端通过 `anna.tools.invoke(...)` 请求笔记总结

### `manifest.json`

`manifest.json` 是 Anna runtime 加载的应用描述文件。

它声明了：

- UI 入口文件
- 允许调用的 host API
- 依赖的 executa
- 窗口相关元信息

### `executas/`

`executas/` 包含本地工具进程。

- `summarize_notes_plugin.py` 实现了基于 stdio 的 JSON-RPC
- `describe` 返回工具的 manifest
- `invoke` 处理 `summarize_notes` 请求
- 是真正提供工具服务的代码片段

## 运行流程

1. Anna runtime 读取 `manifest.json`
2. Anna runtime 打开 `bundle/` 前端
3. 用户在界面中创建笔记
4. 前端通过 `anna.storage.set(...)` 保存笔记
5. 用户点击 `Summarize`
6. 前端调用 `anna.tools.invoke(...)`
7. Anna runtime 向本地 executa 进程发送 JSON-RPC 请求
8. executa 返回摘要结果
9. 前端显示返回的摘要
