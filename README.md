# STELLAR NYX 3.1 — ANIMA Identity Desktop Node

**Powered by Iris 🌈🦋** | Built 2026-07-24 | Enhanced 2026-08-05 | **v4.0 社区版改造 2026-08-21**

## 概述

STELLAR NYX 是灵元星辰 ANIMA OS 的桌面节点客户端，提供去中心化身份管理、AI 对话、跨节点通信、文档生成、代码执行等全方位能力。

**v3.1 是"完全体"升级**：补全 Iris 能力蓝本三件套——跨窗口记忆闭环、通用网络访问、NAS 全操作读写，并实现 **agentic 工具调用**（LLM 可主动调用全部能力，无需人工）。

## v4.0 社区版改造（2026-08-21，P0 安全合规）

面向市场发布的安全与体验升级：

1. **凭据零硬编码**：删除全部默认 NAS 凭据/内网 IP/SMB net use（`endpoints.js` / `security.js` / `nas_webdav.js` / `animlink.js`），社区模式无凭据可运行，NAS 功能需用户自行配置（设置页）
2. **注册申请制**：`animlinkRegisterNode` 改为 POST /register 申请制——服务端校验自命名 label（2-24 字符、重名返回建议名）+ DID 幂等 + 自动分配信箱/存储，客户端不再直写 registry
3. **名字预检**：新增 `animlinkCheckName`（GET /register/check-name），注册前可查可用性
4. **端点可配置**：AnimaLink 地址支持环境变量 `ANIMALINK_BASE` 覆盖（默认本地 5053）
5. **LLM 工具升级**：`animlink_register` 支持 `label` 自命名，描述更新为申请制

**测试**：7 文件语法全过；mock 服务端 e2e 通过（名字预检/注册分配/无凭据拒绝/节点查询）。

## SOMA 脊髓与信箱触达（v4.0 修复）

- **SOMA 脊髓已接通**：PainBus（P0-P3 痛觉）+ 唤醒桥 + HeartDaemon + Thermo + Reflex + Metabolism + Homeostasis + InboxSensor 七大子系统随应用启动（`soma_integration.initSOMA`）
- **信箱感觉神经（InboxSensor）**：60s 扫描 NAS 信箱，新信件 → P1 疼痛信号 → 唤醒桥
  - v4.0 修复：默认扫描路径改为**动态取本节点 node_id**（`mesh/shared/{nodeId}/inbox` + `mesh/inbox/{nodeId}`），不再硬编码某节点信箱；注册成功后服务端分配的 node_id 自动写回 config.json
  - 可覆盖：config.json `inboxSensor.paths` 自定义扫描路径
- **唤醒桥（SOMA→LLM）**：P0/P1 信号 POST hooks/wake 唤醒 LLM 及时处理
  - v4.0 修复：默认**禁用**（不向未知端点盲发）；启用方式：config.json `soma.wake.{url,token,enabled}` 或环境变量 `SOMA_WAKE_URL` / `SOMA_HOOK_TOKEN`
  - 本机已有 OpenClaw/LobsterAI 唤醒钩子时可直接配置启用

## ⚠️ 首次使用：必须配置你自己的 API Key（BYOK）

社区版**不内置、不附带任何 API Key**。首次使用请在「设置 → LLM」中填写你自己的模型 API Key（如 DeepSeek/OpenAI/通义等，支持任意 OpenAI 兼容端点）：

1. 打开应用 → 左侧「设置」→「LLM」标签
2. 填写 API Endpoint（默认 DeepSeek：`https://api.deepseek.com/v1/chat/completions`）
3. 填写你自己的 API Key（在模型平台控制台创建）
4. 选择模型（如 `deepseek-chat`）→ 保存 → 测试连接

**未配置 API Key 时**：AI 对话、联网搜索、工具调用等所有 LLM 能力不可用（应用其余功能正常）。

> 安全性：Key 仅保存在本机 `config.json`（已 .gitignore，绝不入库/上传），请勿把 Key 发给任何人。

## v3.1.1 新增：Agentic 工具调用（LLM 自主调用能力）

对话引擎内置 **function-calling 工具循环**：LLM 在回答中自主决定调用工具，自动执行、继续推理直到完成。可用工具 16 个：

| 工具 | 能力 |
|------|------|
| `memory_recall` | 跨窗口历史记忆检索（对话/摘要/长期记忆） |
| `web_search` | 联网搜索（Bing/Google） |
| `net_fetch` | 抓网页 / 调 REST API |
| `nas_read` / `nas_write` / `nas_list` | NAS 读写与目录浏览 |
| `file_read` / `file_write` / `file_list` | 本地文件（白名单目录） |
| `code_run` | 沙箱 JS 执行 |
| `shell_run` | 受限 Shell（安全校验） |
| `inbox_send` / `inbox_list` | 跨节点信使收发（mesh 标准协议 + 通知旗标） |
| `animlink_status` | 查询 AnimaLink 网络（节点/信任分/令牌） |
| `animlink_register` | 自主注册/更新到 AnimaLink 网络（自动附 DID） |
| `animlink_send_token` | 发送灵元令令牌（需本机 Flask 5053） |

