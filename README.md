# sql粘贴板（sql-pastebox）

## 项目描述 · Description

### 一句话

| | |
|---|---|
| **中文** | 面向后端与 DBA 的静态 SQL 粘贴板：MyBatis 日志、EXPLAIN、CLI 结果与 JSON 批量 SQL，内网自部署，数据不出浏览器。 |
| **English** | A self-hosted static SQL pasteboard for backend engineers and DBAs—MyBatis logs, EXPLAIN, CLI output, and JSON-to-SQL, all in-browser. |

### 简短介绍（可用于仓库简介 / About）

**中文：** sql粘贴板是一套可部署在内网的纯前端数据库辅助工具。将 MySQL 终端输出、MyBatis `Preparing/Parameters` 日志、JSON 列表与 `EXPLAIN` 计划粘贴进页面，即可解析、拼接 SQL 或导出表格。构建产物为静态 `dist/`，适合 Nginx 托管；无需后端运行时，敏感数据仅在用户本机浏览器中处理。

**English:** **sql Pastebox** is an intranet-friendly, static-only toolkit for everyday database work. Paste MySQL client output, MyBatis logs, JSON payloads, or `EXPLAIN` plans to parse tables, merge runnable SQL, or batch-generate statements. Ship the `dist/` folder behind Nginx—no server-side runtime; sensitive data never leaves the user’s browser.

### 完整介绍

**中文：** 在做 Web 后端开发时，大量操作发生在「复制—手工改—再粘贴」之间：把日志里的占位符换成真实参数、把接口 JSON 填进更新模板、把 Excel 一列变成 `IN (...)`、对照执行计划看是否走索引。sql粘贴板把这些高频场景收敛到同一 Web 界面，按工具分栏、左右对照，开箱面向**具备静态站点部署能力的团队**——`npm run build` 后发布到内网即可供同事使用。它不取代 Navicat、DataGrip 或 APM，而是研发流程里的轻量胶水层；支持中英文界面，可选 GitHub Pages 仅作演示。

**English:** Backend work often means copy, hand-edit, paste again: bind MyBatis parameters into SQL, map API JSON into `UPDATE` templates, turn a column of IDs into an `IN` clause, or skim `EXPLAIN` for index usage. **sql Pastebox** bundles these flows into one static web app with a consistent split-pane UX. It targets teams who can build and host static assets—run `npm run build`, serve `dist/` on your intranet, and share the URL. It complements IDEs and APMs rather than replacing them; UI is available in Chinese and English, with optional public Pages hosting for demos only.

---

面向数据库相关从业者的 **纯静态 Web 工具集**：构建后为 `dist/` 静态资源，可部署在内网 Nginx、对象存储或本机预览；**数据处理仅在用户浏览器内完成**，无后端、无数据上传。

目标用户具备常规的 Node / 静态站点部署能力——**推荐自行构建并部署到团队可访问的环境**，而非依赖公网演示地址。

## 项目背景

在做 **Web 应用后端开发** 时，很多工作并不在 IDE 里完成，而是散落在终端、日志窗口和临时笔记之间：从 `mysql` 客户端复制一张表、把 MyBatis 打出来的 `Preparing` / `Parameters` 拼成可执行 SQL、根据接口返回的 JSON 批量生成更新语句、把一列 ID 填进 `IN (...)`、对照 `EXPLAIN` 判断索引是否命中……这些操作重复、琐碎，却几乎每天都会遇到。

**sql粘贴板** 把这些「高频、粘贴即用」的场景收拢到同一页面。它不替代数据库客户端或 APM，而是开发时的**轻量辅助台**：部署好后，同事通过浏览器访问内网地址即可使用。工具彼此独立，共享左右分栏交互；适合放在研发内网、跳板机可访问的静态站点，或本机 `npm run dev` 临时使用。

## 功能概览

| 工具 | 说明 |
|------|------|
| **MySQL 解析** | 粘贴 `mysql` 命令行查询结果，解析为表格并导出 Excel |
| **JSON / SQL** | 从 JSON 批量提取字段，按 SQL 模板生成更新/插入语句 |
| **自增列** | 生成自增序列并与 Excel 数据合并为完整表格，可一键带入 Excel 拼 SQL |
| **Excel 拼 SQL** | 粘贴表格（含自增列合并结果），按模板批量生成 SQL，并可复制 Excel 拼接公式 |
| **SQL IN** | 每行一个值，生成 `IN (...)` 子句，并可填入完整 SQL 模板 |
| **MyBatis** | 将日志中的 `Preparing:` / `Parameters:` 合并为可执行 SQL |
| **转 JSON** | 将控制台/调试输出的松散「字段 + 冒号 + 值」文本转为标准 JSON |
| **执行计划** | 粘贴经典 `EXPLAIN` 的 mysql 输出，解析表格并给出诊断建议 |

