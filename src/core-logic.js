/**
 * L6 Learning Accelerator - Core Logic Module
 * 
 * Implements:
 * 1. 学习主题选择算法 (4 权重模型)
 * 2. 任务队列管理 (P0/P1/P2 优先级)
 * 3. 学习成果保存逻辑
 * 4. 能力评估更新逻辑
 * 5. 知识图谱更新逻辑
 */

const fs = require('fs');
const path = require('path');

// ============================================================================
// Configuration & Constants
// ============================================================================

const DEFAULT_CONFIG = {
  // 4 权重模型配置
  topicSelectionWeights: {
    urgency: 0.35,      // 紧急程度权重
    relevance: 0.30,    // 相关性权重
    difficulty: 0.20,   // 难度适配权重
    recency: 0.15       // 近期需求权重
  },
  
  // 优先级配置
  priorities: {
    P0: { label: 'critical', multiplier: 3.0, maxAge: 1 },      // 当天必须完成
    P1: { label: 'high', multiplier: 2.0, maxAge: 3 },          // 3 天内完成
    P2: { label: 'normal', multiplier: 1.0, maxAge: 7 }         // 7 天内完成
  },
  
  // 能力评估配置
  abilityAssessment: {
    minScore: 0,
    maxScore: 100,
    updateDecay: 0.1,   // 新成绩的影响系数
    categories: ['knowledge', 'skill', 'application', 'retention']
  },
  
  // 知识图谱配置
  knowledgeGraph: {
    nodeDecay: 0.95,    // 节点活跃度衰减
    edgeWeightMin: 0.1,
    edgeWeightMax: 1.0,
    maxConnections: 50
  },
  
  // 存储路径
  storagePath: './l6-data'
};

// ============================================================================
// 1. 学习主题选择算法 (4 权重模型)
// ============================================================================

/**
 * 计算主题综合得分
 * @param {object} topic - 主题对象
 * @param {object} context - 当前学习上下文
 * @param {object} config - 配置选项
 * @returns {object} 包含各维度得分和综合得分
 */
function calculateTopicScore(topic, context = {}, config = DEFAULT_CONFIG.topicSelectionWeights) {
  const {
    urgency = 0,      // 0-1: 紧急程度
    relevance = 0,    // 0-1: 与当前目标的相关性
    difficulty = 0.5, // 0-1: 难度 (0=太简单，1=太难)
    recency = 0,      // 0-1: 近期需求程度
    lastStudied = null,
    masteryLevel = 0  // 0-1: 当前掌握程度
  } = topic;
  
  // 难度适配得分：最优难度在 0.5-0.7 之间 (学习区)
  const optimalDifficulty = 0.6;
  const difficultyDistance = Math.abs(difficulty - optimalDifficulty);
  const difficultyScore = Math.max(0, 1 - difficultyDistance * 2);
  
  // 计算加权得分
  const weightedScore = (
    urgency * config.urgency +
    relevance * config.relevance +
    difficultyScore * config.difficulty +
    recency * config.recency
  );
  
  // 考虑掌握程度：未掌握的主题优先
  const masteryBonus = (1 - masteryLevel) * 0.2;
  
  // 考虑遗忘曲线：长时间未学习的话题提升优先级
  let recencyBonus = 0;
  if (lastStudied) {
    const daysSinceStudy = (Date.now() - new Date(lastStudied).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceStudy > 7) {
      recencyBonus = Math.min(0.3, daysSinceStudy * 0.02);
    }
  }
  
  const finalScore = Math.min(1, weightedScore + masteryBonus + recencyBonus);
  
  return {
    topicId: topic.id,
    topicName: topic.name,
    scores: {
      urgency: Math.round(urgency * 100) / 100,
      relevance: Math.round(relevance * 100) / 100,
      difficulty: Math.round(difficultyScore * 100) / 100,
      recency: Math.round((recency + recencyBonus) * 100) / 100,
      mastery: Math.round(masteryLevel * 100) / 100
    },
    finalScore: Math.round(finalScore * 1000) / 1000,
    priority: getPriorityFromScore(finalScore)
  };
}

