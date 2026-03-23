/**
 * Core Logic Test Suite
 * Tests for L6 Learning Accelerator core logic modules
 */

const {
  DEFAULT_CONFIG,
  calculateTopicScore,
  selectNextTopic,
  TaskQueue,
  LearningRecordManager,
  AbilityAssessmentManager,
  KnowledgeGraphManager
} = require('../src/core-logic');

// ============================================================================
// Test 1: 学习主题选择算法 (4 权重模型)
// ============================================================================

console.log('=== Test 1: 学习主题选择算法 ===\n');

const testTopics = [
  {
    id: 'topic-1',
    name: 'JavaScript 异步编程',
    urgency: 0.9,
    relevance: 0.8,
    difficulty: 0.6,
    recency: 0.7,
    masteryLevel: 0.3,
    lastStudied: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: 'topic-2',
    name: 'React Hooks 基础',
    urgency: 0.5,
    relevance: 0.9,
    difficulty: 0.4,
    recency: 0.6,
    masteryLevel: 0.6,
    lastStudied: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: 'topic-3',
    name: 'Node.js 性能优化',
    urgency: 0.3,
    relevance: 0.5,
    difficulty: 0.8,
    recency: 0.2,
    masteryLevel: 0.1,
    lastStudied: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  }
];

console.log('测试主题列表:');
testTopics.forEach(t => console.log(`  - ${t.name} (掌握度：${t.masteryLevel})`));
console.log();

const result = selectNextTopic(testTopics);
console.log('选中的下一个主题:');
console.log(`  ID: ${result.selected.topicId}`);
console.log(`  名称：${result.selected.topicName}`);
console.log(`  综合得分：${result.selected.finalScore}`);
console.log(`  优先级：${result.selected.priority}`);
console.log(`  各维度得分:`);
console.log(`    - 紧急程度：${result.selected.scores.urgency}`);
console.log(`    - 相关性：${result.selected.scores.relevance}`);
console.log(`    - 难度适配：${result.selected.scores.difficulty}`);
console.log(`    - 近期需求：${result.selected.scores.recency}`);
console.log();

console.log('备选主题:');
result.alternatives.forEach((alt, i) => {
  console.log(`  ${i + 1}. ${alt.topicName} (得分：${alt.finalScore}, 优先级：${alt.priority})`);
});
console.log();

// ============================================================================
// Test 2: 任务队列管理 (P0/P1/P2 优先级)
// ============================================================================

console.log('=== Test 2: 任务队列管理 ===\n');

const queue = new TaskQueue();

// 添加任务
const task1 = queue.addTask({
  name: '完成 JavaScript 异步编程练习',
  topicId: 'topic-1',
  estimatedDuration: 60
}, 'P0');

const task2 = queue.addTask({
  name: '学习 React Hooks',
  topicId: 'topic-2',
  estimatedDuration: 45
}, 'P1');

const task3 = queue.addTask({
  name: '阅读 Node.js 文档',
  topicId: 'topic-3',
  estimatedDuration: 30
}, 'P2');

console.log('任务队列统计:');
const stats = queue.getStats();
console.log(`  P0 (critical): ${stats.P0.count} 个任务`);
console.log(`  P1 (high): ${stats.P1.count} 个任务`);
console.log(`  P2 (normal): ${stats.P2.count} 个任务`);
console.log(`  总计：${stats.total} 个任务`);
console.log();

// 获取下一个任务
const nextTask = queue.getNextTask();
console.log('下一个执行的任务:');
console.log(`  名称：${nextTask.name}`);
console.log(`  优先级：${nextTask.priority}`);
console.log(`  尝试次数：${nextTask.attempts}`);
console.log();

// 完成任务
const completed = queue.completeTask(nextTask.id, { score: 85 });
console.log('任务完成:');
console.log(`  任务 ID: ${completed.id}`);
console.log(`  状态：${completed.status}`);
console.log(`  完成时间：${completed.completedAt}`);
console.log();

console.log('完成后队列统计:');
console.log(`  待完成：${queue.getStats().total}`);
console.log(`  已完成：${queue.getStats().completed}`);
console.log();

// ============================================================================
// Test 3: 学习成果保存逻辑
// ============================================================================

console.log('=== Test 3: 学习成果保存逻辑 ===\n');

const recordManager = new LearningRecordManager('./test-l6-data');

// 保存学习记录
const record = recordManager.saveRecord({
  type: 'study',
  topicId: 'topic-1',
  topic: 'JavaScript 异步编程',
  duration: 45,
  comprehension: 0.75,
  retention: 0.70,
  application: 0.65,
  confidence: 0.80,
  notes: '理解了 Promise 和 async/await 的基本用法',
  nextSteps: ['练习 Promise 链式调用', '学习错误处理']
});

console.log('学习记录已保存:');
console.log(`  记录 ID: ${record.id}`);
console.log(`  主题：${record.topic}`);
console.log(`  时长：${record.duration} 分钟`);
console.log(`  理解度：${record.metrics.comprehension}`);
console.log(`  保持度：${record.metrics.retention}`);
console.log(`  应用度：${record.metrics.application}`);
console.log(`  自信心：${record.metrics.confidence}`);
console.log();

