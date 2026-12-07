<template>
  <div class="recommendation-review">
    <div class="page-head">
      <div>
        <h2>建议审核</h2>
        <p class="muted">多 Agent 排障产生的修复建议需人工审核；审核通过仅记录认可，系统不会自动执行任何变更。</p>
      </div>
      <el-button :loading="loading" @click="load">刷新</el-button>
    </div>
    <el-tabs v-model="statusTab" @tab-change="load">
      <el-tab-pane label="待审核" name="PENDING" />
      <el-tab-pane label="已通过" name="APPROVED" />
      <el-tab-pane label="已驳回" name="REJECTED" />
      <el-tab-pane label="全部" name="ALL" />
    </el-tabs>
    <div v-if="error" class="error">{{ error }}</div>
    <div v-else-if="loading && !items.length" class="empty">正在加载建议…</div>
    <div v-else-if="!items.length" class="empty">暂无{{ statusTab === 'PENDING' ? '待审核' : '' }}建议</div>
    <section v-for="item in items" :key="item.id" class="recommendation-card">
      <div class="card-head">
        <div class="card-title">
          <el-tag :type="(RECOMMENDATIONS[item.actionType] || {}).type || 'info'">{{ RECOMMENDATIONS[item.actionType]?.label || item.actionType }}</el-tag>
          <el-tag :type="(STATUSES[item.status] || {}).type || 'info'">{{ STATUSES[item.status]?.label || item.status }}</el-tag>
          <el-tag :type="(CONFIDENCES[item.confidence] || {}).type || 'info'" size="small">{{ CONFIDENCES[item.confidence]?.label || item.confidence || '未知置信度' }}</el-tag>
        </div>
        <span class="muted time">{{ taskTime(item.createdAt) }}</span>
      </div>
      <p class="summary">{{ item.summary || '未提供建议说明' }}</p>
      <div class="meta-grid">
        <div><span>定位维度</span>{{ LOCATION_TYPES[item.locationType] || item.locationType || '—' }}</div>
        <div><span>发起人</span>{{ item.createdBy || '—' }}</div>
        <div><span>审核人</span>{{ item.reviewedBy || '—' }}</div>
      </div>
      <div v-if="item.locationCode" class="location"><span>定位标识</span><code>{{ item.locationCode }}</code></div>
      <details v-if="item.rootCause" class="root-cause">
        <summary>根因结论</summary>
        <p>{{ item.rootCause }}</p>
      </details>
      <p v-if="item.reviewComment" class="muted comment">审核意见：{{ item.reviewComment }}</p>
      <div v-if="item.status === 'PENDING' && canReview" class="review-actions">
        <el-input v-model="comments[item.id]" placeholder="审核意见（可选）" maxlength="500" />
        <el-button type="danger" :loading="reviewing === item.id + ':reject'" @click="review(item, false)">驳回</el-button>
        <el-button type="primary" :loading="reviewing === item.id + ':approve'" @click="review(item, true)">通过</el-button>
      </div>
      <div v-if="item.status === 'APPROVED' && EXECUTABLE_ACTIONS.includes(item.actionType) && canOperate" class="review-actions">
        <el-button type="primary" plain :loading="preparing === item.id" @click="openDeployModal(item)">生成执行记录</el-button>
      </div>
      <p v-if="item.status === 'PENDING' && !canReview" class="muted">当前账号没有建议审核权限。</p>
    </section>

    <el-dialog v-model="deployModal.visible" title="选择部署方式" width="440px">
      <div v-if="deployModal.item" class="deploy-modal">
        <p class="muted deploy-tip">
          生成后先做只读预检（dry-run）；重新部署需在执行详情页上传修复 jar，回退会自动匹配最近成功备份。
        </p>
        <div class="mode-list">
          <button type="button" class="mode-option" :class="{ active: deployModal.mode === 'LOCAL' }" @click="deployModal.mode = 'LOCAL'">
            <span class="mode-name">本机部署</span>
            <span class="mode-desc">主机 jar 进程替换，当前已接入</span>
          </button>
          <button type="button" class="mode-option disabled" disabled>
            <span class="mode-name">容器化部署 <el-tag size="small" type="info">预留</el-tag></span>
            <span class="mode-desc">镜像构建与容器编排，后续版本接入</span>
          </button>
          <button type="button" class="mode-option disabled" disabled>
            <span class="mode-name">云服务器部署 <el-tag size="small" type="info">预留</el-tag></span>
            <span class="mode-desc">云平台选择与认证配置，后续版本接入</span>
          </button>
        </div>
      </div>
      <template #footer>
        <el-button @click="deployModal.visible = false">取消</el-button>
        <el-button type="primary" :loading="preparing === deployModal.item?.id" @click="confirmPrepare">生成执行记录</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { listRecommendations, reviewRecommendation, prepareExecution } from '@/api/agent-tasks'
import { useAuthStore } from '@/stores/auth'
import { CONFIDENCES, LOCATION_TYPES, RECOMMENDATIONS, taskTime } from '@/components/service/diagnosis-format'

