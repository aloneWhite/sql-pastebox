# AGENTS.md — sql粘贴板（sql-pastebox）

面向 AI 编码助手的仓库导航与开发约定。用户文档见 [README.md](./README.md)。

## 项目是什么

本地运行的 **纯前端** 工具集（React + Vite + TypeScript），在浏览器内完成数据处理，**无后端、无用户数据上传**。顶部菜单切换多个独立工具，共享布局与样式，逻辑彼此隔离。

| ToolId | 菜单 | 视图 | 核心逻辑 |
|--------|------|------|----------|
| `mysql` | MySQL 解析 | `MysqlExportView.tsx` | `parser.ts` → `exportExcel.ts` |
| `sql-extract` | JSON / SQL | `SqlExtractView.tsx` | `sqlExtract/generator.ts` |
| `seq-gen` | 自增列 | `SequenceGenView.tsx` | `sequenceGen/generator.ts` + `excelDraft.ts` |
| `excel-sql` | Excel 拼 SQL | `ExcelSqlView.tsx` | `excelSql/generator.ts` + `sqlTemplate/*` |
| `sql-lines` | SQL IN | `SqlLinesView.tsx` | `sqlLines/generator.ts` |
| `sql-log` | MyBatis | `SqlLogView.tsx` | `sqlLog/converter.ts` |
| `kv-to-json` | 转 JSON | `KvToJsonView.tsx` | `kvToJson/converter.ts` |
| `explain-plan` | 执行计划 | `ExplainPlanView.tsx` | `explainPlan/analyzer.ts` |

## 硬性约束

- **Node.js >= 16**（`.nvmrc` 为 `16`）；开发前执行 `nvm use` 或 `./scripts/dev.sh`
- **保持纯静态**：新功能不得在未经讨论的情况下引入服务端 API、数据库或需部署后端的抓取能力
- **业务逻辑放 `src/<模块>/`**，视图只负责状态与调用；不要在 `App.tsx` 写工具逻辑
- **示例数据须脱敏**：默认 JSON/SQL/表名使用 `demo_table`、`item.code` 等占位，勿写真实库表或内部字段
- **i18n**：`src/i18n/`（`zh-CN` / `en`），UI 与错误键在 `locales/*.json`；业务模块返回 `I18nErrorPayload`（`key` + `params`）
- **不要恢复已放弃功能**：`feature/article-to-pdf`（文章转 PDF / 微信抓取）已废弃，勿重新合并除非用户明确要求

## 目录地图

```
index.html              # favicon、meta、#root
public/                 # 静态资源（favicon.ico/png/svg），构建时原样复制到 dist/
scripts/
  dev.sh                # 推荐入口：nvm + npm install + vite
  check-node.mjs        # predev/prepreview 检查 Node 主版本 >= 16
  generate-favicon.mjs  # 用 Pillow 重新生成 public 下图标
src/
  App.tsx               # ToolId、TOOLS 导航、renderTool 分发
  main.tsx              # React 挂载
  index.css             # 全局样式；布局变量与工具样式均在此
  parser.ts             # MySQL CLI 三种格式解析
  exportExcel.ts        # xlsx 导出
  components/*View.tsx  # 各工具页面（仅 UI + 状态）
  sqlExtract/           # JSON 解析、字段提取、SQL 模板填充
  excelSql/             # Excel 表格粘贴 → 批量 SQL + Excel 公式
  sequenceGen/          # 自增序列与 Excel 数据合并；excelDraft 供 excel-sql 载入
  sqlTemplate/          # SQL 模板占位符、列映射、表格解析（sqlExtract / excelSql 共用）
  sqlLines/             # IN 子句生成、SQL 模板 in () 替换
  sqlLog/               # MyBatis Preparing/Parameters → 可执行 SQL
  kvToJson/             # 松散 KV（控制台输出）→ JSON
  explainPlan/          # 经典 EXPLAIN 输出 → 诊断列表
sql.html / sql_lines.html # 历史单页（已 .gitignore，逻辑在 sqlLog / sqlLines）
```

上级目录曾有的独立项目（仅供参考，不在本仓库内）：

- `../项目id提取/` → 已集成到 `sqlExtract`
- 根目录 `sql.html` / `sql_lines.html` → 已集成，不纳入 Git

## 布局与 UI 约定

所有左右分栏工具须一致：

- **布局**：`.main` 双列 `1fr 1fr`，`max-width: 1600px`（CSS 变量 `--layout-max-width`）
- **标题区**：`.view-header.view-header-split`，左侧标题+副标题，右侧 `.view-toolbar` 放按钮
- **按钮**：主操作 `btn btn-primary`，其余 `btn btn-ghost`；禁用用 `disabled` + `.btn:disabled`
- **面板**：`.panel` + `.panel-header`（标题与统计信息，**不放主操作按钮**）
- **输入框**：多行用 `.textarea`；JSON/SQL 内嵌表单用 `.field`、`.hint`、`.status-box`

新增工具时复制 `SqlLogView` 或 `SqlExtractView` 的结构，不要发明新按钮位置或配色。

## 新增一个工具（检查清单）

1. 在 `src/<name>/` 实现纯函数与类型（可单文件 `generator.ts` 或 `converter.ts`）
2. 新增 `src/components/<Name>View.tsx`，接入统一布局与 `view-toolbar`
3. 扩展 `App.tsx`：`ToolId`、`TOOLS` 数组、`renderTool` 分支
4. 若需专属样式，在 `src/index.css` 末尾追加，优先复用现有 class
5. 更新 `README.md` 功能表与使用说明
6. 更新本文件的工具表
7. 本地验证：`npm run build`（含 `tsc --noEmit`）

## 各模块要点

### MySQL 解析 (`parser.ts`)