/**
 * 根据得分确定优先级
 * @param {number} score - 综合得分
 * @returns {string} P0/P1/P2
 */
function getPriorityFromScore(score) {
  if (score >= 0.8) return 'P0';
  if (score >= 0.5) return 'P1';
  return 'P2';
}

/**
 * 选择下一个学习主题
 * @param {object[]} topics - 候选主题列表
 * @param {object} context - 学习上下文
 * @param {object} config - 配置
 * @returns {object} 选中的主题及详细信息
 */
function selectNextTopic(topics, context = {}, config = DEFAULT_CONFIG) {
  if (!topics || topics.length === 0) {
    return null;
  }
  
  // 计算所有主题的得分
  const scoredTopics = topics.map(topic => 
    calculateTopicScore(topic, context, config.topicSelectionWeights)
  );
  
  // 按得分降序排序
  scoredTopics.sort((a, b) => b.finalScore - a.finalScore);
  
  // 返回最高得分的主题
  return {
    selected: scoredTopics[0],
    alternatives: scoredTopics.slice(1, 4), // 前 3 个备选
    allScores: scoredTopics
  };
}

// ============================================================================
// 2. 任务队列管理 (P0/P1/P2 优先级)
// ============================================================================

/**
 * 任务队列类
 */
class TaskQueue {
  constructor(config = DEFAULT_CONFIG.priorities) {
    this.config = config;
    this.queues = {
      P0: [],
      P1: [],
      P2: []
    };
    this.completed = [];
    this.archived = [];
  }
  
  /**
   * 添加任务到队列
   * @param {object} task - 任务对象
   * @param {string} priority - 优先级 P0/P1/P2
   * @returns {object} 添加的任务
   */
  addTask(task, priority = 'P2') {
    if (!this.queues[priority]) {
      priority = 'P2';
    }
    
    const taskEntry = {
      id: generateId('task'),
      ...task,
      priority,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'pending',
      attempts: 0,
      lastAttemptAt: null,
      completedAt: null
    };
    
    this.queues[priority].push(taskEntry);
    
    // 按创建时间排序 (FIFO)
    this.queues[priority].sort((a, b) => 
      new Date(a.createdAt) - new Date(b.createdAt)
    );
    
    return taskEntry;
  }
  
  /**
   * 获取下一个要执行的任务
   * @returns {object|null} 下一个任务
   */
  getNextTask() {
    // 按优先级顺序检查
    for (const priority of ['P0', 'P1', 'P2']) {
      const queue = this.queues[priority];
      
      // 检查是否有超时任务需要升级
      this._checkAgingTasks(queue, priority);
      
      if (queue.length > 0) {
        const task = queue[0];
        task.attempts++;
        task.lastAttemptAt = new Date().toISOString();
        return task;
      }
    }
    
    return null;
  }
  
  /**
   * 检查任务老化并升级优先级
   * @param {object[]} queue - 任务队列
   * @param {string} currentPriority - 当前优先级
   */
  _checkAgingTasks(queue, currentPriority) {
    const priorityConfig = this.config[currentPriority];
    if (!priorityConfig) return;
    
    const now = Date.now();
    const maxAgeMs = priorityConfig.maxAge * 24 * 60 * 60 * 1000;
    
    for (const task of queue) {
      const age = now - new Date(task.createdAt).getTime();
      
      // 如果任务超过最大年龄且不是 P0，升级优先级
      if (age > maxAgeMs && currentPriority !== 'P0') {
        const newPriority = currentPriority === 'P2' ? 'P1' : 'P0';
        this._upgradePriority(task, currentPriority, newPriority);
      }
    }
  }
  
