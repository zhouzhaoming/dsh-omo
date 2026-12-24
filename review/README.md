# 测试资料

仓库保留了 `npm run test:records` 所需的脱敏回归数据和测试用模型配置示例。原始会话、桌面配置、密钥、历史安装包、旧版性能测试快照和发布归档留在本地，历史验收文档中的部分附件链接依赖完整交付目录。

从 GitHub 检出后，在项目根目录运行以下命令即可构建和验证。

```powershell
npm ci --legacy-peer-deps --ignore-scripts
npm run build
npm run check
npm test
npm run test:records
```

`npm run benchmark:verify` 和 `node tests/verify-delivery.mjs` 还需要对应版本的本地测试包和发布归档。仓库已包含构建好的 `dist` 目录，可在 DSH 中添加整个仓库根目录，或在项目根目录执行 `npm pack --ignore-scripts` 生成安装包。
