import { applyAuroraPlan, auroraCatalogSlice, auroraGraphVersion, auroraNodeInputs, prepareAuroraPlan } from "./aurora-workflow.js";

function failureFrom(detail) {
  if (detail?.exception_message) return String(detail.exception_message).slice(0, 1400);
  const issues = Object.entries(detail?.node_errors ?? {}).slice(0, 8).flatMap(([id, node]) =>
    (node.errors ?? []).slice(0, 3).map(({ message, details }) => "#" + id + " " + [message, details].filter(Boolean).join(" · ")));
  return issues.join("\n").slice(0, 2500) || String(detail?.error?.message ?? detail?.message ?? "ComfyUI 拒绝了该工作流。").slice(0, 1400);
}

export function createAuroraAutomation({ app, api, scope, context, ask, onTrack }) {
  const graphInView = () => app.canvas?.subgraph ?? app.graph;
  let catalog;
  let lastChange;
  let active = false;

  async function getCatalog() {
    catalog ??= api.fetchApi("/object_info", { signal: AbortSignal.timeout(20000) }).then(response => {
      if (!response.ok) throw new Error("无法读取 ComfyUI 节点目录。");
      return response.json();
    }).catch(error => { catalog = null; throw error; });
    return catalog;
  }

  async function request(question, snapshot, history, provider, graph, options = {}) {
    const raw = await getCatalog();
    const query = [];
    const next = () => ask(question, { ...snapshot, nodes: auroraNodeInputs(graph, raw, snapshot),
      catalog: auroraCatalogSlice(raw, question, snapshot, query), ...options,
    }, history, provider);
    let result = await next();
    if (result.lookup?.length) {
      query.push(...result.lookup.filter(item => typeof item === "string" && item.trim()).map(item => item.trim()));
      if (query.length) result = await next();
    }
    return result;
  }

  function undoReady() {
    return !!lastChange && !active && scope() === lastChange.scope && graphInView() === lastChange.graph
      && auroraGraphVersion(lastChange.graph) === lastChange.version;
  }

  function undo() {
    if (!undoReady()) throw new Error("画布已经变化。请使用 ComfyUI 自带的撤销。");
    for (const tx of lastChange.transactions.toReversed()) tx.rollback();
    lastChange = null;
  }

  async function run(graph, origin, report, onPrompt) {
    const version = auroraGraphVersion(graph);
    const data = await app.graphToPrompt(graph);
    if (graph !== app.graph) throw new Error("请从主工作流提交运行。");
    if (scope() !== origin || auroraGraphVersion(graph) !== version) throw new Error("画布在提交前发生变化，请重新发起任务。");
    if (!api.clientId) throw new Error("ComfyUI 实时连接尚未建立。");
    const events = new Map();
    const kinds = ["execution_start", "execution_success", "execution_error", "execution_interrupted"];
    const listeners = kinds.map(type => {
      const listener = ({ detail }) => {
        const id = detail?.prompt_id;
        if (id != null) {
          if (events.size >= 30 && !events.has(String(id))) events.delete(events.keys().next().value);
          events.set(String(id), { type, detail });
          if (type === "execution_start" && String(id) === promptId) onPrompt(promptId);
        }
      };
      api.addEventListener(type, listener);
      return [type, listener];
    });
    let promptId;
    try {
      const response = await api.queuePrompt(0, data);
      promptId = String(response?.prompt_id ?? "");
      if (!promptId) return { failed: true, message: failureFrom(response) };
      onPrompt(promptId);
      report("已提交，等待 ComfyUI 执行。");
      const deadline = Date.now() + 10 * 60_000;
      let nextHistoryCheck = 0;
      while (Date.now() < deadline) {
        const event = events.get(promptId);
        if (event?.type === "execution_success") return { success: true };
        if (event?.type === "execution_interrupted") return { interrupted: true };
        if (event?.type === "execution_error") return { failed: true, message: failureFrom(event.detail), detail: event.detail };
        if (Date.now() >= nextHistoryCheck) {
          nextHistoryCheck = Date.now() + 5000;
          const res = await api.fetchApi("/history/" + encodeURIComponent(promptId), { signal: AbortSignal.timeout(5000) }).catch(() => null);
          if (res?.ok) {
            const item = (await res.json().catch(() => null))?.[promptId];
            if (item?.status?.completed && item.status.status_str === "success") return { success: true };
            const final = item?.status?.messages?.find(([name]) => name === "execution_error" || name === "execution_interrupted");
            if (final) return final[0] === "execution_interrupted" ? { interrupted: true }
              : { failed: true, message: failureFrom(final[1]), detail: final[1] };
          }
        }
        await new Promise(resolve => setTimeout(resolve, 350));
      }
      return { pending: true };
    } catch (error) {
      // API validation failures have node errors. Transport failures must not trigger a duplicate submission.
      const detail = error?.response ?? error?.data ?? error;
      if (!promptId && (detail?.node_errors || detail?.error)) return { failed: true, message: failureFrom(detail), detail };
      throw error;
    } finally {
      for (const [type, handler] of listeners) api.removeEventListener(type, handler);
    }
  }

  async function execute(task, { shouldRun, report = () => {} }) {
    if (active) throw new Error("极光猫正在处理另一项工作流任务。");
    if (scope() !== task.scope || graphInView() !== task.graph || auroraGraphVersion(task.graph) !== task.version) {
      throw new Error("画布已发生变化，请重新生成计划。");
    }
    if (shouldRun && task.graph !== app.graph) throw new Error("请在主工作流里运行，子图仍可单独应用修改。");
    active = true;
    const transactions = [];
    function apply(plan) {
      const tx = applyAuroraPlan(task.graph, plan, app.canvas);
      transactions.push(tx);
      lastChange = { scope: task.scope, graph: task.graph, version: auroraGraphVersion(task.graph), transactions };
      if (tx.firstNode) app.canvas.centerOnNode(tx.firstNode);
    }

    try {
      apply(task.plan);
      report("已应用 " + task.plan.descriptions.length + " 项画布改动。");
      if (!shouldRun) return;
      const first = await run(task.graph, task.scope, report, id => onTrack?.(id, task.scope));
      if (first.success) { report("工作流运行成功。"); return; }
      if (first.interrupted) { report("工作流已中断。"); return; }
      if (first.pending) { report("工作流仍在队列中，可以在 ComfyUI 里继续查看。"); return; }
      report("运行失败。" + first.message);
      if (scope() !== task.scope || auroraGraphVersion(task.graph) !== lastChange.version) {
        report("画布已发生变化。请在当前画布重新发起修复。");
        return;
      }
      report("正在根据执行错误生成修复。");
      const version = lastChange.version;
      const result = await request(task.question, context(), [], task.provider, task.graph, {
        repair: { message: first.message, nodeId: String(first.detail?.node_id ?? ""), nodeType: first.detail?.node_type },
        attempt: "修复上次提交失败。仅更改解决此错误所需的节点。",
      });
      if (scope() !== task.scope || auroraGraphVersion(task.graph) !== version) throw new Error("画布在生成修复时发生变化。");
      if (!result.operations?.length) { report(result.answer); return; }
      const repair = prepareAuroraPlan({ graph: task.graph, catalog: await getCatalog(), operations: result.operations, lite: window.LiteGraph });
      apply(repair);
      report("已应用修复。\n" + repair.descriptions.join("\n"));
      const second = await run(task.graph, task.scope, report, id => onTrack?.(id, task.scope));
      if (second.success) report("修复后运行成功。");
      else if (second.failed) report("修复后仍失败。" + second.message);
      else report(second.interrupted ? "重试已中断。" : "重试仍在队列中。");
    } finally {
      active = false;
    }
  }

  async function plan(question, snapshot, history, provider) {
    const origin = scope();
    const graph = graphInView();
    const version = auroraGraphVersion(graph);
    const result = await request(question, snapshot, history, provider, graph);
    if (!result.operations?.length) return result;
    if (scope() !== origin || graphInView() !== graph || auroraGraphVersion(graph) !== version) {
      throw new Error("画布在生成计划时发生变化，请重新发起任务。");
    }
    const ready = prepareAuroraPlan({ graph, catalog: await getCatalog(), operations: result.operations, lite: window.LiteGraph });
    return { ...result, task: { scope: origin, graph, version, question, provider: result.provider, plan: ready } };
  }

  return { plan, execute, undo, undoReady };
}
