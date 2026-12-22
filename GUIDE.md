# Agent Company 1.4 使用指南

Windows 上的 Electron 调度台。左侧是项目和会话，中间只与 Agent 1 对话，右侧配置和观察团队。

左下角的太阳和月亮按钮可随时切换白天与夜间模式。首次使用默认为白天，所有公司共用本机保存的外观选择。切换时可继续编辑草稿或运行任务。

## 掌握项目进度

- 在输入框上方打开「调度设置」，也可按 Ctrl+K 查找。设置仅对当前项目生效。默认自动派活、调用次数不限。启用确认后，主管先完成规划，再展示负责人、任务、前序依赖和可用技能。可修改每项工作内容后确认，也可停止。每一轮都需要独立确认。单独授权的跨公司咨询在规划前发生，直接聊天无需确认。插件授权仍由原权限设置管理。
- 每轮调用上限支持 0 到 500。0 代表不限。每次向模型适配器发起的推理请求计一次，包括失败尝试、合作主管、规划、返工和验收。员工开工前会检查最低剩余次数，复杂任务中途也可能触顶。达到上限后停止新的请求，已完成的外部操作不会撤回。调用次数不能折算为固定费用，不限制插件本身或第三方 CLI 内部的请求。
- 任务中心可按项目或当前公司查看。点「待处理」筛选失败、中断、停止和待完善任务。可按会话、项目、成员和任务开头搜索。选择「打开对话」定位到原消息。「标为已处理」保留原始状态，取消筛选后可以重新打开。Ctrl+K 搜索「待处理任务」可直达全公司待办。
- 每个会话独立保存输入框草稿。正常重启后恢复文字，排队发送指令和跨公司共享简报不会自动恢复。清空输入框即可清除草稿。

## 从模板到验收

1. 从左上角公司菜单或 Ctrl+K 打开「公司模板市场」。选择行业，检查交付目标、员工职责、派活规则和技能后，用模板创建公司。设置一个主管渠道，员工即可沿用。也可先跳过，等准备好再配置。模板是本机配置，员工数量不代表并行调用数。
2. 点击「保存当前团队」创建可复用模板。可在模板预览页导出 JSON，另一台电脑可导入、预览并另存。最多 60 个角色，文件上限 256 KB。允许的内置技能按标识恢复。模型渠道、系统提示词、密钥字段、记忆、历史、MCP、外部程序、文件访问及自定义技能不会随模板迁移。名称、目标、岗位说明、派活规则和验收标准仍可能含敏感文字，请逐项检查。只有未被公司使用的自建模板可删除。分享文件不需要上传市场。
3. 在回复下方点「记为经验」并选成员，删去无关内容再保存。也可直接编辑成员的「长期记忆与费用」。每名成员每个项目有一份最多 4000 字的记忆，跨会话保存。清空后保存可删除。成员的请求会发给其配置的模型，回复可能包含记忆内容。请勿保存密钥。删除聊天不会清除另外保存的记忆。
4. 在「跨公司联动」中选择「让主管自动选择多家公司」。勾选一至三家不同公司的项目，填写本轮可共享的同一份简报。主管仅依据候选名称与简报选择必要的合作方，可以不选。对方主管在独立临时目录内提供文字成果，结果由当前公司整合。平台不会自动把本公司完整历史或文件转给对方。对方主管有自己的提示词和记忆，外部程序仍按系统账户权限运行。联动仅附在下一条消息上，讨论时不自动派活。可能增加一至四次请求。
5. 在总管设置填写「验收标准」开启报告验收。每份员工报告在交给后续员工前由主管检查一次。若未通过，员工按反馈修改一次文字，主管再复核一次，不重复调用平台插件。复核仍未通过会标记待完善并暂停排队发送。验收不涵盖直接聊天和外部主管返回的独立意见，也不代表已实际验证文件、发布状态或其他外部结果。标准留空没有这部分额外调用。
6. 任务中心按项目汇总调用次数、已报告的 Token 和成员累计耗时。按每名成员的人民币综合单价乘以总 Token 数再除以一百万，得到单次估算值并随任务保存。单价应自行折算，缺失单价或用量不会计入估算。并发任务的成员耗时可以重叠。人工决策仅统计员工请示到用户并获得答复的次数，不含插件授权。用一至五星记录交付评分。可据此比较仅讨论与团队派活的效果。

## 本版使用提示

- 任务中心展示当前项目的会话记录。调用尝试从 1.2 版起记录，包含失败请求。部分渠道不返回 Token，尤其部分流式接口。总计仅汇总已报告值，不能代替服务商账单。恢复草稿只还原用户原文，请核对模型、讨论模式和跨公司简报后再发送。
- 软件更新与插件同步分别设置。Beta 用户会检查 GitHub 上的 Beta 和稳定版。未签名的安装包由用户核对后手动安装。打开自动检查后立即查询，以后在应用运行期间按天检查。

