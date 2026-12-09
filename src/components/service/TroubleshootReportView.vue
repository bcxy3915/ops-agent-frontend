<template>
  <div class="troubleshoot-report">
    <section class="result-card">
      <div class="result-heading">
        <strong>多 Agent 排障报告</strong>
        <el-tag :type="state.type">{{ state.label }}</el-tag>
      </div>
      <div class="task-id">任务 {{ task.id }} · {{ taskTime(task.createdAt) }}</div>
      <div class="result-meta">
        <div><span>发起人</span>{{ task.requestedBy || '—' }}</div>
        <div><span>取证专家</span>{{ agentSummary }}</div>
        <div><span>执行范围</span>只读取证，无变更动作</div>
      </div>
    </section>
    <el-alert v-if="task.status === 'RUNNING'" title="任务仍在执行，完整步骤和报告尚未生成。请稍后刷新查询。" type="info" :closable="false" />
    <el-alert v-else-if="task.status === 'FAILED'" :title="`任务执行失败：${task.errorCode || '未提供错误码'}`" type="error" :closable="false" />
    <template v-if="report">
      <h3>根因结论</h3>
      <section class="summary-card">
        <div class="confidence-row">
          <el-tag :type="confidence.type">{{ confidence.label }}</el-tag>
          <el-tag v-if="location.type !== 'UNKNOWN'" :type="location.type">{{ location.label }}</el-tag>
          <el-tag v-if="report.reason === 'NO_ANOMALY'" type="success">未发现异常</el-tag>
        </div>
        <p class="root-cause">{{ report.rootCause || '未提供根因结论' }}</p>
        <p v-if="report.locationCode" class="location">
          <span>定位：</span><code>{{ report.locationCode }}</code>
        </p>
        <div class="citations" v-if="report.evidenceChain?.length">
          <span class="muted">证据链：</span>
          <el-button v-for="id in report.evidenceChain" :key="id" link type="primary" :disabled="!evidence.some(e => e.id === id)" @click="locate(id)">{{ id }}</el-button>
        </div>
        <p v-if="report.limitations" class="muted">局限：{{ report.limitations }}</p>
        <p v-if="report.reason && STOP_REASONS[report.reason]" class="muted">停止原因：{{ STOP_REASONS[report.reason] }}</p>
      </section>
      <template v-if="recommendation">
        <h3>修复建议 <small>需人工审核，系统不会自动执行</small></h3>
        <section class="recommendation-card">
          <div class="recommendation-heading">
            <el-tag :type="recommendation.type">{{ recommendation.label }}</el-tag>
            <span v-if="report.confidence" class="muted">置信度 {{ confidence.label }}</span>
          </div>
          <p>{{ report.recommendationSummary || '未提供建议说明' }}</p>
          <p class="muted">审核通过仅记录人工认可，当前版本不包含自动回退、部署或任何变更执行器。</p>
        </section>
      </template>
      <h3>取证步骤 <small>{{ stepCount }} 个专家动作 · 并行执行</small></h3>
      <ol class="steps">
        <li><span class="step-symbol">✓</span><div><strong>基线巡检</strong><p class="muted">规则巡检观测 <el-button link type="primary" @click="locate('e0')">e0</el-button></p></div></li>
        <li v-for="step in report.steps || []" :key="step.number">
          <span class="step-symbol" :class="{ failed: step.status !== 'SUCCEEDED' }">{{ step.status === 'SUCCEEDED' ? '✓' : '!' }}</span>
          <div>
            <strong>{{ agentName(step.agent) }}</strong>
            <p class="muted">{{ ACTION_NAMES[step.action] || step.action }}<span v-if="step.argument"> · {{ step.argument }}</span>
              <el-tag size="small" :type="step.status === 'SUCCEEDED' ? 'success' : 'danger'">{{ step.status === 'SUCCEEDED' ? '完成' : '失败' }}</el-tag>
              <el-button v-if="step.evidenceId" link type="primary" @click="locate(step.evidenceId)">{{ step.evidenceId }}</el-button>
            </p>
          </div>
        </li>
      </ol>
      <p v-if="!report.steps?.length" class="muted">未触发多路取证。</p>
      <h3>证据详情</h3>
      <details v-for="item in evidence" :key="item.id" :ref="el => bindEvidence(item.id, el)" class="evidence">
        <summary><el-tag size="small">{{ item.id }}</el-tag> {{ agentName(item.agent) }} · {{ ACTION_NAMES[item.type] || item.type }}
          <el-tag size="small" :type="obsStatus(item).type">{{ obsStatus(item).label }}</el-tag>
          <el-tag v-if="healthTag(item)" size="small" :type="healthTag(item).type">{{ healthTag(item).label }}</el-tag>
          <el-tag v-if="item.errorCode" size="small" type="danger" :title="item.errorCode">{{ reasonLabel(item.errorCode) }}</el-tag>
          <span class="muted"> · {{ taskTime(item.collectedAt) }}</span></summary>
        <pre>{{ JSON.stringify(item.data, null, 2) }}</pre>
      </details>
    </template>
    <template v-else-if="task.status !== 'RUNNING'">
      <h3>可用观测</h3>
      <p class="muted">当前任务没有完整排障报告，不推断根因结论。</p>
    </template>
    <p class="report-note">排障完成不等于故障恢复，本功能只读取证；建议动作需人工审核后才可能进入后续受控执行流程。</p>
  </div>
</template>

