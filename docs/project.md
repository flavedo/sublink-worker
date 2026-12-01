# sublink 项目地图

工作类型：code；知识位置：internal；规范版本：1.0.0。

## 目标与范围

维护代理订阅解析、转换、短链与界面，兼容 Cloudflare Workers、Vercel 和 Node/Docker 运行环境。

## 权威入口

[项目规则](../AGENTS.md)。
- [README.md](../README.md)。
- [package.json](../package.json)。
- [vitest.config.js](../vitest.config.js)。

## 目录职责

| 位置 | 职责 |
| --- | --- |
| src/parsers/ | 输入协议和订阅解析 |
| src/builders/ | 目标客户端配置构建 |
| src/services/ | 应用服务 |
| src/adapters/、src/runtime/、src/platforms/ | 存储与运行平台适配 |
| src/app/、src/components/、src/i18n/ | 界面、交互与语言资源 |
| api/ | Vercel 入口 |
| scripts/ | 构建、元信息和 KV 设置工具 |
| test/ | Vitest 回归 |
| dist/ | 生成的部署/运行产物 |
| docs/ | 项目规范 |

## 工作约定

- 解析、目标配置生成、服务与平台适配沿用现有职责，跨平台变更核对对应适配层。
- package.json 定义脚本；仓库同时存在 npm/pnpm 锁文件，采用现有任务对应的工具，避免无关改写另一锁文件。
- 转换结果可能包含节点和订阅信息；凭据、KV token 和真实订阅不写入规范。初始化 KV 或修改绑定按任务授权执行。
- 完成验证后推送 `origin/main`，由 [Deploy Worker](../.github/workflows/deploy.yml) 自动发布。交付时核对本次提交的工作流状态和线上结果。

## 成果与验收

- `src`：源代码。
- `test`：回归。
- `dist`：生成产物。
- `docs`：项目规范。

- 解析和转换兼容性由相应回归覆盖。
- Workers、Vercel、Node 的构建或联调结果分别说明。

## 验证方式

以下命令从项目根目录执行，先准备项目依赖。

- `npm run test -- --run`：非 watch Vitest，Workers 测试池读取 wrangler.toml，需项目依赖。
- `npm run build:node`：Node 构建，更新构建信息并生成 dist/node-server.cjs；按需执行。

Vitest 配置使用 Workers pool；测试依赖可用环境。Node 构建可能改写 `src/buildInfo.js`，执行前后检查差异。

结构检查：`project-check .`；[项目配置](project.json) 是本方案的检查配置，检查不会执行其中登记的业务命令。

## Skill 与维护

当前尚未新增正式项目 skill；已有全局能力按任务复用。新流程给出输入、步骤、输出与验证草案，经用户确认后保存到 `.agents/skills/`。候选文件按配置在有实际候选时创建。
