<template>
  <div class="execution-detail">
    <div class="page-head">
      <div>
        <el-button link @click="router.push('/admin/executions')">← 返回变更执行列表</el-button>
        <h2>执行详情</h2>
        <p class="muted">受控变更 · 编排步骤与对账留痕；当前接入本机部署，容器 / 云部署预留。</p>
      </div>
    </div>

    <div v-if="error" class="error">{{ error }}</div>
    <div v-else-if="loading && !detail" class="empty">正在加载执行详情…</div>

    <template v-else-if="detail">
      <section class="card status-card">
        <div class="card-title">
          <el-tag :type="(EXECUTION_ACTIONS[detail.actionType] || {}).type || 'info'">
            {{ EXECUTION_ACTIONS[detail.actionType]?.label || detail.actionType }}
          </el-tag>
          <el-tag :type="(EXECUTION_STATUS[detail.status] || {}).type || 'info'">
            {{ EXECUTION_STATUS[detail.status]?.label || detail.status }}
          </el-tag>
          <el-tag :type="(EXECUTION_DEPLOY_MODES[detail.deployMode] || {}).type || 'info'">
            {{ EXECUTION_DEPLOY_MODES[detail.deployMode]?.label || detail.deployMode || '本机部署' }}
          </el-tag>
          <span class="muted">{{ detail.id }}</span>
        </div>
        <p class="summary">{{ detail.summary || '未提供变更说明' }}</p>
        <div class="meta-grid">
          <div><span>服务</span>{{ detail.serviceId }}</div>
          <div><span>目标版本 / 快照</span>{{ detail.targetVersion || '—' }}</div>
          <div><span>发起人</span>{{ detail.preparedBy || '—' }}</div>
          <div><span>批准人</span>{{ detail.approvedBy || '—' }}</div>
        </div>
        <details v-if="detail.rootCause" class="root-cause">
          <summary>根因结论</summary>
          <p>{{ detail.rootCause }}</p>
        </details>
      </section>

      <section class="card">
        <h3>编排步骤</h3>
        <ol class="step-timeline">
          <li v-for="step in detail.steps" :key="step.stepNo || step.skill" class="step-item">
            <div class="step-head">
              <el-tag size="small" :type="stepTagType(step.status)">{{ step.skill || step.agent }}</el-tag>
              <span class="muted time">{{ taskTime(step.completedAt || step.startedAt) }}</span>
            </div>
            <p class="step-message">{{ step.message || '—' }}</p>
            <div v-if="step.checks && step.checks.length" class="check-table">
              <div class="check-row check-head-row">
                <span>核对项</span><span>预期</span><span>实际</span><span>结论</span>
              </div>
              <div v-for="(check, idx) in step.checks" :key="idx" class="check-row">
                <span>{{ check.name }}</span><span>{{ check.expected }}</span><span>{{ check.actual }}</span>
                <span :class="check.passed ? 'pass' : 'fail'">{{ check.passed ? '一致' : '待核' }}</span>
              </div>
            </div>
          </li>
          <li v-if="!detail.steps || !detail.steps.length" class="step-item muted">暂无编排步骤记录</li>
        </ol>
      </section>

      <section v-if="detail.artifactName || detail.actionType === 'ROLLBACK' || detail.status === 'PENDING_DRYRUN'" class="card">
        <h3>部署产物 / 版本快照</h3>
        <div v-if="detail.actionType === 'REDEPLOY' && detail.artifactName" class="artifact">
          <div class="artifact-name">{{ detail.artifactName }}</div>
          <div class="muted">
            <span v-if="detail.artifactSize">大小 {{ detail.artifactSize }} 字节 · </span>
            <span v-if="detail.artifactDigest">校验值 {{ detail.artifactDigest }}</span>
          </div>
          <div v-if="detail.artifactNote" class="muted note">{{ detail.artifactNote }}</div>
        </div>
        <div v-else-if="detail.actionType === 'REDEPLOY' && detail.status === 'PENDING_DRYRUN'" class="artifact-empty">
          <p class="muted">等待上传修复 jar；上传后计算 SHA-256 并登记至制品目录（本机部署：制品目录即版本快照来源）。</p>
          <el-upload
            :show-file-list="false"
            accept=".jar"
            :auto-upload="false"
            :on-change="onArtifactPicked"
          >
            <el-button type="primary" plain>上传修复 jar</el-button>
          </el-upload>
        </div>
        <div v-else-if="detail.actionType === 'ROLLBACK'" class="muted">回退类动作不部署新产物，使用保留的历史版本快照。</div>
      </section>

      <section v-if="detail.observationNote || detail.status === 'OBSERVING'" class="card">
        <h3>验证器与观察窗</h3>
        <p v-if="detail.observationNote" class="muted">{{ detail.observationNote }}</p>
        <div v-if="detail.observationDueAt" class="meta-grid">
          <div><span>观察窗截止</span>{{ taskTime(detail.observationDueAt) }}</div>
        </div>
      </section>

      <section v-if="canOperate" class="card actions">
        <el-button v-if="detail.status === 'PENDING_DRYRUN' && detail.actionType === 'REDEPLOY' && !detail.artifactName" type="primary" plain :loading="acting" @click="triggerUpload">
          上传产物
        </el-button>
        <el-button v-if="detail.status === 'PENDING_DRYRUN'" type="primary" :loading="acting" @click="onDryRun">
          生成 dry-run 预览
        </el-button>
        <el-button v-if="detail.status === 'DRY_RUN_READY'" type="primary" :loading="acting" @click="onApprove">
          二次批准
        </el-button>
        <el-button v-if="detail.status === 'APPROVED'" type="primary" :loading="acting" @click="onExecute">
          触发执行
        </el-button>
        <el-button v-if="detail.status === 'FAILED' && detail.actionType === 'REDEPLOY'" type="warning" plain :loading="acting" @click="onCompensate">
          触发补偿
        </el-button>
        <el-button v-else-if="detail.status === 'COMPENSATING'" type="primary" disabled>补偿中…</el-button>
        <el-button v-else-if="detail.status === 'OBSERVING'" type="warning" disabled>观察中…</el-button>
        <el-button v-else-if="isActive(detail.status)" type="primary" disabled>执行中…</el-button>
        <el-button v-if="!isTerminal(detail.status)" type="danger" plain :loading="acting" @click="onCancel">
          取消记录
        </el-button>
      </section>
    </template>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getExecution, approveExecution, runExecution, cancelExecution, dryRunExecution, uploadExecutionArtifact, compensateExecution, subscribeExecution } from '@/api/agent-tasks'
