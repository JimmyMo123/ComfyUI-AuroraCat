const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function nodeInView(app, canvas, executionId) {
  const root = app.rootGraph ?? app.graph;
  const current = canvas.subgraph ?? canvas.graph;
  const path = executionId.split(":");
  let scope = root;
  for (const id of path) {
    const node = scope?.getNodeById(id);
    if (!node) return null;
    // Use the containing node when the camera is outside an executing subgraph.
    if (scope === current) return node;
    scope = node.subgraph;
  }
  return null;
}

export function auroraNodePerch(app, executionId, petWidth, petHeight, horizontalBounds) {
  const canvas = app.canvas;
  if (!canvas?.canvas?.isConnected || typeof canvas.convertOffsetToCanvas !== "function") return null;
  const node = nodeInView(app, canvas, executionId);
  if (!node) return null;

  const bounds = node.getBounding?.() ?? [node.pos[0], node.pos[1] - 30, node.size[0], node.size[1] + 30];
  const view = canvas.canvas.getBoundingClientRect();
  const [x0, y0] = canvas.convertOffsetToCanvas([bounds[0], bounds[1]]);
  const [x1, y1] = canvas.convertOffsetToCanvas([bounds[0] + bounds[2], bounds[1] + bounds[3]]);
  const left = view.left + x0;
  const right = view.left + x1;
  const top = view.top + y0;
  const bottom = view.top + y1;
  const viewport = {
    left: Math.max(horizontalBounds.left, view.left),
    right: Math.min(horizontalBounds.right, view.right),
    top: Math.max(0, view.top),
    bottom: Math.min(window.innerHeight, view.bottom),
  };
  if (right <= viewport.left || left >= viewport.right || bottom <= viewport.top || top >= viewport.bottom) return null;

  const scale = .7;
  const width = petWidth * scale;
  const height = petHeight * scale;
  const gap = 5;
  let x = Math.min(right, viewport.right) - width * .73;
  let y = top - height - gap;
  if (y < viewport.top) {
    if (bottom + height + gap <= viewport.bottom) {
      y = bottom + gap;
    } else {
      x = right + width + gap <= viewport.right ? right + gap : left - width - gap;
      y = top + Math.min((bottom - top) / 2, 38);
    }
  }

  return {
    x: clamp(x, viewport.left + gap, viewport.right - width - gap),
    y: clamp(y, viewport.top + gap, viewport.bottom - height - gap),
    scale,
    label: node.title || node.type || executionId,
    id: String(node.id),
  };
}
