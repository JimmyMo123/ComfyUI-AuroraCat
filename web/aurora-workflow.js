const coreTypes = ["EmptyImage", "SaveImage", "PreviewImage", "LoadImage", "CheckpointLoaderSimple",
  "CLIPTextEncode", "EmptyLatentImage", "KSampler", "VAEDecode", "VAEEncode", "ImageScale", "LoadVideo", "GetVideoComponents", "SaveVideo"];

function workflowWidget(node, name) {
  return node.widgets?.find(widget => widget.name === name && !widget.disabled && widget.serialize !== false && widget.type !== "button");
}

export function auroraGraphVersion(graph) {
  // Camera movement and node selection do not invalidate an Agent plan.
  const serialized = graph.serialize();
  return JSON.stringify([serialized.nodes, serialized.links, serialized.groups, serialized.definitions]);
}

export function auroraCatalogSlice(catalog, question, context, queries = []) {
  const requested = new Set(context.nodes.map(node => node.type));
  const matches = new Set();
  for (const query of [question, ...queries]) {
    const lowered = query.toLowerCase();
    for (const [type, definition] of Object.entries(catalog)) {
      const name = definition.display_name || type;
      if ([type, name].some(value => value.length >= 2 && (lowered.includes(value.toLowerCase())
          || queries.includes(query) && value.toLowerCase().includes(lowered)))) matches.add(type);
      if (matches.size >= 20) break;
    }
  }
  return Object.fromEntries([...new Set([...matches, ...requested, ...coreTypes])].filter(type => catalog[type]).slice(0, 36).map(type => {
    const def = catalog[type];
    const schema = { ...def.input?.required, ...def.input?.optional };
    const inputs = Object.fromEntries(Object.entries(schema).slice(0, 22).filter(([, value]) => Array.isArray(value)).map(([name, [kind, config]]) => [
      name, Array.isArray(kind) ? { choices: kind.slice(0, 10).map(item => String(item).slice(0, 180)) }
        : { type: kind, ...(typeof config?.default === "number" || typeof config?.default === "boolean" ? { default: config.default } : {}),
          ...(Number.isFinite(config?.min) ? { min: config.min } : {}), ...(Number.isFinite(config?.max) ? { max: config.max } : {}) },
    ]));
    return [type, { title: def.display_name, inputs, outputs: def.output, terminal: !!def.output_node }];
  }));
}

export function auroraNodeInputs(graph, catalog, snapshot) {
  return snapshot.nodes.map(info => {
    const node = graph.getNodeById(info.id);
    const definition = catalog[info.type];
    if (!node || !definition || definition.api_node) return info;
    const schema = { ...definition.input?.required, ...definition.input?.optional };
    const inputs = [];
    for (const [name, spec] of Object.entries(schema)) {
      if (!Array.isArray(spec) || /api.?key|token|password|secret/i.test(name)) continue;
      const widget = workflowWidget(node, name);
      const slot = node.inputs?.find(port => port.name === name);
      if (slot?.link != null) {
        const link = graph.getLink?.(slot.link) ?? graph.links?.[slot.link];
        if (link) inputs.push([name, { from: String(link.origin_id), output: link.origin_slot }]);
      } else if (widget && (typeof widget.value === "boolean" || Number.isFinite(widget.value)
          || Array.isArray(spec[0]) && typeof widget.value === "string" && /model|ckpt|checkpoint|lora|vae|clip|sampler|scheduler|method/i.test(name))) {
        inputs.push([name, typeof widget.value === "string" ? widget.value.slice(0, 180) : widget.value]);
      } else if (!widget && Object.hasOwn(definition.input?.required ?? {}, name)) {
        inputs.push([name, { missing: true }]);
      }
      if (inputs.length === 18) break;
    }
    return { ...info, inputs: Object.fromEntries(inputs) };
  });
}

function availableLink(typeA, typeB, lite) {
  return lite.isValidConnection ? lite.isValidConnection(typeA, typeB) : typeA === typeB || typeA === "*" || typeB === "*";
}

