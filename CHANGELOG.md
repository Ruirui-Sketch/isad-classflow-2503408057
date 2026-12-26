# 变更记录

## 3.7 交付材料修订

恢复 D8 的四份附件和 3.3 手动测试页，更新现场演示、样例入仓和多选测试的核验状态。六项现场演示见 [07 第 1.6 节](07-部署交付.md)。个人仓库已有提交，课程 Issue 回执待核实。以下各版保留当时的验证状态。

## 3.7　2025班 · 多题型与分级导出

- 修改 studio.js、studio.css、studio.html 和 classflow.js。保留原布局，提供重号改留、两种考勤表、班级设置和未开课时间修改。修复无题、文字输入和弹窗定位。
- 修改 studio.py，拆分参与与答对分母，限定未答名单可见范围，加入截止后意见反馈汇总。新增 reports.js 分离含个人信息的明细。归档格式为版本 2。
- verify36.py 保留原名，新增 check37.py、reports37.mjs 和 dom.mjs 断言。执行 python verify36.py，15 组通过。样本用 python tests/check37.py --sample 生成。见[输出](附件/V37/测试输出.txt)。文档与附件已同步整理。

## 3.6.1 · 多题型扩展　教师出题支持六种题型

教师「新建题目」增加题型选择：单选题、多选题、判断题、填空题、简答 / 论述、意见反馈（不计分）。多选题按全对计正确率，填空题支持多个可接受答案并忽略空格、大小写与标点差异，简答论述由教师人工评阅且只计参与分，文字作答仅教师可见；脱敏归档保留题型和判定结果，不导出自由文本。旧题按单选题兼容。涉及 studio.py、studio.js、studio.css 与 tests/question_types.py。

## 3.6.1　身份选择与班级名称

首页复用经典版黑板与书本插图，教师端和学生端分别进入 /teach 和 /learn。班级名称统一为「2025班」。变更涉及 studio.html、studio.css、studio.js、studio.py 启动标识和入口说明。登录、考勤和统计规则沿用 3.6。

## 3.6　沿用 3.5 的课堂页面

- studio.html、studio.css、studio.js 延续教师四个入口和学生两个入口。将限时题集中到随堂题，答题记录回到个人时间线。保留翻页、导入课件、弹幕和私信。
- studio.py 负责本机教师密码校验、保存独立名单、考勤更正、最后一次有效作答与归档。学生只用虚拟身份。sync.js 为消息轮询增加游标去重、失败暂停、可见补拉。lesson.html 用于教材样页通信测试。
- 复用 classflow.js 的名单校验，保留经典版独立回归。旧资料中教师登录码、Q07 等操作属于旧版。
- 在 05-实施成果 执行 python verify36.py。11 组命令通过，含 node --check classflow.js、node --check classflow-cloud.js、课堂接口、同步、对比度和经典回归。测试脚本在 tests/。详见[实际输出](附件/V36/测试输出.txt)及[验收说明](09-改动与验收索引.md)。未连接真实课堂或提交到远程仓库。

---

## 以下为 3.3 及以前的历史材料

# ClassFlow 变更日志

## 2026-12-25　3.3 教师课件弹幕

- **需求**　课堂开放时直接飘过正文，学生课件保持无弹幕。保留默认私聊、教师开关、撤下和独立清屏，避免教师为每条消息切换页面。
- **文件**　`server.py`、`schema.sql`、D4 SQL、`classflow-cloud.js` 改为直接可见与教师版本长轮询。`flow.js`、`workspace.js`、`workspace.css` 实现分轨展示、控场与私信隔离。`classflow.js` 取消经典入口对本课公开流的重放。同步首页、启动脚本、手动工具、自动化测试、导览与 D1–D8。
- **验证**　从项目目录执行以下命令。[本机运行输出](附件/V33/运行输出.txt)中的服务启动、HTTP、模拟 DOM、手动工具、SQL、回归和导出检查通过。课堂设备上的动画效果待核对。

```shell
cd 05-实施成果
node --check classflow.js
node --check classflow-cloud.js
node --check workspace.js
node --check flow.js
python tests/smoke.py
python tests/run.py
python tests/workspace.py
node tests/manual.mjs
node tests/flow.mjs
cd ..
python 附件/D4/verify_demo.py
python 附件/D6/补测.py
```

后续旧版条目按实际历史保留。旧版本的手动工具测试使用当时的文件名。

## 2026-12-24　3.2 课程版

修复课堂样题混计、英文列映射、未知考勤默认正常及超宽行静默丢字段问题。增加讲解建议筛选、误选分析、样本量提醒、教师码文件快捷入口和个人手动测试工具。工作台同时更新 `workspace.js`、`workspace.css`、`classflow.js`。版本入口同步 `index.html`、`classic.html`、`server.py`、`start.cmd` 及相应测试。补充 D1–D8 的变动说明，旧版输出按原版本保留。

