use chrono::{Duration, Local, Utc};
use serde_json::{json, Value};

fn offset_date(days: i64) -> String {
    (Local::now() + Duration::days(days))
        .format("%Y-%m-%d")
        .to_string()
}

pub fn create_seed_data() -> Value {
    let now = Utc::now().to_rfc3339();

    json!({
        "meta": {
            "schemaVersion": "0.0.5",
            "owner": "Jonathon Lee · 厦门大学信息学院 (AI与计算机大类)",
            "updatedAt": now,
            "lastSyncAt": Value::Null,
            "syncConfig": {
                "enabled": false,
                "provider": "none",
                "endpoint": "",
                "apiKey": "",
                "autoSync": false
            }
        },
        "areas": [
            { "id": "area-research", "name": "科研与课题", "icon": "🔬", "color": "#2563eb", "description": "论文课题进度、会议投稿倒计时、文献精读与实验" },
            { "id": "area-study", "name": "课程与专业", "icon": "📚", "color": "#0d9488", "description": "AI与计算机大类课程学习、实验作业与考试" },
            { "id": "area-ohclub", "name": "开源鸿蒙俱乐部", "icon": "🧩", "color": "#7c3aed", "description": "厦门大学开源鸿蒙技术俱乐部 — 财务负责人工作" },
            { "id": "area-art", "name": "艺术团综合部", "icon": "🎭", "color": "#d97706", "description": "厦门大学艺术团翔安分团综合部 — 行政与统筹工作" },
            { "id": "area-orchestra", "name": "翔安交响乐团", "icon": "🎻", "color": "#e11d48", "description": "厦门大学翔安校区学生交响乐团 — 指挥与活动安排" },
            { "id": "area-admin", "name": "日常与杂务", "icon": "🗂️", "color": "#475569", "description": "报销、盖章、材料提交、个人生活事务" }
        ],
        "tags": [
            { "id": "tag-reimburse", "name": "报销流程", "color": "#7c3aed" },
            { "id": "tag-stamp", "name": "盖章与审批", "color": "#d97706" },
            { "id": "tag-paper-read", "name": "论文精读", "color": "#2563eb" },
            { "id": "tag-experiment", "name": "实验与复现", "color": "#0284c7" },
            { "id": "tag-rehearsal", "name": "乐团排练", "color": "#e11d48" },
            { "id": "tag-concert", "name": "演出筹备", "color": "#be123c" },
            { "id": "tag-finance", "name": "俱乐部财务", "color": "#6d28d9" },
            { "id": "tag-review", "name": "审稿与修改", "color": "#0d9488" }
        ],
        "projects": [
            {
                "id": "proj-vlm-edge",
                "areaId": "area-research",
                "shortName": "EdgeVLM-Lite",
                "title": "面向端侧鸿蒙设备的轻量级多模态视觉语言模型推理加速研究",
                "type": "paper",
                "status": "in_progress",
                "targetVenue": "AAAI 2027 (Student Abstract / Main)",
                "venueUrl": "https://aaai.org/",
                "abstractDeadline": offset_date(28),
                "fullDeadline": offset_date(35),
                "folderPath": "D:\\Research\\EdgeVLM-Lite",
                "description": "探索量化与注意力剪枝在端侧 AI 芯片上的联合优化，计划结合开源鸿蒙端侧部署做 Demo。",
                "milestones": [
                    { "id": "ms-1", "title": "完成相关工作文献调研与 Baseline 跑通", "dueDate": offset_date(7), "done": true },
                    { "id": "ms-2", "title": "完成核心剪枝模块实验与消融对比", "dueDate": offset_date(18), "done": false },
                    { "id": "ms-3", "title": "完成论文初稿与图表绘制", "dueDate": offset_date(26), "done": false }
                ]
            },
            {
                "id": "proj-oh-finance",
                "areaId": "area-ohclub",
                "shortName": "鸿蒙俱乐部-学期财务",
                "title": "厦门大学开源鸿蒙技术俱乐部 2026-2027 学年经费预算与报销统筹",
                "type": "club",
                "status": "in_progress",
                "targetVenue": "学院团委财务节点",
                "venueUrl": "",
                "abstractDeadline": "",
                "fullDeadline": offset_date(12),
                "folderPath": "D:\\XMU\\OpenHarmonyClub\\Finance",
                "description": "负责俱乐部技术沙龙、黑客松物料采购发票审核、预算表汇总与财务报销。",
                "milestones": [
                    { "id": "ms-oh-1", "title": "整理秋季技术分享会物资发票", "dueDate": offset_date(3), "done": false },
                    { "id": "ms-oh-2", "title": "提交本季度俱乐部经费决算表", "dueDate": offset_date(12), "done": false }
                ]
            },
            {
                "id": "proj-art-admin",
                "areaId": "area-art",
                "shortName": "艺术团翔安分团-综合部",
                "title": "厦门大学艺术团翔安分团综合部日常行政与场地物资协调",
                "type": "club",
                "status": "in_progress",
                "targetVenue": "翔安校区学生活动中心",
                "venueUrl": "",
                "abstractDeadline": "",
                "fullDeadline": offset_date(20),
                "folderPath": "D:\\XMU\\ArtTroupe_Xiangan\\Admin",
                "description": "场地借用审批、盖章跑腿、各分团通讯录与活动物资清单维护。",
                "milestones": [
                    { "id": "ms-art-1", "title": "完成期末展演场地借用表盖章", "dueDate": offset_date(5), "done": false }
                ]
            },
            {
                "id": "proj-orch-concert",
                "areaId": "area-orchestra",
                "shortName": "翔安交响乐团-新年音乐会",
                "title": "厦门大学翔安校区学生交响乐团专场音乐会排练与指挥筹备",
                "type": "club",
                "status": "in_progress",
                "targetVenue": "翔安校区德旺图书馆报告厅",
                "venueUrl": "",
                "abstractDeadline": offset_date(10),
                "fullDeadline": offset_date(21),
                "folderPath": "D:\\XMU\\Orchestra\\2026_Concert",
                "description": "统筹总谱标注、声部分排、合排进度安排、谱架与打击乐搬运协调。",
                "milestones": [
                    { "id": "ms-orch-1", "title": "完成第一乐章弦乐与木管合排", "dueDate": offset_date(4), "done": false },
                    { "id": "ms-orch-2", "title": "带妆联排与舞台走台", "dueDate": offset_date(18), "done": false }
                ]
            },
            {
                "id": "proj-cs-core",
                "areaId": "area-study",
                "shortName": "AI与计算机大类-核心课",
                "title": "大一核心课程（程序设计、离散数学、线性代数与AI导论）学习与实验",
                "type": "study",
                "status": "in_progress",
                "targetVenue": "厦门大学信息学院",
                "venueUrl": "",
                "abstractDeadline": "",
                "fullDeadline": offset_date(30),
                "folderPath": "D:\\XMU\\Courses\\2026_Fall",
                "description": "按周跟进实验报告、编程作业与期末复习计划。",
                "milestones": [
                    { "id": "ms-cs-1", "title": "完成 C/C++ 数据结构课程大作业", "dueDate": offset_date(9), "done": false }
                ]
            }
        ],
        "tasks": [
            {
                "id": "task-1",
                "title": "复现 EdgeVLM Baseline 并在测试集上记录延迟数据",
                "areaId": "area-research",
                "projectId": "proj-vlm-edge",
                "milestoneId": "ms-2",
                "status": "in_progress",
                "priority": "high",
                "dueDate": offset_date(2),
                "dueTime": "22:00",
                "tags": ["tag-experiment", "tag-paper-read"],
                "promptIds": ["prompt-paper-read"],
                "notes": "重点对比 FP16 与 INT4 量化后的吞吐量与显存占用，把结果导出为 CSV。",
                "subtasks": [
                    { "id": "sub-1", "title": "拉取官方代码仓并配置 Conda 环境", "done": true },
                    { "id": "sub-2", "title": "跑通单张图像推理脚本", "done": true },
                    { "id": "sub-3", "title": "批量评测 500 张样本并记录平均延迟", "done": false }
                ],
                "resources": [
                    { "id": "res-1", "type": "folder", "label": "课题本地目录", "target": "D:\\Research\\EdgeVLM-Lite" },
                    { "id": "res-2", "type": "url", "label": "AAAI 官网投稿指南", "target": "https://aaai.org/" },
                    { "id": "res-3", "type": "pdf", "label": "Baseline 论文 PDF", "target": "D:\\Research\\Papers\\edgevlm_baseline.pdf" }
                ]
            },
            {
                "id": "task-2",
                "title": "整理开源鸿蒙技术俱乐部沙龙活动发票并提交财务报销",
                "areaId": "area-ohclub",
                "projectId": "proj-oh-finance",
                "milestoneId": "ms-oh-1",
                "status": "todo",
                "priority": "high",
                "dueDate": offset_date(1),
                "dueTime": "17:00",
                "tags": ["tag-reimburse", "tag-finance"],
                "promptIds": ["prompt-notice"],
                "notes": "需要核对电子发票抬头是否为“厦门大学”，并附上活动签到表与预算审批单。",
                "subtasks": [
                    { "id": "sub-21", "title": "收集物料与茶歇电子发票并打印", "done": true },
                    { "id": "sub-22", "title": "找俱乐部指导老师签字确认", "done": false },
                    { "id": "sub-23", "title": "前往财务处/学院办公室投递报销单", "done": false }
                ],
                "resources": [
                    { "id": "res-21", "type": "folder", "label": "俱乐部财务文件夹", "target": "D:\\XMU\\OpenHarmonyClub\\Finance" }
                ]
            },
            {
                "id": "task-3",
                "title": "办理艺术团翔安分团期末展演场地申请表盖章",
                "areaId": "area-art",
                "projectId": "proj-art-admin",
                "milestoneId": "ms-art-1",
                "status": "todo",
                "priority": "medium",
                "dueDate": offset_date(3),
                "dueTime": "16:30",
                "tags": ["tag-stamp"],
                "promptIds": ["prompt-notice"],
                "notes": "先走艺术团指导老师签字，再去翔安校区学生活动中心盖章。",
                "subtasks": [
                    { "id": "sub-31", "title": "打印一式两份场地借用申请表", "done": false },
                    { "id": "sub-32", "title": "提交团委老师审批签字并盖章", "done": false }
                ],
                "resources": [
                    { "id": "res-31", "type": "folder", "label": "艺术团行政审批文件夹", "target": "D:\\XMU\\ArtTroupe_Xiangan\\Admin" }
                ]
            },
            {
                "id": "task-4",
                "title": "标注交响乐团周六合排总谱呼吸记号与速度变化",
                "areaId": "area-orchestra",
                "projectId": "proj-orch-concert",
                "milestoneId": "ms-orch-1",
                "status": "todo",
                "priority": "high",
                "dueDate": offset_date(0),
                "dueTime": "20:00",
                "tags": ["tag-rehearsal", "tag-concert"],
                "promptIds": ["prompt-rehearsal-plan"],
                "notes": "重点梳理第 48-96 小节木管组与弦乐组的衔接，并在群里提前发排练时间表。",
                "subtasks": [
                    { "id": "sub-41", "title": "核对总谱与各声部分谱小节号一致", "done": true },
                    { "id": "sub-42", "title": "标出渐慢（rit.）与强弱记号", "done": false },
                    { "id": "sub-43", "title": "在乐团群发布本周分声部排练通知", "done": false }
                ],
                "resources": [
                    { "id": "res-41", "type": "folder", "label": "音乐会曲谱文件夹", "target": "D:\\XMU\\Orchestra\\2026_Concert\\Scores" },
                    { "id": "res-42", "type": "pdf", "label": "总谱 PDF", "target": "D:\\XMU\\Orchestra\\2026_Concert\\Scores\\FullScore.pdf" }
                ]
            },
            {
                "id": "task-5",
                "title": "提交 AI 导论实验报告：A* 搜索算法路径规划实现",
                "areaId": "area-study",
                "projectId": "proj-cs-core",
                "milestoneId": "ms-cs-1",
                "status": "todo",
                "priority": "medium",
                "dueDate": offset_date(5),
                "dueTime": "23:59",
                "tags": ["tag-experiment"],
                "promptIds": ["prompt-code-review"],
                "notes": "记得在实验报告中补充不同启发函数（曼哈顿距离 vs 欧氏距离）的耗时对比图。",
                "subtasks": [
                    { "id": "sub-51", "title": "整理 Python 代码注释与运行截图", "done": false },
                    { "id": "sub-52", "title": "导出 PDF 并按学号姓名命名提交", "done": false }
                ],
                "resources": [
                    { "id": "res-51", "type": "folder", "label": "AI导论实验文件夹", "target": "D:\\XMU\\Courses\\2026_Fall\\AI_Intro" }
                ]
            }
        ],
        "papers": [
            {
                "id": "paper-1",
                "shortName": "Attention Is All You Need",
                "title": "Attention Is All You Need",
                "venue": "NeurIPS 2017",
                "status": "reading",
                "priority": "high",
                "projectId": "proj-vlm-edge",
                "url": "https://arxiv.org/abs/1706.03762",
                "localPdfPath": "D:\\Research\\Papers\\1706.03762.pdf",
                "tags": ["tag-paper-read"],
                "note": "精读 Multi-Head Attention 矩阵维度推导与位置编码部分。"
            },
            {
                "id": "paper-2",
                "shortName": "MobileVLM-V2",
                "title": "MobileVLM V2: Faster and Stronger Baseline for Vision Language Model",
                "venue": "arXiv 2024",
                "status": "unread",
                "priority": "high",
                "projectId": "proj-vlm-edge",
                "url": "https://arxiv.org/abs/2402.03766",
                "localPdfPath": "D:\\Research\\Papers\\MobileVLM_V2.pdf",
                "tags": ["tag-paper-read", "tag-experiment"],
                "note": "重点看它的轻量级 Projector 设计（LDPv2），非常适合借鉴到端侧鸿蒙部署。"
            },
            {
                "id": "paper-3",
                "shortName": "FlashAttention-2",
                "title": "FlashAttention-2: Faster Attention with Better Parallelism and Work Partitioning",
                "venue": "ICLR 2024",
                "status": "unread",
                "priority": "medium",
                "projectId": "proj-vlm-edge",
                "url": "https://arxiv.org/abs/2307.08691",
                "localPdfPath": "",
                "tags": ["tag-paper-read"],
                "note": "理解 IO-Aware 思想与显存带宽瓶颈。"
            }
        ],
        "ideas": [
            {
                "id": "idea-1",
                "title": "用开源鸿蒙 ArkTS 做一个交响乐团排练节拍器 + 声部考勤小工具",
                "content": "结合开源鸿蒙俱乐部和交响乐团两个场景：排练时一键点名、记录各声部迟到与曲目进度，还能作为俱乐部招新展示 Demo。",
                "areaId": "area-ohclub",
                "tags": ["tag-rehearsal", "tag-finance"],
                "createdAt": now,
                "convertedTaskId": Value::Null
            },
            {
                "id": "idea-2",
                "title": "端侧多模态推理动态 Token 合并策略",
                "content": "在视觉编码器输出层根据局部方差动态合并背景区域 Token，在几乎不掉精度的前提下减少 35% 的计算量。",
                "areaId": "area-research",
                "tags": ["tag-experiment"],
                "createdAt": now,
                "convertedTaskId": Value::Null
            }
        ],
        "playbooks": [
            {
                "id": "pb-reimburse",
                "title": "厦门大学社团/财务报销必带材料与避坑清单",
                "tagIds": ["tag-reimburse", "tag-finance"],
                "summary": "每次帮开源鸿蒙俱乐部或艺术团跑报销前，务必逐项核对，避免白跑一趟。",
                "checklist": [
                    "发票抬头必须为“厦门大学”，且填写正确纳税人识别号",
                    "单张或多张连号发票需附购买明细清单（如京东/淘宝订单截图 + 支付凭证）",
                    "超过一定金额需提前走经费预算审批表，并保留活动通知与现场照片/签到表",
                    "经办人、证明人、指导老师/负责人签字齐全（经办人与证明人不能为同一人）",
                    "发票粘贴整齐，不要遮挡二维码与金额栏"
                ],
                "updatedAt": now
            },
            {
                "id": "pb-stamp",
                "title": "翔安校区活动场地审批与盖章流程",
                "tagIds": ["tag-stamp"],
                "summary": "艺术团综合部日常借用教室、报告厅、排练厅及盖章标准流程。",
                "checklist": [
                    "提前 3-5 个工作日填写《学生活动场地借用申请表》一式两份",
                    "先找艺术团分团指导老师签字确认活动安全性与时间",
                    "携带申请表与活动策划案前往团委/学生活动中心审核盖章",
                    "盖章完成后拍照存档至本地行政文件夹，原件交场地物业/管理员登记"
                ],
                "updatedAt": now
            },
            {
                "id": "pb-rehearsal",
                "title": "翔安校区学生交响乐团排练与演出前检查清单",
                "tagIds": ["tag-rehearsal", "tag-concert"],
                "summary": "每次合排或专场演出前，作为指挥与活动统筹必须确认的事项。",
                "checklist": [
                    "提前 2 天确认排练厅空调、灯光、谱架数量（至少准备 35 个）与椅子摆放",
                    "提前确认打击乐器（定音鼓、大鼓、镲等）搬运与调音人员",
                    "检查各声部缺勤请假情况，确保关键声部（如首席、圆号、木管）不空缺",
                    "排练前 15 分钟统一由双簧管给标准音 A=442Hz 调音",
                    "排练结束后安排值日声部还原场地并关闭电源锁门"
                ],
                "updatedAt": now
            },
            {
                "id": "pb-paper-read",
                "title": "高效精读 AI 顶会论文三遍法",
                "tagIds": ["tag-paper-read"],
                "summary": "避免陷入数学细节读不完：先抓贡献与实验，再拆方法细节。",
                "checklist": [
                    "第一遍（10分钟）：只看 Title、Abstract、Introduction 最后一段、所有图表和 Conclusion",
                    "第二遍（30分钟）：精读 Method 架构图与核心公式，在 PDF 上标注输入输出维度",
                    "第三遍（复现导向）：查看实验设置、超参数、消融实验表格与开源代码仓库链接"
                ],
                "updatedAt": now
            }
        ],
        "prompts": [
            {
                "id": "prompt-paper-read",
                "title": "AI 论文结构化速读与批判性分析",
                "category": "科研与论文",
                "tagIds": ["tag-paper-read", "tag-review"],
                "content": "请你作为 AI 与计算机领域的资深审稿人，帮我结构化总结这篇论文：\n1. 核心痛点：它要解决什么具体问题？现有方法的局限是什么？\n2. 核心创新：用通俗的语言概括它的 2-3 个主要方法亮点（附模块输入输出流程）。\n3. 实验结论：在哪些数据集上提升了多少？消融实验证明了哪个模块最关键？\n4. 局限性与启发：这篇论文有哪些潜在弱点？对我做端侧轻量级模型有什么可借鉴的 Idea？\n\n论文内容/摘要如下：\n{{粘贴论文文本}}"
            },
            {
                "id": "prompt-code-review",
                "title": "课程作业 / 实验代码 Debug 与性能优化",
                "category": "编程与实验",
                "tagIds": ["tag-experiment"],
                "content": "我正在完成厦门大学信息学院的计算机/AI实验，下面是我写的代码与报错/性能瓶颈。请帮我：\n1. 定位根本原因并给出最小化修改方案；\n2. 检查是否存在边界条件或内存/时间复杂度问题；\n3. 用清晰简洁的中文解释修改原理。\n\n代码与报错：\n{{粘贴代码和报错}}"
            },
            {
                "id": "prompt-notice",
                "title": "社团 / 艺术团正式活动通知与报销说明撰写",
                "category": "学生工作",
                "tagIds": ["tag-reimburse", "tag-stamp", "tag-finance"],
                "content": "请帮我起草一份面向厦门大学同学/老师的正式通知，风格简洁得体、重点清晰（时间、地点、携带材料、截止时间分点列出）：\n- 组织名称：{{厦门大学开源鸿蒙技术俱乐部 / 艺术团翔安分团综合部}}\n- 事项主题：{{填写主题}}\n- 关键时间与地点：{{填写时间地点}}\n- 注意事项：{{填写要点}}"
            },
            {
                "id": "prompt-rehearsal-plan",
                "title": "交响乐团排练计划与声部分排安排生成",
                "category": "交响乐团",
                "tagIds": ["tag-rehearsal", "tag-concert"],
                "content": "作为厦门大学翔安校区学生交响乐团指挥，请帮我制定一份 2 小时的合排时间分配表：\n- 排练曲目与乐章：{{填写曲目}}\n- 重点攻克难点小节：{{填写小节范围}}\n- 要求包含：调音热身（10分钟）、分声部/难点细抠、中场休息（10分钟）、完整走合与总结反馈，语言干练清晰，方便直接发乐团群。"
            }
        ]
    })
}