  /**
   * 升级任务优先级
   * @param {object} task - 任务
   * @param {string} fromPriority - 原优先级
   * @param {string} toPriority - 新优先级
   */
  _upgradePriority(task, fromPriority, toPriority) {
    // 从原队列移除
    const fromQueue = this.queues[fromPriority];
    const index = fromQueue.findIndex(t => t.id === task.id);
    if (index !== -1) {
      fromQueue.splice(index, 1);
    }
    
    // 添加到新队列
    task.priority = toPriority;
    task.updatedAt = new Date().toISOString();
    task.upgraded = true;
    this.queues[toPriority].push(task);
  }
  
  /**
   * 完成任务
   * @param {string} taskId - 任务 ID
   * @param {object} result - 完成结果
   * @returns {object|null} 完成的任务
   */
  completeTask(taskId, result = {}) {
    for (const priority of ['P0', 'P1', 'P2']) {
      const queue = this.queues[priority];
      const index = queue.findIndex(t => t.id === taskId);
      
      if (index !== -1) {
        const task = queue.splice(index, 1)[0];
        task.status = 'completed';
        task.completedAt = new Date().toISOString();
        task.result = result;
        this.completed.push(task);
        return task;
      }
    }
    
    return null;
  }
  
  /**
   * 获取队列统计
   * @returns {object} 统计信息
   */
  getStats() {
    return {
      P0: { count: this.queues.P0.length, label: 'critical' },
      P1: { count: this.queues.P1.length, label: 'high' },
      P2: { count: this.queues.P2.length, label: 'normal' },
      completed: this.completed.length,
      archived: this.archived.length,
      total: this.queues.P0.length + this.queues.P1.length + this.queues.P2.length
    };
  }
  
  /**
   * 导出队列到 JSON
   * @returns {object} 队列数据
   */
  export() {
    return {
      queues: this.queues,
      completed: this.completed.slice(-100), // 保留最近 100 个完成的任务
      archived: this.archived,
      exportedAt: new Date().toISOString()
    };
  }
  
  /**
   * 从 JSON 导入队列
   * @param {object} data - 队列数据
   */
  import(data) {
    if (data.queues) {
      this.queues = data.queues;
    }
    if (data.completed) {
      this.completed = data.completed;
    }
    if (data.archived) {
      this.archived = data.archived;
    }
  }
}

// ============================================================================
// 3. 学习成果保存逻辑
// ============================================================================

/**
 * 学习成果管理器
 */
class LearningRecordManager {
  constructor(storagePath = DEFAULT_CONFIG.storagePath) {
    this.storagePath = storagePath;
    this.records = [];
    this._ensureStorageDir();
  }
  
  /**
   * 确保存储目录存在
   */
  _ensureStorageDir() {
    if (!fs.existsSync(this.storagePath)) {
      fs.mkdirSync(this.storagePath, { recursive: true });
    }
  }
  
  /**
   * 记录学习成果
   * @param {object} record - 学习记录
   * @returns {object} 保存的记录
   */
  saveRecord(record) {
    const learningRecord = {
      id: generateId('record'),
      timestamp: new Date().toISOString(),
      date: new Date().toISOString().split('T')[0],
      type: record.type || 'study',
      topic: record.topic,
      topicId: record.topicId,
      duration: record.duration || 0,
      outcome: record.outcome || {},
      metrics: {
        comprehension: record.comprehension || 0,
        retention: record.retention || 0,
        application: record.application || 0,
        confidence: record.confidence || 0
      },
      notes: record.notes || '',
      resources: record.resources || [],
      nextSteps: record.nextSteps || [],
      ...record
    };
    
    this.records.push(learningRecord);
    
    // 自动保存到文件
    this._persistRecord(learningRecord);
    
    return learningRecord;
  }
  
