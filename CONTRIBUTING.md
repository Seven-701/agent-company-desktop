# 贡献指南 / Contributing

使用 Windows x64、Node.js 24 LTS 与 npm。在独立的开发目录中运行。不要使用真实用户数据库做测试。

```powershell
npm.cmd ci
npm.cmd test
npm.cmd start
```

关闭开发窗口后可验证发行文件。

```powershell
npm.cmd run dist
npm.cmd run smoke
```

- 主进程与 IPC 在 main.js、preload.js。调度在 engine.js。市场索引在 indexer.js，数据路径和导出在 workspace.js。更多文件见 [GUIDE.md](GUIDE.md#文件清单)。
- 修改界面时请覆盖中文、英文、日间和夜间主题。新增运行时文件要更新 electron-builder.yml 白名单。更改数据库时需验证旧数据升级与备份恢复。
- 回归测试使用本地模拟服务。打包检查在开发版 Electron 中加载生成的 app.asar，使用 build 下的临时配置和模拟保存对话框。它不验证安装向导、系统签名或真实云端账号。
- 提交前附上变更原因、测试结果、已知限制。请使用模拟数据截图，勿提交 data、build、dist、凭据或本地绝对路径。安全问题参阅 [SECURITY.md](SECURITY.md)。
- 项目采用 Apache-2.0。请确认有权提交贡献并保留第三方许可和署名。

Use Windows x64 and Node.js 24 LTS. Run the commands above from a clean checkout. The smoke test loads the packaged ASAR using development Electron with a disposable profile. It does not contact a model. Include test results and sanitized screenshots in pull requests. Update both languages, add regression tests, and keep user data and credentials out of Git.
