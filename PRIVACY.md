# Agent Company 隐私说明 / Privacy

适用于 Windows 桌面版 1.5.0-beta.1。2026-12-22 生效。发布与维护由 Agent Company 开源项目维护者负责。通过 [项目反馈](https://github.com/Seven-701/agent-company-desktop/issues/new/choose) 联系。反馈公开可见，请勿提交个人数据。安全问题按 [安全说明](SECURITY.md) 私下报告。

新手引导的语言、完成状态保存在本机，可选练习作为本地草稿保存。插件投稿打开 GitHub 预填页面，内容会进入浏览器与 GitHub，点击提交后公开。仅填可公开的资料。

## 本机保存什么

公司和项目设置、项目路径、聊天、决策、任务执行记录、模型名称与用量、已安装技能和连接配置保存在当前 Windows 用户的数据目录。对话、工具结果与日志可能包含明文敏感信息。保存的服务密钥通过 Electron safeStorage 保护。公司之间共用渠道和插件权限。

## 什么时候联网

- 首屏检查本地程序路径。打开模型渠道可能调用 CLI 查询登录和可用模型。第三方 CLI 由其提供方管理，可能连接网络。
- 发送请求时，所选模型服务可收到提示、任务、相关对话历史、获准的工具结果等内容。跨公司咨询会发送确认的简报。服务提供方决定其数据留存和费用。
- 在线同步获取插件元数据，联网搜索向第三方目录发送关键词。已安装插件按其更新策略独立连接来源。远程 MCP 可能收到令牌和参数。安装的本地程序按当前系统账户权限运行。
- 检查软件更新会连接 GitHub 及其下载服务。服务可收到网络地址和请求元数据。自动检查默认关闭，可在「数据与隐私」中修改。应用不会把聊天数据库或 API 密钥作为软件更新参数发送。

### 团队记忆与模板

保存的长期记忆明文保存在当前项目的成员设置中，将随该成员请求发送到所选模型。清空并保存即可移除，不会同步清除已生成的回复及备份。模板 JSON 仅在主动导出时写入所选位置。请检查岗位说明、公司目标、流程和验收要求是否含私人信息。启用自动联动时，主管依据候选名称及简报选择接收方。获选主管收到同一份简报，反馈可交给本公司员工处理。交付评分与费用估算在本地保存。

### 草稿与派活确认

输入框文字按会话暂存于本机数据库，包含在备份中。清空输入框或删除对应会话可移除草稿。单独导出对话时不含未发送草稿。确认后的任务分工随执行记录和决策保存，可能出现在对话导出及后续模型上下文中。未发送的草稿不会因重启自动发送。

## 控制与删除

通过项目菜单删除对话和项目记录，通过渠道设置移除密钥，通过技能市场管理插件权限。导出或备份后请自行保管副本。卸载客户端会保留数据。若需彻底移除本机配置，请先确认默认工作区没有需保留的项目，退出后处理个人数据目录及备份。第三方已收到的数据需向相应服务商查询或申请删除。

## English summary

Effective 2026-12-22. Maintained by Agent Company contributors. Use the project issue tracker for general questions and the private security channel for sensitive reports. Submissions and issue text may reach GitHub when opening a prefilled form. Never include personal data. This policy covers the Windows desktop client. The local database stores conversations, projects, execution records, usage and protected credentials. Chats and logs are readable locally. Configured providers and tools can receive prompts, history and arguments. Online search sends keywords. Optional update checks contact GitHub. Local CLI tools run as the signed-in Windows user. Uninstalling retains the profile. Protect your backups and review third-party policies.