## 部署与运行

### 环境要求

- **Node.js >= 16**（推荐 [nvm](https://github.com/nvm-sh/nvm)，项目根目录有 `.nvmrc`）
- 能托管静态文件的 Web 服务器（Nginx、Caddy、对象存储静态网站等），或仅本机开发预览
- 现代浏览器（Chrome、Edge、Firefox、Safari）

### 1. 获取代码并安装依赖

```bash
git clone <本仓库地址>
cd sql-pastebox
nvm use          # 或 nvm use 16
npm install
```

### 2. 开发模式（本机调试）

```bash
./scripts/dev.sh    # 检查 Node、安装依赖、启动 Vite
# 或
npm run dev
```

浏览器访问终端中的 `Local` 地址（默认 `http://localhost:5173/`）。

### 3. 生产构建（部署用）

```bash
npm run build
```

产物在 **`dist/`**，将整个目录上传到静态服务器即可。本地先验证：

```bash
npm run preview              # http://localhost:4173/
# 或
npm run open:dist            # build + 临时静态服务
```

### 4. Nginx 示例（内网根路径）

```nginx
server {
    listen 80;
    server_name sql-tools.internal.example.com;

    root /var/www/sql-pastebox/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

将 `dist/` 同步到 `root` 所指路径后 `nginx -s reload`。HTTPS、鉴权（如 `auth_basic`、SSO 反向代理）按公司规范自行叠加。

### 5. 部署在子路径

若访问地址为 `https://intranet.example.com/tools/sql-pastebox/`，构建时指定 base：

```bash
BASE_PATH=/tools/sql-pastebox/ npm run build
```

上传 `dist/` 到对应目录，并保证服务器对该前缀下的前端路由回退到 `index.html`（与 SPA 一致）。

### 6. 可选：GitHub Pages 公网演示

仓库含 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)，可用于**个人演示或外网快捷访问**，并非使用前提。若需要：

1. 推送到 GitHub，**Settings → Pages → Source** 选 **GitHub Actions**
2. `main` 推送后自动发布，地址形如 `https://<用户名>.github.io/sql-pastebox/`
3. 仓库名须与 workflow 中 `BASE_PATH`（`/仓库名/`）一致

内网生产环境仍建议按上文自行构建 `dist/` 并部署到可控主机。

### 访问与书签

| 工具 | URL 参数 |
|------|----------|
| MyBatis 转 SQL | `?tool=sql-log` |
| EXPLAIN 分析 | `?tool=explain-plan` |
| MySQL 解析 | `?tool=mysql` |
| JSON / SQL | `?tool=sql-extract` |
| SQL IN | `?tool=sql-lines` |
| KV 转 JSON | `?tool=kv-to-json` |

上次打开的工具会写入浏览器 `localStorage`；界面支持 **中文 / English**（右上角切换）。

## 界面说明

- 各工具采用统一的**左右分栏**布局（输入 / 输出）
- 主操作在标题栏右侧（蓝色 primary，描边 ghost）
- 纯静态前端：部署阶段**只需静态文件服务**，运行时**不需要** Node/Java 等后端进程

## 技术栈

