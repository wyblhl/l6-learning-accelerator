---
name: l6-learning-accelerator
description: >
  A learning acceleration skill that implements 2-signal fusion retrieval (Vector + Time) 
  with temporal routing for intelligent memory access. Provides progress tracking and 
  time-aware context retrieval for enhanced learning workflows.
  Triggers: learning accelerator, accelerated learning, time-aware retrieval, memory fusion, l6
metadata:
  author: wyblhl
  version: "1.0.0"
---

# l6-learning-accelerator - Learning Accelerator Skill

## Description
A learning acceleration skill that implements 2-signal fusion retrieval (Vector + Time) with temporal routing for intelligent memory access. Provides progress tracking and time-aware context retrieval for enhanced learning workflows.

## Triggers
- `learning accelerator`
- `accelerated learning`
- `time-aware retrieval`
- `memory fusion`
- `l6`
- `study accelerator`
- `learning boost`

## Capabilities

### 2-Signal Fusion Retrieval
Combines vector similarity search with temporal relevance scoring to retrieve the most contextually appropriate memories and notes.

### Temporal Routing
- `detect_temporal()` - Identifies temporal intent in queries
- `get_date_range()` - Extracts date ranges from natural language

### Progress Tracking
- Track learning sessions
- Monitor progress over time
- Generate progress reports

## Files

- `SKILL.md` - This metadata file
- `src/core-logic.js` - Core logic (topic selection, task queue, records, assessment, knowledge graph)
- `src/retrieval.js` - 2-signal fusion retrieval implementation
- `src/temporal.js` - Time routing functions
- `src/progress.js` - Progress tracking module
- `test/core-logic.test.js` - Core logic test suite
- `test/basic.test.js` - Basic test suite

## Usage

### Core Logic (New)

```javascript
const {
  selectNextTopic,
  TaskQueue,
  LearningRecordManager,
  AbilityAssessmentManager,
  KnowledgeGraphManager
} = require('./src/core-logic');

// 1. 学习主题选择 (4 权重模型)
const topics = [
  {
    id: 'js-async',
    name: 'JavaScript 异步编程',
    urgency: 0.9,
    relevance: 0.8,
    difficulty: 0.6,
    recency: 0.7,
    masteryLevel: 0.3
  }
];
const result = selectNextTopic(topics);
console.log(result.selected); // 选中的主题

// 2. 任务队列管理 (P0/P1/P2)
const queue = new TaskQueue();
queue.addTask({ name: '完成练习', topicId: 'js-async' }, 'P0');
const nextTask = queue.getNextTask();
queue.completeTask(nextTask.id, { score: 85 });

// 3. 学习成果保存
const recordManager = new LearningRecordManager();
recordManager.saveRecord({
  topicId: 'js-async',
  duration: 45,
  comprehension: 0.75,
  retention: 0.70
});

// 4. 能力评估更新
const assessmentManager = new AbilityAssessmentManager();
assessmentManager.updateAssessment('js-async', {
  knowledge: 80,
  skill: 75,
  application: 70,
  retention: 65
});

// 5. 知识图谱更新
const graphManager = new KnowledgeGraphManager();
graphManager.updateAfterLearning('js-async', {
  topicName: 'JavaScript 异步编程',
  masteryLevel: 0.7,
  relatedTopics: ['promises']
});
```

### Legacy Modules

```javascript
// Import the skill modules
const { retrieve } = require('./src/retrieval');
const { detect_temporal, get_date_range } = require('./src/temporal');
const { track_progress, get_report } = require('./src/progress');

// Example: Time-aware retrieval
const results = await retrieve(query, {
  vector_weight: 0.6,
  time_weight: 0.4,
  date_range: get_date_range('last week')
});

// Example: Progress tracking
track_progress('session', { topic: 'JavaScript', duration: 45 });
const report = get_report('weekly');
```

## Configuration

Add to your workspace config:

```json
{
  "l6": {
    "vector_weight": 0.6,
    "time_weight": 0.4,
    "decay_factor": 0.95,
    "memory_path": "./memory"
  }
}
```

## Dependencies

- None (pure JavaScript implementation)

## Version
1.0.0

## Author
OpenClaw Skills
