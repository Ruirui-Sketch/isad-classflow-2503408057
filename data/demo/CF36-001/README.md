# 课次归档说明

本目录是自动化测试生成的合成样本，时间由测试控制，不能当作课堂现场记录。UTF-8 JSON，时间为 Unix 毫秒。每节结束并核实后归档一次。程序导出的 session-N.json 用同名键组织内容，示例按键拆为十份。更正经复核后追加 Git 提交。测试脚本在实施目录执行 python tests/course36.py --sample 可重新生成并覆盖本目录同名样例，常规验证无需此参数。

| 文件 | 字段与含义 |
|---|---|
| manifest.json | session 课次，start、end 起止，version 格式版本，counts 各表行数 |
| roster.json | ref 为课内匿名序号，勿跨课次关联 |
| attendance.json | ref、status 出勤状态、loss 扣分、pending 待核实、signin 和 signout 本人签到退时间、verified 教师核实标志 |
| questions.json | id 题号、start 和 end 作答起止、options 选项数、graded 是否计分、stem 题干、labels 选项。限制保留的文本 |
| answers.json | q 关联题号、ref、at 提交时间、choice 从 0 起算、final 最终有效标记。改答留痕，按 final 汇总 |
| statistics.json | q、n 有效人数、counts 各选项人数、rate 正确率百分数、alert 教学提示 |
| messages.json | id 消息号、at、visible 可见标志、length 长度、content 经筛选的内容 |
| feedback.json | page 页面序号、count 重讲请求人数 |
| corrections.json | ref、at、action 核实或更正动作 |
| changes.json | ref、at、old 与 new 更正前后状态 |

核验本例时检查名单 6 行、答卷事件 8 行，按题目和成员汇总最终答卷 6 行。只保留受控演示文本，其他自由文本省略，不提交私信、身份映射、账号、密码、令牌或原始数据库。小班时间组合也可能识别人，公开材料仅限虚拟样例。