  /**
   * 持久化单个记录到文件
   * @param {object} record - 学习记录
   */
  _persistRecord(record) {
    const date = record.date || new Date().toISOString().split('T')[0];
    const filePath = path.join(this.storagePath, `learning-${date}.json`);
    
    let dayRecords = [];
    if (fs.existsSync(filePath)) {
      try {
        const content = fs.readFileSync(filePath, 'utf8');
        dayRecords = JSON.parse(content);
      } catch (e) {
        dayRecords = [];
      }
    }
    
    dayRecords.push(record);
    fs.writeFileSync(filePath, JSON.stringify(dayRecords, null, 2));
  }
  
  /**
   * 获取学习记录
   * @param {object} filters - 过滤条件
   * @returns {object[]} 学习记录列表
   */
  getRecords(filters = {}) {
    let filtered = [...this.records];
    
    if (filters.topicId) {
      filtered = filtered.filter(r => r.topicId === filters.topicId);
    }
    
    if (filters.dateRange) {
      const { start, end } = filters.dateRange;
      filtered = filtered.filter(r => {
        const recordDate = new Date(r.timestamp);
        return recordDate >= start && recordDate <= end;
      });
    }
    
    if (filters.type) {
      filtered = filtered.filter(r => r.type === filters.type);
    }
    
    return filtered;
  }
  
  /**
   * 获取学习统计
   * @param {string} topicId - 主题 ID
   * @param {object} dateRange - 日期范围
   * @returns {object} 统计数据
   */
  getStats(topicId = null, dateRange = null) {
    let records = this.records;
    
    if (topicId) {
      records = records.filter(r => r.topicId === topicId);
    }
    
    if (dateRange) {
      records = records.filter(r => {
        const recordDate = new Date(r.timestamp);
        return recordDate >= dateRange.start && recordDate <= dateRange.end;
      });
    }
    
    if (records.length === 0) {
      return {
        count: 0,
        totalDuration: 0,
        avgDuration: 0,
        avgMetrics: {}
      };
    }
    
    const totalDuration = records.reduce((sum, r) => sum + (r.duration || 0), 0);
    const avgDuration = totalDuration / records.length;
    
    // 计算平均指标
    const avgMetrics = {
      comprehension: average(records.map(r => r.metrics?.comprehension || 0)),
      retention: average(records.map(r => r.metrics?.retention || 0)),
      application: average(records.map(r => r.metrics?.application || 0)),
      confidence: average(records.map(r => r.metrics?.confidence || 0))
    };
    
    return {
      count: records.length,
      totalDuration: Math.round(totalDuration),
      avgDuration: Math.round(avgDuration),
      avgMetrics: roundObject(avgMetrics, 2),
      trend: this._calculateTrend(records)
    };
  }
  
  /**
   * 计算学习趋势
   * @param {object[]} records - 学习记录
   * @returns {object} 趋势数据
   */
  _calculateTrend(records) {
    if (records.length < 2) {
      return { direction: 'stable', change: 0 };
    }
    
    const sorted = [...records].sort((a, b) => 
      new Date(a.timestamp) - new Date(b.timestamp)
    );
    
    const mid = Math.floor(sorted.length / 2);
    const firstHalf = sorted.slice(0, mid);
    const secondHalf = sorted.slice(mid);
    
    const firstAvg = average(firstHalf.map(r => r.metrics?.comprehension || 0));
    const secondAvg = average(secondHalf.map(r => r.metrics?.comprehension || 0));
    
    const change = secondAvg - firstAvg;
    const percentChange = firstAvg > 0 ? (change / firstAvg) * 100 : 0;
    
    let direction = 'stable';
    if (percentChange > 5) direction = 'improving';
    if (percentChange < -5) direction = 'declining';
    
    return {
      direction,
      change: Math.round(change * 100) / 100,
      percentChange: Math.round(percentChange * 10) / 10
    };
  }
  
  /**
   * 加载历史数据
   * @param {string} filePath - 文件路径
   */
  loadFromFile(filePath) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf8');
        const data = JSON.parse(content);
        if (Array.isArray(data)) {
          this.records = [...this.records, ...data];
        }
        return true;
      }
    } catch (e) {
      console.error('Load failed:', e);
    }
    return false;
  }
}

