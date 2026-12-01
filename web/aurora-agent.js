function agentText(value, limit = 120) {
  return String(value ?? "").slice(0, limit);
}

export function auroraWorkflowContext(app, run) {
  const graph = app.canvas?.subgraph ?? app.graph;
  const graphNodes = graph?._nodes ?? [];
  const nodes = graphNodes.slice(0, 60).map(node => ({
    id: String(node.id),
    title: agentText(node.title || node.type),
    type: agentText(node.type),
    from: (node.inputs ?? []).flatMap(input => {
      if (input.link == null) return [];
      const link = graph.getLink?.(input.link) ?? graph.links?.[input.link];
      return link?.origin_id != null ? [String(link.origin_id)] : [];
    }).slice(0, 20),
  }));
  return { nodes, nodeCount: graphNodes.length, run: run ?? null };
}

export function auroraAgentReply(question, context) {
  const { nodes, nodeCount, run } = context;
  const input = question.trim();
  const locate = input.match(/^(?:请)?(?:帮我)?(?:定位(?:到|一下)?|跳到|找到|找一下)\s*([\s\S]*?)\s*[。？！?!]?$/);
  const currentId = run?.nodeId?.split(":").at(-1);
  const current = nodes.find(node => node.id === currentId);
  if (locate) {
    const query = locate[1].replace(/^节点\s*/, "").trim().toLowerCase();
    const matches = /^(当前|执行中|上次出错|报错|失败)(的)?(节点)?$/.test(query) ? (current ? [current] : [])
      : query ? nodes.filter(node => node.id === query.replace(/^#/, "") || [node.title, node.type].some(value => value.toLowerCase().includes(query))).slice(0, 6) : [];
    if (!matches.length) return { text: query ? "在当前画布里没找到对应节点。可以输入节点编号或名称。" : "告诉我节点名称，例如「定位 KSampler」。" };
    return { text: matches.length === 1 ? "找到了「" + matches[0].title + "」。" : "找到了 " + matches.length + " 个匹配节点。", actions: matches };
  }
  if (/报错|失败|故障|出错|error|排查|诊断/.test(input)) {
    if (run?.mode !== "error") return { text: "当前工作流没有我捕获到的执行错误。" };
    const issue = run.message || "ComfyUI 没有提供详细错误。";
    let hint = "可以先核对出错节点的输入，再查看 ComfyUI 的完整错误报告。";
    if (/out of memory|显存|cuda.*memory/i.test(issue)) hint = "错误显示显存不足。可以先试着减小分辨率或批量。";
    else if (/size mismatch|shape|dimension|mat1 and mat2|tensor.*size/i.test(issue)) hint = "错误涉及张量维度。检查上游模型、latent 或图像是否与节点要求匹配。";
    else if (/no such file|file not found|does not exist|not found|找不到/i.test(issue)) hint = "错误涉及找不到资源。检查节点选择的模型或文件。";
    return { text: "「" + (run.node || current?.title || "执行节点") + "」报错。\n" + issue + "\n\n" + hint, actions: current ? [current] : [] };
  }
  if (/^(?:请)?(?:帮我)?(?:运行|执行|开始出图|开始运行|提交)(?:一下)?(?:当前)?(?:这个)?(?:工作流|出图|任务)?[。！!]?$/i.test(input)) {
    return { text: "可以用下方按钮把当前工作流提交到 ComfyUI 队列。", run: true };
  }
  if (/进度|跑到哪|执行到哪|状态|跑完|running|status/.test(input)) {
    if (run?.mode === "running") {
      const steps = run.total ? "，进度 " + run.step + " / " + run.total : "";
      return { text: (current ? "正在运行「" + current.title + "」" : "工作流正在运行") + steps + "。", actions: current ? [current] : [] };
    }
    if (run?.mode === "error") return auroraAgentReply("为什么失败", context);
    if (run?.mode === "interrupted") return { text: "上一次执行已中断。" };
    if (run?.mode === "success") return { text: "上一次工作流已完成，极光猫收下了一颗星。" };
    return { text: "当前工作流还没有我捕获到的运行记录，极光猫正在待机。" };
  }
  if (/^(?:请)?(?:帮我)?(?:解释|总结|看看|介绍)(?:一下)?(?:当前|这个)?(?:工作流|链路)[。？?]?$|做了什么|都有什么节点|^workflow$|^怎么出图[？?]?$/.test(input)) {
    const useful = nodes.filter(node => node.type !== "CloserAIAuroraCat");
    if (!useful.length) return { text: "当前画布里还没有可分析的工作流节点。" };
    const byId = new Map(useful.map(node => [node.id, node.title]));
    const connected = useful.filter(node => node.from.some(id => byId.has(id))).slice(0, 5);
    const lines = connected.length
      ? connected.map(node => node.from.filter(id => byId.has(id)).slice(0, 3).map(id => byId.get(id)).join("、") + " → " + node.title)
      : useful.slice(0, 5).map(node => node.title);
    return { text: "当前画布有 " + nodeCount + " 个节点。\n" + lines.join("\n"), actions: (connected.length ? connected : useful).slice(0, 4) };
  }
  return null;
}

export function createAuroraAgent({ context, scope = () => null, locate, queue, askModel, automation, probe, apiConfig, onThinking = () => {}, demo = false, onClose } = {}) {
  const panel = document.createElement("section");
  panel.className = "aurora-agent";
  panel.setAttribute("aria-label", "极光猫 Agent");
  panel.hidden = !demo;
  panel.innerHTML = `
    <div class="aurora-agent-head">
      <div><span class="aurora-agent-kicker">closerAI</span><h2>极光猫 Agent</h2></div>
      <div class="aurora-agent-head-actions">
        <button type="button" class="aurora-agent-settings" aria-label="Agent 设置" aria-expanded="false" title="Agent 设置">⚙</button>
        <button type="button" class="aurora-agent-close" aria-label="关闭 Agent" title="关闭 Agent">×</button>
      </div>
    </div>
    <div class="aurora-agent-connect" hidden>
      <label>连接<select aria-label="Agent 连接"><option value="auto">自动发现</option><option value="api">第三方 API</option><option value="codex">本地 Codex</option><option value="hermes">Hermes 本地 Agent</option><option value="ollama">Ollama</option></select></label>
      <label>执行模式<select aria-label="工作流执行模式"><option value="preview">先看改动</option><option value="auto">自动执行</option></select></label>
      <button type="button" class="aurora-agent-probe">检测连接</button>
      <small class="aurora-agent-provider" aria-live="polite"></small>
      <details class="aurora-api-config" hidden>
        <summary>第三方 API 配置</summary>
        <div class="aurora-api-fields">
          <label>Base URL<input name="base_url" placeholder="https://服务地址/v1" spellcheck="false"></label>
          <label>模型 ID<input name="model" placeholder="服务商提供的模型名" spellcheck="false"></label>
          <label>API Key<input name="api_key" type="password" autocomplete="new-password"></label>
          <label class="aurora-api-clear"><input type="checkbox" name="clear_key"> 清除已保存的 Key</label>
          <button type="button" class="aurora-api-save">保存配置</button>
          <small class="aurora-api-feedback" aria-live="polite"></small>
        </div>
      </details>
    </div>
    <div class="aurora-agent-chat">
      <div class="aurora-agent-log" role="log" aria-live="polite"></div>
      <div class="aurora-agent-quick"></div>
      <div class="aurora-agent-form">
        <input maxlength="1600" aria-label="问极光猫" placeholder="问极光猫当前工作流">
        <button type="button" class="aurora-agent-send">发送</button>
      </div>
    </div>`;
  const field = panel.querySelector(".aurora-agent-form input");
  const submit = panel.querySelector(".aurora-agent-send");
  const log = panel.querySelector(".aurora-agent-log");
  const quick = panel.querySelector(".aurora-agent-quick");
  const connections = panel.querySelector(".aurora-agent-connect");
  const chat = panel.querySelector(".aurora-agent-chat");
  const heading = panel.querySelector("h2");
  const settingsButton = panel.querySelector(".aurora-agent-settings");
  const provider = connections.querySelector("select");
  const mode = connections.querySelector('[aria-label="工作流执行模式"]');
  const providerStatus = connections.querySelector(".aurora-agent-provider");
  const probeButton = connections.querySelector(".aurora-agent-probe");
  const apiSettings = connections.querySelector(".aurora-api-config");
  const apiFeedback = apiSettings.querySelector(".aurora-api-feedback");
  const apiFields = Object.fromEntries(Array.from(apiSettings.querySelectorAll("input"), input => [input.name, input]));
  const apiSave = apiSettings.querySelector(".aurora-api-save");
  settingsButton.hidden = !automation;
  apiSettings.hidden = !apiConfig;
  let probed = false;
  function showSettings(open) {
    connections.hidden = !open;
    chat.hidden = open;
    heading.textContent = open ? "Agent 设置" : "极光猫 Agent";
    const label = open ? "返回聊天" : "Agent 设置";
    settingsButton.textContent = open ? "←" : "⚙";
    settingsButton.setAttribute("aria-label", label);
    settingsButton.setAttribute("aria-expanded", String(open));
    settingsButton.title = label;
    if (open && !probed) {
      probed = true;
      checkProviders();
    }
  }
  settingsButton.addEventListener("click", () => showSettings(connections.hidden));
  panel.addEventListener("keydown", event => {
    if (event.key === "Escape" && !connections.hidden) {
      event.preventDefault();
      event.stopPropagation();
      showSettings(false);
      settingsButton.focus();
    }
  });
  function applyApiConfig(config) {
    apiFields.base_url.value = config.base_url;
    apiFields.model.value = config.model;
    apiFields.api_key.value = "";
    apiFields.api_key.placeholder = config.has_key ? "地址不变时，留空保留 Key" : "输入服务商 API Key";
    apiFields.clear_key.checked = false;
  }
  if (apiConfig) {
    apiSettings.addEventListener("toggle", async () => {
      if (!apiSettings.open) return;
      try {
        const config = await apiConfig();
        applyApiConfig(config);
        apiFeedback.textContent = config.environment ? "启动环境中的配置优先。" : "";
      } catch (error) { apiFeedback.textContent = error.message; }
    });
    apiSave.addEventListener("click", async () => {
      apiSave.disabled = true;
      try {
        const result = await apiConfig({ base_url: apiFields.base_url.value, model: apiFields.model.value,
          api_key: apiFields.api_key.value, clear_key: apiFields.clear_key.checked });
        applyApiConfig(result);
        apiFeedback.textContent = result.environment ? "已保存。启动环境中的配置优先。" : "已保存第三方 API。";
        provider.value = "api";
        provider.dispatchEvent(new Event("change"));
      } catch (error) { apiFeedback.textContent = error.message; }
      finally { apiSave.disabled = false; }
    });
  }
  if (automation) {
    try {
      const saved = localStorage.getItem("closerai.auroracat.provider");
      if (Array.from(provider.options).some(option => option.value === saved)) provider.value = saved;
    } catch {}
    provider.addEventListener("change", () => {
      try { localStorage.setItem("closerai.auroracat.provider", provider.value); } catch {}
      checkProviders();
    });
    probeButton.addEventListener("click", checkProviders);
  }
  let busy = false;
  let running = false;
  let historyScope;
  const history = [];

  function add(role, value) {
    const entry = document.createElement("div");
    entry.className = "aurora-agent-message";
    entry.dataset.role = role;
    const paragraph = document.createElement("p");
    paragraph.textContent = value;
    entry.append(paragraph);
    log.append(entry);
    if (log.childElementCount > 30) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
    return entry;
  }

  function link(entry, label, callback) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "aurora-agent-tool";
    button.textContent = label;
    button.addEventListener("click", callback);
    entry.append(button);
    return button;
  }

  async function checkProviders() {
    if (!probe || probeButton.disabled) return;
    probeButton.disabled = true;
    providerStatus.textContent = "检测中…";
    try {
      const providers = await probe();
      const available = item => ["available", "configured", "detected"].includes(item.status);
      const chosen = provider.value === "auto"
        ? ["hermes", "ollama", "api", "codex"].map(id => providers.find(item => item.id === id)).find(item => item && available(item))
        : providers.find(item => item.id === provider.value);
      providerStatus.textContent = chosen && available(chosen)
        ? chosen.label + " · " + chosen.model + (chosen.status === "configured" ? " · 已配置" : " · 已发现")
        : chosen?.error || "等待本机服务或 API 配置";
    } catch {
      providerStatus.textContent = "连接检测暂不可用";
    } finally {
      probeButton.disabled = false;
    }
  }

  async function executeTask(task, shouldRun) {
    if (running) return;
    running = true;
    try {
      await automation.execute(task, { shouldRun, report: line => add("assistant", line) });
    } catch (error) {
      add("assistant", agentText(error?.message || error, 800));
    } finally {
      running = false;
    }
    if (automation.undoReady()) {
      link(add("assistant", "可以撤销本次 Agent 改图。"), "撤销改动", () => {
        try { automation.undo(); add("assistant", "已撤销 Agent 的画布改动。"); }
        catch (error) { add("assistant", error.message); }
      });
    }
  }

  function renderReply(reply, origin, autoExecute = false) {
    const entry = add("assistant", reply.text);
    for (const node of reply.actions ?? []) {
      link(entry, "定位 " + node.title, () => {
        if (scope() !== origin) {
          add("assistant", "请切回提问时的工作流，或重新询问当前画布。");
          return;
        }
        const found = locate(node);
        if (!found) add("assistant", "这个节点已不在当前画布。");
      });
    }
    if (reply.task) {
      const changes = document.createElement("details");
      const headline = document.createElement("summary");
      headline.textContent = reply.task.plan.descriptions.length + " 项画布改动";
      const lines = document.createElement("p");
      lines.textContent = reply.task.plan.descriptions.join("\n");
      changes.append(headline, lines);
      entry.append(changes);
      if (autoExecute) {
        void executeTask(reply.task, true);
      } else {
        const apply = shouldRun => {
          applyOnly.disabled = applyAndRun.disabled = true;
          void executeTask(reply.task, shouldRun);
        };
        const applyOnly = link(entry, "应用改动", () => apply(false));
        const applyAndRun = link(entry, "应用并运行", () => apply(true));
      }
    }
    if (reply.run) {
      link(entry, "运行当前工作流", async event => {
        if (running) return;
        if (scope() !== origin) {
          add("assistant", "工作流已切换。请对当前画布重新发起运行请求。");
          return;
        }
        running = true;
        const button = event.currentTarget;
        button.disabled = true;
        const previous = button.textContent;
        button.textContent = "正在提交";
        try {
          const queued = await queue();
          add("assistant", queued ? "已提交到队列。" : "提交失败。请查看 ComfyUI 的校验详情。");
        } catch (error) {
          add("assistant", "提交失败。 " + agentText(error?.message, 320));
        } finally {
          running = false;
          button.disabled = false;
          button.textContent = previous;
        }
      });
    }
    log.scrollTop = log.scrollHeight;
  }

  async function ask(question) {
    if (!question || busy) return;
    field.value = "";
    add("user", question);
    const origin = scope();
    if (origin !== historyScope) {
      historyScope = origin;
      history.length = 0;
    }
    const snapshot = context();
    const prior = history.slice(-8);
    const edit = automation && /搭建|搭(?:个|一|好|下)|构建|创建|加(?:个|一|上|入)|新增|添加|修复|改成|改一下|调整|接到|接上|连接|修改|生成.{0,20}工作流|帮我.{0,12}(?:做|搭|改)|\b(?:build|create|fix|add)\b/i.test(question);
    const autoExecute = edit && mode.value === "auto";
    let reply = edit ? null : auroraAgentReply(question, snapshot);
    if (!reply) {
      if (!askModel) {
        reply = { text: "试试问「现在跑到哪了」「这个工作流做了什么」「为什么失败」或输入「定位 KSampler」。" };
      } else {
        busy = true;
        submit.disabled = true;
        onThinking(true);
        const pending = add("assistant", "正在查看工作流…");
        try {
          reply = automation ? await automation.plan(question, snapshot, prior, provider.value)
            : await askModel(question, snapshot, prior, provider.value);
          const labels = { codex: "本地 Codex", api: "第三方 API", hermes: "Hermes", ollama: "Ollama" };
          if (reply.provider && reply.model) providerStatus.textContent = labels[reply.provider] + " · " + reply.model + " · 已回复";
        } catch (error) {
          reply = { text: agentText(error?.message || "本机模型暂不可用。", 280) + " 你可以继续问我执行进度、工作流、报错或节点定位。" };
        } finally {
          pending.remove();
          busy = false;
          submit.disabled = false;
          onThinking(false);
        }
      }
    }
    renderReply(reply, origin, autoExecute);
    history.push({ role: "user", content: question }, { role: "assistant", content: reply.text });
    if (history.length > 12) history.splice(0, history.length - 12);
  }

  const prompts = ["跑到哪了", "解释工作流", "为什么失败", "运行工作流"];
  if (automation) prompts.push("修复当前工作流");
  for (const prompt of prompts) link(quick, prompt, () => ask(prompt));
  submit.addEventListener("click", () => ask(field.value.trim()));
  field.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    ask(field.value.trim());
  });
  panel.querySelector(".aurora-agent-close").hidden = demo;
  panel.querySelector(".aurora-agent-close").addEventListener("click", () => onClose?.());
  add("assistant", demo ? "我能查看这条模拟工作流。问我进度，或者说「定位 KSampler」。"
    : "我能查看当前画布和执行情况。比如「定位 KSampler」或「为什么失败」。");
  return {
    panel,
    closeSettings() { showSettings(false); },
    focus() {
      (connections.hidden ? field : settingsButton).focus({ preventScroll: true });
    },
  };
}
