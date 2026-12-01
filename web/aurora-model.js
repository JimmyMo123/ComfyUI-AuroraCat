const idle = { mode: "idle", progress: 0, step: 0, total: 0, nodeId: null, node: "", message: "" };
const maxStars = 999999;

export function createAuroraModel({ stars = 0, onUpdate = () => {}, onStar = () => {} } = {}) {
  let active = null;
  let state = { ...idle, stars: Number.isSafeInteger(stars) && stars >= 0 ? Math.min(stars, maxStars) : 0 };
  let rest = 0;
  let leaveNode = 0;

  function update(delta, reaction = "") {
    state = { ...state, ...delta };
    onUpdate(state, reaction);
  }

  function start(detail) {
    clearTimeout(rest);
    clearTimeout(leaveNode);
    active = String(detail.prompt_id ?? "");
    update({ ...idle, mode: "running" });
  }

  function settle(mode, detail) {
    clearTimeout(rest);
    clearTimeout(leaveNode);
    active = null;
    if (mode === "success") onStar(Math.min(state.stars + 1, maxStars));
    update({
      mode,
      progress: mode === "success" ? 1 : state.progress,
      stars: mode === "success" ? Math.min(state.stars + 1, maxStars) : state.stars,
      node: mode === "error" ? String(detail.node_type ?? detail.node_id ?? "") : "",
      message: mode === "error" ? String(detail.exception_message ?? "") : "",
    }, mode);
    if (state.nodeId !== null) leaveNode = setTimeout(() => update({ nodeId: null }), 780);
    if (mode !== "error") rest = setTimeout(() => update(idle), mode === "success" ? 4600 : 3000);
  }

  function receive(type, detail = {}) {
    if (type === "execution_start") {
      start(detail);
      return;
    }
    if (type === "reconnecting" && active !== null) {
      settle("interrupted", detail);
      return;
    }
    // Ignore other clients' broadcast interruptions and stale events.
    if (active === null || (detail.prompt_id != null && String(detail.prompt_id) !== active)) return;
    if (type === "executing") {
      // ComfyUI's front end normally forwards the display ID as a scalar.
      const id = typeof detail === "object" ? (detail.display_node ?? detail.node) : detail;
      if (id != null && String(id) !== state.nodeId) {
        update({ nodeId: String(id), progress: 0, step: 0, total: 0 });
      }
    } else if (type === "progress") {
      const total = Number(detail.max);
      const value = Number(detail.value);
      if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(value)) return;
      const step = Math.min(total, Math.max(0, value));
      update({ step, total, progress: step / total });
    } else if (type === "execution_success") {
      settle("success", detail);
    } else if (type === "execution_error") {
      settle("error", detail);
    } else if (type === "execution_interrupted") {
      settle("interrupted", detail);
    }
  }

  return {
    receive,
    current: () => state,
    pet: () => onUpdate(state, "pet"),
    destroy() {
      clearTimeout(rest);
      clearTimeout(leaveNode);
    },
  };
}

export function bindAuroraEvents(source, model) {
  const listeners = [
    "execution_start", "executing", "progress", "execution_success", "execution_error", "execution_interrupted", "reconnecting",
  ].map(type => {
    const listen = event => model.receive(type, event.detail ?? {});
    source.addEventListener(type, listen);
    return [type, listen];
  });
  return () => {
    for (const [type, listener] of listeners) source.removeEventListener(type, listener);
  };
}

export function auroraStatus(state) {
  if (state.mode === "running") {
    return state.total
      ? { title: "采样中", signal: "SAMPLING", note: "采样 " + state.step + " / " + state.total }
      : { title: "节点执行中", signal: "EXECUTING", note: "工作流运行中" };
  }
  if (state.mode === "success") return { title: "捕获一颗星", signal: "STAR CAUGHT", note: "出图完成" };
  if (state.mode === "error") return { title: "检测到故障", signal: "SIGNAL LOST", note: state.node || "工作流执行失败" };
  if (state.mode === "interrupted") return { title: "信号暂停", signal: "INTERRUPTED", note: "出图中断" };
  return { title: "正在待机", signal: "STANDBY", note: "等待下一次出图" };
}
