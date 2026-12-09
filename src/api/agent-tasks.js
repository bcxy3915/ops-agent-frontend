import request from './request'
import { useAuthStore } from '@/stores/auth'

/**
 * 发起只读诊断；任务在后台执行，提交后返回运行中快照，详情通过轮询或 SSE 订阅获取。
 * @param {string} serviceId 已登记服务标识
 * @returns {Promise<object>} 运行中的任务快照
 */
export async function diagnoseService(serviceId) {
  return request.post(`/agent-tasks/services/${encodeURIComponent(serviceId)}/diagnosis`)
}

/**
 * 发起多 Agent 只读排障；任务在后台执行，提交后返回运行中快照，详情通过轮询或 SSE 订阅获取。
 * @param {string} serviceId 已登记服务标识
 * @returns {Promise<object>} 运行中的任务快照
 */
export async function troubleshootService(serviceId) {
  return request.post(`/agent-tasks/services/${encodeURIComponent(serviceId)}/troubleshoot`)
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
 * 按来源告警事件查询可见受控诊断任务，告警详情据此关联诊断报告。
 * @param {string} alertEventId 告警事件标识
 * @returns {Promise<Array>} 关联的诊断任务详情列表，无关联返回空
 */
export async function listTasksByAlertEvent(alertEventId) {
  if (!alertEventId) return []
  return request.get(`/agent-tasks/by-alert/${encodeURIComponent(alertEventId)}`)
}

/**
 * 请求取消在途的诊断 / 排障 / 巡检任务；后台在步骤间隙协同停止，已发出的模型 / 工具调用不保证撤销。
 * @param {string} taskId 任务标识
 * @returns {Promise<object>} 更新后的任务详情
 */
export async function cancelAgentTask(taskId) {
  return request.post(`/agent-tasks/${encodeURIComponent(taskId)}/cancel`)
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

/**
 * 查询受控变更执行记录列表，可按服务与状态过滤。
 * @param {object} params 过滤参数：serviceId、status、limit
 * @returns {Promise<Array>} 执行摘要列表
 */
export async function listExecutions(params = {}) {
  return request.get('/agent-executions', { params })
}

/**
 * 读取执行记录详情，含编排步骤与对账明细。
 * @param {string} id 执行记录标识
 * @returns {Promise<object>} 执行详情
 */
export async function getExecution(id) {
  return request.get(`/agent-executions/${encodeURIComponent(id)}`)
}

/**
 * 由审核通过的建议生成执行记录（待预览状态），可选择部署方式。
 * @param {string} recommendationId 来源建议标识
 * @param {string} [deployMode] 部署方式：LOCAL（默认）、CONTAINER / CLOUD（预留）
 * @returns {Promise<object>} 执行详情
 */
export async function prepareExecution(recommendationId, deployMode) {
  return request.post(`/agent-executions/from-recommendation/${encodeURIComponent(recommendationId)}`,
    deployMode ? { deployMode } : null)
}

/**
 * 生成 dry-run 只读预检预览；REDEPLOY 需先上传产物。
 * @param {string} id 执行记录标识
 * @returns {Promise<object>} 更新后的执行详情
 */
export async function dryRunExecution(id) {
  return request.post(`/agent-executions/${encodeURIComponent(id)}/dry-run`)
}

/**
 * 上传部署产物（.jar），落盘制品目录并登记 SHA-256。
 * @param {string} id 执行记录标识
 * @param {File} file 上传的 jar 文件
 * @param {string} [note] 版本说明
 * @returns {Promise<object>} 更新后的执行详情
 */
export async function uploadExecutionArtifact(id, file, note) {
  const form = new FormData()
  form.append('file', file)
  if (note) form.append('note', note)
  return request.post(`/agent-executions/${encodeURIComponent(id)}/artifact`, form, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

/**
 * 执行二次批准。
 * @param {string} id 执行记录标识
 * @param {string} comment 批准意见
 * @returns {Promise<object>} 更新后的执行详情
 */
export async function approveExecution(id, comment) {
  return request.post(`/agent-executions/${encodeURIComponent(id)}/approve`, { comment })
}

/**
 * 触发受控执行；本机适配器执行停进程 → 备份 → 替换 → 拉起 → 健康对账。
 * @param {string} id 执行记录标识
 * @returns {Promise<object>} 更新后的执行详情
 */
export async function runExecution(id) {
  return request.post(`/agent-executions/${encodeURIComponent(id)}/execute`)
}

/**
 * 取消尚未部署的执行记录。
 * @param {string} id 执行记录标识
 * @param {string} comment 取消意见
 * @returns {Promise<object>} 更新后的执行详情
 */
export async function cancelExecution(id, comment) {
  return request.post(`/agent-executions/${encodeURIComponent(id)}/cancel`, { comment })
}

/**
 * 触发补偿：把失败的重新部署现场回退到变更前快照并补偿后对账，后台执行。
 * @param {string} id 执行记录标识
 * @returns {Promise<object>} 更新后的执行详情
 */
export async function compensateExecution(id) {
  return request.post(`/agent-executions/${encodeURIComponent(id)}/compensate`)
}

/**
 * 订阅执行详情变更（SSE）。
 * 后端首条推送当前快照，状态迁移 / 步骤落库后推送最新详情，终态后关闭流。
 * 凭证走请求头（EventSource 不支持自定义头，故用 fetch + ReadableStream 解析）。
 * @param {string} id 执行记录标识
 * @param {object} callbacks 回调：onSnapshot(详情)、onDone(流结束)、onError(失败)
 * @returns {{close: Function}} 关闭订阅的句柄
 */
export function subscribeExecution(id, { onSnapshot, onDone, onError }) {
  const authStore = useAuthStore()
  const controller = new AbortController()
  let stopped = false

  fetch(`/api/agent-executions/${encodeURIComponent(id)}/events`, {
    headers: {
      Accept: 'text/event-stream',
      Authorization: `Bearer ${authStore.token}`
    },
    signal: controller.signal
  }).then(async (response) => {
    if (!response.ok) {
      if (response.status === 401) throw new Error('登录已过期，请重新登录')
      if (response.status === 403) throw new Error('权限不足')
      if (response.status === 429) throw new Error('请求过于频繁，请稍后重试')
      throw new Error(`请求失败 (${response.status})`)
    }
    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''

    const handleEvent = (event) => {
      const dataLines = []
      for (const line of event.split(/\r?\n/)) {
        if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).startsWith(' ') ? line.slice(6) : line.slice(5))
        }
      }
      const dataStr = dataLines.join('\n')
      if (!dataStr) return
      try {
        onSnapshot && onSnapshot(JSON.parse(dataStr))
      } catch (e) {
        console.warn('执行详情事件解析失败:', e)
      }
    }

    while (true) {
      if (stopped) break
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const events = buffer.split(/\r?\n\r?\n/)
      buffer = events.pop() || ''
      events.forEach(handleEvent)
    }
    if (!stopped) onDone && onDone()
  }).catch((err) => {
    if (stopped || err.name === 'AbortError') return
    onError && onError(err)
  })

  return {
    close() {
      stopped = true
      controller.abort()
    }
  }
}

/**
 * 订阅任务详情变更（SSE）。
 * 后端首条推送当前快照，状态迁移 / 步骤落库后推送最新详情，终态后关闭流。
 * 凭证走请求头（EventSource 不支持自定义头，故用 fetch + ReadableStream 解析）。
 * @param {string} taskId 任务标识
 * @param {object} callbacks 回调：onSnapshot(详情)、onDone(流结束)、onError(失败)
 * @returns {{close: Function}} 关闭订阅的句柄
 */
export function subscribeAgentTask(taskId, { onSnapshot, onDone, onError }) {
  const authStore = useAuthStore()
  const controller = new AbortController()
  let stopped = false

  fetch(`/api/agent-tasks/${encodeURIComponent(taskId)}/events`, {
    headers: {
      Accept: 'text/event-stream',
      Authorization: `Bearer ${authStore.token}`
    },
    signal: controller.signal
  }).then(async (response) => {
    if (!response.ok) {
      if (response.status === 401) throw new Error('登录已过期，请重新登录')
      if (response.status === 403) throw new Error('权限不足')
      if (response.status === 429) throw new Error('请求过于频繁，请稍后重试')
      throw new Error(`请求失败 (${response.status})`)
    }
    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''

    const handleEvent = (event) => {
      const dataLines = []
      for (const line of event.split(/\r?\n/)) {
        if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).startsWith(' ') ? line.slice(6) : line.slice(5))
        }
      }
      const dataStr = dataLines.join('\n')
      if (!dataStr) return
      try {
        onSnapshot && onSnapshot(JSON.parse(dataStr))
      } catch (e) {
        console.warn('任务详情事件解析失败:', e)
      }
    }

    while (true) {
      if (stopped) break
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const events = buffer.split(/\r?\n\r?\n/)
      buffer = events.pop() || ''
      events.forEach(handleEvent)
    }
    if (!stopped) onDone && onDone()
  }).catch((err) => {
    if (stopped || err.name === 'AbortError') return
    onError && onError(err)
  })

  return {
    close() {
      stopped = true
      controller.abort()
    }
  }
}
