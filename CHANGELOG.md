# 版本记录 / Changelog

## 1.5.0-beta.1 · 首次公开测试 / First public beta

- 中英文首次引导，可直接连接本地服务、CLI、API 或预览团队。练习草稿由用户手动发送。
- 公开插件投稿和反馈入口。Beta 更新检查默认关闭，安装前请核验来源。
- Bilingual setup with an optional practice draft, public feedback and opt-in beta update checks.
- Windows x64 only. Unsigned build. See [risks](RISKS.md).

## 1.4.0 · 调度与待办

- 新增每个项目独立的调度设置。可在员工开工前确认并修改计划，限制每轮模型调用次数。
- 任务中心增加全公司视图、待办筛选、搜索、处理与重新打开，以及定位原消息。
- 会话草稿自动保存到本机数据库，重启只恢复文字。等待决定时可通过任务栏提醒用户。

## 1.3.0 · 公司与交付

- 公司模板市场支持八种内置团队、搜索、保存与 JSON 分享。导入需预览，独立配置模型和外部工具。
- 每个项目可为总管和员工单独保存经验与费率。模板不包含记忆和凭据字段。
- 单轮自动联动可指定一至三家候选公司。由主管选取合作方，收集文字成果并汇总。
- 新增可选的员工报告验收、一次返工和复核。任务中心可按成员查看耗时与估算费用，查看决策、返工次数并给交付评分。

## 1.2.0 · 公开测试候选

- 新增任务中心，按项目和状态查找任务、查看调用尝试与部分渠道报告的 Token。中断、失败或已停止的任务可恢复到草稿，需手动发送。
- 改进反重力缺少 CLI 时的安装与复查入口，增加联网和第三方权限说明。

## 1.1.0 · 首次配置与软件更新

- 欢迎页检测本机 CLI，区分 Antigravity 桌面程序和 CLI。支持直接进入渠道配置。
- 在数据与隐私中检查公开发行版，可选每天检查。仅在用户选择后下载，未配置发布者验证时需手动安装。

## 1.0.0 · Windows x64 首发候选

相对 0.13.0 的变化

- 新增可选安装位置的 Windows 安装包。用户数据、默认工作区和安装文件分开存放，卸载保留数据。
- 新增 Ctrl+K 快速搜索、单会话 Markdown 导出和 SQLite 备份。「数据与隐私」可查看版本、打开数据目录和管理在线目录同步。
- 新用户默认手动同步公开目录。目录统计按数据变化刷新。安装版不读取私有市场，已安装插件仍按各自的更新策略运行。
- 收紧窗口权限与页面导航，检查 IPC 请求来源，启用 ASAR 完整性校验。打包仅包含运行所需文件和第三方许可声明。
- 项目采用 Apache-2.0，加入构建、测试和安全报告说明。

升级前请先阅读 [迁移说明](README.md#从旧版迁移)。当前候选包未签名。发布范围为 Windows x64，外部 CLI、云服务和模型账号需独立配置。

The first Windows candidate adds an offline installer, separate storage, quick actions, conversation export, database snapshots and opt-in public catalog sync. Existing development profiles are not automatically imported.