// ============================================================================
// 4. 能力评估更新逻辑
// ============================================================================

/**
 * 能力评估管理器
 */
class AbilityAssessmentManager {
  constructor(config = DEFAULT_CONFIG.abilityAssessment) {
    this.config = config;
    this.assessments = new Map(); // topicId -> assessment
  }
  
  /**
   * 初始化或获取能力评估
   * @param {string} topicId - 主题 ID
   * @returns {object} 能力评估对象
   */
  getOrCreateAssessment(topicId) {
    if (!this.assessments.has(topicId)) {
      this.assessments.set(topicId, {
        topicId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        overall: 0,
        categories: {},
        history: [],
        level: 'beginner'
      });
      
      // 初始化各分类
      for (const category of this.config.categories) {
        this.assessments.get(topicId).categories[category] = {
          score: 0,
          count: 0,
          lastUpdated: null
        };
      }
    }
    
    return this.assessments.get(topicId);
  }
  
  /**
   * 更新能力评估
   * @param {string} topicId - 主题 ID
   * @param {object} newScores - 新得分 {knowledge, skill, application, retention}
   * @returns {object} 更新后的评估
   */
  updateAssessment(topicId, newScores) {
    const assessment = this.getOrCreateAssessment(topicId);
    
    // 更新各分类得分 (使用衰减平均)
    for (const [category, score] of Object.entries(newScores)) {
      if (assessment.categories[category]) {
        const cat = assessment.categories[category];
        const decay = this.config.updateDecay;
        
        // 指数移动平均：新成绩影响 10%，历史成绩保持 90%
        cat.score = cat.score * (1 - decay) + score * decay;
        cat.count++;
        cat.lastUpdated = new Date().toISOString();
      }
    }
    
    // 计算总体得分
    const categoryScores = Object.values(assessment.categories).map(c => c.score);
    assessment.overall = average(categoryScores);
    
    // 更新等级
    assessment.level = this._calculateLevel(assessment.overall);
    
    // 记录历史
    assessment.history.push({
      timestamp: new Date().toISOString(),
      overall: assessment.overall,
      categories: { ...newScores }
    });
    
    // 保留最近 50 条历史记录
    if (assessment.history.length > 50) {
      assessment.history = assessment.history.slice(-50);
    }
    
    assessment.updatedAt = new Date().toISOString();
    
    return { ...assessment };
  }
  
  /**
   * 根据总体得分计算等级
   * @param {number} score - 总体得分 (0-100)
   * @returns {string} 等级
   */
  _calculateLevel(score) {
    if (score >= 90) return 'expert';
    if (score >= 75) return 'advanced';
    if (score >= 50) return 'intermediate';
    if (score >= 25) return 'elementary';
    return 'beginner';
  }
  
  /**
   * 获取能力评估
   * @param {string} topicId - 主题 ID
   * @returns {object|null} 能力评估
   */
  getAssessment(topicId) {
    return this.assessments.get(topicId) || null;
  }
  
  /**
   * 获取所有评估
   * @returns {object[]} 所有评估
   */
  getAllAssessments() {
    return Array.from(this.assessments.values());
  }
  
  /**
   * 获取能力分布统计
   * @returns {object} 分布统计
   */
  getDistribution() {
    const assessments = this.getAllAssessments();
    
    const distribution = {
      expert: 0,
      advanced: 0,
      intermediate: 0,
      elementary: 0,
      beginner: 0
    };
    
    const avgScore = assessments.length > 0
      ? average(assessments.map(a => a.overall))
      : 0;
    
    for (const assessment of assessments) {
      distribution[assessment.level]++;
    }
    
    return {
      distribution,
      totalTopics: assessments.length,
      averageScore: Math.round(avgScore * 10) / 10,
      distribution
    };
  }
}

