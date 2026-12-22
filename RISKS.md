# Agent Company · 公测风险说明 / Beta risks

适用于 Windows x64 v1.5.0-beta.1。请先用虚构资料和单独的测试文件夹试用。

| 使用场景 | 风险 | 建议 |
| --- | --- | --- |
| 下载与更新 | 安装包未进行 Windows 数字签名，系统可能拦截。校验值只能帮助核对文件 | 只从[项目发布页](https://github.com/Seven-701/agent-company-desktop/releases)下载。运行前对照 SHA256SUMS.txt。校验失败或来源不明时停止安装，保留系统防护 |
| 模型和协作 | 提示、历史、记忆、简报和工具结果可能提交给选定服务。一次任务可能产生多次费用 | 先用「仅讨论」，开启派活确认并设置每轮调用上限。次数上限不能限定金额。外部工具和服务可另行收费 |
| 项目和工具 | 本机程序拥有当前用户权限，模型可能误判指令，在线插件可能改变行为 | 先备份，在独立测试目录工作。仅使用可信插件，保留每次询问。停止无法追回已发请求或撤销文件改动 |
| 多公司 | 组织间共享渠道与权限。跨公司咨询可能先于员工派活确认发生 | 不同客户的敏感项目请用不同系统账户隔离。发送前逐项检查共享简报和接收方 |
| 数据 | 消息、记忆、日志和草稿可能以明文保存。卸载保留数据 | 保护本机和备份。不要公开数据库、日志、密钥、截图或未审查的团队模板。项目文件需另行备份 |
| 公开反馈 | Issue 和插件投稿会对外显示。预填链接可能进入浏览器历史 | 用虚构项目复现。安全事件按 [SECURITY.md](SECURITY.md) 私下报告 |

## Before you try the beta

- Download from the project release page and compare SHA-256. The installer is unsigned and Windows may block it. Keep platform protections enabled.
- Use an isolated test folder and synthetic data. Models may receive context and tool output. Delegation and revisions can incur charges. A call limit is not a spending limit.
- Review cross-company briefs separately. Channels and permissions are shared. Companies do not isolate system resources.
- Local programs can access files as your account. Review every tool and back up your projects. Stopping a run cannot undo external effects.
- Chats, drafts and logs may be readable on disk after uninstall. Never post databases, real transcripts or keys. Check [privacy](PRIVACY.md), [terms](TERMS.md) and [security](SECURITY.md).