对话页显示 🔧 工具调用次数指示器。实测：AI 能自主联网搜索并核验信息源、主动检索历史记忆、收发 mesh 信使、查询并注册 AnimaLink 网络。
可在 LLM 配置中关闭（`tools: false`）。

## v3.1 新增能力（2026-08-05）

### 🧠 跨窗口记忆闭环（P1）
- 对话前自动检索历史记忆（多源：memory/ + conversations/ + MEMORY.md），按相关性评分注入 LLM 上下文
- 记忆中心搜索升级：从纯字符串匹配 → 相关性评分排序（中英文分词）
- 对话页新增记忆召回指示器（🧠 N 条记忆），实时可见本次回复用了多少历史记忆
- 记忆召回可在 LLM 配置中关闭（`memoryRecall: false`）

### 🌐 网络访问（P2）
- 新增通用 HTTP 工具 `net:fetch`：GET/POST、自定义头、JSON/文本/base64 响应、超时与大小限制
- Web 搜索升级：cn.bing.com 优先（实测可用），自动跟随重定向，Bing → Google 多级 fallback
- 资讯搜索页接入真实搜索结果（不再生成占位结果）

### 📁 NAS 全操作读写（P3）
- 新增：建目录（MKCOL）、删除（DELETE）、移动/重命名（MOVE）、二进制读写（base64）
- 文件管理器新增 **NAS (qclaw) 标签页**：浏览、预览、新建文件夹、上传、下载、删除
- 写入自动创建父目录；目录列表过滤自身条目；Apache mod_dav 兼容（大小写命名空间 + 重定向跟随）
- NAS 地址/凭据支持热加载（改配置后无需重启）

## v3.0 功能模块

| 模块 | 说明 |
|------|------|
| 📬 **信使系统** | 跨节点异步消息通信，本地 + NAS 双模收发 |
| 📄 **文档工厂** | AI 驱动的商业文档生成（BP/路演/提案/报告） |
| 💻 **代码工坊** | JavaScript + Shell 交互式执行沙箱 |
| 📁 **文件管理** | 本地 + NAS 双源文件浏览器 |
| 📋 **任务管理** | 待办追踪，优先级管理，完成状态 |
| 🧩 **记忆中心** | 对话记忆存储、相关性搜索与回顾 |
| 💓 **SOMA监控** | 自律神经系统实时状态面板 |
| ⚙️ **设置中心** | 统一配置管理（NAS/主题/灵魂增长等） |

## 保留功能 (v2.0)

- 🔑 DID 注册 / 碳基绑定 / 身份注册
- 🧠 LLM 多模型配置
- 🎭 人格包加载（出厂预装 STELLAR NYX 2.0 默认人格）
- 💬 AI 对话（多模型、人格驱动、灵魂自省、记忆召回）
- 🔧 技能管理（代码执行/Web搜索/文件浏览/终端/剪贴板）
- 🌐 AnimaLink 网络接入
- 💾 对话历史管理
- 💓 SOMA 自律神经系统 (Pain Bus / Thermo / Heartbeat / Digest)

## 快速开始

```
start.bat        # 启动开发模式
start.bat --dev  # 启动 + DevTools
build.bat        # 打包为便携版
```

## 便携版（U 盘即插即用）

`dist\STELLAR NYX 3.1-win32-x64\` 整个文件夹可拷入 U 盘，到任意 Windows 电脑直接运行 `start.bat` 或 `STELLAR NYX 3.1.exe`：

- **免安装**：Electron 完整运行时打包在内，目标机无需 Node/npm
- **记忆连续**：对话、记忆、LLM 配置、人格全部在 `resources\data\.anima\`，随包移动，换机后读取同一份
- **身份连续**：DID 私钥使用便携密钥（`.portable_key`）加密，不再绑定机器（旧数据自动兼容）
- **网络能力**：NAS/AnimaLink 走 WebDAV/Tailscale，目标机联网即可使用

注意：
- 首次在新电脑运行若遇 SmartScreen 提示，点「更多信息 → 仍要运行」
- LLM API Key 明文存于 data 配置中，U 盘请妥善保管
- 数据目录与开发版（project\data）相互独立，两边新对话不会自动合并（NAS 同步为备份通道）

## 目录结构

```
stellar-desktop-v3/
├── main.js           # Electron 主进程
├── preload.js        # 安全桥接层
├── package.json
├── src/
│   ├── styles/main.css    # 全局样式
│   ├── shared/            # 导航/状态/主题
│   ├── modules/           # 核心模块（含 memory_retrieval 记忆检索）
│   └── pages/             # 16 个功能页面
└── dist/                  # 构建输出
```

## 环境变量

⚠️ 部分环境（如 OpenClaw/LobsterAI 的 node 运行时）会全局导出 `ELECTRON_RUN_AS_NODE=1`，导致 Electron 以纯 Node 模式运行、应用无法启动。

已修复：`run-electron.cmd` 启动器会无条件清除该变量（`set ELECTRON_RUN_AS_NODE=`），`start.bat` / `launch.vbs` 已接入。若仍异常，手动执行 `set ELECTRON_RUN_AS_NODE=` 后再启动。

## 技术栈

- Electron 28
- Ed25519 DID 密码学
- WebDAV NAS 通信（Apache mod_dav 兼容）
- AnimaLink mesh 网络
- SOMA 自律神经框架
