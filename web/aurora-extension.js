import { bindAuroraEvents, createAuroraModel, auroraStatus } from "./aurora-model.js";
import { createAuroraRenderer } from "./aurora-renderer.js";
import { dafeiyuFiles } from "./aurora-dafeiyu.js";
import { createAuroraHop } from "./aurora-hop.js";
import { auroraNodePerch } from "./aurora-node-perch.js";
import { auroraActions, auroraMenu, auroraActionAt, createAuroraCompanion } from "./aurora-companion.js";
import { auroraWorkflowContext, createAuroraAgent } from "./aurora-agent.js";
import { createAuroraAutomation } from "./aurora-automation.js";
import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const storageKey = "closerai.auroracat.v1";
const visibleId = "closerAI.AuroraCat.Enabled";
const followId = "closerAI.AuroraCat.FollowNodes";
const inputId = "closerAI.AuroraCat.InputEcho";
const modelId = "closerAI.AuroraCat.OllamaModel";
const characterId = "closerAI.AuroraCat.Character";
const petWidthId = "closerAI.AuroraCat.PetWidth";
const edgeId = "closerAI.AuroraCat.EdgeDock";
const fishMotionId = "closerAI.AuroraCat.FishMotion";
const fishEffectsId = "closerAI.AuroraCat.FishEffects";
const sidebarId = "closerAI.AuroraCat.Sidebar";
const petSize = { min: 150, max: 360, step: 2, default: 224 };
const settings = () => app.extensionManager.setting;
let widget;

function cycleCharacter() {
  const store = settings();
  return store.set(characterId, store.get(characterId) === "fish" ? "cat" : "fish");
}

function save(key, value) {
  try { localStorage.setItem(storageKey + "." + key, JSON.stringify(value)); } catch {}
}

function load(key) {
  try { return JSON.parse(localStorage.getItem(storageKey + "." + key)); } catch { return null; }
}

