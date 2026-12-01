# sublink 架构与目录入口

## 数据流与边界

平台入口 → 应用路由/服务 → 输入 parsers → 规则与目标 builders → 客户端配置响应；存储适配连接各平台 KV/Redis，界面复用同一服务。

## 模块职责

- `src/parsers/`：输入协议和订阅解析。
- `src/builders/`：目标客户端配置构建。
- `src/services/`：应用服务。
- `src/adapters/、src/runtime/、src/platforms/`：存储与运行平台适配。
- `src/app/、src/components/、src/i18n/`：界面、交互与语言资源。
- `api/`：Vercel 入口。
- `scripts/`：构建、元信息和 KV 设置工具。
- `test/`：Vitest 回归。
- `dist/`：生成的部署/运行产物。
- `docs/`：项目规范。

## 扩展规则

- 解析、目标配置生成、服务与平台适配沿用现有职责，跨平台变更核对对应适配层。
- package.json 定义脚本；仓库同时存在 npm/pnpm 锁文件，采用现有任务对应的工具，避免无关改写另一锁文件。
- 转换结果可能包含节点和订阅信息；凭据、KV token 和真实订阅不写入规范。部署与 setup-kv 按任务授权执行。

## 验证边界

Vitest 配置使用 Workers pool；测试依赖可用环境。Node 构建可能改写 buildInfo.js，执行前后检查差异；本次只改规范，不发布或初始化 KV。

具体资料与命令见 [项目地图](project.md)。
