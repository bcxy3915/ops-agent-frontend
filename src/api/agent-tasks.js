import request from './request'

/**
 * 发起同步只读诊断，仅对本接口延长等待时间，不改变其他请求。
 * @param {string} serviceId 已登记服务标识
 * @returns {Promise<object>} 完成后的任务及报告
 */
export async function diagnoseService(serviceId) {
  return request.post(`/agent-tasks/services/${encodeURIComponent(serviceId)}/diagnosis`, null, { timeout: 360000 })
}

/**
 * 发起多 Agent 只读排障：SQL/日志/指标/探针并行取证 + 根因综合。
 * @param {string} serviceId 已登记服务标识
 * @returns {Promise<object>} 完成后的任务及排障报告
 */
export async function troubleshootService(serviceId) {
  return request.post(`/agent-tasks/services/${encodeURIComponent(serviceId)}/troubleshoot`, null, { timeout: 360000 })
}

/**
 * 查询服务最近任务，列表包含巡检、自主诊断与排障任务。
 * @param {string} serviceId 已登记服务标识
 * @returns {Promise<Array>} 最新优先的任务摘要
 */
export async function listServiceTasks(serviceId) {
  return request.get(`/agent-tasks/services/${encodeURIComponent(serviceId)}`, { params: { limit: 20 } })
}

/**
 * 读取已保存的任务，不重新运行诊断。
 * @param {string} taskId 任务标识
 * @returns {Promise<object>} 任务详情
 */
export async function getAgentTask(taskId) {
  return request.get(`/agent-tasks/${encodeURIComponent(taskId)}`)
}

/**
 * 查询建议列表，可按服务与状态过滤。
 * @param {object} params 过滤参数：serviceId、status、limit
 * @returns {Promise<Array>} 建议列表
 */
export async function listRecommendations(params = {}) {
  return request.get('/agent-recommendations', { params })
}

/**
 * 读取建议详情。
 * @param {string} id 建议标识
 * @returns {Promise<object>} 建议详情
 */
export async function getRecommendation(id) {
  return request.get(`/agent-recommendations/${encodeURIComponent(id)}`)
}

/**
 * 人工审核建议；通过不代表系统会执行任何变更。
 * @param {string} id 建议标识
 * @param {boolean} approve 是否通过
 * @param {string} comment 审核意见
 * @returns {Promise<object>} 更新后的建议
 */
export async function reviewRecommendation(id, approve, comment) {
  return request.post(`/agent-recommendations/${encodeURIComponent(id)}/review`, { approve, comment })
}
