# Windows Beta · 1.5.0-beta.1

公开项目为 [Agent Company](https://github.com/Seven-701/agent-company-desktop)。保留测试版状态。使用 Windows x64、Node.js 24 与锁文件构建。用 npm.cmd ci、npm.cmd test、npm.cmd run dist、npm.cmd run smoke 完成检查。测试只用模拟数据。

- 在全新 Windows 环境中测试安装、启动、数据库备份与恢复、覆盖安装、卸载后保留数据和重装。
- 发布前审查全部附件、截图、提交身份和工作流。只使用公开来源，禁止打包本机工作区、日志、令牌或私钥。
- 在 GitHub 创建预发布草稿，上传同一次构建的 EXE、blockmap、beta.yml、源码、许可证、第三方声明、风险说明与 SHA256SUMS.txt。先验证校验和，再公开。
- Beta 更新检查默认关闭，测试版和稳定版分别使用 beta.yml、latest.yml。新用户不需要安装 Node.js。用户需核对并手动运行未签名的更新。
- 发布稳定版前，使用旧版真实验证跨版本更新，复核依赖许可与签名。版本号和标签不要复用。