import { useAuthStore } from '@/stores/auth'
import { EXECUTION_ACTIONS, EXECUTION_STATUS, EXECUTION_DEPLOY_MODES, taskTime } from '@/components/service/diagnosis-format'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const canOperate = auth.hasPermission('execution:operate')

const detail = ref(null)
const loading = ref(false)
const acting = ref(false)
const error = ref('')

const TERMINAL = ['SUCCEEDED', 'FAILED', 'COMPENSATED', 'CANCELED', 'UNKNOWN']
const ACTIVE = ['EXECUTING', 'VERIFYING', 'OBSERVING', 'COMPENSATING']
const POLL_INTERVAL = 1500
let pollTimer = null
let streamHandle = null

/**
 * 判断是否终态。
 * @param {string} status 执行状态
 * @returns {boolean} 终态为 true
 */
function isTerminal(status) {
  return TERMINAL.includes(status)
}

/**
 * 判断是否处于后台执行 / 验证中。
 * @param {string} status 执行状态
 * @returns {boolean} 进行中为 true
 */
function isActive(status) {
  return ACTIVE.includes(status)
}

/** 停止轮询并清理定时器。 */
function stopPolling() {
  if (pollTimer !== null) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

/** 关闭 SSE 订阅并清理句柄。 */
function stopStreaming() {
  if (streamHandle) {
    streamHandle.close()
    streamHandle = null
  }
}

/** 启动终态轮询；SSE 不可用时的降级兜底，避免重复注册。 */
function startPolling() {
  if (pollTimer !== null) return
  pollTimer = setInterval(() => { load() }, POLL_INTERVAL)
}

/**
 * 订阅 SSE 实时推送：收到快照更新详情，终态关闭流；流失败降级为轮询。
 * 重复调用先关闭旧订阅，避免重叠连接。
 */
function startStreaming() {
  stopStreaming()
  stopPolling()
  streamHandle = subscribeExecution(route.params.id, {
    onSnapshot(next) {
      detail.value = next
      if (isTerminal(next.status)) stopStreaming()
    },
    onDone() {
      stopStreaming()
    },
    onError() {
      stopStreaming()
      startPolling()
    }
  })
}

/**
 * 步骤状态标签类型。
 * @param {string} status 步骤状态
 * @returns {string} el-tag 类型
 */
function stepTagType(status) {
  if (status === 'SUCCEEDED') return 'success'
  if (status === 'FAILED') return 'danger'
  return 'info'
}

/**
 * 加载执行详情；终态停止订阅与轮询，进行中建立 SSE 订阅。
 * @returns {Promise<void>} 加载完成
 */
async function load() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    detail.value = await getExecution(route.params.id)
    if (isTerminal(detail.value.status)) {
      stopPolling()
      stopStreaming()
    } else if (isActive(detail.value.status)) {
      startStreaming()
    }
  } catch (failure) {
    error.value = `执行详情加载失败：${failure.message || '请稍后刷新'}`
  } finally {
    loading.value = false
  }
}

