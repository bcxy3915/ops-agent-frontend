import { describe, it, expect } from 'vitest'
import { observationStatusOf, OBSERVATION_STATUSES, reasonLabel, HEALTH_STATUS } from './diagnosis-format'

describe('observationStatusOf', () => {
  it('优先使用统一观察状态字段', () => {
    expect(observationStatusOf({ status: 'AVAILABLE' })).toBe('AVAILABLE')
    expect(observationStatusOf({ status: 'PARTIAL' })).toBe('PARTIAL')
    expect(observationStatusOf({ status: 'UNAVAILABLE' })).toBe('UNAVAILABLE')
    expect(observationStatusOf({ status: 'UNKNOWN' })).toBe('UNKNOWN')
  })

  it('缺失统一字段时从载荷内层状态兜底推断', () => {
    expect(observationStatusOf({ data: { status: 'PARTIAL' } })).toBe('PARTIAL')
    expect(observationStatusOf({ data: { status: 'TRUNCATED' } })).toBe('PARTIAL')
    expect(observationStatusOf({ data: { status: 'INSUFFICIENT_EVIDENCE' } })).toBe('PARTIAL')
    expect(observationStatusOf({ data: { status: 'UNAVAILABLE' } })).toBe('UNAVAILABLE')
    expect(observationStatusOf({ data: { status: 'ABNORMAL' } })).toBe('AVAILABLE')
    expect(observationStatusOf({ data: { status: 'HEALTHY' } })).toBe('AVAILABLE')
  })

  it('空证据或未知状态回退 UNKNOWN', () => {
    expect(observationStatusOf(null)).toBe('UNKNOWN')
    expect(observationStatusOf({})).toBe('UNKNOWN')
    expect(observationStatusOf({ data: { status: 'SOME_NEW_STATUS' } })).toBe('UNKNOWN')
  })

  it('指标窗口按上一/当前窗口下钻并取最弱状态', () => {
    const unavailable = { status: 'UNAVAILABLE', sampleCount: 0, validCount: 0 }
    const available = { status: 'AVAILABLE', sampleCount: 5, validCount: 5 }
    expect(observationStatusOf({
      data: { metric: 'cpu.usage', previous: unavailable, current: unavailable },
    })).toBe('UNAVAILABLE')
    expect(observationStatusOf({
      data: { metric: 'cpu.usage', previous: available, current: unavailable },
    })).toBe('UNAVAILABLE')
    expect(observationStatusOf({
      data: { metric: 'cpu.usage', previous: available, current: { status: 'PARTIAL' } },
    })).toBe('PARTIAL')
  })

  it('字典覆盖四个观察状态', () => {
    expect(Object.keys(OBSERVATION_STATUSES)).toEqual(['AVAILABLE', 'PARTIAL', 'UNAVAILABLE', 'UNKNOWN'])
  })
})

describe('reasonLabel', () => {
  it('已知原因码返回可读文案', () => {
    expect(reasonLabel('REQUEST_FAILED')).toBe('请求连接失败')
    expect(reasonLabel('TOOL_EXECUTION_FAILED')).toBe('工具执行失败')
    expect(reasonLabel('NO_MATCHES')).toBe('窗口内无匹配的 WARN/ERROR')
  })

  it('未知原因码原样返回，空值返回空串', () => {
    expect(reasonLabel('SOME_NEW_CODE')).toBe('SOME_NEW_CODE')
    expect(reasonLabel('')).toBe('')
    expect(reasonLabel(undefined)).toBe('')
  })
})

describe('HEALTH_STATUS', () => {
  it('覆盖服务健康与探针结论两类结论', () => {
    expect(HEALTH_STATUS.UP.label).toBe('正常')
    expect(HEALTH_STATUS.HEALTHY.label).toBe('健康')
    expect(HEALTH_STATUS.ABNORMAL.label).toBe('异常')
    expect(HEALTH_STATUS.INSUFFICIENT_EVIDENCE.label).toBe('证据不足')
  })
})
