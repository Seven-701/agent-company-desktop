# 安全与隐私 / Security

## 报告问题

请通过 [GitHub 私密安全报告](https://github.com/Seven-701/agent-company-desktop/security/advisories/new) 联系维护者。没有入口时，可先在公开讨论中仅请求联系方式。请勿公开利用细节、真实数据、密钥、数据库、未脱敏日志或聊天截图。报告中提供版本、系统、影响范围和使用模拟数据的复现步骤。

Report security issues privately using GitHub private vulnerability reporting if enabled. Otherwise ask for a private contact without disclosing details. Include the version, OS, impact and minimal reproduction with synthetic data. Never send actual secrets or a user database.

## 本地数据与联网

- 项目按公司组织，模型渠道、技能库和权限可跨公司共享。公司之间没有操作系统级隔离。请用不同系统账户隔离不同信任级别的数据。
- 应用通过 Electron safeStorage 保护保存的密钥。公司、提示词、项目路径、聊天、工具结果和日志可能以明文保存在数据库中。请限制备份访问权限。
- 发送消息或执行任务时，所选服务可能收到历史、角色指令、工具结果和跨公司简报。停止只中断后续处理，已经发出的请求、费用和外部写入无法撤回。
- 在线搜索会将关键词发送到第三方。同步会请求目录元数据。已订阅插件可独立检查更新，远程 MCP 可能使用保存的令牌。关闭目录同步无法停止这些独立行为。
- 本地 CLI、脚本与 MCP 程序可以使用当前账户的系统权限。只连接可信来源，先审查指令和访问范围，优先保留每次询问。自动更新前评估来源变更的影响。
- 候选安装程序未签名。请通过可信渠道核对校验值。检查发布者身份和文件来源后再决定是否安装。

Local programs run with your Windows account permissions. Review tools, destinations and arguments before granting access. Messages and tool outputs can go to configured providers. Local chat logs and backup content are sensitive. Company separation is organizational. It provides no OS-level isolation.
