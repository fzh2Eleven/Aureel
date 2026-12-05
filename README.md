# Aureel

**Infinite canvas for AI video.**

Aureel 是把原 Muse Space「自动化生成视频 · 无限画布」独立化后的 Windows 桌面应用。界面、画布交互和数据结构沿用原源码，Muse 不再参与运行时。

## 技术栈

- Electron 45 + electron-vite 6
- React 19 + TypeScript 5.9
- Vite 8 + Tailwind CSS 4
- TanStack Query 5 + Zod 4
- Drizzle ORM + libSQL / SQLite
- 本地 Blob 仓库 + 自定义 `aureel://` 协议
- electron-builder + NSIS

## 目录

```text
desktop/
  src/main/       Electron 主进程、SQLite、Blob、本地 actions、AI 适配
  src/preload/    contextBridge 安全桥
  src/renderer/   原无限画布 UI，已移除 Muse SDK
  resources/seed/ 首次启动导入的旧数据与参考图
  build/          Windows 应用图标
```

原 `client/`、`server/` 保留为 Muse 参考源码，不参与桌面端构建。

## 本地开发

```powershell
cd F:\code\wuxianhuabu\desktop
& 'C:\Users\2\.bun\bin\bun.exe' install
& 'C:\Users\2\.bun\bin\bun.exe' run dev
```

使用隔离数据目录启动已构建版本：

```powershell
$env:AUREEL_DATA_DIR='F:\code\aureel-data-test'
& '.\node_modules\electron\dist\electron.exe' .
```

检查与构建：

```powershell
& 'C:\Users\2\.bun\bin\bun.exe' run typecheck
& 'C:\Users\2\.bun\bin\bun.exe' run build
& 'C:\Users\2\.bun\bin\bun.exe' run dist:dir
& 'C:\Users\2\.bun\bin\bun.exe' run dist
```

如果 `electron-builder` 报 `elevate.exe ... copyfile ... UNKNOWN`，通常是系统 NSIS 缓存被 EFS 加密。改用独立缓存目录即可：

```powershell
$env:ELECTRON_BUILDER_CACHE='F:\code\aureel-eb-cache'
& 'C:\Users\2\.bun\bin\bun.exe' run dist
```

## 数据与密钥

- 默认数据目录：`%APPDATA%\Aureel`
- 项目与索引：`aureel.db`
- 图片与上传文件：`blobs/`
- AI 配置：`ai-settings.json`
- 文本 AI Key 通过 Electron `safeStorage` 加密后保存在 `ai-settings.json`，不返回给渲染进程。
- 模型档案的 API Key 也通过 `safeStorage` 加密；SQLite 只保存密文，模型列表只返回 `hasApiKey`，不返回密钥。
- 也支持环境变量：`AUREEL_AI_API_KEY`、`AUREEL_AI_BASE_URL`、`AUREEL_AI_MODEL`。

应用内打开左侧「设置」即可配置 OpenAI-compatible 的 Base URL、模型 ID 与 API Key。

## 模型能力与生成

「模型」面板支持注册外部模型档案，能力分为：

- `图像`：用于三视图、场景图等参考图直出。
- `视频`：可作为全局视频模型路由；目前只保存路由信息，尚未内置各供应商专属的视频执行器。
- `文本`：用于脚本、分镜和提示词规划。
- `音频`：用于配音、音效等音频通道。
- `综合`（`multimodal`）：同时具备图像、视频、文本能力，可参与图像生成，也可设为全局视频模型。

### 角色三视图 / 场景图

左侧「三视图」「场景图」面板用于先生成防漂移参考图，再让画布节点复用：

1. 选择已保存 API Key 的 `图像` 或 `综合` 模型。
2. 填写名称、锁定描述、风格限制与输出尺寸。
3. 调用 OpenAI-compatible `POST {baseUrl}/images/generations`，兼容返回 `b64_json` 或 `url`。
4. 生成结果先作为临时 Blob 预览，不会自动入库。
5. 用户可勾选「加入特征池」「存入资产库」，点击「确认加入」；或点击「废弃」删除临时 Blob。

提示词内置正/侧/背同框、空间结构、光线与材质等防漂移约束。不同供应商支持的模型 ID、尺寸和响应格式可能不同。

## 与 Muse 对接

没有 `muse` CLI，也不是私有 API 集成。此前使用 `ego-browser` 复用本机已登录的 `muse.ai` 会话，通过网页完成源码上传、构建指令、发布和验收。

```powershell
ego-browser skill
ego-browser nodejs -e "await import('file:///C:/Users/2/ego/muse-check/round-01.mjs')"
```

PowerShell 下应把完整脚本写入 `.mjs` 文件，再用绝对路径入口执行。脚本中的核心步骤：

```js
const task = await taskSpace("aureel-muse");
const page = task.page("p1");

await page.goto("https://muse.ai/", { timeout: 60000 });
await page.waitForSelector('textarea[aria-label="Message"]', { state: "visible" });
await page.setInputFiles('input[type="file"]', ["C:/path/to/source.zip"]);
await page.fill('textarea[aria-label="Message"]', "请基于上传源码更新空间，不清库、不重置 projects。");
await page.click('button[aria-label="Send"]');
```

这属于浏览器自动化，不是 Aureel 桌面端的运行依赖。Aureel 离线即可启动，只有用户主动启用云端 AI 或外部模型时才需要网络。