export function prepareAuroraPlan({ graph, catalog, operations, lite }) {
  if (!Array.isArray(operations) || !operations.length || operations.length > 60) throw new Error("没有可应用的图操作。");
  const nodes = new Map(graph._nodes.map(node => [String(node.id), node]));
  const created = new Set();
  const changes = [];
  const descriptions = [];
  const edges = new Map();
  for (const [id, node] of nodes) {
    for (const [slot, input] of (node.inputs ?? []).entries()) {
      const link = input.link == null ? null : (graph.getLink?.(input.link) ?? graph.links?.[input.link]);
      if (link) edges.set(id + "/" + slot, String(link.origin_id));
    }
  }

  function orderAllows(from, to) {
    const pending = [from];
    const visited = new Set();
    while (pending.length) {
      const current = pending.pop();
      if (current === to) return false;
      if (visited.has(current)) continue;
      visited.add(current);
      for (const [key, origin] of edges) {
        if (key.startsWith(current + "/")) pending.push(origin);
      }
    }
    return true;
  }

  for (const operation of operations) {
    if (!operation || typeof operation !== "object" || Array.isArray(operation)) throw new Error("Agent 返回了无效的画布操作。");
    const { op, id, type, input, value, from, to, output } = operation;
    if (op === "add") {
      if (typeof id !== "string" || !/^new:[\w-]{1,60}$/.test(id) || nodes.has(id)
          || typeof type !== "string" || !Object.hasOwn(catalog, type)
          || catalog[type].api_node || type === "CloserAIAuroraCat") throw new Error("节点类型未安装或当前不能由 Agent 添加。");
      if (created.size >= 20) throw new Error("一次最多新增 20 个节点。");
      const node = lite.createNode(type);
      if (!node) throw new Error("前端无法创建节点 " + type + "。");
      if (typeof operation.title === "string" && operation.title.trim()) node.title = operation.title.trim().slice(0, 100);
      nodes.set(id, node);
      created.add(id);
      changes.push({ op, node });
      descriptions.push("新增 " + (node.title || type));
    } else if (op === "set") {
      const node = typeof id === "string" ? nodes.get(id) : null;
      const widget = node && typeof input === "string" && workflowWidget(node, input);
      const meta = node && catalog[node.comfyClass || node.type];
      const schema = meta && (Object.hasOwn(meta.input?.required ?? {}, input) ? meta.input.required[input]
        : Object.hasOwn(meta.input?.optional ?? {}, input) ? meta.input.optional[input] : null);
      if (!widget || !Array.isArray(schema) || meta.api_node || /api.?key|token|password|secret/i.test(input)) {
        throw new Error("找不到可编辑参数 " + String(input).slice(0, 70) + "。");
      }
      const [kind, options = {}] = schema;
      const valid = Array.isArray(kind) ? kind.includes(value)
        : kind === "BOOLEAN" ? typeof value === "boolean"
        : kind === "STRING" ? typeof value === "string" && value.length <= 3000
        : (kind === "INT" || kind === "FLOAT") && Number.isFinite(value) && (kind !== "INT" || Number.isSafeInteger(value))
          && value >= (options.min ?? -Infinity) && value <= (options.max ?? Infinity);
      if (!valid) throw new Error("参数 " + input + " 的类型、选项或范围不匹配。");
      changes.push({ op, node, widget, value });
      descriptions.push((node.title || node.type) + " · " + input + " = " + String(value).slice(0, 90));
    } else if (op === "connect") {
      const source = typeof from === "string" ? nodes.get(from) : null;
      const target = typeof to === "string" ? nodes.get(to) : null;
      const slot = target?.inputs?.findIndex(port => port.name === input) ?? -1;
      const port = Number.isInteger(output) ? source?.outputs?.[output] : null;
      if (!port || slot < 0 || !availableLink(port.type, target.inputs[slot].type, lite)) {
        throw new Error("连接端口不存在，或类型不匹配。");
      }
      if (!orderAllows(from, to)) throw new Error("计划会在工作流里产生循环连接。");
      edges.set(to + "/" + slot, from);
      changes.push({ op, source, target, slot, output });
      descriptions.push((source.title || source.type) + " → " + (target.title || target.type) + " · " + input);
    } else {
      throw new Error("Agent 提出了不支持的画布操作。");
    }
  }
  return { descriptions, changes };
}

export function applyAuroraPlan(graph, plan, canvas) {
  const undo = [];
  const oldNodes = graph._nodes;
  const farEdge = oldNodes.reduce((right, node) => Math.max(right, node.pos[0] + node.size[0]), 40);
  const startX = oldNodes.length ? farEdge + 80 : 120;
  const startY = oldNodes.length ? Math.min(...oldNodes.map(node => node.pos[1])) : 160;
  let newCount = 0;
  let nextX = startX;
  let nextY = startY;
  let rowHeight = 0;
  let used = false;
  graph.beforeChange?.();
  try {
    for (const change of plan.changes) {
      if (change.op === "add") {
        const { node } = change;
        if (newCount && newCount % 4 === 0) {
          nextY += rowHeight + 90;
          nextX = startX;
          rowHeight = 0;
        }
        node.pos = [nextX, nextY];
        graph.add(node);
        if (graph.getNodeById(node.id) !== node) throw new Error("节点未能加入画布。");
        undo.push(() => graph.remove(node));
        nextX += node.size[0] + 85;
        rowHeight = Math.max(rowHeight, node.size[1]);
        newCount++;
      } else if (change.op === "set") {
        const { widget, node, value } = change;
        const previous = widget.value;
        undo.push(() => {
          widget.value = previous;
          widget.callback?.(previous, canvas, node);
        });
        widget.value = value;
        widget.callback?.(value, canvas, node);
      } else {
        const { source, target, slot, output } = change;
        const id = target.inputs[slot].link;
        const previous = id != null ? (graph.getLink?.(id) ?? graph.links?.[id]) : null;
        if (previous && String(previous.origin_id) === String(source.id) && previous.origin_slot === output) continue;
        const priorNode = previous ? graph.getNodeById(previous.origin_id) : null;
        const priorSlot = previous?.origin_slot;
        undo.push(() => {
          if (target.inputs[slot].link != null) target.disconnectInput(slot);
          if (priorNode) priorNode.connect(priorSlot, target, slot);
        });
        source.connect(output, target, slot);
        const installed = target.inputs[slot].link;
        const link = installed == null ? null : (graph.getLink?.(installed) ?? graph.links?.[installed]);
        if (!link || String(link.origin_id) !== String(source.id) || link.origin_slot !== output) {
          throw new Error("ComfyUI 拒绝了节点连接。");
        }
      }
    }
  } catch (error) {
    for (const revert of undo.toReversed()) {
      try { revert(); } catch {}
    }
    throw error;
  } finally {
    graph.afterChange?.();
    canvas.setDirty(true, true);
  }
  return {
    rollback() {
      if (used) return;
      used = true;
      graph.beforeChange?.();
      try { for (const revert of undo.toReversed()) revert(); }
      finally { graph.afterChange?.(); canvas.setDirty(true, true); }
    },
    firstNode: plan.changes.find(change => change.op === "add")?.node,
  };
}
