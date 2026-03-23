/**
 * Comprehensive Test Suite for l6-learning-accelerator
 * 
 * Coverage:
 * 1. 核心逻辑测试 (学习主题选择)
 * 2. 记忆检索测试 (Vector + Time)
 * 3. 能力评估测试 (评分计算)
 * 4. 端到端测试 (完整学习轮次)
 * 5. 验收标准验证
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Import modules
const l6 = require('../index');
const retrieval = require('../src/retrieval');
const temporal = require('../src/temporal');
const progress = require('../src/progress');

// Test state
let passed = 0;
let failed = 0;
const failures = [];

/**
 * Run a test with description
 */
function test(category, name, fn) {
  try {
    fn();
    console.log(`✓ [${category}] ${name}`);
    passed++;
  } catch (error) {
    console.log(`✗ [${category}] ${name}`);
    console.log(`  Error: ${error.message}`);
    failures.push({ category, name, error: error.message });
    failed++;
  }
}

/**
 * Assert helpers
 */
function equal(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected}, got ${actual}`);
  }
}

function ok(value, message) {
  if (!value) {
    throw new Error(message || 'Expected truthy value');
  }
}

function range(value, min, max, message) {
  if (value < min || value > max) {
    throw new Error(message || `Expected ${value} to be between ${min} and ${max}`);
  }
}

// ============================================
// 1. 核心逻辑测试 (学习主题选择)
// ============================================
console.log('\n' + '='.repeat(60));
console.log('📚 1. 核心逻辑测试 (学习主题选择)');
console.log('='.repeat(60) + '\n');

progress.clear_sessions();

test('核心逻辑', '主题选择：基于时间权重', () => {
  // 模拟不同时间的学习项目
  const now = new Date();
  const items = [
    { id: 1, topic: 'JavaScript', vector: [0.9, 0.1, 0], date: now.toISOString(), priority: 'high' },
    { id: 2, topic: 'Python', vector: [0.8, 0.2, 0], date: new Date(now - 30 * 86400000).toISOString(), priority: 'medium' },
    { id: 3, topic: 'Rust', vector: [0.7, 0.3, 0], date: new Date(now - 7 * 86400000).toISOString(), priority: 'high' }
  ];
  
  const queryVector = [0.85, 0.15, 0];
  const results = retrieval.retrieve('learning topics', {
    queryVector,
    items,
    weights: { vector: 0.5, time: 0.5 },
    topK: 3
  });
  
  ok(results.length > 0, 'Should return results');
  // JavaScript (recent + high similarity) should rank high
  ok(results[0].topic === 'JavaScript' || results[0].topic === 'Rust', 
     'Recent topics should rank higher');
});

test('核心逻辑', '主题选择：基于向量相似度', () => {
  const queryVector = [1, 0, 0];
  const items = [
    { id: 1, topic: 'Advanced JS', vector: [0.95, 0.05, 0], date: new Date().toISOString() },
    { id: 2, topic: 'Python Basics', vector: [0.3, 0.7, 0], date: new Date().toISOString() },
    { id: 3, topic: 'JS Functions', vector: [0.9, 0.1, 0], date: new Date().toISOString() }
  ];
  
  const results = retrieval.retrieve('JavaScript advanced concepts', {
    queryVector,
    items,
    weights: { vector: 0.8, time: 0.2 },
    topK: 3
  });
  
  equal(results[0].topic, 'Advanced JS', 'Highest similarity should rank first');
  ok(results[0].scores.vector > 0.9, 'Vector score should be high');
});

test('核心逻辑', '主题选择：权重配置影响排序', () => {
  const now = new Date();
  // Create items where vector and time signals conflict
  const oldHighVector = {
    id: 1,
    topic: 'Old high vector',
    vector: [1.0, 0, 0],  // Perfect vector match
    date: new Date(now - 90 * 86400000).toISOString() // 90 days ago - very old
  };
  const recentLowVector = {
    id: 2,
    topic: 'Recent low vector',
    vector: [0.3, 0.7, 0],  // Low vector match
    date: now.toISOString()  // Today - freshest
  };
  
  // Calculate temporal scores to understand the decay
  const temporalOld = retrieval.calculateTemporalScore(new Date(oldHighVector.date), now, 0.95);
  const temporalRecent = retrieval.calculateTemporalScore(new Date(recentLowVector.date), now, 0.95);
  
  // With vector-heavy weights, old high-vector item should win
  const resultsVectorHeavy = retrieval.retrieve('test', {
    queryVector: [1, 0, 0],
    items: [oldHighVector, recentLowVector],
    weights: { vector: 0.9, time: 0.1 },
    topK: 2
  });
  
  // With time-heavy weights, recent item should win
  const resultsTimeHeavy = retrieval.retrieve('test', {
    queryVector: [1, 0, 0],
    items: [oldHighVector, recentLowVector],
    weights: { vector: 0.1, time: 0.9 },
    topK: 2
  });
  
  // Vector-heavy should prefer high vector similarity
  ok(resultsVectorHeavy[0].id === 1, 
     'Vector-heavy should prefer old high-vector (id=1), got: ' + resultsVectorHeavy[0].id + 
     ' (temporalOld=' + temporalOld.toFixed(3) + ', temporalRecent=' + temporalRecent.toFixed(3) + ')');
  // Time-heavy should prefer recent
  ok(resultsTimeHeavy[0].id === 2, 
     'Time-heavy should prefer recent (id=2), got: ' + resultsTimeHeavy[0].id);
});

test('核心逻辑', '主题选择：日期范围过滤', () => {
  const now = new Date();
  const lastWeek = new Date(now - 7 * 86400000);
  const lastMonth = new Date(now - 30 * 86400000);
  
  const items = [
    { id: 1, topic: 'Today', vector: [1, 0, 0], date: now.toISOString() },
    { id: 2, topic: 'Last Week', vector: [1, 0, 0], date: lastWeek.toISOString() },
    { id: 3, topic: 'Last Month', vector: [1, 0, 0], date: lastMonth.toISOString() }
  ];
  
  const results = retrieval.retrieve('test', {
    queryVector: [1, 0, 0],
    items,
    dateRange: { start: lastWeek, end: now },
    topK: 10
  });
  
  equal(results.length, 2, 'Should filter to date range');
  const topics = results.map(r => r.topic);
  ok(topics.includes('Today'), 'Should include today');
  ok(topics.includes('Last Week'), 'Should include last week');
  ok(!topics.includes('Last Month'), 'Should exclude last month');
});

// ============================================
// 2. 记忆检索测试 (Vector + Time)
// ============================================
console.log('\n' + '='.repeat(60));
console.log('🔍 2. 记忆检索测试 (Vector + Time)');
console.log('='.repeat(60) + '\n');

test('记忆检索', 'Vector 相似度计算：相同向量', () => {
  const vec1 = [1, 0, 0, 0];
  const vec2 = [1, 0, 0, 0];
  const similarity = retrieval.cosineSimilarity(vec1, vec2);
  equal(similarity, 1, 'Identical vectors should have similarity 1');
});

test('记忆检索', 'Vector 相似度计算：正交向量', () => {
  const vec1 = [1, 0, 0, 0];
  const vec2 = [0, 1, 0, 0];
  const similarity = retrieval.cosineSimilarity(vec1, vec2);
  equal(similarity, 0, 'Orthogonal vectors should have similarity 0');
});

test('记忆检索', 'Vector 相似度计算：部分相似', () => {
  const vec1 = [1, 0, 0];
  const vec2 = [0.5, 0.5, 0];
  const similarity = retrieval.cosineSimilarity(vec1, vec2);
  range(similarity, 0.5, 0.8, 'Partial similarity should be in reasonable range');
});

test('记忆检索', '时间衰减：当天记忆', () => {
  const now = new Date();
  const score = retrieval.calculateTemporalScore(now, now, 0.95);
  equal(score, 1, 'Same day should have score 1');
});

test('记忆检索', '时间衰减：7 天前记忆', () => {
  const now = new Date();
  const weekAgo = new Date(now - 7 * 86400000);
  const score = retrieval.calculateTemporalScore(weekAgo, now, 0.95);
  range(score, 0.6, 0.8, '7 days ago should have decayed score');
});

test('记忆检索', '时间衰减：30 天前记忆', () => {
  const now = new Date();
  const monthAgo = new Date(now - 30 * 86400000);
  const score = retrieval.calculateTemporalScore(monthAgo, now, 0.95);
  range(score, 0.1, 0.3, '30 days ago should have low score');
});

test('记忆检索', '融合评分：权重配置', () => {
  const vectorScore = 0.8;
  const temporalScore = 0.6;
  
  const fused1 = retrieval.fuseScores(vectorScore, temporalScore, { vector: 0.6, time: 0.4 });
  const fused2 = retrieval.fuseScores(vectorScore, temporalScore, { vector: 0.4, time: 0.6 });
  
  equal(fused1, 0.72, '60/40 weights should give 0.72');
  equal(fused2, 0.68, '40/60 weights should give 0.68');
});

test('记忆检索', '完整检索流程：多信号融合', () => {
  const now = new Date();
  const items = [
    {
      id: 1,
      content: 'Recent highly relevant memory',
      vector: [0.95, 0.05, 0],
      date: now.toISOString()
    },
    {
      id: 2,
      content: 'Old highly relevant memory',
      vector: [0.9, 0.1, 0],
      date: new Date(now - 45 * 86400000).toISOString()
    },
    {
      id: 3,
      content: 'Recent less relevant memory',
      vector: [0.5, 0.5, 0],
      date: now.toISOString()
    },
    {
      id: 4,
      content: 'Old less relevant memory',
      vector: [0.4, 0.6, 0],
      date: new Date(now - 60 * 86400000).toISOString()
    }
  ];
  
  const results = retrieval.retrieve('query', {
    queryVector: [0.9, 0.1, 0],
    items,
    weights: { vector: 0.6, time: 0.4 },
    topK: 4
  });
  
  equal(results.length, 4, 'Should return all items');
  ok(results[0].id === 1, 'Recent + relevant should rank first');
  ok(results[results.length - 1].id === 4, 'Old + less relevant should rank last');
  
  // Verify score structure
  ok(results[0].scores.vector !== undefined, 'Should have vector score');
  ok(results[0].scores.temporal !== undefined, 'Should have temporal score');
  ok(results[0].scores.fused !== undefined, 'Should have fused score');
});

test('记忆检索', '批量检索', () => {
  const items = [
    { id: 1, vector: [1, 0, 0], date: new Date().toISOString() },
    { id: 2, vector: [0.8, 0.2, 0], date: new Date().toISOString() }
  ];
  
  const queries = [
    { queryVector: [1, 0, 0] },
    { queryVector: [0, 1, 0] }
  ];
  
  const results = retrieval.batchRetrieve(queries, { items, topK: 2 });
  
  equal(results.length, 2, 'Should return results for each query');
  equal(results[0].length, 2, 'Each query should return results');
});

// ============================================
// 3. 能力评估测试 (评分计算)
// ============================================
console.log('\n' + '='.repeat(60));
console.log('📊 3. 能力评估测试 (评分计算)');
console.log('='.repeat(60) + '\n');

progress.clear_sessions();

test('能力评估', '学习时长统计', () => {
  progress.track_progress('study', { topic: 'Math', duration: 60 });
  progress.track_progress('study', { topic: 'Math', duration: 45 });
  progress.track_progress('practice', { topic: 'Math', duration: 30 });
  
  const report = progress.get_report('all');
  
  equal(report.summary.totalSessions, 3, 'Should count all sessions');
  equal(report.summary.totalTimeMinutes, 135, 'Should sum durations');
  ok(report.summary.avgSessionTime > 0, 'Should calculate average');
});

test('能力评估', '按类型分组统计', () => {
  const report = progress.get_report('all');
  const byType = report.byType;
  
  ok(byType.study !== undefined, 'Should have study type');
  ok(byType.practice !== undefined, 'Should have practice type');
  equal(byType.study.count, 2, 'Should count study sessions');
  equal(byType.practice.count, 1, 'Should count practice sessions');
});

test('能力评估', '趋势计算：增长', () => {
  progress.clear_sessions();
  
  // First half: lower duration
  for (let i = 0; i < 5; i++) {
    progress.track_progress('study', { duration: 20 });
  }
  // Second half: higher duration
  for (let i = 0; i < 5; i++) {
    progress.track_progress('study', { duration: 60 });
  }
  
  const report = progress.get_report('all');
  
  equal(report.trends.direction, 'increasing', 'Should detect increasing trend');
  ok(report.trends.percentChange > 10, 'Should have positive change');
});

test('能力评估', '趋势计算：下降', () => {
  progress.clear_sessions();
  
  // First half: higher duration
  for (let i = 0; i < 5; i++) {
    progress.track_progress('study', { duration: 60 });
  }
  // Second half: lower duration
  for (let i = 0; i < 5; i++) {
    progress.track_progress('study', { duration: 20 });
  }
  
  const report = progress.get_report('all');
  
  equal(report.trends.direction, 'decreasing', 'Should detect decreasing trend');
  ok(report.trends.percentChange < -10, 'Should have negative change');
});

test('能力评估', '连续学习天数 (Streak)', () => {
  progress.clear_sessions();
  
  const streak = progress.calculateStreak();
  equal(streak, 0, 'Fresh start should have 0 streak');
  
  // Add today's session
  progress.track_progress('study', { duration: 30 });
  const newStreak = progress.calculateStreak();
  ok(newStreak >= 1, 'Should have at least 1 day streak after session');
});

test('能力评估', '里程碑达成检测', () => {
  progress.clear_sessions();
  
  const milestone = progress.set_milestone('Dedicated Learner', {
    totalSessions: 3,
    totalMinutes: 60
  });
  
  // Add sessions
  progress.track_progress('study', { duration: 30 });
  progress.track_progress('study', { duration: 30 });
  progress.track_progress('study', { duration: 30 });
  
  const achieved = progress.checkMilestone(milestone);
  ok(achieved, 'Milestone should be achieved after 3 sessions');
});

test('能力评估', '检索统计信息', () => {
  const results = [
    { scores: { vector: 0.9, temporal: 0.8, fused: 0.86 } },
    { scores: { vector: 0.7, temporal: 0.6, fused: 0.66 } },
    { scores: { vector: 0.5, temporal: 0.4, fused: 0.46 } }
  ];
  
  const stats = retrieval.getRetrievalStats(results);
  
  equal(stats.count, 3, 'Should count results');
  equal(stats.avgVectorScore, 0.7, 'Should calculate avg vector');
  equal(stats.avgTemporalScore, 0.6, 'Should calculate avg temporal');
  equal(stats.avgFusedScore, 0.66, 'Should calculate avg fused');
});

// ============================================
// 4. 端到端测试 (完整学习轮次)
// ============================================
console.log('\n' + '='.repeat(60));
console.log('🔄 4. 端到端测试 (完整学习轮次)');
console.log('='.repeat(60) + '\n');

progress.clear_sessions();

test('端到端', '完整学习轮次：开始到报告', () => {
  // Step 1: 检测时间意图
  const temporalDetection = temporal.detect_temporal('What did I learn this week?');
  ok(temporalDetection.hasTemporal, 'Should detect temporal intent');
  
  // Step 2: 获取日期范围
  const dateRange = temporal.get_date_range('this week');
  ok(dateRange !== null, 'Should get date range');
  ok(dateRange.start <= new Date(), 'Start should be in past');
  ok(dateRange.end >= new Date(), 'End should be current or future');
  
  // Step 3: 模拟学习会话
  const session1 = progress.track_progress('study', {
    topic: 'JavaScript Closures',
    duration: 45,
    difficulty: 'medium'
  });
  
  const session2 = progress.track_progress('practice', {
    topic: 'JavaScript Promises',
    duration: 60,
    difficulty: 'hard'
  });
  
  ok(session1.id, 'Should create session with ID');
  ok(session2.id, 'Should create session with ID');
  
  // Step 4: 生成报告
  const report = progress.get_report('weekly');
  
  ok(report.summary.totalSessions >= 2, 'Report should include sessions');
  ok(report.summary.totalTimeMinutes >= 105, 'Report should sum time');
  ok(report.byType.study !== undefined, 'Report should group by type');
  
  // Step 5: 验证数据完整性
  ok(report.generatedAt, 'Report should have timestamp');
  ok(report.dateRange.start, 'Report should have date range');
  ok(report.dateRange.end, 'Report should have date range');
});

test('端到端', '检索 + 学习追踪集成', () => {
  // Setup: 创建学习记忆库
  const now = new Date();
  const memoryItems = [
    { id: 1, topic: 'React Hooks', vector: [0.9, 0.1, 0], date: now.toISOString() },
    { id: 2, topic: 'Vue Composition', vector: [0.85, 0.15, 0], date: new Date(now - 3 * 86400000).toISOString() },
    { id: 3, topic: 'Angular Basics', vector: [0.6, 0.4, 0], date: new Date(now - 14 * 86400000).toISOString() }
  ];
  
  // Step 1: 检索相关主题
  const queryVector = [0.88, 0.12, 0];
  const retrieved = retrieval.retrieve('Frontend frameworks', {
    queryVector,
    items: memoryItems,
    weights: { vector: 0.7, time: 0.3 },
    topK: 2
  });
  
  equal(retrieved.length, 2, 'Should retrieve top 2');
  ok(retrieved[0].topic === 'React Hooks' || retrieved[0].topic === 'Vue Composition',
     'Should retrieve relevant topics');
  
  // Step 2: 基于检索结果进行学习
  const learnedTopic = retrieved[0].topic;
  progress.track_progress('study', {
    topic: learnedTopic,
    duration: 50,
    retrievedFrom: 'memory'
  });
  
  // Step 3: 验证学习记录
  const sessions = progress.get_all_sessions();
  const lastSession = sessions[sessions.length - 1];
  ok(lastSession.topic === learnedTopic, 'Should track learned topic');
  ok(lastSession.retrievedFrom === 'memory', 'Should track retrieval source');
});

test('端到端', '里程碑达成流程', () => {
  progress.clear_sessions();
  
  // Setup milestone
  const milestone = progress.set_milestone('Week Warrior', {
    totalSessions: 7,
    totalMinutes: 300,
    streak: 5
  });
  
  // Simulate a week of learning
  for (let i = 0; i < 7; i++) {
    progress.track_progress('study', {
      topic: `Day ${i + 1}`,
      duration: 50
    });
  }
  
  // Check milestone
  const achieved = progress.checkMilestone(milestone);
  ok(achieved, 'Milestone should be achieved');
  ok(milestone.achieved === true, 'Milestone flag should be set');
  ok(milestone.achievedAt !== null, 'Achievement time should be recorded');
  
  // Verify in report
  const report = progress.get_report('all');
  ok(report.milestones.length >= 0, 'Report should include milestones');
});

test('端到端', '数据导出导入', () => {
  progress.clear_sessions();
  
  // Create some data
  progress.track_progress('study', { topic: 'Test Topic', duration: 40 });
  progress.set_milestone('Test Milestone', { totalSessions: 1 });
  
  const testFile = path.join(__dirname, 'e2e_export_test.json');
  
  // Export
  const exportSuccess = progress.export_to_file(testFile);
  ok(exportSuccess, 'Export should succeed');
  ok(fs.existsSync(testFile), 'File should exist');
  
  // Verify file content
  const fileContent = JSON.parse(fs.readFileSync(testFile, 'utf8'));
  ok(fileContent.sessions.length > 0, 'Exported data should have sessions');
  ok(fileContent.milestones.length > 0, 'Exported data should have milestones');
  
  // Clear and import
  progress.clear_sessions();
  equal(progress.get_all_sessions().length, 0, 'Sessions should be cleared');
  
  const importSuccess = progress.import_from_file(testFile);
  ok(importSuccess, 'Import should succeed');
  equal(progress.get_all_sessions().length, 1, 'Sessions should be restored');
  
  // Cleanup
  fs.unlinkSync(testFile);
});

// ============================================
// 5. 验收标准文档验证
// ============================================
console.log('\n' + '='.repeat(60));
console.log('✅ 5. 验收标准文档验证');
console.log('='.repeat(60) + '\n');

const acceptanceCriteria = {
  'AC-001': {
    name: '2-signal fusion retrieval',
    description: '系统必须支持 Vector + Time 双信号融合检索',
    verify: () => {
      const items = [{ id: 1, vector: [1, 0, 0], date: new Date().toISOString() }];
      const results = retrieval.retrieve('test', {
        queryVector: [1, 0, 0],
        items,
        weights: { vector: 0.6, time: 0.4 }
      });
      ok(results[0].scores.vector !== undefined, 'Must have vector score');
      ok(results[0].scores.temporal !== undefined, 'Must have temporal score');
      ok(results[0].scores.fused !== undefined, 'Must have fused score');
    }
  },
  'AC-002': {
    name: 'Temporal routing',
    description: '系统必须能识别时间意图并提取日期范围',
    verify: () => {
      const detection = temporal.detect_temporal('last week');
      ok(detection.hasTemporal, 'Must detect temporal intent');
      
      const range = temporal.get_date_range('last week');
      ok(range !== null, 'Must extract date range');
      ok(range.start instanceof Date, 'Start must be Date');
      ok(range.end instanceof Date, 'End must be Date');
    }
  },
  'AC-003': {
    name: 'Progress tracking',
    description: '系统必须追踪学习会话并生成报告',
    verify: () => {
      const session = progress.track_progress('study', { duration: 30 });
      ok(session.id, 'Must create session with ID');
      ok(session.timestamp, 'Must record timestamp');
      
      const report = progress.get_report('weekly');
      ok(report.summary.totalSessions !== undefined, 'Must include session count');
      ok(report.summary.totalTimeMinutes !== undefined, 'Must include time total');
    }
  },
  'AC-004': {
    name: 'Configurable weights',
    description: '用户必须能配置 Vector/Time 权重',
    verify: () => {
      const now = new Date();
      const items = [
        { id: 1, vector: [1, 0, 0], date: new Date(now - 90 * 86400000).toISOString() },
        { id: 2, vector: [0.3, 0.7, 0], date: now.toISOString() }
      ];
      
      const resultVectorHeavy = retrieval.retrieve('test', {
        queryVector: [1, 0, 0],
        items,
        weights: { vector: 0.9, time: 0.1 }
      });
      
      const resultTimeHeavy = retrieval.retrieve('test', {
        queryVector: [1, 0, 0],
        items,
        weights: { vector: 0.1, time: 0.9 }
      });
      
      // Vector-heavy should rank item 1 first (high vector similarity)
      ok(resultVectorHeavy[0].id === 1, 
         'Vector-heavy should prefer high-vector item, got: ' + resultVectorHeavy[0].id);
      // Time-heavy should rank item 2 first (most recent)
      ok(resultTimeHeavy[0].id === 2, 
         'Time-heavy should prefer recent item, got: ' + resultTimeHeavy[0].id);
    }
  },
  'AC-005': {
    name: 'Date range filtering',
    description: '系统必须支持按日期范围过滤检索结果',
    verify: () => {
      const now = new Date();
      const items = [
        { id: 1, vector: [1, 0, 0], date: now.toISOString() },
        { id: 2, vector: [1, 0, 0], date: new Date(now - 30 * 86400000).toISOString() }
      ];
      
      const results = retrieval.retrieve('test', {
        queryVector: [1, 0, 0],
        items,
        dateRange: { start: new Date(now - 7 * 86400000), end: now }
      });
      
      equal(results.length, 1, 'Must filter by date range');
      equal(results[0].id, 1, 'Must include only in-range items');
    }
  },
  'AC-006': {
    name: 'Milestone tracking',
    description: '系统必须支持里程碑设置和达成检测',
    verify: () => {
      const milestone = progress.set_milestone('Test', { totalSessions: 2 });
      ok(milestone.id, 'Must create milestone with ID');
      
      progress.track_progress('study', { duration: 20 });
      progress.track_progress('study', { duration: 20 });
      
      const achieved = progress.checkMilestone(milestone);
      ok(achieved, 'Must detect milestone achievement');
    }
  },
  'AC-007': {
    name: 'Trend analysis',
    description: '系统必须分析学习趋势 (增长/下降/稳定)',
    verify: () => {
      progress.clear_sessions();
      
      for (let i = 0; i < 10; i++) {
        progress.track_progress('study', { duration: i * 10 });
      }
      
      const report = progress.get_report('all');
      ok(['increasing', 'decreasing', 'stable'].includes(report.trends.direction),
         'Must have valid trend direction');
      ok(report.trends.percentChange !== undefined, 'Must calculate percent change');
    }
  },
  'AC-008': {
    name: 'Data persistence',
    description: '系统必须支持数据导出和导入',
    verify: () => {
      const testFile = path.join(__dirname, 'ac_test.json');
      
      progress.track_progress('study', { duration: 25 });
      const exportOk = progress.export_to_file(testFile);
      ok(exportOk, 'Export must succeed');
      
      progress.clear_sessions();
      const importOk = progress.import_from_file(testFile);
      ok(importOk, 'Import must succeed');
      
      const sessions = progress.get_all_sessions();
      ok(sessions.length > 0, 'Data must be restored');
      
      fs.unlinkSync(testFile);
    }
  }
};

// Run acceptance criteria verification
let acPassed = 0;
let acFailed = 0;

for (const [id, criteria] of Object.entries(acceptanceCriteria)) {
  try {
    criteria.verify();
    console.log(`✓ [验收] ${id}: ${criteria.name}`);
    acPassed++;
  } catch (error) {
    console.log(`✗ [验收] ${id}: ${criteria.name}`);
    console.log(`  Error: ${error.message}`);
    failures.push({ category: '验收', name: id, error: error.message });
    acFailed++;
  }
}

// ============================================
// 测试总结
// ============================================
console.log('\n' + '='.repeat(60));
console.log('📋 测试总结');
console.log('='.repeat(60) + '\n');

console.log(`✅ 通过：${passed}`);
console.log(`❌ 失败：${failed}`);
console.log(`📝 总计：${passed + failed}`);
console.log(`\n✅ 验收标准通过：${acPassed}/${Object.keys(acceptanceCriteria).length}`);

if (failures.length > 0) {
  console.log('\n⚠️  失败详情:');
  failures.forEach((f, i) => {
    console.log(`  ${i + 1}. [${f.category}] ${f.name}: ${f.error}`);
  });
}

console.log('\n' + '='.repeat(60));
if (failed === 0 && acFailed === 0) {
  console.log('🎉 所有测试通过！验收标准全部满足！\n');
  process.exit(0);
} else {
  console.log('⚠️  部分测试失败，请检查上方详情。\n');
  process.exit(1);
}
