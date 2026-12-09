export const TASK_STATES = {
  RUNNING: { label: '执行中', type: 'primary' },
  SUCCEEDED: { label: '执行完成', type: 'success' },
  NEEDS_MANUAL: { label: '需人工处理', type: 'warning' },
  FAILED: { label: '执行失败', type: 'danger' },
  CANCELED: { label: '已取消', type: 'info' },
  UNKNOWN: { label: '状态未知', type: 'info' },
}
export const OUTCOMES = {
  HEALTHY: { label: '未发现规则异常', type: 'success' },
  ABNORMAL: { label: '发现异常', type: 'warning' },
  INSUFFICIENT_EVIDENCE: { label: '证据不足', type: 'warning' },
}
export const TASK_TYPES = {
  INSPECTION: '规则巡检',
  DIAGNOSIS: '自主诊断',
  TROUBLESHOOT: '多 Agent 排障',
}
export const AGENT_NAMES = {
  SQL_ANALYST: 'SQL 分析专家', LOG_ANALYST: '系统日志专家',
  METRIC_ANALYST: '指标分析专家', PROBE_ANALYST: '业务探针专家', ORCHESTRATOR: '编排器',
}
export const LOCATION_TYPES = {
  SQL: 'SQL 语句', LOG: '系统日志', METRIC: '指标', PROBE: '业务探针', RESOURCE: '资源', UNKNOWN: '未定位',
}
export const CONFIDENCES = {
  HIGH: { label: '高置信度', type: 'success' },
  MEDIUM: { label: '中置信度', type: 'warning' },
  LOW: { label: '低置信度', type: 'warning' },
  INSUFFICIENT: { label: '证据不足', type: 'danger' },
}
export const RECOMMENDATIONS = {
  NONE: { label: '无需动作', type: 'info' },
  MANUAL_INVESTIGATE: { label: '需人工排查', type: 'warning' },
  ROLLBACK: { label: '建议回退版本', type: 'danger' },
  REDEPLOY: { label: '建议重新部署', type: 'warning' },
  SCALE_UP: { label: '建议扩容', type: 'warning' },
  CONFIG_FIX: { label: '建议修复配置', type: 'warning' },
  SQL_OPTIMIZE: { label: '建议优化 SQL', type: 'warning' },
}
export const ACTION_NAMES = {
  INSPECT_SERVICE: '初始服务巡检', METRIC_WINDOW: '查询指标时间窗',
  LOGS: '读取绑定日志', BUSINESS_PROBE: '执行只读业务探针',
  SQL_ANALYZE: '分析 SQL 日志',
}
export const STOP_REASONS = {
  NO_ANOMALY: '未发现规则异常', AGENT_FINISHED: '诊断结束',
  TIME_BUDGET_EXHAUSTED: '达到时间预算', ROUND_BUDGET_EXHAUSTED: '达到决策轮数上限',
  CONTEXT_BUDGET_EXHAUSTED: '达到上下文预算', CONTEXT_INVALID: '证据上下文无效',
  MODEL_UNAVAILABLE: '模型暂不可用', NO_NEW_EVIDENCE: '没有新的取证动作',
  INVALID_DECISION: '模型决策无效', INVALID_EVIDENCE_REFERENCE: '结论引用无效', TOOL_NOT_ALLOWED: '工具或参数未授权',
}

/**
 * 格式化后端 UTC 时间；毫秒时间戳直接按绝对时间处理。
 * @param {string|number} value UTC 日期或毫秒时间戳
 * @returns {string} 本地时间，缺失或无效时返回占位符
 */
export function taskTime(value) {
  if (value === null || value === undefined || value === '') return '—'
  const text = typeof value === 'string' && !/(Z|[+-]\d{2}:?\d{2})$/i.test(value) ? `${value}Z` : value
  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('zh-CN', { hour12: false })
}

/** 受控执行状态映射。 */
export const EXECUTION_STATUS = {
  PENDING_DRYRUN: { label: '待预览', type: 'info' },
  DRY_RUN_READY: { label: '待二次批准', type: 'warning' },
  APPROVED: { label: '待执行', type: 'primary' },
  EXECUTING: { label: '执行中', type: 'primary' },
  VERIFYING: { label: '验证中', type: 'primary' },
  OBSERVING: { label: '观察中', type: 'warning' },
  SUCCEEDED: { label: '执行成功', type: 'success' },
  FAILED: { label: '执行失败', type: 'danger' },
  COMPENSATING: { label: '补偿中', type: 'warning' },
  COMPENSATED: { label: '已补偿', type: 'info' },
  CANCELED: { label: '已取消', type: 'info' },
  UNKNOWN: { label: '状态未知', type: 'info' },
}

/** 受控执行动作类型映射。 */
export const EXECUTION_ACTIONS = {
  ROLLBACK: { label: '回退版本', type: 'danger' },
  REDEPLOY: { label: '重新部署', type: 'warning' },
}

/** 部署方式映射；容器 / 云部署为预留，当前仅接入本机部署。 */
export const EXECUTION_DEPLOY_MODES = {
  LOCAL: { label: '本机部署', type: 'success' },
  CONTAINER: { label: '容器化部署（预留）', type: 'info' },
  CLOUD: { label: '云服务器部署（预留）', type: 'info' },
}