- 识别三种格式：`table`（边框表）、`tsv`（batch）、`vertical`（`\G`）
- 返回 `ParseResult | ParseError`；用 `isParseError()` 收窄
- Excel 导出依赖 `xlsx`，在 `exportExcel.ts`

### JSON / SQL (`sqlExtract/generator.ts`)

- JSON 输入：数组、JSON Lines、连续多对象（`parseJsonInput`）
- 提取：逗号分隔字段路径（如 `item.code, id`），支持点号与 `[0]` 下标
- SQL 模板占位符为连续 `''`；`generateSql` 为纯函数
- 表头对齐：`targetAliases` 含常见字段别名映射，改别名时勿破坏现有用户模板

### 自增列 (`sequenceGen/`)

- `mergeSequenceWithData`：按行数或粘贴数据生成 BigInt 序列列，与现有 Tab 表格合并
- `parseSequenceStart` / `generateSequenceValues` 支持雪花 ID 等超长整数
- `excelDraft.ts`：`saveExcelTableDraft` / `readExcelTableDraft`，供「在 Excel 拼 SQL 中使用」跨工具传递

### Excel 拼 SQL (`excelSql/generator.ts`)

- 输入为 Excel 复制的 Tab/逗号分隔表格；默认首行为表头
- 列映射：`buildColumnOrder` 按 `字段 = ''` / INSERT 列名匹配表头；无表头时列名为 A/B/C，`&&A` 按列字母引用
- **自增字段**：`autoIncrementFields` + `autoIncrementStart`（BigInt，复用 `sequenceGen/autoIncrement.ts`）；与「自增列」工具并存，后者用于先合并表格再粘贴
- 输出批量 SQL + `buildExcelFormula` 生成的 Excel 拼接公式（`&` 连接，可向下填充）
- 共享 `sqlTemplate/fill.ts`（`countPlaceholders`、`fillSql`）

### SQL IN (`sqlLines/generator.ts`)

- 参数按 `),` 分段，避免字符串内逗号被误切（与简单 `split(',')` 不同）
- `mergeInIntoSql` 用 `/\bin\s*\(\s*\)/gi` 替换模板中的空 IN
- 默认模板 `DEFAULT_SQL_TEMPLATE` 在 generator 中导出，View 初始 state 引用

### 松散 KV 转 JSON (`kvToJson/converter.ts`)

- 先 `normalizeLooseKvInput`：把 `key\\n:\\nvalue` 合并为 `key: value`
- 支持 `null`、布尔、数字、引号字符串；已是合法 JSON 对象则直接美化
- 默认示例须脱敏，勿用真实姓名/业务 ID

### MyBatis (`sqlLog/converter.ts`)

- 从日志行提取 `Preparing:` / `Parameters:`
- 参数解析用 `parseMybatisParameters`（按 `),` 边界），非裸 `split(',')`
- 字符串类类型见 `isStringLikeType`；`null` 输出 SQL `null`

### EXPLAIN 执行计划 (`explainPlan/`)

- `parseInput.ts`：完整 CLI 输出走 `parser.ts`；无表头 Tab 行自动补列名（10/11/12 列按 `type` 位置推断）
- 规则在 `rules.ts`：`type=ALL`、`Using filesort`、`rows` 阈值等；`rows ≤ 100` 时跳过全表扫描/索引类提示；不做 ANALYZE/JSON、不做双份对比
- 诊断为启发式中文提示，勿承诺索引一定有效

## 部署约定

- **主路径**：用户自行 `npm run build`，将 `dist/` 部署到 Nginx 等静态服务；README 以部署说明为主
- **可选**：`.github/workflows/deploy-pages.yml` 发布 GitHub Pages 演示，非使用前提
- 构建环境变量 `BASE_PATH`：子路径或 Pages 项目站（`/仓库名/`）；本地开发默认为 `/`
- 工具深链：`?tool=<ToolId>`；`src/toolRouting.ts` 同步 `localStorage`

## 命令

```bash
./scripts/dev.sh      # 推荐
npm run dev           # http://localhost:5173
npm run build         # tsc + vite → dist/
npm run preview       # http://localhost:4173
npm run open:dist     # build + 静态服务预览 dist
npm run generate:favicon  # 需 Python3 + Pillow
```

**无自动化测试**。改完后至少执行 `npm run build`，并在浏览器手动点检受影响工具。

## Git

- 主分支：`main` — 多工具静态前端 + favicon
- 提交前确认未包含 `node_modules/`、`dist/`、`.env`、真实业务示例
- 功能分支合并前保持 `npm run build` 通过

## 常见改动场景

| 需求 | 主要改动位置 |
|------|----------------|
| 修 MyBatis 参数引号/逗号 | `sqlLog/converter.ts` |
| 增删 EXPLAIN 诊断规则 | `explainPlan/rules.ts` |
| 新 JSON 字段别名映射 | `sqlExtract/generator.ts` → `targetAliases` |
| 调整左右栏宽度 | `src/index.css` → `--layout-*` 变量 |
| 换 favicon | `public/` + `index.html` link 标签 |
| 新工具 | 见上文检查清单 |
| 部署说明 / 深链 | `README.md`、`toolRouting.ts`、`.github/workflows/deploy-pages.yml` |
| 示例数据 | `src/examples.ts` |
| 文案 / 翻译 | `src/i18n/locales/zh-CN.json`、`en.json` |

## 反模式

- 在 `components/*View.tsx` 写复杂解析算法
- 为单个工具单独设置 `max-width` 破坏布局一致
- 使用 `btn-success` 作为主操作（已统一为 primary/ghost）
- 误写无效 JSX 标签名（应使用标准 HTML 元素）
- 需要跨域抓网页时直接加 fetch：此前文章 PDF 方案已因微信反爬放弃