function mount() {
  const host = document.createElement("aside");
  host.setAttribute("aria-label", "极光猫");
  host.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;transform-origin:top left";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      :host { z-index:900; }
      :host([hidden]) { display:none; }
      .pet { color:#f3effc; font:13px/1.4 system-ui,sans-serif; width:min(var(--aurora-pet-width, 224px), 70vw); position:relative; }
      .cat { all:unset; display:block; width:100%; aspect-ratio:360/306; cursor:grab; position:relative; pointer-events:auto; touch-action:none; clip-path:polygon(8% 38%, 25% 34%, 33% 9%, 78% 12%, 82% 33%, 77% 54%, 69% 65%, 87% 78%, 88% 91%, 15% 94%, 11% 82%, 28% 66%, 11% 58%); }
      .cat:active { cursor:grabbing; }
      :host([data-node]) .cat, :host([data-node]) .cat:active { cursor:pointer; }
      :host([data-character=fish]) .cat { clip-path:polygon(18% 8%,73% 8%,78% 42%,97% 46%,99% 72%,90% 94%,10% 94%,10% 73%,20% 56%); }
      :host([data-node]) .pet:not(:focus-within) .cat { pointer-events:none; }
      .cat:focus-visible canvas { filter:drop-shadow(0 0 4px #ffd48d); }
      canvas { display:block; width:100%; height:100%; pointer-events:none; }
      :host([data-edge]) { z-index:1001; clip-path:inset(0 var(--aurora-clip-right,0px) 0 var(--aurora-clip-left,0px)); }
      :host([data-edge][data-character]) .cat { clip-path:inset(14% 0 18%); cursor:pointer; }
      :host([data-edge]) :is(.pet-tools,.status) { visibility:hidden; }
      :host([data-edge]) canvas { transform:translateX(var(--peek-shift)) rotate(var(--peek-angle)); transform-origin:50% 56%; }
      :host([data-edge=left]) { --peek-angle:64deg; --peek-shift:13%; }
      :host([data-edge=right]) { --peek-angle:-64deg; --peek-shift:-13%; }
      @media (prefers-reduced-motion:no-preference) {
        :host([data-edge]) canvas { animation:aurora-peek .25s ease-out both; }
        @keyframes aurora-peek { from { opacity:.45; scale:.9; } to { opacity:1; scale:1; } }
      }
      .pet-tools { position:absolute; z-index:1; top:clamp(13px, 14%, 32px); right:4px; display:flex; gap:5px; }
      .pet-tools button { pointer-events:none; cursor:pointer; display:grid; place-items:center; width:27px; height:27px; padding:0; border-radius:50%; border:1px solid #abc0ff64; background:#141a31; color:#f1eaff; font:16px/1 system-ui,sans-serif; opacity:0; transition:opacity .16s; }
      .pet:hover .pet-tools button, .pet:has(:focus-visible, .actions:not([hidden])) .pet-tools button { opacity:1; pointer-events:auto; }
      .pet:hover .pet-tools, .pet:has(.actions:not([hidden])) .pet-tools { pointer-events:auto; }
      .pet-tools button:hover { background:#253c59; border-color:#bbdaf9; }
      .pet-tools .character-toggle { font-size:17px; }
      .pet-tools .actions-toggle { font-size:13px; }
      :host([data-node]) .actions-toggle, :host([data-node]) .agent-toggle { display:none; }
      .actions {
        pointer-events:auto; position:absolute; z-index:2; width:min(227px,100%); inset:auto 0 calc(100% - 26px) auto;
        box-sizing:border-box; overflow:auto; padding:9px; border:1px solid #7b89b7;
        border-radius:10px; color:#fff2e1; background:#151f38; box-shadow:0 10px 26px #080c1d80;
      }
      :host([data-menu-below]) .actions { top:calc(100% - 1px); bottom:auto; }
      .actions-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin:0 0 6px; padding-left:4px; color:#f8d7b0; font-size:12px; }
      .actions-close { display:grid; place-items:center; min-width:27px; min-height:25px; padding:0; border:1px solid #536488; border-radius:5px; color:inherit; background:#252e4b; cursor:pointer; font:16px/1 system-ui,sans-serif; }
      .actions-close:hover { background:#3a496b; }
      .actions-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px; }
      .actions-grid button { min-height:28px; padding:2px 4px; border:1px solid #536488; border-radius:5px; background:#252e4b; color:inherit; font:inherit; cursor:pointer; }
      .actions-grid button:hover { color:#22243a; background:#ffd6ac; }
      @media (pointer:coarse) { .pet-tools { gap:3px; } .pet-tools button { opacity:1; pointer-events:auto; width:34px; height:38px; } .actions-grid button { min-height:40px; } }
      .status { background:#12182ef5; border:1px solid #a7aaff50; border-radius:11px; color:#efe8fa; display:flex; justify-content:space-between; align-items:center; gap:7px; padding:6px 10px; margin:-10px auto 0; width:max-content; max-width:calc(100% - 20px); position:relative; }
      .status[data-active] { pointer-events:auto; cursor:pointer; }
      .status[data-mode=error] { border-color:#ff9a816d; }
      .status span:first-child { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .stars { color:#ffd59b; white-space:nowrap; font-variant-numeric:tabular-nums; }
      output { pointer-events:auto; box-sizing:border-box; width:min(265px,80vw); max-height:155px; overflow:auto; position:absolute; bottom:calc(100% + 3px); right:0; padding:10px; background:#1a1d32; color:#ffe1d8; border:1px solid #ff9a816d; border-radius:8px; white-space:pre-wrap; overflow-wrap:anywhere; }
      [hidden] { display:none; }
      :focus-visible { outline:2px solid #ffda98; outline-offset:2px; }
    </style>
    <div class="pet">
      <button class="cat" type="button" aria-label="摸摸极光猫，也可以拖动" title="点头、鼻子、下巴或尾巴 · 右键打开动作"><canvas aria-hidden="true"></canvas></button>
      <div class="pet-tools" role="group" aria-label="桌宠快捷操作">
        <button class="character-toggle" type="button" aria-label="切换到大肥鱼" title="切换到大肥鱼"><span aria-hidden="true">⇄</span></button>
        <button class="agent-toggle" type="button" aria-label="打开极光猫 Agent" aria-expanded="false" title="打开极光猫 Agent">✦</button>
        <button class="actions-toggle" type="button" aria-label="桌宠动作" aria-expanded="false" aria-controls="aurora-actions" title="桌宠动作">···</button>
        <button class="hide" type="button" aria-label="隐藏桌宠" title="隐藏桌宠">×</button>
      </div>
      <div class="actions" id="aurora-actions" aria-label="桌宠动作" hidden>
        <div class="actions-head"><strong>桌宠动作</strong><button class="actions-close" type="button" aria-label="关闭动作菜单" title="关闭动作菜单">×</button></div>
        <div class="actions-grid"></div>
      </div>
      <button class="status" type="button" aria-expanded="false" tabindex="-1" disabled>
        <span>正在待机</span><span class="stars" title="已收集的星星">✦ 0</span>
      </button>
      <output hidden></output>
    </div>`;
  const cat = root.querySelector(".cat");
  const canvas = root.querySelector("canvas");
  const status = root.querySelector(".status");
  const feedback = root.querySelector("output");
  const actionPanel = root.querySelector(".actions");
  const actionToggle = root.querySelector(".actions-toggle");
  const actionGrid = root.querySelector(".actions-grid");
  const agentToggle = root.querySelector(".agent-toggle");
  const characterToggle = root.querySelector(".character-toggle");
  characterToggle.addEventListener("click", cycleCharacter);
  document.body.append(host);
  const fishSources = Object.fromEntries(Object.entries(dafeiyuFiles).map(([mood, file]) => [
    mood, new URL("./assets/dafeiyu/" + file, import.meta.url).href,
  ]));
  const renderer = createAuroraRenderer(canvas, { fps: 24, fishSources });
  let character = "cat";
  const hop = createAuroraHop();
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let runWorkflow;
  let lastRun;
  let manualFocus;
  let focusTimer = 0;
  let currentCaption = "";
  let placement;
  let actionCue = "";
  let activeAction = "";
  const companion = createAuroraCompanion(renderer, {
    onCue(cue, kind, sleeping) {
      actionCue = cue;
      activeAction = kind;
      if (kind) host.dataset.action = kind;
      else host.removeAttribute("data-action");
      actionGrid.querySelector("[data-kind=nap]").textContent = auroraActions[sleeping ? "wake" : "nap"].label;
      queuePlacement();
    },
  });

  const workflow = () => app.extensionManager.workflow?.activeWorkflow ?? app.graph;
  const scope = () => app.canvas?.subgraph ?? workflow();
  const agentContext = () => auroraWorkflowContext(app, workflow() === runWorkflow ? lastRun : null);
  const runOwners = new Map();
  async function askProvider(question, context, history, provider) {
    const response = await api.fetchApi("/closerai/aurora/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, context, history, provider, model: settings().get(modelId) }),
      signal: AbortSignal.timeout(115000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || typeof result.answer !== "string") throw new Error(result.error || "Agent 接口暂不可用。");
    const actions = Array.isArray(result.nodeIds)
      ? context.nodes.filter(node => result.nodeIds.slice(0, 3).includes(node.id))
      : [];
    return { ...result, text: result.answer, actions };
  }
  const automation = createAuroraAutomation({ app, api, scope, context: agentContext, ask: askProvider,
    onTrack(id, owner) {
      if (runOwners.size >= 12) runOwners.delete(runOwners.keys().next().value);
      runOwners.set(id, owner);
      if (model.current().mode === "running" && lastPromptId === id) runWorkflow = owner;
    },
  });
  const agentHost = document.createElement("aside");
  const sidebar = app.extensionManager.sidebarTab;
  const useNativeSidebar = typeof sidebar?.registerSidebarTab === "function" && typeof sidebar.toggleSidebarTab === "function";
  let sidebarPanel;
  let sidebarRail;
  agentHost.style.cssText = "position:fixed;right:16px;bottom:65px;width:min(350px,calc(100vw - 32px));z-index:1100";
  const agentRoot = agentHost.attachShadow({ mode: "open" });
  const agentStyles = document.createElement("link");
  agentStyles.rel = "stylesheet";
  agentStyles.href = new URL("./aurora-agent.css", import.meta.url).href;
  const agent = createAuroraAgent({
    scope,
    context: agentContext,
    automation,
    async apiConfig(payload) {
      const response = await api.fetchApi("/closerai/aurora/api-config", payload ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      } : {});
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Agent 配置暂不可用。");
      return result;
    },
    async probe() {
      const response = await api.fetchApi("/closerai/aurora/providers", { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error("连接检测暂不可用");
      return (await response.json()).providers;
    },
    locate(target) {
      const graph = app.canvas?.subgraph ?? app.graph;
      const node = graph?.getNodeById(target.id);
      if (!node || node.type !== target.type) return false;
      app.canvas.centerOnNode(node);
      app.canvas.setDirty(true, true);
      manualFocus = { id: target.id, scope: graph };
      clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        manualFocus = null;
        queuePlacement();
      }, 1900);
      queuePlacement();
      return true;
    },
    queue: () => app.queuePrompt(0, 1),
    askModel: askProvider,
    onThinking(thinking) {
      if (model.current().mode === "idle" && !host.hidden) companion.perform(thinking ? "think" : "ready", true);
    },
    onClose: () => showAgent(false),
  });
  agentRoot.append(agentStyles, agent.panel);
  if (!useNativeSidebar) document.body.append(agentHost);
  let controls;

  function showAgent(open) {
    if (useNativeSidebar) {
      if ((sidebar.activeSidebarTabId === sidebarId) !== open) sidebar.toggleSidebarTab(sidebarId);
      return;
    }
    if (!open) agent.closeSettings();
    agent.panel.hidden = !open;
    agentToggle.setAttribute("aria-expanded", String(open));
    if (open) agent.focus();
  }

  function toggleAgent() {
    showAgent(useNativeSidebar ? sidebar.activeSidebarTabId !== sidebarId : agent.panel.hidden);
  }

  if (useNativeSidebar) {
    agentHost.style.cssText = "display:block;height:100%;min-height:0;overflow:auto";
    const panel = document.createElement("div");
    panel.className = "aurora-sidebar";
    panel.innerHTML = `
      <section class="aurora-pet-controls" aria-labelledby="aurora-pet-controls-title">
        <header>
          <h2 id="aurora-pet-controls-title"><small>closerAI</small>桌宠控制</h2>
          <button type="button" data-control="close" class="aurora-control-close" aria-label="关闭桌宠面板" title="关闭桌宠面板">×</button>
        </header>
        <label class="aurora-control-row">角色
          <select data-control="character"><option value="cat">极光猫</option><option value="fish">大肥鱼</option></select>
        </label>
        <div class="aurora-control-size">
          <label for="aurora-pet-size">桌宠尺寸</label><output for="aurora-pet-size"></output>
          <input type="range" id="aurora-pet-size" data-control="size" min="${petSize.min}" max="${petSize.max}" step="${petSize.step}">
        </div>
        <div class="aurora-control-options">
          <label><input type="checkbox" data-control="visible">显示桌宠</label>
          <label><input type="checkbox" data-control="follow">跟随节点</label>
          <label title="拖到工作区左边或右边松开，点击露出的角色可展开"><input type="checkbox" data-control="edge">贴边折叠</label>
        </div>
        <button type="button" data-control="actions" class="aurora-control-actions" aria-expanded="false">打开动作菜单</button>
      </section>`;
    controls = Object.fromEntries(Array.from(panel.querySelectorAll("[data-control]"), element => [element.dataset.control, element]));
    controls.sizeValue = panel.querySelector("output");
    controls.close.addEventListener("click", () => showAgent(false));
    controls.actions.addEventListener("click", () => togglePetActions());
    for (const [name, id] of [["visible", visibleId], ["follow", followId], ["edge", edgeId], ["character", characterId]]) {
      const control = controls[name];
      control.addEventListener("change", () => settings().set(id, control.type === "checkbox" ? control.checked : control.value));
    }
    controls.size.addEventListener("input", () => setSize(controls.size.valueAsNumber));
    controls.size.addEventListener("change", () => settings().set(petWidthId, controls.size.valueAsNumber));
    agent.panel.querySelector(".aurora-agent-close").hidden = true;
    agent.panel.classList.add("aurora-agent-sidebar");
    panel.append(agent.panel);
    agentRoot.append(panel);
    sidebar.registerSidebarTab({
      id: sidebarId,
      title: "closerAI 桌宠",
      label: "桌宠",
      tooltip: "打开或隐藏 closerAI 桌宠",
      icon: "icon-[lucide--sparkles]",
      type: "custom",
      async onToggle() {
        const open = sidebar.activeSidebarTabId !== sidebarId;
        if ((settings().get(visibleId) !== false) !== open) await settings().set(visibleId, open);
        showAgent(open);
        return true;
      },
      render(container) {
        container.style.height = "100%";
        container.append(agentHost);
        agent.panel.hidden = false;
        agentToggle.setAttribute("aria-expanded", "true");
        queuePlacement();
      },
      destroy() {
        agent.closeSettings();
        agent.panel.hidden = true;
        agentToggle.setAttribute("aria-expanded", "false");
        agentHost.remove();
        queuePlacement();
      },
    });
  }
  agentToggle.addEventListener("click", toggleAgent);
  agentRoot.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.stopPropagation();
    showAgent(false);
    if (!host.hidden) agentToggle.focus({ preventScroll: true });
  });

  function toggleActions(open, focus = false) {
    actionPanel.hidden = !open;
    if (open) queuePlacement();
    actionToggle.setAttribute("aria-expanded", String(open));
    if (controls) {
      controls.actions.setAttribute("aria-expanded", String(open));
      controls.actions.textContent = open ? "关闭动作菜单" : "打开动作菜单";
    }
    if (open && focus) actionGrid.firstElementChild.focus({ preventScroll: true });
  }

  function closeActions() {
    toggleActions(false);
    const trigger = host.hasAttribute("data-node") && controls?.actions.isConnected ? controls.actions : actionToggle;
    trigger.focus({ preventScroll: true });
  }

  function togglePetActions() {
    if (host.hidden) settings().set(visibleId, true);
    restoreFromEdge();
    toggleActions(actionPanel.hidden, true);
  }

  for (const kind of auroraMenu) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.kind = kind;
    button.textContent = auroraActions[kind].label;
    button.addEventListener("click", () => companion.perform(kind));
    actionGrid.append(button);
  }
  actionToggle.addEventListener("click", () => toggleActions(actionPanel.hidden, true));
  actionPanel.querySelector(".actions-close").addEventListener("click", closeActions);
  host.addEventListener("keydown", event => {
    if (event.key === "Escape" && !actionPanel.hidden) {
      event.stopPropagation();
      closeActions();
    }
  });

  function render(state, reaction) {
    const caption = auroraStatus(state);
    const error = state.mode === "error";
    renderer.setState(state);
    if (state.mode !== "idle") {
      const { mode, nodeId, step, total, node, message } = state;
      lastRun = { mode, nodeId: nodeId ?? lastRun?.nodeId ?? null, step, total, node, message: message.slice(0, 1400) };
    }
    companion.setMode(state.mode);
    if (reaction) renderer.react(reaction);
    status.dataset.mode = state.mode;
    currentCaption = state.mode === "running" ? caption.note : caption.title;
    status.lastElementChild.textContent = "✦ " + state.stars;
    status.toggleAttribute("data-active", error);
    status.disabled = !error;
    status.tabIndex = error ? 0 : -1;
    if (error) {
      feedback.textContent = [state.node, state.message || "查看 ComfyUI 的错误报告以获取详情。"].filter(Boolean).join("\n");
    } else {
      feedback.hidden = true;
      status.setAttribute("aria-expanded", "false");
    }
    queuePlacement();
  }

  let lastPromptId;
  api.addEventListener("execution_start", ({ detail }) => {
    lastPromptId = String(detail?.prompt_id ?? "");
    runWorkflow = runOwners.get(lastPromptId) ?? workflow();
    runOwners.delete(lastPromptId);
    lastRun = null;
    manualFocus = null;
    clearTimeout(focusTimer);
  });
  const model = createAuroraModel({ stars: load("stars"), onUpdate: render, onStar: stars => save("stars", stars) });
  bindAuroraEvents(api, model);
  render(model.current(), "");
  status.addEventListener("click", () => {
    if (model.current().mode !== "error") return;
    feedback.hidden = !feedback.hidden;
    status.setAttribute("aria-expanded", String(!feedback.hidden));
  });
  root.querySelector(".hide").addEventListener("click", () => settings().set(visibleId, false));

  let drag = null;
  let suppressClick = false;
  let followNodes = settings().get(followId) !== false;
  let edgeEnabled = settings().get(edgeId) !== false;
  const stored = load("position");
  let position = stored && Number.isFinite(stored.x) && Number.isFinite(stored.y) ? stored : null;
  let dockSide = position && ["left", "right"].includes(stored.dockSide) && edgeEnabled ? stored.dockSide : null;
  const canvasLayout = app.canvas?.canvas?.closest(".graph-canvas-container");
  const layoutResize = new ResizeObserver(queuePlacement);
  const toolbarPosition = new MutationObserver(queuePlacement);
  let floatingToolbar;
  let minimap;
  if (canvasLayout) {
    layoutResize.observe(canvasLayout);
    const updateWorkspaceElements = () => {
      const rail = canvasLayout.querySelector("nav:has(.side-bar-button)");
      const panel = canvasLayout.querySelector(".side-bar-panel");
      const map = canvasLayout.querySelector(".minimap-main-container");
      if (rail === sidebarRail && panel === sidebarPanel && map === minimap) return;
      for (const previous of [sidebarRail, sidebarPanel, minimap]) if (previous) layoutResize.unobserve(previous);
      for (const current of [rail, panel, map]) if (current) layoutResize.observe(current);
      sidebarRail = rail;
      sidebarPanel = panel;
      minimap = map;
      queuePlacement();
    };
    new MutationObserver(updateWorkspaceElements).observe(canvasLayout, { childList: true, subtree: true });
    updateWorkspaceElements();
  }

  function fitBelowToolbar() {
    const toolbar = agentHost.isConnected ? document.getElementById("workspaceManagerPanel") : null;
    if (toolbar !== floatingToolbar) {
      if (floatingToolbar) layoutResize.unobserve(floatingToolbar);
      toolbarPosition.disconnect();
      floatingToolbar = toolbar;
      if (toolbar) {
        layoutResize.observe(toolbar);
        toolbarPosition.observe(toolbar, { attributes: true, attributeFilter: ["style", "class", "hidden"] });
      }
    }
    if (!agentHost.isConnected) return;
    const panel = agentHost.getBoundingClientRect();
    const bar = toolbar?.getBoundingClientRect();
    const overlaps = bar?.height && bar.left < panel.right && bar.right > panel.left
      && bar.bottom > panel.top && bar.top < panel.top + 56;
    agentHost.style.setProperty("--aurora-toolbar-clearance", (overlaps ? Math.ceil(bar.bottom - panel.top + 5) : 0) + "px");
  }

  function workspaceBounds() {
    const view = canvasLayout?.getBoundingClientRect();
    const bounds = {
      left: Math.max(0, view?.left ?? 0),
      right: Math.min(window.innerWidth, view?.right ?? window.innerWidth),
      top: Math.max(0, view?.top ?? 0),
      bottom: Math.min(window.innerHeight, view?.bottom ?? window.innerHeight),
    };
    for (const sidebarPart of [sidebarRail, sidebarPanel]) {
      const rect = sidebarPart?.getBoundingClientRect();
      if (!rect?.width || !rect.height) continue;
      if (rect.left < window.innerWidth - rect.right) bounds.left = Math.max(bounds.left, rect.right);
      else bounds.right = Math.min(bounds.right, rect.left);
    }
    return bounds;
  }

  function clampHome(x, y, bounds) {
    const left = bounds.left + 8;
    const limitX = Math.max(left, bounds.right - host.offsetWidth - 8);
    const limitY = Math.max(bounds.top, bounds.bottom - host.offsetHeight);
    return { x: Math.max(left, Math.min(limitX, x)), y: Math.max(bounds.top, Math.min(limitY, y)), scale: 1 };
  }

  function updatePetLabel() {
    const name = character === "fish" ? "大肥鱼" : "极光猫";
    const label = dockSide ? "展开" + name : "摸摸" + name + "，也可以拖动";
    cat.setAttribute("aria-label", label);
    cat.title = dockSide ? label : "点头、鼻子、下巴或尾巴 · 右键打开动作";
  }

  function restoreFromEdge() {
    if (!dockSide) return;
    const bounds = workspaceBounds();
    const width = host.offsetWidth || Math.min(Number(settings().get(petWidthId)) || petSize.default, window.innerWidth * .7);
    const x = dockSide === "left" ? bounds.left + 48 : bounds.right - width - 48;
    position = clampHome(x, placement?.y ?? position.y, bounds);
    dockSide = null;
    save("position", position);
    updatePetLabel();
    queuePlacement();
  }

  function setSize(value) {
    const width = Math.max(petSize.min, Math.min(petSize.max, Number(value) || petSize.default));
    host.style.setProperty("--aurora-pet-width", width + "px");
    if (controls) {
      controls.size.value = String(width);
      controls.sizeValue.value = width + " px";
    }
    queuePlacement();
  }

  function queuePlacement() {
    if (!frame && (!host.hidden || (useNativeSidebar && (agentHost.isConnected || floatingToolbar)))) {
      frame = requestAnimationFrame(place);
    }
  }

  function place(now, snap = false) {
    frame = 0;
    if (useNativeSidebar) fitBelowToolbar();
    if (host.hidden) return;
    const state = model.current();
    const currentWorkflow = workflow();
    const graph = app.canvas?.subgraph ?? app.graph;
    const focusedId = manualFocus && manualFocus.scope === graph && state.mode !== "running" ? manualFocus.id : null;
    const followedId = followNodes && runWorkflow === currentWorkflow ? state.nodeId : null;
    const nodeId = focusedId ?? followedId;
    const bounds = workspaceBounds();
    const perch = nodeId !== null && !drag && !dockSide
      ? auroraNodePerch(app, nodeId, host.offsetWidth, host.offsetHeight, bounds)
      : null;
    const home = position ?? {
      x: Math.max(14, Math.min(window.innerWidth * .09, 76)),
      y: bounds.bottom - host.offsetHeight - 28,
    };
    const target = perch ?? clampHome(home.x, home.y, bounds);
    const previousEdge = host.dataset.edge;
    if (dockSide) {
      const width = host.offsetWidth;
      const visible = Math.round(width * .43);
      const hidden = width - visible;
      target.x = dockSide === "left" ? bounds.left - hidden : bounds.right - visible;
      const map = minimap?.getBoundingClientRect();
      if (map?.height && target.x < map.right && target.x + width > map.left && target.y < map.bottom) {
        target.y = Math.max(bounds.top, Math.min(target.y, map.top - host.offsetHeight - 8));
      }
      host.style.setProperty("--aurora-clip-left", (dockSide === "left" ? hidden : 0) + "px");
      host.style.setProperty("--aurora-clip-right", (dockSide === "right" ? hidden : 0) + "px");
      if (previousEdge !== dockSide) host.dataset.edge = dockSide;
    } else if (previousEdge) {
      host.removeAttribute("data-edge");
    }
    const next = hop(target, perch ? nodeId : null, now, snap || motion.matches || !!drag || dockSide !== (previousEdge ?? null));
    renderer.setHopping(!!next.moving);
    if (next !== placement) {
      host.style.left = next.x + "px";
      host.style.top = next.y + "px";
      host.style.transform = next.scale === 1 ? "" : "scale(" + next.scale + ")";
      placement = next;
    }
    if (!actionPanel.hidden) {
      const above = next.y - bounds.top + 26 * next.scale;
      const below = bounds.bottom - next.y - host.offsetHeight * next.scale;
      const height = (actionPanel.scrollHeight + 2) * next.scale;
      const openBelow = above < height && below > above;
      host.toggleAttribute("data-menu-below", openBelow);
      actionPanel.style.maxHeight = Math.max(0, (openBelow ? below : above) / next.scale - 6) + "px";
    }
    if (perch) {
      if (host.dataset.node !== perch.id) host.dataset.node = perch.id;
    } else if (host.hasAttribute("data-node")) {
      host.removeAttribute("data-node");
    }
    const label = perch && state.mode === "running" && !state.total ? perch.label
      : state.mode === "idle" && actionCue ? actionCue : currentCaption;
    if (status.firstElementChild.textContent !== label) status.firstElementChild.textContent = label;
    if ((!dockSide && nodeId !== null) || next.moving) queuePlacement();
  }

  window.addEventListener("resize", queuePlacement);

  cat.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.stopPropagation();
    suppressClick = false;
    if (dockSide || host.hasAttribute("data-node") || (followNodes && model.current().nodeId !== null)) return;
    const box = host.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: box.x, top: box.y, moved: false };
    cat.setPointerCapture(event.pointerId);
  });
  cat.addEventListener("pointermove", event => {
    if (drag?.id === event.pointerId) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (drag.moved || Math.hypot(dx, dy) > 5) {
        if (!drag.moved) renderer.setCarried(true);
        drag.moved = true;
        position = clampHome(drag.left + dx, drag.top + dy, workspaceBounds());
        queuePlacement();
      }
    }
    const box = cat.getBoundingClientRect();
    renderer.lookAt((event.clientX - box.x - box.width / 2) / (box.width / 2), (event.clientY - box.y - box.height / 2) / (box.height / 2));
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    cat.addEventListener(type, event => {
      if (drag?.id !== event.pointerId) return;
      suppressClick = drag.moved;
      if (drag.moved) {
        if (type === "pointerup" && edgeEnabled) {
          const bounds = workspaceBounds();
          const x = drag.left + event.clientX - drag.x;
          if (x <= bounds.left + 18) dockSide = "left";
          else if (x + host.offsetWidth >= bounds.right - 18) dockSide = "right";
          if (dockSide) {
            toggleActions(false);
            feedback.hidden = true;
            status.setAttribute("aria-expanded", "false");
            updatePetLabel();
          }
        }
        save("position", { ...position, dockSide });
        renderer.setCarried(false);
        companion.perform("land");
      }
      drag = null;
      queuePlacement();
    });
  }
  cat.addEventListener("pointerleave", () => renderer.lookAt(0, 0));
  cat.addEventListener("click", event => {
    event.stopPropagation();
    if (!suppressClick || event.detail === 0) {
      if (dockSide) restoreFromEdge();
      else companion.perform(auroraActionAt(canvas, event, character));
    }
    suppressClick = false;
  });
  cat.addEventListener("contextmenu", event => {
    event.preventDefault();
    event.stopPropagation();
    if (dockSide) restoreFromEdge();
    toggleActions(actionPanel.hidden, true);
  });

  function isCanvasInput(event) {
    return event.composedPath()[0] === app.canvas?.canvas;
  }

  document.addEventListener("pointermove", event => {
    if ((activeAction !== "chase" && character !== "fish") || host.hidden || !isCanvasInput(event)) return;
    const box = cat.getBoundingClientRect();
    if (box.width && box.height) renderer.lookAt((event.clientX - box.x) / box.width * 2 - 1, (event.clientY - box.y) / box.height * 2 - 1);
  }, { passive: true });
  document.addEventListener("pointerdown", event => {
    if (!host.hidden && settings().get(inputId) === true && isCanvasInput(event)) {
      if (character === "fish") renderer.input("mouse");
      companion.perform("mouse", false, true);
    }
  }, { capture: true, passive: true });
  document.addEventListener("keydown", event => {
    if (host.hidden || settings().get(inputId) !== true || event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.composedPath()[0];
    if (isCanvasInput(event) || target === document.body) {
      if (character === "fish") {
        const key = event.code === "Space" ? 7 : "QWERTYUI".indexOf((event.code || "").replace("Key", ""));
        renderer.input("keys", key >= 0 && event.code ? key : undefined);
      }
      companion.perform("keys", false, true);
    }
  }, { capture: true, passive: true });

  return {
    motion(value) { renderer.setFishMotion(value); },
    effects(value) { renderer.setFishEffects(value !== false); },
    size: setSize,
    character(value) {
      character = value === "fish" ? "fish" : "cat";
      host.dataset.character = character;
      updatePetLabel();
      if (controls) controls.character.value = character;
      const nextLabel = character === "fish" ? "切换到极光猫" : "切换到大肥鱼";
      characterToggle.setAttribute("aria-label", nextLabel);
      characterToggle.title = nextLabel;
      for (const kind of ["chase", "groom"]) {
        const button = actionGrid.querySelector('[data-kind="' + kind + '"]');
        button.textContent = character === "fish" ? (kind === "chase" ? "追光点" : "整理头发") : auroraActions[kind].label;
      }
      companion.setCharacter(character);
      renderer.setCharacter(character);
    },
    agent: toggleAgent,
    actions: togglePetActions,
    edge(enabled) {
      edgeEnabled = enabled !== false;
      if (controls) controls.edge.checked = edgeEnabled;
      if (!edgeEnabled) restoreFromEdge();
    },
    follow(enabled) {
      followNodes = enabled !== false;
      if (controls) controls.follow.checked = followNodes;
      queuePlacement();
    },
    show(visible) {
      host.hidden = !visible;
      if (controls) controls.visible.checked = visible;
      companion.setVisible(visible);
      if (visible) queuePlacement();
      else {
        toggleActions(false);
        queuePlacement();
      }
    },
  };
}

app.registerExtension({
  name: "closerAI.AuroraCat",
  settings: [
    {
      id: visibleId,
      name: "显示桌宠",
      category: ["closerAI", "极光猫", "显示"],
      type: "boolean",
      defaultValue: true,
      onChange: visible => widget?.show(visible),
    },
    {
      id: characterId,
      name: "桌宠角色",
      category: ["closerAI", "极光猫", "角色"],
      type: "combo",
      defaultValue: "cat",
      options: [{ value: "cat", text: "极光猫" }, { value: "fish", text: "大肥鱼" }],
      onChange: value => widget?.character(value),
    },
    {
      id: followId,
      name: "跟随执行节点",
      category: ["closerAI", "极光猫", "跟随"],
      type: "boolean",
      defaultValue: true,
      onChange: enabled => widget?.follow(enabled),
    },
    {
      id: petWidthId,
      name: "桌宠尺寸",
      category: ["closerAI", "极光猫", "桌宠尺寸"],
      type: "slider",
      attrs: { min: petSize.min, max: petSize.max, step: petSize.step },
      defaultValue: petSize.default,
      onChange: value => widget?.size(value),
    },
    {
      id: edgeId,
      name: "贴边折叠",
      category: ["closerAI", "极光猫", "贴边折叠"],
      type: "boolean",
      defaultValue: true,
      onChange: value => widget?.edge(value),
    },
    {
      id: fishMotionId,
      name: "大肥鱼动作幅度",
      category: ["closerAI", "极光猫", "动作幅度"],
      type: "slider",
      attrs: { min: 40, max: 145, step: 5 },
      defaultValue: 100,
      onChange: value => widget?.motion(value),
    },
    {
      id: fishEffectsId,
      name: "大肥鱼水花与爱心特效",
      category: ["closerAI", "极光猫", "动画特效"],
      type: "boolean",
      defaultValue: true,
      onChange: value => widget?.effects(value),
    },
    {
      id: inputId,
      name: "模仿画布键鼠动作",
      category: ["closerAI", "极光猫", "键鼠互动"],
      type: "boolean",
      defaultValue: false,
    },
    {
      id: modelId,
      name: "Agent 的本机 Ollama 模型",
      category: ["closerAI", "极光猫", "Agent 模型"],
      type: "text",
      defaultValue: "",
      tooltip: "留空使用本机 Ollama 已安装的第一个对话模型。",
    },
  ],
  setup() {
    widget ??= mount();
    widget.character(settings().get(characterId));
    widget.size(settings().get(petWidthId));
    widget.follow(settings().get(followId));
    widget.edge(settings().get(edgeId));
    widget.motion(settings().get(fishMotionId));
    widget.effects(settings().get(fishEffectsId));
    widget.show(settings().get(visibleId) !== false);
  },
  nodeCreated(node) {
    if (node.comfyClass !== "CloserAIAuroraCat") return;
    node.color = "#302c49";
    node.bgcolor = "#1d263e";
    node.boxcolor = "#f0b686";
    for (const [label, id] of [["显示 / 隐藏桌宠", visibleId], ["开启 / 关闭节点跟随", followId]]) {
      const button = node.addWidget("button", label, null, () => {
        settings().set(id, settings().get(id) === false);
      });
      button.serialize = false;
    }
    const actions = node.addWidget("button", "打开桌宠动作", null, () => widget?.actions());
    actions.serialize = false;
    const agent = node.addWidget("button", "打开极光猫 Agent", null, () => widget?.agent());
    agent.serialize = false;
    const skin = node.addWidget("button", "切换极光猫 / 大肥鱼", null, cycleCharacter);
    skin.serialize = false;
  },
});