/**
 * 上传产物（.jar）：SHA-256 校验并登记至制品目录。
 * @param {object} uploadFile el-upload 文件对象
 * @returns {Promise<void>} 上传完成
 */
async function onArtifactPicked(uploadFile) {
  const file = uploadFile?.raw
  if (!file) return
  if (!/\.jar$/i.test(file.name)) {
    ElMessage.error('仅支持 .jar 产物')
    return
  }
  acting.value = true
  try {
    const { value } = await ElMessageBox.prompt('请填写版本说明（可选）', '上传修复 jar', {
      confirmButtonText: '上传',
      cancelButtonText: '取消',
      inputPlaceholder: '例如：修复订单查询超时问题'
    }).catch(() => ({ value: undefined }))
    if (value === undefined) return
    detail.value = await uploadExecutionArtifact(detail.value.id, file, value || '')
    ElMessage.success('产物已登记至制品目录')
  } catch (failure) {
    ElMessage.error(failure.message || '上传失败，请重试')
  } finally {
    acting.value = false
  }
}

/**
 * 触发产物上传区域（与操作区入口共用同一上传流程）。
 */
function triggerUpload() {
  document.querySelector('.artifact-empty .el-upload input[type=file]')?.click()
}

/**
 * 生成 dry-run 只读预检预览。
 * @returns {Promise<void>} 操作完成
 */
async function onDryRun() {
  acting.value = true
  try {
    detail.value = await dryRunExecution(detail.value.id)
    ElMessage.success('dry-run 预览已生成，待二次批准')
  } catch (failure) {
    ElMessage.error(failure.message || '生成预览失败，请刷新后重试')
  } finally {
    acting.value = false
  }
}

/**
 * 二次批准执行记录。
 * @returns {Promise<void>} 操作完成
 */
async function onApprove() {
  try {
    const { value } = await ElMessageBox.prompt('请填写批准意见（可选）', '二次批准', {
      confirmButtonText: '批准',
      cancelButtonText: '取消',
      inputType: 'textarea',
      inputPlaceholder: '确认按该方案执行变更'
    })
    acting.value = true
    detail.value = await approveExecution(detail.value.id, value || '')
    ElMessage.success('已二次批准')
  } catch (failure) {
    if (failure !== 'cancel') ElMessage.error(failure.message || '批准失败，请刷新后重试')
  } finally {
    acting.value = false
  }
}

/**
 * 触发受控执行：提交后台编排，随后订阅 SSE 推送详情。
 * @returns {Promise<void>} 操作完成
 */
async function onExecute() {
  try {
    await ElMessageBox.confirm('确认触发受控变更？将在后台执行停进程 → 备份 → 替换 → 拉起 → 健康对账。', '触发执行', {
      type: 'warning',
      confirmButtonText: '执行',
      cancelButtonText: '取消'
    })
    acting.value = true
    detail.value = await runExecution(detail.value.id)
    if (isActive(detail.value.status)) {
      startStreaming()
      ElMessage.success('已提交后台执行，正在编排…')
    } else {
      ElMessage.success('执行编排已完成')
    }
  } catch (failure) {
    if (failure !== 'cancel') ElMessage.error(failure.message || '执行提交失败，请刷新后重试')
  } finally {
    acting.value = false
  }
}

