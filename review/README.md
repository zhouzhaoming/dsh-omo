# 测试资料

仓库保留了 `npm run test:records` 所需的脱敏回归数据和测试用模型配置示例。原始会话、桌面配置、密钥、历史安装包、旧版性能测试快照和发布归档留在本地，历史验收文档中的部分附件链接依赖完整交付目录。

从 GitHub 检出后，在项目根目录运行以下命令即可构建和验证。

```powershell
npm ci --legacy-peer-deps --ignore-scripts
npm run build
npm run check
npm test
npm run test:records
npm pack --ignore-scripts --silent
npm run test:package
```

发布校验使用当前检出的代码和打包文件。`npm run benchmark:verify` 仍依赖本地历史快照。真实 DSH 的安装、审批、重连和检索用例见[开发与验证](../docs/development.md)。