- 有多位员工时，聊天区显示任务、等待的前序员工和已提交数量。蜂窝内同步标注排队、等待和工作状态。并发名额不足时先安排后续依赖链较长的任务。员工若只挂载可选技能，判断无需调用后可在同一步直接提交报告。必选技能仍按原规则执行。任务时长不确定，具体收益取决于分工和外部服务。
- 工作期间可以输入下一条消息。点击「排队发送」才会在本轮成功后发送一次，沿用当前讨论模式，不重复转交跨公司简报。可点「取消排队」继续编辑。停止或失败后内容保留在输入框内。正常退出客户端会保存未发送的文字草稿。
- 打开长对话先绘制最近 40 条，顶部可以继续加载。向上查看历史时用「回到最新消息」恢复跟随。每轮结束只追加本轮数据。磁盘仍保留完整历史，发给模型的上下文长度限制不变。
- 新回复上方的「首字」从应用接到消息算到收到第一段可见正文，包含本轮派活、等待和咨询。总耗时另列，存在少量计时与显示误差。
- 同一聊天、目录和 Codex 程序路径下最多保留两个空闲 app-server，闲置 60 秒自动关闭。每次调用都新建临时只读线程。切换会话、修改团队、停止或退出会清理空闲进程。跨公司咨询使用独立进程。切换本机登录账号后请重开对话或重启应用。
- 本机 CLI 模型目录成功读取后缓存 60 秒，点击「刷新」立即重新读取。API 模型目录按需请求。独立 API 和共享渠道均可勾选「兼容模式 · 关闭流式回复」。若接口拒绝流式请求或连接中断，平台不会自动重发计费请求。

## English quick start

Open **Controls** above the composer to review local assignments before staff start or cap model calls per turn. Partner consultations precede local review. Limits count platform model calls, not bills or requests inside a CLI. Search **Needs attention** in Ctrl+K for the current company's inbox. Resolve or reopen items without deleting their history. Drafts persist locally per chat. A restart never sends a draft automatically.

Open **Company templates** from the company menu or Ctrl+K. Preview a team, create a company, or export a reviewed template as JSON. Only role descriptions, goals, rules, criteria and supported built-in skill references are portable. Review text before sharing. **Remember** stores edited text for a specific agent in this project. To forget it, clear that agent’s memory and save.

For one turn, authorize up to three partner companies and specify a shareable brief. The manager can select a subset. Partner managers return text. Set acceptance criteria to enable one review per local worker report and at most one revision and recheck. Task center stores ratings, decisions and reported usage. Blended CNY estimates require a per-agent rate and reported token counts.

The activity list and honeycomb show who is working, waiting for a dependency or finished. During a run, choose **Queue** to send one follow-up after success. Stopping or failure leaves it as a draft. No consultation brief is repeated. Load older messages above the latest 40. **First text** includes planning and worker time. Use the compatibility checkbox on an API connection if it does not support streaming.

Use the sun and moon buttons at the bottom left to switch between light and dark mode. Light is the default. The app remembers the selected appearance across companies and restarts.

In the team board, **Companies** toggles a connected view. Each outer hexagon represents one other company. A dotted line indicates a possible connection. Click a node to configure its manager, attach a one-time brief or inspect past consultations in this chat. An outgoing arrow indicates the request and the return arrow marks a reply. Pan and zoom in this view independently of the team view.

Use the company switcher at the top left to create a blank company or start with an engineering, creative or research team. Staff in templates inherit the manager's connection unless you choose a different one. Companies have separate projects, teams, chats and goals. Local connections, plugin installations and their permissions remain shared. This is a workspace organizer for one desktop user, not a security boundary.

In Auto, the manager answers everyday messages and assigns complex work. Discuss only prevents worker dispatch. Select Roles to view the latest responsibilities. If a worker reports a blocker, the manager may answer, give guidance or request your input. Reply in the decision card to resume the same task. Consult company attaches one brief for one other manager on your next message. No local conversation is attached to the outgoing brief. Normal model usage and costs apply.

In Manager settings, **Concurrent workers** defaults to 3. Independent workers can run together. Dependent workers wait for the reports specified by the manager. Select 1 for sequential execution and full prior report sharing. The activity timer measures elapsed time including overlapping work. Stop cancels all active workers and discards pending tasks.

For source builds only, run `npm.cmd ci` once after extracting the package, then `npm.cmd start`. Choose **English** at the bottom left. The language preference persists across restarts. The app preserves user text and original plugin instructions. Catalog details show both languages. Inferred summaries are approximate.

Select a manager or worker, choose a connection, then search by model name or ID. Each agent saves its own model and reasoning effort. Codex uses its local model catalog. Antigravity switches between matching model IDs for each effort level and runs in a fresh folder with a text-only session policy. **Test selected model** sends one short request that may use credits. For APIs, click **Load API models** or enter an ID manually. Default effort omits the optional Chat Completions parameter.

