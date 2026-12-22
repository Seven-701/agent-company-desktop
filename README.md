<img src="logo.svg" width="62" alt="Agent Company">

# Agent Company · Windows Beta

**[下载 Windows x64 / Download](https://github.com/Seven-701/agent-company-desktop/releases/tag/v1.5.0-beta.1)** · [English](#english) · [风险说明 / Risks](RISKS.md) · [反馈 / Feedback](https://github.com/Seven-701/agent-company-desktop/issues/new/choose)

**首次公开测试**　安装包未签名。请核对下载来源和 SHA-256，使用非敏感项目测试。使用自己的 CLI、API 或本地模型，费用由服务提供商决定。

**Public beta**　Unsigned installer. Verify the download and checksum. Start with a non-sensitive project. Bring your own model access.

![从首次设置到确认分工 · Simulated walkthrough](docs/demo.gif)

演示使用模拟数据。下方有静态截图。 / Demo with simulated data. Still images below.

在 Windows 桌面上管理多个 AI 团队。你只与总管对话，在蜂窝画布上查看任务交给了谁、调用了什么工具、哪里需要你做决定。

[使用指南](GUIDE.md) · [English](#english) · [版本记录](CHANGELOG.md) · [贡献](CONTRIBUTING.md) · [安全](SECURITY.md) · [隐私](PRIVACY.md) · [使用条款](TERMS.md) · [Apache-2.0](LICENSE)

![全新工作区，左侧管理项目，中间与总管聊天，右侧配置员工与技能](docs/workspace.png)

## 开始使用

1. 在 Windows x64 上确认安装包来自可信来源。用下方命令计算 SHA-256，与可信发布渠道的 `SHA256SUMS.txt` 比对。当前候选包未签名，Windows 可能提示发布者未知。
2. 运行 `Agent-Company-Setup-1.5.0-beta.1-x64.exe`，选择安装位置，从 **Agent Company Desktop** 打开。安装版包含 Electron，无需另装 Node.js。从已有版本升级请先备份，再关闭客户端并手动安装新版。「数据与隐私」可开启每天检查 GitHub 公开测试版和稳定版。未签名候选版下载后需手动安装。
3. 点击 **配置总管**。可接入已登录的 Codex、Claude Code、Gemini CLI、Antigravity CLI，或配置兼容 API、本地模型服务。模型、订阅和登录凭据需自行准备。测试和对话可能消耗额度。
4. 先发一条消息。没有员工时总管直接回答。用画布的 **+** 添加员工，再在外侧挂载技能。选择 **仅讨论** 可以暂停派活。拖动画布、滚轮缩放，点 **公司联动** 查看跨公司咨询。

```powershell
Get-FileHash -Algorithm SHA256 .\Agent-Company-Setup-1.5.0-beta.1-x64.exe
```

### 第一次使用

先在引导中选择已登录的 CLI、云端 API、本地服务或团队模板。可以先跳过，之后从「数据与隐私」重开。勾选练习只会填入草稿。先确认渠道和调用费用，再手动发送。

![首次使用](docs/start.png)

## 组织与交付

从八种内置模板选择团队，指定总管后即可共用一个渠道。通过「记为经验」保存成员偏好，或在「跨公司联动」限定允许合作的公司。可选的报告验收最多返工一次。任务中心保留交付评分、人工决策、用量和费用估算。[查看完整流程](GUIDE.md#从模板到验收)

![公司模板市场](docs/templates.png)

![确认派活 · Assignment review](docs/approval.png)

## 日常操作

| 入口 | 用途 |
| --- | --- |
| 调度设置 | 按项目开启分工确认、设置每轮模型调用上限 |
| 任务中心 | 查看项目或全公司的待处理任务，搜索并定位原对话，失败后可恢复到草稿 |
| Ctrl+K | 搜索当前公司的项目、会话和常用操作，方向键选择，回车打开 |
| Ctrl+N | 新建对话，Enter 发送，Shift+Enter 换行 |
| 左上角公司菜单 | 公司模板市场、保存团队、导入或导出模板、切换项目 |
| 技能市场 | 浏览内置技能、创建指令、导入 GitHub Skill、配置 MCP |
| 数据与隐私 | 导出对话、备份数据库、打开数据目录、设置目录同步 |

首次安装默认手动同步。点 **立即同步** 拉取公开目录。目录刷新、联网搜索和已安装插件的更新是三项独立操作。自动同步按间隔轮询，网络和上游缓存可能带来延迟。开发者可以通过公开 Issue 投稿。使用外部插件前请检查来源和权限。

## 从旧版迁移

安装版与源码版分开保存，首次安装不会自动搬迁历史。安装版在 `%APPDATA%\Agent Company Desktop\data` 写入 `company.sqlite`，默认项目位于同级的 `Projects\Workspace`。源码版仍使用源码目录下的 `data`。卸载时保留用户数据。

1. 在旧版「数据与隐私」创建数据库备份。若没有这个入口，先完全退出旧版，再复制整个旧版 `data` 目录到安全位置。
2. 首次打开安装版后退出，确认两个版本均已关闭。先单独保留安装版原有的 `data` 目录，再在新的空 `data` 目录内把可信备份放为 `company.sqlite`。从已关闭的旧版复制时，若存在同名 `-wal` 或 `-shm` 文件，一并保留同一份快照的配套文件。
3. 启动并检查公司、项目、聊天和渠道。恢复会替换目标记录，不能合并。原项目使用绝对路径，需另行保留项目文件、CLI 和本地工具。跨账户或跨电脑时可能需要重新输入密钥。

聊天和日志保存在本机，内容为明文。数据库还包含加密的凭据。备份不包含项目文件、CLI 和市场缓存。Markdown 导出仅供阅读，不能恢复数据库。请勿上传真实数据或把不可信数据库放入工作区。详见 [安全与隐私](SECURITY.md)。

## 从源码运行

在 Windows x64 安装 Node.js 24 LTS 和 npm，解压源码后进入包含 `package.json` 的目录。首次下载依赖、Electron 和打包工具需要联网。

```powershell
npm.cmd ci
npm.cmd test
npm.cmd start
```

退出应用后运行 `npm.cmd run dist` 生成 `dist` 下的离线安装包。运行 `npm.cmd run smoke` 检查已打包的工作区。两条命令均不会发布到网络。详见 [开发与验证](CONTRIBUTING.md)。

## English

Agent Company is a Windows x64 desktop workspace for coordinating AI teams. Install the verified x64 setup executable and launch **Agent Company Desktop**. This candidate is unsigned. Compare its SHA-256 with a trusted checksum before running it. Choose **English** in the lower left. No separate Node.js installation is needed for the installed app.

The guide offers an optional practice draft. It stays local until you send it. Reopen the guide from Data & privacy. Review assignments and cap model calls in the controls above the chat box. Browse eight team templates, add project-specific memory and check unfinished work across a company in Tasks. You can opt into daily checks for beta and stable updates. Downloads and installation require separate action.

Select **Configure manager** and connect a signed-in CLI, a local inference server or your own API. Model access is separate and usage may cost money. Start with the manager alone. Add workers with **+**, then attach skills to their outer slots. Choose **Discuss only** for a conversation without dispatch. Use Ctrl+K to find chats and actions. Public catalog sync is opt-in and separate from plugin updates.

**Data & privacy** exports a chat as Markdown or saves a SQLite snapshot. Backups include plain-text conversations and encrypted secrets. Back up project files and tools separately. The installed profile lives under `%APPDATA%\Agent Company Desktop`. Development data stays in `data` in the source tree. No automatic migration takes place. See the [guide](GUIDE.md#english-quick-start) for team settings and [contributing](CONTRIBUTING.md) for source builds.

Licensed under [Apache-2.0](LICENSE). See [NOTICE](NOTICE). Third-party packages and externally installed tools retain their own licenses.
