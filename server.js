// ====================================================================
// G2-MDS 药物警戒系统 - 核心业务后端 (Node.js + Express)
// 阶段 1：构建最基础的用户与多租户隔离骨架
// ====================================================================

const express = require('express'); 
const app = express();

app.use(express.json());

// 模拟临时“用户数据库”
const mockUsers = [
    { email: "alice@pfizer.com", name: "Alice (录入员)", sponsor_id: "SPONSOR_A", role: "DATA_ENTRY" },
    { email: "bob@pfizer.com", name: "Bob (PV专家)", sponsor_id: "SPONSOR_A", role: "PV_EXPERT" },
    { email: "charlie@bayer.com", name: "Charlie (PV专家)", sponsor_id: "SPONSOR_B", role: "PV_EXPERT" }
];

// 获取当前登录用户“同家药企”的同事列表     
app.get('/api/users', (req, res) => {
    const userEmail = req.headers['x-user-email'];
    const sponsorId = req.headers['x-sponsor-id'];

    const currentUser = mockUsers.find(u => u.email === userEmail && u.sponsor_id === sponsorId);

    if (!currentUser) {
        return res.status(401).json({ error: "🔒 认证失败：无效的用户或药企机构不匹配。" });
    }

    // 多租户隔离核心
    const myColleagues = mockUsers.filter(u => u.sponsor_id === currentUser.sponsor_id);

    res.json({
        message: `验证成功！当前登录：${currentUser.name}`,
        colleagues: myColleagues
    });
});

// 模拟 ICSR 案例数据库（预存一个案例，用来当做被查出来的“重物”）
let mockCases = [
    {
        case_id: "MDS-2026001",
        sponsor_id: "SPONSOR_A",
        patient_initials: "ZS",
        patient_gender: "M",
        suspect_drug: "阿托伐他汀",
        adverse_event: "横纹肌溶解",
        reporter_type: "Doctor",
        status: "DRAFT"
    }
];

// ==========================================
// SOP 步骤 1：Case Duplicate Detection (查重接口)
// ==========================================
app.post('/api/cases/duplicate-check', (req, res) => {
    const sponsorId = req.headers['x-sponsor-id'];
    const { patient_initials, patient_gender, suspect_drug } = req.body;

    // 🔒 租户隔离：只能在自己公司的历史案例里查重
    const companyCases = mockCases.filter(c => c.sponsor_id === sponsorId);

    // 🔍 模糊查重规则：如果缩写、性别、药物都撞车了，判定为严重重复风险
    const duplicate = companyCases.find(c => 
        c.patient_initials === patient_initials &&
        c.patient_gender === patient_gender &&
        c.suspect_drug === suspect_drug
    );

    if (duplicate) {
        return res.status(409).json({
            is_duplicate: true,
            error: `🚨 查重警报：系统已存在极度相似案例 [${duplicate.case_id}]！`,
            suggestion: "请执行 Follow-up 追溯程序，不要重复创建新 Case。"
        });
    }

    // 查重通过，发放一个临时的“通行令牌”（可以用简单随机数模拟）
    const token = `TOKEN-${Date.now()}`;
    res.json({
        is_duplicate: false,
        message: "✅ 查重通过！未发现重复案例，允许进入创建页面。",
        registration_token: token
    });
});

// ==========================================
// SOP 步骤 2：Case Registration (严格校验四大要素)
// ==========================================
app.post('/api/cases/register', (req, res) => {
    const userEmail = req.headers['x-user-email'];
    const sponsorId = req.headers['x-sponsor-id'];
    
    // 从请求体拿数据
    const { 
        registration_token, // 查重通过的令牌
        patient_initials, patient_gender, // 1. 患者要素
        reporter_type, reporter_name,     // 2. 报告者要素
        suspect_drug,                     // 3. 药物要素
        adverse_event                     // 4. 不良反应要素
    } = req.body;

    // 基础认证
    const currentUser = mockUsers.find(u => u.email === userEmail && u.sponsor_id === sponsorId);
    if (!currentUser || currentUser.role !== 'DATA_ENTRY') {
        return res.status(403).json({ error: "❌ 鉴权失败或无录入权限。" });
    }

    // 🛑 严格校验：必须先经历过查重阶段
    if (!registration_token) {
        return res.status(400).json({ error: "🚫 合规拒绝：必须先调用查重接口，才能进行案例登记！" });
    }

    // 🛑 严格校验：ICH E2B 要求的四大核心要素必填检查
    if (!patient_initials || !patient_gender || !reporter_type || !suspect_drug || !adverse_event) {
        return res.status(400).json({ 
            error: "🚫 合规拒绝：未满足 ICSR 最小创建要素！请确保【患者、报告者、嫌疑药物、不良反应】四项齐全。" 
        });
    }

    // 校验通过，正式登记
    const newCase = {
        case_id: `MDS-${Date.now()}`,
        sponsor_id: sponsorId,
        patient_initials,
        patient_gender,
        reporter_type,
        reporter_name,
        suspect_drug,
        adverse_event,
        status: 'DRAFT',
        created_by: currentUser.name
    };

    mockCases.push(newCase);
    res.status(201).json({ message: "🎉 满足合规要素，Case 成功登记上线！", case: newCase });
});


const PORT = 3000;
app.listen(PORT, () => {
    console.log(`\n🚀 G2-MDS 药物警戒后端已成功在 MacBook Air 本地点火启动！`);
    console.log(`📡 正在监听端口: http://localhost:${PORT}`);
});