<script setup>
import { computed, onBeforeUpdate } from 'vue'
import { ACTION_NAMES, AGENT_NAMES, CONFIDENCES, HEALTH_STATUS, LOCATION_TYPES, OBSERVATION_STATUSES, STOP_REASONS, TASK_STATES, observationStatusOf, reasonLabel, taskTime } from './diagnosis-format'
const props = defineProps({ task: { type: Object, required: true } })
const report = computed(() => props.task.evidence?.find(e => e.evidenceType === 'TROUBLESHOOT_REPORT')?.troubleshootReport)
const evidence = computed(() => report.value?.evidence || [])
const state = computed(() => TASK_STATES[props.task.status] || { label: props.task.status || '未知状态', type: 'info' })
const confidence = computed(() => CONFIDENCES[report.value?.confidence] || { label: report.value?.confidence || '未知', type: 'info' })
const location = computed(() => ({
  type: report.value?.locationType === 'SQL' ? 'danger' : report.value?.locationType === 'UNKNOWN' ? 'info' : 'warning',
  label: LOCATION_TYPES[report.value?.locationType] || report.value?.locationType || '未定位',
}))
const RECOMMENDATION_LABELS = {
  ROLLBACK: { label: '建议回退版本', type: 'danger' },
  REDEPLOY: { label: '建议重新部署', type: 'warning' },
  SCALE_UP: { label: '建议扩容', type: 'warning' },
  CONFIG_FIX: { label: '建议修复配置', type: 'warning' },
  SQL_OPTIMIZE: { label: '建议优化 SQL', type: 'warning' },
}
const recommendation = computed(() => RECOMMENDATION_LABELS[report.value?.recommendation] || null)
const agentSummary = computed(() => {
  const agents = [...new Set((report.value?.steps || []).map(step => step.agent))]
  return agents.length ? agents.map(agent => agentName(agent)).join(' · ') : '—'
})
const stepCount = computed(() => report.value?.steps?.length || 0)

/**
 * 翻译专家名，未知保留原文。
 * @param {string} agent 专家标识
 * @returns {string} 展示名
 */
function agentName(agent) { return AGENT_NAMES[agent] || agent || '未知专家' }

/**
 * 读取证据观察状态字典，未知状态回退到 info 标签。
 * @param {object} item 报告证据对象
 * @returns {{label:string,type:string}} 状态标签
 */
function obsStatus(item) {
  return OBSERVATION_STATUSES[observationStatusOf(item)] || OBSERVATION_STATUSES.UNKNOWN
}

/**
 * 读取底层健康 / 可达结论标签；无可识别结论时不展示。
 * @param {object} item 报告证据对象
 * @returns {{label:string,type:string}|null} 健康结论标签
 */
function healthTag(item) {
  const status = item?.healthStatus || item?.data?.status
  return HEALTH_STATUS[status] || null
}

const evidenceNodes = new Map()
onBeforeUpdate(() => evidenceNodes.clear())

/**
 * 登记证据节点。
 * @param {string} id 证据标识
 * @param {HTMLElement|null} element 详情节点
 * @returns {void} 无返回值
 */
function bindEvidence(id, element) { if (element) evidenceNodes.set(id, element) }

/**
 * 展开并定位证据。
 * @param {string} id 证据标识
 * @returns {void} 无返回值
 */
function locate(id) {
  const node = evidenceNodes.get(id)
  if (!node) return
  node.open = true
  node.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
}
</script>

<style scoped>
.result-card,.summary-card,.recommendation-card{border:1px solid var(--border);border-radius:8px;padding:18px;background:var(--card-bg,#fff)}
.result-heading{display:flex;justify-content:space-between;align-items:center;gap:12px}
.task-id{font-size:12px;color:var(--text-muted);margin-top:10px;overflow-wrap:anywhere}
.result-meta{display:flex;flex-wrap:wrap;gap:24px;border-top:1px solid var(--border);padding-top:16px;margin-top:16px;font-size:13px}
.result-meta>div>span:first-child{display:block;font-size:12px;color:var(--text-muted);margin-bottom:8px}
h3{font-size:14px;margin:24px 0 12px}h3 small{font-size:12px;font-weight:400;color:var(--text-muted);margin-left:8px}
p{font-size:13px;line-height:1.8;margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere}.muted{color:var(--text-secondary)}
.summary-card{background:var(--bg-secondary,#f8fafc)}
.confidence-row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
.root-cause{font-size:14px}
.location code{background:var(--bg-secondary,#f1f5f9);padding:2px 8px;border-radius:4px;font-size:12px;overflow-wrap:anywhere}
.citations{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.recommendation-card{border-left:4px solid var(--warning,#e6a23c)}
.recommendation-heading{display:flex;align-items:center;gap:12px;margin-bottom:8px}
.steps{list-style:none;padding:0;margin:0}.steps li{display:flex;gap:14px;padding:0 0 20px}.steps strong{font-size:13px}
.step-symbol{flex-shrink:0;display:grid;place-items:center;width:21px;height:21px;border-radius:50%;background:var(--success-bg,#ecfdf5);color:var(--success)}
.step-symbol.failed{color:var(--warning);background:var(--warning-bg,#fffbeb)}.steps p{margin:4px 0 0;font-size:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.evidence{border:1px solid var(--border);border-radius:7px;margin:10px 0;overflow:hidden}.evidence summary{padding:14px;cursor:pointer;font-size:13px;overflow-wrap:anywhere}
.evidence pre{margin:0;padding:14px 18px;background:var(--bg-secondary,#f8fafc);white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.7 ui-monospace,monospace;max-height:420px;overflow:auto}
.report-note{margin-top:22px;color:var(--text-muted);font-size:12px}.el-alert{margin-top:16px}
</style>
