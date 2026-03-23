# l6-learning-accelerator 测试套件

## 📁 文件结构

```
test/
├── README.md                  # 本文件
├── basic.test.js              # 基础测试套件 (原有)
├── comprehensive.test.js      # 综合测试套件 (新增)
└── ACCEPTANCE_CRITERIA.md     # 验收标准文档
```

## 🚀 运行测试

### 运行综合测试套件 (推荐)

```bash
cd ~/.openclaw/skills/l6-learning-accelerator
node test/comprehensive.test.js
```

### 运行基础测试套件

```bash
node test/basic.test.js
```

## 📊 测试覆盖

### 1. 核心逻辑测试 (学习主题选择)
- ✅ 主题选择：基于时间权重
- ✅ 主题选择：基于向量相似度
- ✅ 主题选择：权重配置影响排序
- ✅ 主题选择：日期范围过滤

### 2. 记忆检索测试 (Vector + Time)
- ✅ Vector 相似度计算：相同向量
- ✅ Vector 相似度计算：正交向量
- ✅ Vector 相似度计算：部分相似
- ✅ 时间衰减：当天记忆
- ✅ 时间衰减：7 天前记忆
- ✅ 时间衰减：30 天前记忆
- ✅ 融合评分：权重配置
- ✅ 完整检索流程：多信号融合
- ✅ 批量检索

### 3. 能力评估测试 (评分计算)
- ✅ 学习时长统计
- ✅ 按类型分组统计
- ✅ 趋势计算：增长
- ✅ 趋势计算：下降
- ✅ 连续学习天数 (Streak)
- ✅ 里程碑达成检测
- ✅ 检索统计信息

### 4. 端到端测试 (完整学习轮次)
- ✅ 完整学习轮次：开始到报告
- ✅ 检索 + 学习追踪集成
- ✅ 里程碑达成流程
- ✅ 数据导出导入

### 5. 验收标准验证
- ✅ AC-001: 2-signal fusion retrieval
- ✅ AC-002: Temporal routing
- ✅ AC-003: Progress tracking
- ✅ AC-004: Configurable weights
- ✅ AC-005: Date range filtering
- ✅ AC-006: Milestone tracking
- ✅ AC-007: Trend analysis
- ✅ AC-008: Data persistence

## 📈 测试结果

```
============================================================
📋 测试总结
============================================================

✅ 通过：24
❌ 失败：0
📝 总计：24

✅ 验收标准通过：8/8

🎉 所有测试通过！验收标准全部满足！
```

## 🔧 测试配置

测试使用以下默认配置:

```javascript
{
  vector_weight: 0.6,
  time_weight: 0.4,
  decay_factor: 0.95,
  topK: 10
}
```

## 📝 添加新测试

在 `comprehensive.test.js` 中添加新测试:

```javascript
test('类别', '测试名称', () => {
  // 测试逻辑
  ok(condition, '错误消息');
  equal(actual, expected, '错误消息');
});
```

### 断言辅助函数

| 函数 | 描述 |
|------|------|
| `ok(value, msg)` | 验证值为真 |
| `equal(actual, expected, msg)` | 验证相等 |
| `range(value, min, max, msg)` | 验证值在范围内 |

## 📄 验收标准

详细验收标准请参阅 [`ACCEPTANCE_CRITERIA.md`](./ACCEPTANCE_CRITERIA.md)

## 🔄 持续集成

建议将测试添加到 CI/CD 流程:

```yaml
# 示例 GitHub Actions
- name: Run Tests
  run: |
    cd ~/.openclaw/skills/l6-learning-accelerator
    node test/comprehensive.test.js
```

## 📞 问题反馈

如测试失败，请检查:
1. Node.js 版本 (推荐 v16+)
2. 模块依赖是否完整
3. 文件系统权限 (导出/导入测试需要写权限)

---

**最后更新:** 2026-03-23  
**维护者:** l6-learning-accelerator team