// ============================================================================
// 5. 知识图谱更新逻辑
// ============================================================================

/**
 * 知识图谱管理器
 */
class KnowledgeGraphManager {
  constructor(config = DEFAULT_CONFIG.knowledgeGraph) {
    this.config = config;
    this.nodes = new Map(); // nodeId -> node
    this.edges = new Map(); // edgeId -> edge
  }
  
  /**
   * 添加或更新节点
   * @param {object} nodeData - 节点数据
   * @returns {object} 节点
   */
  upsertNode(nodeData) {
    const nodeId = nodeData.id || generateId('node');
    
    if (!this.nodes.has(nodeId)) {
      this.nodes.set(nodeId, {
        id: nodeId,
        label: nodeData.label || nodeData.name || 'Unknown',
        type: nodeData.type || 'concept',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        activityScore: 1.0,
        studyCount: 0,
        lastStudiedAt: null,
        masteryLevel: 0,
        tags: nodeData.tags || [],
        metadata: nodeData.metadata || {}
      });
    } else {
      const node = this.nodes.get(nodeId);
      node.label = nodeData.label || nodeData.name || node.label;
      node.updatedAt = new Date().toISOString();
      if (nodeData.tags) {
        node.tags = [...new Set([...node.tags, ...nodeData.tags])];
      }
      if (nodeData.metadata) {
        node.metadata = { ...node.metadata, ...nodeData.metadata };
      }
    }
    
    return this.nodes.get(nodeId);
  }
  
  /**
   * 添加或更新边 (连接)
   * @param {string} sourceId - 源节点 ID
   * @param {string} targetId - 目标节点 ID
   * @param {object} edgeData - 边数据
   * @returns {object} 边
   */
  upsertEdge(sourceId, targetId, edgeData = {}) {
    const edgeId = `${sourceId}->${targetId}`;
    
    if (!this.edges.has(edgeId)) {
      this.edges.set(edgeId, {
        id: edgeId,
        source: sourceId,
        target: targetId,
        type: edgeData.type || 'related',
        weight: edgeData.weight || 0.5,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        strength: 0.5,
        interactionCount: 0
      });
    } else {
      const edge = this.edges.get(edgeId);
      edge.type = edgeData.type || edge.type;
      edge.weight = edgeData.weight !== undefined ? edgeData.weight : edge.weight;
      edge.updatedAt = new Date().toISOString();
    }
    
    return this.edges.get(edgeId);
  }
  
  /**
   * 学习后更新图谱
   * @param {string} topicId - 学习的主题 ID
   * @param {object} learningData - 学习数据
   */
  updateAfterLearning(topicId, learningData = {}) {
    // 更新节点
    const node = this.upsertNode({
      id: topicId,
      label: learningData.topicName || topicId,
      type: 'topic'
    });
    
    node.studyCount++;
    node.lastStudiedAt = new Date().toISOString();
    node.activityScore = Math.min(1.0, node.activityScore + 0.1);
    
    if (learningData.masteryLevel !== undefined) {
      node.masteryLevel = learningData.masteryLevel;
    }
    
    // 更新相关连接
    if (learningData.relatedTopics) {
      for (const relatedId of learningData.relatedTopics) {
        this.upsertEdge(topicId, relatedId, {
          type: 'prerequisite',
          weight: learningData.relevance || 0.5
        });
        
        // 增强边的强度
        const edge = this.edges.get(`${topicId}->${relatedId}`);
        if (edge) {
          edge.strength = Math.min(this.config.edgeWeightMax, edge.strength + 0.05);
          edge.interactionCount++;
        }
      }
    }
    
    // 应用节点活跃度衰减
    this._applyDecay();
  }
  