In **Plugin market → Installed → Manage**, choose manual checks, notifications, or automatic updates for a trusted plugin. Automatic updates check the source again before use and cancel the call if verification fails. A changed version requires permission again. Local MCP programs still require manual setup. Directory sync and plugin updates are separate settings.

## 中文与英文

点击左下角的地球图标切换语言，主窗口会重新载入并保留当前聊天草稿。项目名、聊天、用户提示词和第三方插件的指令原文不会被改写。内置技能随界面切换。目录提供双语摘要，缺少资料时会显示基于名称或关键词的用途提示，部分第三方错误、原文、日志仍使用来源语言。

## 启动

参见 [安装和源码运行](README.md)。已安装的用户从 Agent Company Desktop 打开应用。Ctrl+K 可按项目名、对话标题或操作名快速查找。左下角「数据与隐私」可备份数据库、导出当前对话或打开数据目录。

## 给每位 Agent 选择模型

点击输入框底部的模型名、蜂窝的总管或任意员工，在右侧按名称或 ID 搜索。点击结果后选择推理强度，再保存。鼠标停在蜂窝上可查看该 Agent 的渠道、模型和档位。每个 Agent 单独保存，不修改渠道默认模型。

- Codex 从本机 app-server 的 `model/list` 读取可见模型和档位。读取失败时标明本机缓存来源，也可手动填 ID。目录可见不保证当前账号有调用权限。
- Antigravity 按 `agy models` 列出的完整 ID 选择强度，例如 Helium 从高切到中会改用 `gemini-helium-medium`。模型和档位不会重复传参。
- Claude Code 和 Gemini CLI 显示常用别名，具体支持情况取决于本机版本与账号。Claude Code 可选传 `--effort`，Gemini CLI 和自定义程序沿用自身的推理设置。
- 共享 API 和单独配置的 API 可点击「读取 API 模型」。应用只向当前地址同源的 `/models` 端点发请求，保留 `/v1` 等路径前缀。地址或协议更改后不会用旧密钥向新地址请求。服务未提供目录时可手填 ID。请选择支持对话的模型。Chat Completions 的「默认」不附带 `reasoning_effort`，其他档位仅适用于兼容该参数的接口。Anthropic Messages 沿用服务端默认。

## 使用 Google Antigravity（反重力）

1. 打开左下角「模型渠道」。Antigravity 卡片分别显示桌面版、CLI 版本和登录状态。应用检测常见桌面安装目录，并在当前数据目录下的 tools、Windows 用户安装目录和 PATH 中查找 agy.exe。桌面版和 Gemini CLI 都不是使用 agy 的前置条件。
2. 没有 CLI 时，点击「安装 CLI」并确认。应用根据 Google 官方 Windows 安装器使用的发布清单下载 x64 或 ARM64 版本，验证 SHA-512 后写入 `data\tools\agy.exe`。不会修改 PATH，不覆盖已有程序。此文件没有打包到源码中。
3. 已登录可直接使用。未登录时点击「登录 Google」，在浏览器完成授权后点「重新检测」。应用调用 `agy login --status` 检查登录，不读取或复制桌面端凭据。登录状态无法确认时，可从「数据与隐私」打开数据目录，在该目录的 PowerShell 运行 .\tools\agy.exe login。
4. 卡片上的「可用模型」支持搜索。「查询额度」按 CLI 返回的分组显示剩余比例，重置时间转换为本机时区。账号、网络和 CLI 版本会影响查询结果，不能查询时不会显示虚构的额度。额度查询需 agy 1.5.22 或更高版本。
5. 点击蜂窝的 1 或 2，在「接入方式」选择 Antigravity，从自动读取的列表选择模型，按需点击「测试当前模型」后保存。每次测试只发送固定指令，可能消耗额度。模型名留空时沿用 CLI 默认值。

