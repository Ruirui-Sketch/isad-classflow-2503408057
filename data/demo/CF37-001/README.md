# 3.7 六题型归档 · 格式版本 2

合成数据，固定测试时钟，不是现场出勤证明。进入 05-实施成果 执行 python tests/check37.py --sample 将覆盖本目录同名 JSON。普通复测不改样例。小结在线下生成一份 session-N.json，示例按顶层键拆分为 UTF-8 JSON 文件。每节核验后人工提交一次。不同课次分目录保存，冲突先比对清单，保留历史。

| 文件 | 字段说明 |
|---|---|
| manifest | session 课次，start、end 为 Unix 毫秒，version 为格式版，counts 为记录数 |
| roster | ref 课内代号，禁止跨课关联 |
| attendance | ref、status、loss、pending、signin、signout、verified 分别为代号、状态、扣分、待核实、本人签到退时间和核实标志 |
| questions | id、type、start、end、options、graded、participation、stem、labels 为题号、题型、起止、选项数、是否客观判分、是否计参与、筛选后题干与选项。客观选择题和判断题附从 0 开始的 keyIndex |
| answers | q 对应题号，ref 对应名单，at 为提交时间，choice 为从 0 开始的序号或数组，填空只留判定，简答只留文字作答标志，final 标记该题该人最后一次 |
| statistics | q、n、counts、rate、alert、rosterSize、participationPct 对应题号、有效人数、各项人数、正确率、提示、名单数、参与率。比例按百分数记录，无法判定时为 null |
| messages | id、at、visible、length、content 为编号、时间、可见性、长度与筛选后内容 |
| changes、corrections | ref、at、old 与 new 或 action 为考勤状态变化或核实动作 |
| feedback | page 反馈组顺序号，count 请求再讲的人数，与课堂意见反馈题分开 |

样例含 6 人、6 种题型、22 次作答事件及 20 份最终答卷。名单按课内代号引用，题干、选项及弹幕仅保留程序白名单里的演示文字。排除私信、自由文本答案、真实姓名学号和凭据。公开仓库仅用虚拟示例。
