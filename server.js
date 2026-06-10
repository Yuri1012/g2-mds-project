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

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`\n🚀 G2-MDS 药物警戒后端已成功在 MacBook Air 本地点火启动！`);
    console.log(`📡 正在监听端口: http://localhost:${PORT}`);
});