/**
 * 触发补偿：把失败的重新部署现场回退到变更前快照，随后订阅 SSE 推送补偿进度。
 * @returns {Promise<void>} 操作完成
 */
async function onCompensate() {
  try {
    await ElMessageBox.confirm('确认触发补偿？将把现场回退到变更前最近快照，并做补偿后健康对账。', '触发补偿', {
      type: 'warning',
      confirmButtonText: '补偿',
      cancelButtonText: '取消'
    })
    acting.value = true
    detail.value = await compensateExecution(detail.value.id)
    if (isActive(detail.value.status)) {
      startStreaming()
      ElMessage.success('已提交后台补偿，正在回退…')
    } else {
      ElMessage.success('补偿已完成')
    }
  } catch (failure) {
    if (failure !== 'cancel') ElMessage.error(failure.message || '补偿提交失败，请刷新后重试')
  } finally {
    acting.value = false
  }
}

/**
 * 取消执行记录。
 * @returns {Promise<void>} 操作完成
 */
async function onCancel() {
  try {
    const { value } = await ElMessageBox.prompt('请填写取消意见（可选）', '取消记录', {
      confirmButtonText: '取消记录',
      cancelButtonText: '返回',
      inputType: 'textarea'
    })
    acting.value = true
    detail.value = await cancelExecution(detail.value.id, value || '')
    ElMessage.success('已取消该执行记录')
  } catch (failure) {
    if (failure !== 'cancel') ElMessage.error(failure.message || '取消失败，请刷新后重试')
  } finally {
    acting.value = false
  }
}

onMounted(load)
onUnmounted(() => {
  stopPolling()
  stopStreaming()
})
</script>

<style scoped>
.execution-detail { max-width: 960px; margin: 0 auto; padding: 20px; }
.page-head { margin-bottom: 8px; }
h2 { margin: 6px 0 6px; font-size: 18px; }
h3 { margin: 0 0 12px; font-size: 15px; }
.muted { color: var(--text-muted, #94a3b8); font-size: 13px; }
.error { color: var(--danger, #dc2626); padding: 16px 0; }
.empty { border: 1px dashed var(--border, #e2e8f0); border-radius: 8px; padding: 32px; text-align: center; color: var(--text-muted); }
.card { border: 1px solid var(--border, #e2e8f0); border-radius: 10px; padding: 18px; margin-bottom: 14px; background: var(--card-bg, #fff); }
.card-title { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
.summary { font-size: 14px; line-height: 1.7; margin: 12px 0; }
.meta-grid { display: flex; gap: 28px; flex-wrap: wrap; font-size: 13px; margin: 10px 0; }
.meta-grid > div > span:first-child { display: block; font-size: 11px; color: var(--text-muted); margin-bottom: 4px; }
.root-cause { border: 1px solid var(--border, #e2e8f0); border-radius: 8px; padding: 10px 14px; }
.root-cause summary { cursor: pointer; font-size: 13px; }
.root-cause p { font-size: 13px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
.step-timeline { list-style: none; padding: 0; margin: 0; }
.step-item { border-left: 2px solid var(--border, #e2e8f0); padding: 0 0 16px 16px; }
.step-item:last-child { padding-bottom: 0; }
.step-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.step-message { font-size: 13px; margin: 8px 0 0; line-height: 1.7; }
.check-table { margin-top: 10px; border: 1px solid var(--border, #e2e8f0); border-radius: 8px; overflow: hidden; }
.check-row { display: grid; grid-template-columns: 1.4fr 1fr 1fr 0.7fr; gap: 8px; padding: 8px 12px; font-size: 12.5px; }
.check-head-row { background: var(--bg-secondary, #f1f5f9); font-weight: 600; }
.check-row + .check-row { border-top: 1px solid var(--border, #e2e8f0); }
.pass { color: var(--success, #16a34a); }
.fail { color: var(--danger, #dc2626); }
.artifact-name { font-size: 14px; font-weight: 600; margin-bottom: 6px; }
.artifact-empty { display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
.artifact-empty p { margin: 0; line-height: 1.7; }
.note { margin-top: 6px; }
.actions { display: flex; gap: 12px; }
</style>
