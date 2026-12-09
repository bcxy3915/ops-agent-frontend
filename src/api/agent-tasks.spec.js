import { afterEach, describe, expect, it, vi } from "vitest";
import { subscribeExecution, listTasksByAlertEvent } from "./agent-tasks";

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));
vi.mock("./request", () => ({ default: { get: getMock } }));
vi.mock("@/stores/auth", () => ({ useAuthStore: () => ({ token: "test-token" }) }));

/**
 * 创建仅在内存中读取的 SSE 响应，不访问真实后端。
 * @param {string[]} chunks 分片数据
 * @returns {object} 模拟 fetch 响应
 */
function responseFor(chunks) {
  let index = 0;
  return {
    ok: true,
    body: {
      getReader: () => ({
        read: async () => index < chunks.length
          ? { done: false, value: new TextEncoder().encode(chunks[index++]) }
          : { done: true },
      }),
    },
  };
}

afterEach(() => { vi.unstubAllGlobals(); getMock.mockReset(); });

describe("执行详情 SSE 订阅", () => {
  it("分片推送多条详情快照，逐条解析回调，流结束触发 onDone", async () => {
    const wire = [
      "data: {\"id\":\"exec-1\",\"status\":\"EXECUTING\"}\n\n",
      "data: {\"id\":\"exec-1\",\"status\":\"SUCCEEDED\"}\n\n",
    ].join("");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(responseFor(
      Array.from({ length: Math.ceil(wire.length / 7) }, (_, i) => wire.slice(i * 7, i * 7 + 7))
    )));

    const snapshots = [];
    const onDone = vi.fn();
    const onError = vi.fn();
    await new Promise((resolve) => subscribeExecution("exec-1", {
      onSnapshot: (detail) => snapshots.push(detail),
      onDone: () => { onDone(); resolve(); },
      onError,
    }));

    expect(snapshots).toEqual([
      { id: "exec-1", status: "EXECUTING" },
      { id: "exec-1", status: "SUCCEEDED" },
    ]);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it("响应非 2xx 走 onError，不投递快照", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 403 }));
    const onSnapshot = vi.fn();
    const error = await new Promise((resolve) => subscribeExecution("exec-1", {
      onSnapshot,
      onDone: vi.fn(),
      onError: resolve,
    }));
    expect(onSnapshot).not.toHaveBeenCalled();
    expect(error.message).toContain("权限不足");
  });
});

describe("按告警事件查询受控诊断任务", () => {
  it("事件 ID 为空时短路返回空数组，不发起请求", async () => {
    await expect(listTasksByAlertEvent("")).resolves.toEqual([]);
    await expect(listTasksByAlertEvent(null)).resolves.toEqual([]);
    expect(getMock).not.toHaveBeenCalled();
  });

  it("事件 ID 存在时按事件路径查询受控诊断任务", async () => {
    getMock.mockResolvedValue([{ id: "task-1", alertEventId: "42" }]);
    const result = await listTasksByAlertEvent("42");
    expect(getMock).toHaveBeenCalledWith("/agent-tasks/by-alert/42");
    expect(result).toHaveLength(1);
  });
});