- [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite 4](https://vitejs.dev/) 构建
- [i18next](https://www.i18next.com/) 中英文
- [SheetJS (xlsx)](https://sheetjs.com/) 导出 Excel（按需加载）

## 使用指南

### MySQL 解析

将终端中 `mysql` 客户端的查询结果复制到左侧输入框，点击顶部 **解析**，右侧以表格展示，可 **下载 Excel**。

**支持的输出格式：**

| 格式 | 说明 |
|------|------|
| 默认表格 | 带 `\|` 边框的标准表格输出 |
| Batch / TSV | 使用 `-B` 或 `--batch` 时的 Tab 分隔输出 |
| 垂直格式 | 使用 `\G` 时的 `field: value` 块输出 |

### JSON / SQL 批量填充

1. 粘贴 JSON（支持 JSON 数组、JSON Lines、多个连续 JSON 对象）
2. 填写 **字段路径**（逗号分隔），如 `item.code, id`
3. 填写 SQL 模板，用两个单引号 `''` 作为占位符，例如：
   ```sql
   UPDATE demo_table SET code = '' WHERE id = '';
   ```
4. 点击 **生成 SQL**，可复制或下载 TXT

### 自增列与数据合并

1. 左侧粘贴现有 Excel 列/表（如只有 `code` 列），或留空并指定行数
2. 设置 **起始值**、**步长**、**序列列名**（默认 `id`）及插入位置（第一列/最后一列）
3. 点击 **合并**，右侧得到含自增 ID 的完整 Tab 分隔表格
4. 可复制、下载，或点 **在 Excel 拼 SQL 中使用** 自动跳转到 Excel 拼 SQL 并载入表格

### Excel 表格拼 SQL

1. 粘贴表格数据：可直接从 Excel 复制，或使用「自增列」工具合并后的结果
2. 填写 SQL 模板，用 `&&A`、`&&B` 按列引用（有表头时也可按字段名对齐 `''` 占位符），例如：
   ```sql
   insert into demo_table (id, code) values ('&&A', '&&B');
   ```
3. 有表头时按字段名对齐列；**无表头**时列自动命名为 A、B、C…，模板中可用 `&&A`、`&&B` 按列引用
4. 右侧还可 **复制 Excel 公式**，粘贴到表格中向下填充，在 Excel 内直接拼出 SQL

### SQL IN 子句

1. 左侧粘贴每行一个值的列表（可从 Excel 列复制）
2. 可选：**双引号**、**自动去重**、**忽略空行**
3. 右侧 **SQL 模板**（可选）中用 `in ()` / `IN ()` 占位，例如：
   ```sql
   SELECT * FROM demo_table WHERE code IN () AND status = '1';
   ```
4. 输出区实时生成完整 SQL；模板留空则仅输出 `IN ('a', 'b', ...)` 子句

### MyBatis 日志转 SQL

粘贴包含以下内容的 MyBatis 日志，右侧实时生成可执行 SQL：

```
==>  Preparing: SELECT * FROM demo_table WHERE id = ? AND name = ?
==> Parameters: 1(Long), example(String)
```

- `String`、`Timestamp`、`Date`、`LocalDateTime` 等类型会自动加引号
- 数值类型直接填入
- 参数值中含逗号时也能正确解析

### 松散 KV 转 JSON

粘贴类似浏览器控制台、接口调试工具中的字段输出，例如字段名、冒号、值各占一行，或 `key: value` 单行形式。右侧实时生成格式化 JSON，支持复制。

- `null`、`true`、`false`、数字、引号字符串会自动识别类型
- 若输入本身已是合法 JSON 对象，将直接美化输出

### EXPLAIN 执行计划分析

1. 在 mysql 客户端执行 `EXPLAIN SELECT ...`（经典表格式，非 `FORMAT=JSON` / `ANALYZE`）
2. 粘贴到左侧：完整终端输出（含列名），或 **仅 Tab 分隔的计划行**（无表头，常见于 `-B` 复制）
3. 右侧实时展示解析表格与**诊断列表**；存在警告的行会在表格中高亮

常见诊断项包括：`type=ALL` 全表扫描、`Using filesort` / `Using temporary`、未使用索引、`rows` 过高等。当 `rows ≤ 100` 时，会忽略全表扫描/未用索引类警告（小表通常可接受）。结论为启发式提示，需结合业务与真实数据量判断。

## 开发者

AI 辅助开发请阅读 [AGENTS.md](./AGENTS.md)（架构、约定与新增工具检查清单）。

## 项目结构

```
├── index.html              # 入口 HTML
├── package.json
├── scripts/
│   ├── dev.sh              # 开发启动脚本
│   └── check-node.mjs      # Node 版本检查
├── src/
│   ├── App.tsx             # 应用壳与顶部导航
│   ├── main.tsx
│   ├── index.css           # 全局样式
│   ├── parser.ts           # MySQL CLI 输出解析
│   ├── exportExcel.ts      # Excel 导出
│   ├── components/
│   │   ├── MysqlExportView.tsx
│   │   ├── SqlExtractView.tsx
│   │   ├── SqlLinesView.tsx
│   │   └── SqlLogView.tsx
│   ├── sqlExtract/         # JSON → SQL 逻辑
│   ├── sqlLines/           # IN 子句与模板拼接
│   ├── sqlLog/             # MyBatis 日志转换
│   ├── kvToJson/           # 松散 KV → JSON
│   ├── explainPlan/        # EXPLAIN 诊断
│   └── i18n/               # 中英文文案
```

历史单页 `sql.html`、`sql_lines.html` 仅建议本地保留（已加入 `.gitignore`），逻辑已并入主应用。
```

## 常用命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 类型检查并构建生产包 |
| `npm run preview` | 预览生产构建 |
| `npm start` | 构建后启动预览 |

## 说明与限制

- 所有处理在浏览器内存中完成，刷新页面后输入内容会丢失
- MyBatis 转换依赖日志格式为 `Preparing:` / `Parameters:` 单行输出
- JSON / SQL 的 `query` 函数通过 `Function` 构造器执行，请勿粘贴不可信代码
- 页面默认示例为虚构占位数据，使用时请替换为实际业务内容

## 许可证

本项目为私有工具，未指定开源许可证。如需对外分发，请自行补充许可说明。