从项目根目录开始的复跑命令如下。Linux 本机检查通过，见[运行输出](附件/V32/运行输出.txt)。请先停止占用 8770 端口的演示服务。

```shell
cd 05-实施成果
node --check classflow.js
node --check classflow-cloud.js
node --check workspace.js
python tests/smoke.py
python tests/run.py
python tests/workspace.py
node tests/manual.mjs
cd ..
python 附件/D4/verify_demo.py
python 附件/D6/补测.py
```

提交前应另行完成 Windows 和课堂验证，个人仓库的 Git 提交与课程 Issue 状态尚未确认。

## 2026-12-24　3.1 课程版

- `classflow.js`、`workspace.js`、`workspace.css` 改进重号取舍、部分导入复核、专业补录与记录。防止名单静默缺人，避免为改一项资料重新导入名单。
- `server.py`、`schema.sql`、`classflow-cloud.js` 增加可选模拟席位，分开计算参与率和正确率。`index.html`、`start.cmd` 及启动检查调整到新版入口。同步 D1–D8、实施说明、导览与 D4 SQL。
- `tests/workspace.mjs`、`tests/run.py` 增加复核、补录、发码、改答和原题分母测试。以下命令在项目根目录开始，Linux 本机运行通过。详见[运行输出](附件/V31/运行输出.txt)。工作台测试通过 Node 模拟 DOM，未代替 Windows 实机验收和现场演示。

```shell
cd 05-实施成果
node --check classflow.js
node --check classflow-cloud.js
node --check workspace.js
python tests/smoke.py
python tests/run.py
python tests/workspace.py
cd ..
python 附件/D4/verify_demo.py
python 附件/D6/补测.py
```

旧记录和旧批次测试输出留作对照。此压缩包不含个人 Git 历史。

## 2026-12-19　3.0 课程版

为消除重复答题入口和留言受众歧义，`workspace.js`、`workspace.css`、`index.html` 增加课件、投屏和互动管理。`server.py`、`schema.sql`、`classflow-cloud.js` 增加会话隔离的私下问答、教师审核和轮次控制。`classflow.js` 调整经典投稿回执。`classic.html`、`start.cmd` 改为新入口。同步 D1–D8、D4 建表脚本、入门说明和测试。

在 `05-实施成果` 运行 `node --check classflow.js`、`node --check classflow-cloud.js`、`node --check workspace.js`、`python tests/smoke.py`、`python tests/run.py`、`python tests/workspace.py`。在根目录运行 `python 附件/D4/verify_demo.py` 和 `python 附件/D6/补测.py`。本次检查全部通过，涉及新增 V3-01 至 V3-06。见[运行输出](附件/V3/运行输出.txt)。实际 Windows 设备和现场验收待完成。

## 2026-12-19　启动修订版 2.1

旧版与第二版共用端口，旧服务运行时第二版无法绑定。更新 start.cmd、server.py、index.html、workspace.js 和 classic.html，使用独立的 8766 端口与 /v2 路径，明确版本和返回入口。同步更新部署说明、启动及多页测试。复核命令为 python tests/smoke.py 和 python tests/workspace.py，另在隔离副本并行启动两版，见[启动复核](附件/V2/启动复核.txt)。

## 2026-12-19　第二版 · 拆分师生页面

- `index.html`、`workspace.js`、`workspace.css`、`classic.html`、`双击启动课堂.cmd`　拆分长弹窗，启用独立工作区。单行更正、三列更正清单、逐人考勤、题目预览和二次确认提交均有独立操作位置。首版移至经典入口。
- `classflow.js`、`classflow-cloud.js`、`server.py`　复用名单处理函数，按工作区区分会话，增加教师概览和学生个人选择读取接口，支持反馈题。`stats.py` 对异常字段给出定位信息。
- `tests/dom.mjs` 继续回归经典入口，`tests/smoke.py` 增加路由检查。新增 `tests/workspace.py`、`tests/workspace.mjs`。`附件/D6/补测.py` 增加错误列名断言。文档保留之前的测试结果，补充第二版变化。
- 验证命令为 `node --check classflow.js`、`node --check classflow-cloud.js`、`node --check workspace.js`、`python tests/smoke.py`、`python tests/run.py`、`python tests/workspace.py`，另在根目录执行 `python 附件/D6/补测.py`。三项语法检查、启动、回归和六组新版联调均通过。TC-13、TC-16 本轮通过。详见[本轮输出](附件/V2/复测输出.txt)。
- 该整理包不携带个人仓库的 Git 历史。个人仓库版本以实际提交为准。

## 2026-12-18　Week 15 · A1 名单导入与 A4 答题统计