Antigravity 通过 UTF-8 标准输入接收一条 stream-json 事件。测试和实际调用都会使用独立空目录、计划模式和终端沙箱，禁用斜杠命令展开。会话临时加载 `agy-chat.json`，拒绝内置终端、文件、网址和 MCP 操作，避免非交互聊天卡在工具确认。不修改用户的全局设置。需要项目内容时可通过平台为员工挂载相应技能。实际隔离取决于 CLI 与系统配置，正式请求仍会携带平台组装的历史、任务或已授权的技能结果。排查时可参考 Google 的[非交互运行说明](https://antigravity.google/docs/cli/headless/)和[权限规则](https://antigravity.google/docs/permissions/)。

详见 [Google 官方命令参考](https://antigravity.google/docs/cli/reference/) 和 [非交互输入输出协议](https://antigravity.google/docs/cli/headless/)。

## 第一次对话

1. 点击右侧中心的 1，或中间的“配置总管”。选 Codex CLI，本机已经登录时模型名称可留空。保存后可以直接发送消息。
2. 先不添加员工。发送“用一句话介绍你自己”，由总管直接回复。支持 Enter 发送、Shift + Enter 换行和停止任务。
3. 点击任一 + 添加 2，名称填“时间助手”，职责填“使用本地时间技能获取时间，向总管报告结果”。员工可与总管使用不同模型。
4. 点击该员工外侧的 3 +，在“内置技能”找到“本地时间”，点击“安装并挂载”。已安装的技能可直接点击“挂载”。
5. 发送“请安排时间助手查询电脑当前的本地时间并报告时区”。展开回复上方的“执行记录”，查看分配任务、选择技能、调用技能、提交结果和汇总回复。时间查询本身可能短到一闪而过，记录中保留真实耗时和结果。
6. 在已有的 1、2、3 上点击可重新配置。员工或技能面板左下角可删除该对象，删除员工会同时删除它的技能。可拖动员工换位。拖动空白画布平移，用滚轮或底部的按钮缩放。右上角可全屏显示画布，Esc 退出，拖动两栏间的分隔线调整宽度。

## 项目、对话和数据

- 安装版初次打开独立的 Workspace，源码版默认打开源码目录。点击左侧“项目”旁的文件夹加号切换或添加本地项目，点击项目名下的对话恢复历史。左下角“项目文件”提供只读目录树，跳过 .git、node_modules、data 与链接。
- 每个项目有独立的团队、画布和工作目录。一个项目中的对话共享团队，聊天上下文各自独立。新对话默认从第一条消息生成标题，支持按标题搜索、重命名与删除。移除项目只删除应用中的记录和团队设置，不删除原文件夹。
- 安装版使用 %APPDATA%\Agent Company Desktop\data，源码版使用项目源码目录的 `data\company.sqlite`，不提交到 Git。聊天与执行记录是本机明文数据，API 密钥使用 Electron safeStorage 加密。切换 API 地址后要重新填密钥。请勿把密钥填入提示词、地址或命令行参数。备份时请关闭应用，再复制 data 目录。
- 对话长期保存在本地。每轮把最近能放入 24,000 字符的完整历史消息作为上下文发送，单条输入最多 32,000 字符。当前每次运行一个任务，完成或停止后再切换项目和对话。

## Market 2.2

左下角“技能市场”可跨项目安装。点击员工外侧的 3 + 会自动选中挂载对象。在线目录和已安装的卡片可以点击标题查看内容、来源与权限。

### 发现与安装

- 首次安装默认手动同步。点击「立即同步」或在「数据与隐私」启用自动同步。启用后，应用运行时 MCP Registry 增量约每 5 分钟检查一次。GitHub 公开技能清单和 skills.sh 公开索引每小时检查一次，安装量和 MCP 全目录每天刷新。SkillsMP 按需联网搜索。点击“同步设置”查看各来源进度、更新时间和错误。“立即同步”可手动刷新。关闭应用时停止后台任务。网络异常时保留旧缓存，首次 MCP 同步可断点续传。第三方缓存和限流会造成延迟。
- 目录保存在独立的 `data\market.sqlite`，与项目、聊天和已安装技能分开。同步只收录元数据，不安装、执行或自动升级插件。离线可浏览缓存。目录数量不设固定总上限，来源自身的公开范围、限流和分页规则仍然有效。
- 输入关键词在本机搜索名称、中文用途、开发者和原文。按回车或点击“联网搜索”才把搜索词发给 skills.sh、SkillsMP 和 MCP Registry，结果与本机索引合并。可点“更多联网结果”读取上游下一页。不要在联网搜索框输入私密数据。检索结果的公开元数据会留在本地。
- “全部来源”可筛选来源，“全部条目”可选 GitHub Skill、提供固定地址的 MCP、需要手动配置的 MCP 或已有中文介绍的条目。初次显示 36 项，滚动时继续加载，每组最多渲染 108 张卡片，用底部翻页按钮继续浏览。上方数字为全部匹配项。
- “热门”按实际取得的 skills.sh 安装量排序，无统计数据的条目不参与。“新收录”按这台电脑首次发现的时间排序。“开发者”按 GitHub 仓库所有者或 MCP 命名空间的收录数排名，点击查看对应条目。命名空间不代表已认证个人。
- 目录优先使用中文简介，部分热门技能有编辑整理的介绍。标记“用途推测”的文字由本机根据名称或说明中的关键词生成，可能不准确。信息不足时保留原名并提示查看原文。无需调用付费模型。点击“查看来源”核对链接、原文和收录日期。

| 来源 | 接入方式 |
| --- | --- |
| 可选团队目录 | 仅源码版可配置 AGENT_COMPANY_PRIVATE_MARKET=1 与 AGENT_COMPANY_CATALOG_REPO=owner/repo。安装版使用公共来源。 |
| [skills.sh](https://www.skills.sh/sitemap.xml) | 读取公开技能索引的所有分页，另从检索结果取得部分安装量 |
| [GitHub 精选](https://github.com/VoltAgent/claude-code-skills) 与 [技能库](https://github.com/sickn33/agentic-awesome-skills) | 读取公开清单并解析技能目录 |
| [官方 MCP Registry](https://registry.modelcontextprotocol.io/) | 按游标同步活跃版本，过滤不可用端点，保留需手动配置的服务说明 |
| [SkillsMP](https://skillsmp.com/developers) | 仅在联网搜索时请求中文结果，按需翻页，匿名配额由来源控制 |
| [Smithery](https://www.smithery.ai/future) | 原 API 已停用，“同步设置”提供官网入口，可把服务商的直接地址填入“接入 MCP” |

相同 GitHub 仓库与技能目录名、相同 MCP 端点会合并。来源计数各自统计，合计可能大于去重数。同名但不同仓库的条目将保留。第三方条目未逐个审核。列入目录不代表通过安全检查、已安装或一定可用。
- “GitHub 导入”接受公开仓库、目录、单个 SKILL.md 或其 raw 链接。例如 https://github.com/anthropics/skills/tree/main/skills/frontend-design 。仓库有多个候选时可选择文件。只导入 UTF-8 文本指令，最大 128 KiB、正文 64000 字符。依赖脚本、额外资源或其他工具的 Skill 可能无法完整使用。分支名含斜杠时请改用提交 SHA。
- 预览并确认安装后，本机保存内容和摘要。员工收到选中的指令，模型行为仍会受它影响。使用前请检查第三方来源、许可和指令内容。

### MCP 工具

1. 在“在线目录 → MCP”打开 [Microsoft Learn](https://learn.microsoft.com/en-us/training/support/mcp-developer-reference)，确认服务地址，再点“连接并读取工具”。可以选择 microsoft_docs_search 挂载给员工，要求它查询 Windows PowerShell 编码文档。调用会向微软发送模型生成的查询参数。
2. 也可以在“接入 MCP”输入完整的 Streamable HTTP 端点。远程要求 HTTPS，回环地址允许 HTTP。可选 Bearer 令牌由 Electron safeStorage 加密保存。暂不支持交互式 OAuth 或旧版 SSE 端点。
3. 使用 stdio 时选择已安装的可信 .exe 和 JSON 字符串数组参数。例如选择 node.exe，参数填写 `["D:\\tools\\server.js"]`。不要把凭据放入参数。连接时程序就会启动，以当前系统账号权限执行，调用开关无法沙箱隔离程序。市场不会自动下载或启动投稿中的程序。
4. 客户端通过 [MCP SDK](https://github.com/modelcontextprotocol/typescript-sdk) 获取工具清单，每次选择一个工具安装。工具由员工按需调用，输入按 JSON Schema 校验。返回文本或结构化内容，图片和音频等只返回类型提示。结果会传给模型并可能进入本地执行记录。更新只同步工具定义，本地服务程序仍由其维护者升级。

### 权限、更新与投稿

- 在“已安装 → 权限与更新 → 版本更新”按插件选择模式。GitHub Skill 默认更新提醒。远程 MCP 默认手动，启用订阅后会使用保存的令牌访问服务。不要为不信任的来源开启自动同步。被禁止调用的插件不在后台访问来源。
- 订阅后，应用空闲时约每 5 分钟检查一次。“检查已订阅更新”可立即检查。自动同步会替换所有项目共用的指令正文或工具定义，保留挂载，权限恢复为每次询问。自动模式还会在调用前再次核验，核验失败会停止本次调用，旧版本仍保留。通知模式继续使用已安装版本，直到用户确认升级。
- 本地 stdio 工具不会在后台启动，定义需手动检查，执行前仍会比对工具定义。客户端不替换任何 MCP 可执行文件。上游未发布、固定提交链接、网络阻断和缓存均会影响时效，轮询无法保证即时送达。

- “已安装 → 权限与更新”管理 GitHub Skill 与 MCP 工具。默认每次询问，可始终允许或全局禁止。员工槽位也可单独停用。每次只允许使用已挂载且已启用的工具。MCP 的允许范围为单个工具，服务端行为仍由提供方控制。
- 点击“检查更新”按原地址获取最新内容。确认后更新所有项目中的挂载并重置为每次询问。工具定义变更时会中止旧版本调用。卸载会一并移除所有项目的对应挂载，已有聊天历史保留。
- 「开发者投稿」会预填公开 GitHub Issue。请先核对许可、链接与权限，再手动提交。禁止上传密钥、私人资料或未经许可的内容。

### 内置技能与个人模板

12 项内置技能包含 5 个本地工具和 7 项指令技能。内置技能与个人模板可离线使用。

1. 选“创建技能”，填写名称、使用场景和指令，例如“将邮件改写成礼貌的商务中文，保留时间、金额和承诺，先输出主题，再输出正文”。也可以从 .md / .txt 导入，或在内置指令技能的详情页复制并修改。
2. 点击“创建并安装”。指定了员工时，可以同时挂载。技能库跨项目共享。新挂载的技能默认每次执行，点击紫色 3 可切换为按需、禁用或移除。
3. 在“我创建的”中编辑模板。每次挂载都会复制配置，修改或删除模板不会改变员工身上的副本。需要同步修改时，编辑员工的技能，或移除旧副本再挂载。
4. 自建指令由员工模型使用，不能直接执行脚本。需要运行已有 .exe 时，进入 3 +，选择“本地程序”。

## 模型渠道

左下角“模型渠道”可以查看本机 CLI、选择 API 服务商并保存多个账号。程序会自动检测本机可执行文件，是否登录以 CLI 实际调用为准。选中 Agent 的“接入方式”可将本机 CLI 和已保存的 API 分别分配给不同 Agent。每名 Agent 每次调用一个渠道。

- 例子：总管选 Codex CLI，员工 A 选 Claude API，员工 B 选 Gemini CLI。无需在每个 Agent 中重复输入同一密钥。
- API 可选 OpenAI、Claude、Gemini、DeepSeek、通义千问、Ollama 或自定义。请按服务商账号实际可用的模型名、地域和接口权限调整预填值。云端账号和密钥由用户自行开通，CLI 登录不会自动产生 API 密钥。
- “测试”在确认后发送一条简短的独立请求，可能消耗服务额度。不会发送项目文件和对话记录。修改渠道会影响绑定它的所有项目，变更接口地址或协议时请重新填写密钥。正在使用的渠道要先解绑再删除。
- 在相同数据目录升级时，已有的项目配置和对话继续使用原数据库。升级时自动创建 library 和 channels 表，原有单独填写的 API 仍可使用。

| 方式 | 填写方法 |
| --- | --- |
| Codex CLI | 总管与员工共用 app-server 临时只读会话机制，分别设置模型和档位。仅面向用户的回复流式显示。可选 exec 兼容模式，初始化失败时也可回退，发送后不重复请求。 |
| Claude Code | 复用已登录的 claude 命令，使用非交互模式并关闭内置工具。 |
| Gemini CLI | 复用已登录的 gemini 命令，使用非交互标准输入和文本输出。 |
| 云端 API | 支持 OpenAI Chat Completions 和 Anthropic Messages，使用完整 HTTPS 接口地址。 |
| 本地模型 | 示例地址 `http://127.0.0.1:11434/v1/chat/completions`。填写本机已安装的模型名，按服务要求填密钥。 |
| 本地 CLI | 选择可信的 .exe，参数填 JSON 字符串数组，例如 `["run","qwen3"]`。程序须支持非交互模式，从 UTF-8 stdin 读取消息，输出纯文本到 stdout 并退出。 |

Codex 仍用 child_process.spawn 和 shell: true，先切换 Windows 代码页到 65001。任意自定义程序直接接收参数数组，不经过 shell 拼接。停止时对当前进程树执行 taskkill /pid PID /T /F，HTTP 请求调用 AbortController。停止无法撤回已发往模型的内容或已执行的外部操作。模型请求可能消耗额度。

## 公司、项目和团队

### 在蜂窝调度台上联动

当有多家公司时，右侧默认显示本公司的团队蜂窝和其他公司的六边形节点。右上角「公司联动」可切换到单独的团队视图。两种视图的缩放和平移相互独立。全屏后根据画布比例自动排列。

| 节点状态 | 连接线与操作 |
| --- | --- |
| 待配置、可联动 | 点线表示可选关系。点击可切换并配置对方主管，或选择对方项目填写简报。 |
| 待发送 | 紫色虚线表示已附简报。点击节点可修改或取消，聊天发送前不会调用对方。 |
| 咨询中、已回复 | 蓝色箭头指向对方，收到回复后绿色箭头指回本公司。点击已回复节点可查看本对话的简报与回复摘要。 |
| 咨询失败、已停止、未完成 | 保留实际状态，可查看已保存的记录。不会自动再次发送。 |

每家公司聚合为一个节点，显示当前草稿或当前对话中最近一次咨询的项目和状态。旧版记录缺少项目编号时只匹配名称唯一的公司与项目。可同时显示多家公司的历史联系，每次发送仍只附一份简报。

### 公司与团队设置

1. 左上角点公司名称，选择「创立公司」。可选八种内置模板或本机保存的自建模板。公司有独立的目标和项目列表，切换时恢复上次对话。模板会预设岗位和相应内置技能，不会自动启动外部插件或发送模型请求。
2. 创建时可以选本地文件夹，留空会在 `data/workspaces` 创建工作区。同一公司再次打开相同目录会恢复项目。在其他公司打开相同物理目录，团队和聊天分开记录，磁盘文件仍然共用。新项目按公司模板生成团队，需单独选择项目主管渠道。模板员工可沿用主管的渠道和推理档位，或单独设置。
3. 「智能调度」下，简短寒暄和明确的讨论直接由主管回答。其他需求由主管在同一次调用里判断是回答、澄清还是安排工作。复杂程度由模型判断，可能误判。只想讨论时点「仅讨论」，平台不会派出员工。它不会改变第三方 CLI 本身的权限。
4. 点蜂窝顶部「分工」查看主管最近为每位员工安排的项目职责。若员工按约定返回 `blocked`，主管可直接完成、指导原员工或只在缺少事实和决定时提问。用户点「回复并继续」即可续做。每项员工任务最多请示一次，已经调用的技能不会因续做而重复。权限被拒、程序崩溃或模型服务错误会停止任务。用户的答复不替代插件授权。等待期间可停止，退出应用不支持恢复正在执行的任务。
5. 另一家公司至少有一位已配置的项目主管时，点「跨公司联动」选择接收方并写简报。它会在下一次发送时额外请求对方主管一次，再把意见交回本公司。不会附带本公司的聊天、员工清单、目标和文件，不会递归派给对方员工。对方主管仍会使用自己的渠道、提示词和公司目标。咨询使用临时工作目录，外部程序仍按自身权限运行。简报与返回的意见可能出现在本公司员工输入和本地执行记录中。

首次启动时会在本地 SQLite 中增加公司与项目的关联，已有项目归入默认的 Agent Company。各公司使用同一 Windows 用户的模型渠道、插件库和插件授权，不能用来隔离不同用户的敏感数据。切换应用版本前应先关闭应用，备份 `data`。

## 设计参考

- [Orca 调度文档](https://orca.dev/docs/cli/orchestration) 介绍协调者收件箱和决策点。本项目允许用户在员工开工前审阅并修改计划。
- [Paperclip](https://github.com/paperclipai/paperclip) 的预算与审批机制为本轮调用次数限制提供参考。
- [CodexMonitor](https://github.com/Dimillian/CodexMonitor) 提供按对话保存草稿的参考。

- [Cherry Studio](https://github.com/CherryHQ/cherry-studio) 的本地数据管理启发了备份和导出入口。Agent Company 将数据库快照和单条对话导出分开处理。
- 参考 [Electron 安全指南](https://www.electronjs.org/docs/latest/tutorial/security) 和 [Fuses](https://www.electronjs.org/docs/latest/tutorial/fuses)，限制主窗口导航、权限和进程间通信，安装版启用 ASAR 完整性检查。

- [CodexMonitor](https://github.com/Dimillian/CodexMonitor) 提供工作区进程复用和追问排队的参考。这里按对话限制复用范围，保留一次性线程。

- [Orca Orchestration](https://orca.dev/docs/cli/orchestration) 介绍任务依赖、所有权和阻塞上报。本项目保留并行调度，将员工请示交给原主管。
- [DSH Agent Teams](https://github.com/NanmiCoder/dsh-agent-teams) 由队长拆分工作并合并成员报告。这里由项目主管选择员工并统一回复。
- [Paperclip 的组织结构](https://github.com/paperclipai/paperclip/blob/master/docs/guides/board-operator/org-structure.md) 说明员工如何向直属主管汇报。本项目每个项目只设一位主管。
- [OpenAI 的编排指南](https://developers.openai.com/api/docs/guides/agents/orchestration) 讨论单智能体与主管调用专业智能体的适用范围。这里让普通交流尽量只调用主管。

## 调度和技能

- 没有员工时只调用总管一次。有员工时总管根据职责、技能和派活规则生成任务表。总管设置中的“同时工作的员工上限”可选 1、2、3、4、6，默认 3，现有项目也采用该默认值。设为 1 可恢复逐个执行并传递全部前序报告的方式。若遇到限流或多个程序需要写入同一目录，建议调低上限或设为 1。
- 总管返回的每项任务包含 `worker`、`task` 和 `dependsOn`。独立任务的依赖数组为空或缺省，可以同时启动。`"dependsOn":[1]` 表示等员工 1 完成，并接收其报告。仅允许引用任务表中已经出现的员工编号。并行时只传递指定报告。总管等全部任务完成后按派活顺序汇总。模型如不按指定格式返回有效 JSON，应用会显示失败步骤。
- 蜂窝和对话显示并行数量。执行记录合计从第一步开始到最后一步结束，重叠时间只计算一次。停止或某位员工失败时取消其他运行中的员工，不启动排队任务。已经发送的请求可能消耗额度，已执行的操作不会回滚。
- 只有实际选中的员工和启用的技能会运行。没有启用技能时跳过技能步骤。勾选“每次执行”时，选中该员工便会执行对应技能。若该员工启用的技能都是必用的指令、本地时间或项目目录概览，直接载入，省去一次模型选择。受管插件、MCP 与外部程序技能依次调用，保留权限确认。
- 本地时间、文本统计和项目目录概览在本机计算。目录概览列出项目顶层的名称，不读取文件内容。Skill 指令可以直接输入或从 .md / .txt 导入，调用时将保存的指令交给员工模型，不会自动安装依赖或运行文档里的脚本。
- 外部插件选择可信 .exe 和固定参数。模型只能选择已挂载的技能编号和 stdin 文本，不能指定任意程序路径。程序以当前 Windows 用户的权限在项目目录运行，不继承 Codex 的只读限制。请勿把命令解释器或会直接执行输入内容的程序挂为技能。
- 总管与员工使用云端模型时，问题、相关聊天上下文、技能结果及员工报告可能发送至对应服务。只使用适合项目数据的服务。CLI 最终回复随标准输出显示，OpenAI Chat Completions 与 Anthropic Messages 的直接回复和最终汇总默认流式接收，兼容整段 JSON 返回。内部决策、员工任务和自动分工中直接返回的 JSON 答案等完整结果后显示。执行记录中每步详情最多保留 4,000 字符。

## 文件清单

| 文件 | 用途 |
| --- | --- |
| main.js | Electron 窗口、SQLite、本机文件夹、加密密钥与主进程通信 |
| preload.js | 向隔离的界面开放请求与进度事件 |
| engine.js | 模型、进程树、派活、技能执行和结果汇总 |
| codex-stream.js | Codex app-server 只读握手、流式输出与取消 |
| locale.js | 中英文界面、目录用途和内置模板 |
| api-stream.js | 处理 SSE 分块、中文解码及普通 JSON 回复 |
| performance.test.js | 流式回复、并发优先级、进程隔离和本地目录缓存测试 |
| stream.test.js | 流式协议、错误处理与本地化测试 |
| antigravity.js | 反重力安装校验、账号状态、模型与额度查询、输入输出协议 |
| agy-chat.json | Antigravity 纯文本会话权限 |
| models.js、model-picker.js | 模型目录、推理参数和双语配置面板 |
| models.test.js | 模型列表、权限诊断、推理参数和渠道隔离测试 |
| workspace.js、workspace-ui.js | 安装版路径、数据与隐私、快速操作 |
| prepare-release.js、electron-builder.yml | 生成图标、依赖声明及离线安装包 |
| release.test.js、smoke-release.js | 数据与打包测试、隔离启动验收 |
| market.js | 内置技能、SQLite 技能库、渠道管理和凭据绑定 |
| hub.js | 通用对话框和模型渠道管理 |
| market-ui.js | 市场、插件详情、安装预览、挂载和投稿 |
| directory.js | 私有目录、网络来源校验、GitHub 文本导入与投稿验证 |
| feeds.js | 多来源解析、中文编辑简介、用途推测与分类 |
| indexer.js | SQLite 去重、检索、翻页、排行榜与断点续传 |
| catalog-worker.js | 独立后台线程与自动同步 |
| indexer.test.js | 目录解析、分页、离线缓存与重启续传测试 |
| mcp.js | MCP stdio、Streamable HTTP、工具发现和参数校验 |
| plugins.js | 预览、权限、安装、更新、跨项目卸载和执行 |
| market.test.js | 离线市场测试和本机 MCP 服务测试 |
| hive.js | SVG 蜂窝、平移、缩放、换位、状态灯 |
| index.html | 三栏界面、初始引导和聊天输入框 |
| renderer.js | 交互、配置表单、对话、目录树、执行记录 |
| companies.js、company-ui.js | 公司与项目归属、模板、单次咨询、主管决策界面 |
| company-links.js | 按公司聚合当前会话的联动记录、计算节点和连接线布局 |
| company.test.js | 项目迁移、讨论分流、请示、续做及跨公司简报测试 |
| style.css | 白天和夜间主题、布局和状态样式 |
| logo.svg、icon-light.png、icon-dark.png | 三蜂巢矢量标志与两套桌面窗口图标 |
| package.json、package-lock.json | 项目版本、启动与测试命令、固定依赖 |
| engine.test.js | 离线测试，使用本机 Node 子进程，不调用云端模型 |

运行 `npm.cmd test` 可检查直接回复、五步调度、技能库、渠道密钥隔离与协议适配。模拟模型只用于测试，正常启动不会自动选用测试模型。

接口参考包括 [Claude Code](https://code.claude.com/docs/en/cli-reference)、[Gemini CLI](https://geminicli.com/docs/cli/headless/)、[Claude Messages](https://platform.claude.com/docs/en/api/messages/create)、[Google Gemini](https://ai.google.dev/gemini-api/docs/openai)、[OpenAI](https://developers.openai.com/api/docs/models/gpt-6.1-terra)、[DeepSeek](https://api-docs.deepseek.com/api/create-chat-completion/)、[阿里云百炼](https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope) 和 [Ollama](https://docs.ollama.com/api/openai-chat-completions)。
