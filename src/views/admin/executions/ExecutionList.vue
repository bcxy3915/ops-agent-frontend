<template>
  <div class="execution-list">
    <div class="page-head">
      <div>
        <h2>变更执行</h2>
        <p class="muted">仅人工审核通过的建议可进入受控执行；执行前需 dry-run 预览并完成二次批准。当前接入本机部署，容器 / 云部署预留。</p>
      </div>
      <el-button :loading="loading" @click="load">刷新</el-button>
    </div>
    <el-tabs v-model="statusTab">
      <el-tab-pane label="全部" name="ALL" />
      <el-tab-pane label="执行 / 观察中" name="ACTIVE" />
      <el-tab-pane label="待预览 / 待批准" name="PENDING" />
      <el-tab-pane label="成功" name="SUCCEEDED" />
      <el-tab-pane label="失败 / 已补偿" name="CLOSED" />
    </el-tabs>
    <div v-if="error" class="error">{{ error }}</div>
    <div v-else-if="loading && !items.length" class="empty">正在加载执行记录…</div>
    <div v-else-if="!filtered.length" class="empty">暂无符合条件的执行记录</div>
    <section v-for="item in filtered" :key="item.id" class="execution-card" @click="openDetail(item)">
      <div class="card-head">
        <div class="card-title">
          <el-tag :type="(EXECUTION_ACTIONS[item.actionType] || {}).type || 'info'">
            {{ EXECUTION_ACTIONS[item.actionType]?.label || item.actionType }}
          </el-tag>
          <el-tag :type="(EXECUTION_STATUS[item.status] || {}).type || 'info'">
            {{ EXECUTION_STATUS[item.status]?.label || item.status }}
          </el-tag>
          <el-tag :type="(EXECUTION_DEPLOY_MODES[item.deployMode] || {}).type || 'info'">
            {{ EXECUTION_DEPLOY_MODES[item.deployMode]?.label || item.deployMode || '本机部署' }}
          </el-tag>
        </div>
        <span class="muted time">{{ taskTime(item.createdAt) }}</span>
      </div>
      <p class="summary">{{ item.summary || '未提供变更说明' }}</p>
      <div class="meta-grid">
        <div><span>执行目标</span>{{ item.targetVersion || '—' }}</div>
        <div><span>发起人</span>{{ item.preparedBy || '—' }}</div>
        <div><span>批准人</span>{{ item.approvedBy || '—' }}</div>
      </div>
      <div class="card-foot">
        <span class="muted">来源建议 {{ item.recommendationId || '—' }}</span>
        <el-button type="primary" link @click.stop="openDetail(item)">详情</el-button>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { listExecutions } from '@/api/agent-tasks'
import { EXECUTION_ACTIONS, EXECUTION_STATUS, EXECUTION_DEPLOY_MODES, taskTime } from '@/components/service/diagnosis-format'

const router = useRouter()
const statusTab = ref('ALL')
const items = ref([])
const loading = ref(false)
const error = ref('')

const TAB_STATUS = {
  ACTIVE: ['EXECUTING', 'VERIFYING', 'OBSERVING', 'COMPENSATING'],
  PENDING: ['PENDING_DRYRUN', 'DRY_RUN_READY', 'APPROVED'],
  SUCCEEDED: ['SUCCEEDED'],
  CLOSED: ['FAILED', 'COMPENSATED', 'CANCELED', 'UNKNOWN'],
}

const filtered = computed(() => {
  const allowed = TAB_STATUS[statusTab.value]
  if (!allowed) return items.value
  return items.value.filter((item) => allowed.includes(item.status))
})

/**
 * 加载执行记录；失败展示错误而不是空列表。
 * @returns {Promise<void>} 加载完成
 */
async function load() {
  loading.value = true
  error.value = ''
  try {
    const result = await listExecutions({ limit: 50 })
    items.value = Array.isArray(result) ? result : []
  } catch (failure) {
    items.value = []
    error.value = `执行记录加载失败：${failure.message || '请稍后刷新'}`
  } finally {
    loading.value = false
  }
}

/**
 * 跳转执行详情。
 * @param {object} item 执行记录
 */
function openDetail(item) {
  router.push(`/admin/executions/${item.id}`)
}

onMounted(load)
</script>

<style scoped>
.execution-list { max-width: 960px; margin: 0 auto; padding: 20px; }
.page-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 8px; }
h2 { margin: 0 0 6px; font-size: 18px; }
.muted { color: var(--text-muted, #94a3b8); font-size: 13px; }
.error { color: var(--danger, #dc2626); padding: 16px 0; }
.empty { border: 1px dashed var(--border, #e2e8f0); border-radius: 8px; padding: 32px; text-align: center; color: var(--text-muted); }
.execution-card { border: 1px solid var(--border, #e2e8f0); border-radius: 10px; padding: 18px; margin-bottom: 14px; background: var(--card-bg, #fff); cursor: pointer; transition: box-shadow 0.15s; }
.execution-card:hover { box-shadow: 0 4px 16px rgba(30, 64, 175, 0.1); }
.card-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.card-title { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.time { font-size: 12px; }
.summary { font-size: 14px; line-height: 1.7; margin: 14px 0; }
.meta-grid { display: flex; gap: 28px; flex-wrap: wrap; font-size: 13px; margin-bottom: 10px; }
.meta-grid > div > span:first-child { display: block; font-size: 11px; color: var(--text-muted); margin-bottom: 4px; }
.card-foot { display: flex; justify-content: space-between; align-items: center; margin-top: 6px; }
</style>