任务范围为网页端两个改进项、原五类入口兼容性、可复核测试记录及虚构课堂数据留存。使用本机模拟服务，不向教师生产环境写入。

### 改动文件与原因

| 文件（相对于项目根目录） | 改动 | 原因 |
| --- | --- | --- |
| `05-实施成果/classflow.js` | 基于教师副本，扩展名单解析、源行定位、全量校验、追加保护和结果对账。重写统计展示、空状态和导出按钮。 | 原预览仅显示前 8 行、重复跳过难追溯。原统计固定四项，按答卷行数计数，缺判分依据和汇总下载。 |
| `05-实施成果/classflow-cloud.js` | 用本地 HTTP 适配器实现原八个入口，增加登录、查看统计、按快照导出、弹幕计数归档，重试共用请求编号。 | 在不接入原生产服务的前提下复现师生互动，防止重复传输造成二次写入。 |
| `05-实施成果/server.py`、`schema.sql`、`stats.py` | 创建本地五表结构、服务端教师会话、虚构题目、判分汇总和只读快照。 | 避免昵称合并同名学生，保证下载对应教师实际看到的结果。 |
| `05-实施成果/private_backup.py` | 保留可选的私有测试仓库上传适配，默认关闭。 | 保留版本检查与上传能力，考试演示无需令牌。 |
| `05-实施成果/index.html`、`style.css`、`start.cmd`、`vendor/` | 新增本机入口、重复项高亮、响应式面板、Windows 启动器，复用课程内置工作簿解析库。 | 让名单和答题演示可独立运行。 |
| `05-实施成果/tests/`、`验证记录/`、`关键实现说明.md` | 提供 HTTP、DOM、导出内容和回归检查脚本，保存运行输出及页面记录。 | 便于按评分点重复验证。 |
| `data/demo/`、`.gitignore`、`.gitattributes`、`README.md` | 记录汇总字段、保存 Q07 示例，忽略私有目录、名单和缓存，规范换行及启动步骤。 | 保留复盘需要的汇总和版本历史，避免误提交原始记录。 |

### 验证命令和实际结果

命令在 `05-实施成果` 下执行。测试环境为 Node.js 24.24.0、Python 3.12.16、SQLite 3.55.0。

| 命令 | 执行结果 |
| --- | --- |
| `node --check classflow.js` | 通过，退出码 0。 |
| `node --check classflow-cloud.js` | 通过，退出码 0。 |
| `python tests/smoke.py` | 通过。实际启动 Python 服务，首页和四个静态资源均返回 200，私有路径、服务源码与库结构返回 404。 |
| `python tests/run.py --evidence` | 通过。运行本机 HTTP、SQLite 和 Node DOM 测试，导出页面输出和 Q07 文件。 |

**A1。** 重复双方均带高亮类，第 4 行非法学号被跳过，缺专业填“未填写”。四条输入成功 2 行、跳过 2 行，保留前导零。检查了追加保护、全无效不覆盖和工作簿空行定位。

**A4。** 题目 Q07 的 6 条记录按人统计为 5 人，A 4 人占 80%，B 1 人占 20%，正确率 20%。导出 9 列、2 条选项记录。新增答卷后原快照内容保持不变。Q08 暂无作答并禁用导出，Q09 缺少判分依据，Q10 按份计算。

**兼容性。** 名单导入、考勤备注、模拟上传与重新载入、本机及模拟互动弹幕、练习入口均有通过记录。真实远端写入、外部练习逐页可用性、Windows 窗口和浏览器视觉布局未实测。详情见[完整运行输出](05-实施成果/验证记录/运行输出.txt)。

### 数据留存与版本

- 每次模拟课结束后选择一道题，核对汇总后手动提交一次，路径 `data/demo/<模拟场次>/stats.csv`。本次样例为 [DEMO01](data/demo/DEMO01/stats.csv)。
- UTF-8 CSV 列顺序为题号、汇总时间、单位、有效总数、选项、计数、占比、正确率、判分状态。具体规则见[字段说明](data/demo/README.md)。同题更正用新提交记录原因。真实名单、个人答卷和凭据不归档。
- 阶段五原始本地项目的提交 `3f7d208` 为导入基线，`1b196a5` 为 A1/A4 实现，`e4bd757` 为测试与示例归档。以上编号属于原始本地实施包，复制到已有仓库后以该仓库实际提交记录为准。


## 2026-12-26　3.7 交付材料整理

合并新版 `08-AI交互过程证明.md` 及附件。将 `07-部署交付.md` 中的交互编号与三平台索引对齐，按 README 统一 CF37 归档目录。保留待现场填写项。程序与测试脚本未改。本次只核对压缩包、相对链接和附件，未复跑功能测试。
