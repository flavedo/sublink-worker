# sublink 项目规则

- 解析、目标配置生成、服务与平台适配沿用现有职责，跨平台变更核对对应适配层。
- package.json 定义脚本；仓库同时存在 npm/pnpm 锁文件，采用现有任务对应的工具，避免无关改写另一锁文件。
- 转换结果可能包含节点和订阅信息；凭据、KV token 和真实订阅不写入规范。初始化 KV 或修改绑定按任务授权执行。
- 每次完成本项目改动并通过相关验证后，提交本次变更并推送到 `origin/main`，由 GitHub Actions 的 `Deploy Worker` 自动部署到 Cloudflare Workers。核对该提交的发布结果和线上改动后交付。用户指定发布时机或范围时，按当次要求执行。


## 统一项目规范入口

工作类型：code；知识位置：internal；规范版本：1.0.0。

- 开始任务先读 [项目地图](docs/project.md)，按任务读取相关资料。
- 模块和目录边界见 [架构入口](docs/architecture.md)，已有专业文档继续有效。
- 项目专用 skill 保存于 `.agents/skills/<name>/SKILL.md`。发现有依据的重复流程或稳定项目经验时，先提供范围与步骤草案，询问用户；确认后正式创建或实质扩展。候选记录位置由 [项目配置](docs/project.json) 指定，有候选才创建。
- 已有 skill 优先复用；动态资料留在权威知识位置，通用流程经跨项目验证后再提议提升为全局 skill。
- 结构、命令、知识入口或成果位置变化时同步维护规范；运行 `project-check .`，不在 PATH 时用 `~/.local/bin/project-check .`。结构检查不代替实际业务验证。
- 保留已有工作区修改。Vitest 配置使用 Workers pool；测试依赖可用环境。Node 构建可能改写 `src/buildInfo.js`，执行前后检查差异。