const auth = useAuthStore()
const router = useRouter()
const canReview = computed(() => auth.hasPermission('service:read') && auth.hasPermission('recommendation:review'))
const canOperate = computed(() => auth.hasPermission('execution:operate'))
const EXECUTABLE_ACTIONS = ['ROLLBACK', 'REDEPLOY']
const STATUSES = {
  PENDING: { label: '待审核', type: 'warning' },
  APPROVED: { label: '已通过', type: 'success' },
  REJECTED: { label: '已驳回', type: 'info' },
  EXPIRED: { label: '已过期', type: 'info' },
}
const statusTab = ref('PENDING')
const items = ref([])
const loading = ref(false)
const error = ref('')
const reviewing = ref('')
const preparing = ref('')
const comments = ref({})

/**
 * 按当前 Tab 加载建议列表；失败展示错误而不是空列表。
 * @returns {Promise<void>} 加载完成
 */
async function load() {
  loading.value = true; error.value = ''
  try {
    const params = statusTab.value === 'ALL' ? { limit: 50 } : { status: statusTab.value, limit: 50 }
    const result = await listRecommendations(params)
    items.value = Array.isArray(result) ? result : []
  } catch (failure) {
    items.value = []
    error.value = `建议列表加载失败：${failure.message || '请稍后刷新'}`
  } finally {
    loading.value = false
  }
}

/**
 * 提交审核结果；状态变化冲突时提示刷新。
 * @param {object} item 当前建议
 * @param {boolean} approve 是否通过
 * @returns {Promise<void>} 审核完成
 */
async function review(item, approve) {
  const key = `${item.id}:${approve ? 'approve' : 'reject'}`
  if (reviewing.value) return
  reviewing.value = key
  try {
    const updated = await reviewRecommendation(item.id, approve, comments.value[item.id] || '')
    if (updated?.id === item.id) {
      const index = items.value.findIndex(row => row.id === item.id)
      if (index >= 0) items.value[index] = updated
      if (updated.status !== 'PENDING') items.value = items.value.filter(row => row.status === statusTab.value)
    }
    ElMessage.success(approve ? '已通过该建议' : '已驳回该建议')
  } catch (failure) {
    ElMessage.error(failure.message || '审核失败，请刷新后重试')
    load()
  } finally {
    reviewing.value = ''
  }
}

onMounted(load)

const deployModal = ref({ visible: false, mode: 'LOCAL', item: null })

/**
 * 打开部署方式选择弹窗，默认本机部署。
 * @param {object} item 当前建议
 */
function openDeployModal(item) {
  deployModal.value = { visible: true, mode: 'LOCAL', item }
}

/**
 * 按选定部署方式生成受控执行记录（待预览）并跳转详情。
 * @returns {Promise<void>} 跳转完成
 */
async function confirmPrepare() {
  const item = deployModal.value.item
  if (!item) return
  preparing.value = item.id
  try {
    const execution = await prepareExecution(item.id, deployModal.value.mode)
    ElMessage.success('已生成执行记录，待生成 dry-run 预览')
    deployModal.value.visible = false
    if (execution?.id) router.push(`/admin/executions/${execution.id}`)
  } catch (failure) {
    ElMessage.error(failure.message || '生成执行记录失败，请刷新后重试')
  } finally {
    preparing.value = ''
  }
}
</script>

<style scoped>
.recommendation-review{max-width:960px;margin:0 auto;padding:20px}
.page-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:8px}
h2{margin:0 0 6px;font-size:18px}.muted{color:var(--text-muted,#94a3b8);font-size:13px}
.error{color:var(--danger,#dc2626);padding:16px 0}
.empty{border:1px dashed var(--border,#e2e8f0);border-radius:8px;padding:32px;text-align:center;color:var(--text-muted)}
.recommendation-card{border:1px solid var(--border,#e2e8f0);border-radius:10px;padding:18px;margin-bottom:14px;background:var(--card-bg,#fff)}
.card-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.card-title{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.time{font-size:12px}
.summary{font-size:14px;line-height:1.7;margin:14px 0}
.meta-grid{display:flex;gap:28px;flex-wrap:wrap;font-size:13px;margin-bottom:10px}
.meta-grid>div>span:first-child{display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px}
.location{font-size:13px;margin-bottom:10px}
.location span{display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px}
.location code{background:var(--bg-secondary,#f1f5f9);padding:3px 8px;border-radius:4px;font-size:12px;overflow-wrap:anywhere}
.root-cause{border:1px solid var(--border,#e2e8f0);border-radius:8px;padding:10px 14px;margin-bottom:10px}
.root-cause summary{cursor:pointer;font-size:13px}
.root-cause p{font-size:13px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}
.comment{margin:10px 0 0}
.review-actions{display:flex;gap:10px;margin-top:14px;flex-wrap:wrap}
.review-actions .el-input{flex:1;min-width:200px}
.deploy-modal .deploy-tip{margin:0 0 14px;line-height:1.7}
.mode-list{display:flex;flex-direction:column;gap:10px}
.mode-option{border:1px solid var(--border,#e2e8f0);border-radius:8px;padding:12px 14px;text-align:left;cursor:pointer;background:var(--card-bg,#fff);display:flex;flex-direction:column;gap:4px}
.mode-option:hover:not(.disabled){border-color:var(--primary,#2563eb)}
.mode-option.active{border-color:var(--primary,#2563eb);box-shadow:0 0 0 1px var(--primary,#2563eb) inset}
.mode-option.disabled{opacity:.55;cursor:not-allowed}
.mode-name{font-size:14px;font-weight:600;display:flex;align-items:center;gap:6px}
.mode-desc{font-size:12px;color:var(--text-muted,#94a3b8)}
</style>