  /**
   * 应用节点活跃度衰减
   */
  _applyDecay() {
    const decay = this.config.nodeDecay;
    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    
    for (const node of this.nodes.values()) {
      if (node.lastStudiedAt) {
        const daysSinceStudy = (now - new Date(node.lastStudiedAt).getTime()) / (1000 * 60 * 60 * 24);
        node.activityScore = Math.max(0.1, node.activityScore * Math.pow(decay, daysSinceStudy));
      }
    }
  }
  
  /**
   * 获取节点的邻居
   * @param {string} nodeId - 节点 ID
   * @param {number} maxNeighbors - 最大邻居数
   * @returns {object[]} 邻居节点
   */
  getNeighbors(nodeId, maxNeighbors = 10) {
    const neighbors = [];
    
    for (const edge of this.edges.values()) {
      if (edge.source === nodeId) {
        neighbors.push({
          nodeId: edge.target,
          edge,
          node: this.nodes.get(edge.target)
        });
      } else if (edge.target === nodeId) {
        neighbors.push({
          nodeId: edge.source,
          edge,
          node: this.nodes.get(edge.source)
        });
      }
    }
    
    // 按边强度排序
    neighbors.sort((a, b) => b.edge.strength - a.edge.strength);
    
    return neighbors.slice(0, maxNeighbors);
  }
  
  /**
   * 获取推荐学习路径
   * @param {string} startId - 起始节点
   * @param {string} goalId - 目标节点
   * @param {number} maxLength - 最大路径长度
   * @returns {string[]} 路径节点 ID 列表
   */
  findLearningPath(startId, goalId, maxLength = 5) {
    // 简单的 BFS 路径查找
    const queue = [[startId]];
    const visited = new Set([startId]);
    
    while (queue.length > 0 && queue.length < maxLength) {
      const path = queue.shift();
      const current = path[path.length - 1];
      
      if (current === goalId) {
        return path;
      }
      
      const neighbors = this.getNeighbors(current, 5);
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor.nodeId)) {
          visited.add(neighbor.nodeId);
          queue.push([...path, neighbor.nodeId]);
        }
      }
    }
    
    // 未找到直接路径，返回起始节点
    return [startId];
  }
  
  /**
   * 导出图谱
   * @returns {object} 图谱数据
   */
  export() {
    return {
      nodes: Array.from(this.nodes.values()),
      edges: Array.from(this.edges.values()),
      exportedAt: new Date().toISOString()
    };
  }
  
  /**
   * 导入图谱
   * @param {object} data - 图谱数据
   */
  import(data) {
    if (data.nodes) {
      for (const node of data.nodes) {
        this.nodes.set(node.id, node);
      }
    }
    if (data.edges) {
      for (const edge of data.edges) {
        this.edges.set(edge.id, edge);
      }
    }
  }
}

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 生成唯一 ID
 * @param {string} prefix - ID 前缀
 * @returns {string} 唯一 ID
 */
function generateId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 计算数组平均值
 * @param {number[]} arr - 数字数组
 * @returns {number} 平均值
 */
function average(arr) {
  if (!arr || arr.length === 0) return 0;
  return arr.reduce((sum, val) => sum + val, 0) / arr.length;
}

/**
 * 四舍五入对象的所有数值
 * @param {object} obj - 对象
 * @param {number} decimals - 小数位数
 * @returns {object} 四舍五入后的对象
 */
function roundObject(obj, decimals = 2) {
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'number') {
      result[key] = Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
    } else {
      result[key] = value;
    }
  }
  return result;
}

// ============================================================================
// 导出
// ============================================================================

module.exports = {
  // 配置
  DEFAULT_CONFIG,
  
  // 1. 学习主题选择算法
  calculateTopicScore,
  selectNextTopic,
  
  // 2. 任务队列管理
  TaskQueue,
  
  // 3. 学习成果保存
  LearningRecordManager,
  
  // 4. 能力评估更新
  AbilityAssessmentManager,
  
  // 5. 知识图谱更新
  KnowledgeGraphManager,
  
  // 工具函数
  generateId,
  average,
  roundObject
};