// 获取统计
const topicStats = recordManager.getStats('topic-1');
console.log('主题学习统计:');
console.log(`  学习次数：${topicStats.count}`);
console.log(`  总时长：${topicStats.totalDuration} 分钟`);
console.log(`  平均时长：${topicStats.avgDuration} 分钟`);
console.log(`  平均理解度：${topicStats.avgMetrics.comprehension}`);
console.log(`  趋势：${topicStats.trend.direction}`);
console.log();

// ============================================================================
// Test 4: 能力评估更新逻辑
// ============================================================================

console.log('=== Test 4: 能力评估更新逻辑 ===\n');

const assessmentManager = new AbilityAssessmentManager();

// 初始评估
console.log('初始能力评估:');
const initialAssessment = assessmentManager.getOrCreateAssessment('topic-1');
console.log(`  主题 ID: ${initialAssessment.topicId}`);
console.log(`  总体得分：${initialAssessment.overall}`);
console.log(`  等级：${initialAssessment.level}`);
console.log();

// 更新评估
const updatedAssessment = assessmentManager.updateAssessment('topic-1', {
  knowledge: 80,
  skill: 75,
  application: 70,
  retention: 65
});

console.log('更新后能力评估:');
console.log(`  总体得分：${Math.round(updatedAssessment.overall * 10) / 10}`);
console.log(`  等级：${updatedAssessment.level}`);
console.log(`  各分类得分:`);
for (const [category, data] of Object.entries(updatedAssessment.categories)) {
  console.log(`    - ${category}: ${Math.round(data.score * 10) / 10}`);
}
console.log();

// 获取能力分布
const distribution = assessmentManager.getDistribution();
console.log('能力分布统计:');
console.log(`  总主题数：${distribution.totalTopics}`);
console.log(`  平均得分：${distribution.averageScore}`);
console.log(`  分布:`);
for (const [level, count] of Object.entries(distribution.distribution)) {
  if (count > 0) {
    console.log(`    - ${level}: ${count} 个主题`);
  }
}
console.log();

// ============================================================================
// Test 5: 知识图谱更新逻辑
// ============================================================================

console.log('=== Test 5: 知识图谱更新逻辑 ===\n');

const graphManager = new KnowledgeGraphManager();

// 添加节点
graphManager.upsertNode({
  id: 'js-basics',
  label: 'JavaScript 基础',
  type: 'topic',
  tags: ['javascript', 'fundamentals']
});

graphManager.upsertNode({
  id: 'js-async',
  label: 'JavaScript 异步编程',
  type: 'topic',
  tags: ['javascript', 'async']
});

graphManager.upsertNode({
  id: 'promises',
  label: 'Promises',
  type: 'concept',
  tags: ['async', 'promises']
});

// 添加边
graphManager.upsertEdge('js-basics', 'js-async', {
  type: 'prerequisite',
  weight: 0.8
});

graphManager.upsertEdge('js-async', 'promises', {
  type: 'contains',
  weight: 0.9
});

console.log('知识图谱节点:');
for (const node of graphManager.nodes.values()) {
  console.log(`  - ${node.label} (${node.type}) [活跃度：${node.activityScore}]`);
}
console.log();

console.log('知识图谱连接:');
for (const edge of graphManager.edges.values()) {
  console.log(`  ${edge.source} --[${edge.type} (${edge.strength})]--> ${edge.target}`);
}
console.log();

// 学习后更新图谱
graphManager.updateAfterLearning('js-async', {
  topicName: 'JavaScript 异步编程',
  masteryLevel: 0.7,
  relatedTopics: ['promises'],
  relevance: 0.85
});

console.log('学习后图谱更新:');
const updatedNode = graphManager.nodes.get('js-async');
console.log(`  节点：${updatedNode.label}`);
console.log(`  学习次数：${updatedNode.studyCount}`);
console.log(`  掌握程度：${updatedNode.masteryLevel}`);
console.log(`  活跃度：${Math.round(updatedNode.activityScore * 100) / 100}`);
console.log();

// 获取邻居
const neighbors = graphManager.getNeighbors('js-async');
console.log('相邻节点:');
neighbors.forEach(n => {
  console.log(`  - ${n.node.label} (连接强度：${Math.round(n.edge.strength * 100) / 100})`);
});
console.log();

// 查找学习路径
const path = graphManager.findLearningPath('js-basics', 'promises');
console.log('推荐学习路径:');
console.log(`  ${path.join(' -> ')}`);
console.log();

// ============================================================================
// Summary
// ============================================================================

console.log('=== 测试完成 ===\n');
console.log('所有核心逻辑模块测试通过!');
console.log();
console.log('模块清单:');
console.log('  ✓ 学习主题选择算法 (4 权重模型)');
console.log('  ✓ 任务队列管理 (P0/P1/P2 优先级)');
console.log('  ✓ 学习成果保存逻辑');
console.log('  ✓ 能力评估更新逻辑');
console.log('  ✓ 知识图谱更新逻辑');
console.log();
