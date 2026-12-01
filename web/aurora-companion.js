export const auroraActions = {
  pet: { label: "摸头", cue: "开心地眯起了眼睛", duration: 1500 },
  chin: { label: "挠下巴", cue: "抬起下巴打呼噜", duration: 1800 },
  boop: { label: "戳鼻子", cue: "打了个小喷嚏", duration: 1100 },
  tail: { label: "碰尾巴", cue: "尾巴甩出一串星屑", duration: 1400 },
  feed: { label: "喂星星", cue: "吃掉了一颗星星饼干", duration: 2400 },
  chase: { label: "逗猫棒", cue: "在追着光点跑", duration: 4400 },
  stretch: { label: "伸懒腰", cue: "伸了个懒腰", duration: 2300 },
  groom: { label: "舔爪", cue: "认真地舔爪子", duration: 2400 },
  yawn: { label: "打哈欠", cue: "打了个大哈欠", duration: 2100 },
  nap: { label: "小睡", cue: "抱着尾巴打盹", duration: 0 },
  wake: { label: "叫醒", cue: "睡眼惺忪地醒了", duration: 1350 },
  keys: { cue: "敲了一下键盘", duration: 480 },
  mouse: { cue: "也按了一下鼠标", duration: 560 },
  land: { duration: 430 },
  think: { cue: "正在查看工作流", duration: 4200 },
  ready: { duration: 0 },
  success: { duration: 2750 },
  error: { duration: 1750 },
  interrupted: { duration: 900 },
};

export const auroraMenu = ["pet", "chin", "boop", "tail", "feed", "chase", "stretch", "groom", "yawn", "nap"];
const fishCues = {
  chin: "抬起脸蹭了蹭", tail: "鲸尾拍出一圈水花", chase: "伸手去够光点",
  groom: "理了理刘海", nap: "趴在键盘上睡着了",
};

export function auroraActionAt(canvas, event, character = "cat") {
  if (!event.detail || !event.clientX && !event.clientY) return "pet";
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / 360, rect.height / 306);
  if (!scale) return "pet";
  const x = (event.clientX - rect.left - (rect.width - 360 * scale) / 2) / scale;
  const y = (event.clientY - rect.top - (rect.height - 306 * scale) / 2) / scale;
  if (character === "fish") {
    if (x >= 124 && x <= 287 && y >= 202 && y <= 242) return "keys";
    if (x >= 102 && x <= 124 && y >= 209 && y <= 242) return "mouse";
    if (x >= 242 && y >= 136 && y <= 201) return "tail";
    if (x >= 166 && x <= 194 && y >= 123 && y <= 139) return "boop";
    if (x >= 155 && x <= 207 && y > 139 && y <= 154) return "chin";
    return "pet";
  }
  if (x < 107 && y >= 80 && y <= 207) return "tail";
  if (x >= 181 && x <= 215 && y >= 139 && y <= 159) return "boop";
  if (x >= 164 && x <= 230 && y >= 160 && y <= 188) return "chin";
  return "pet";
}

export function createAuroraCompanion(renderer, { onCue = () => {} } = {}) {
  const idleActions = ["groom", "stretch", "yawn"];
  let idleIndex = 0;
  let idleTimer = 0;
  let cueTimer = 0;
  let mode = "idle";
  let sleeping = false;
  let enabled = true;
  let lastTouch = performance.now();
  let busyUntil = 0;
  let character = "cat";
  let currentAction = "";

  function scheduleIdle() {
    clearTimeout(idleTimer);
    if (!enabled || sleeping || mode !== "idle" || document.hidden) return;
    idleTimer = setTimeout(() => {
      const time = performance.now();
      if (time - lastTouch >= 74000) {
        perform("nap", true);
      } else if (time >= busyUntil) {
        perform(idleActions[idleIndex++ % idleActions.length], true);
      } else {
        scheduleIdle();
      }
    }, 16500);
  }

  function perform(kind, automatic = false, ambientInput = false) {
    if (!enabled || !auroraActions[kind]) return;
    if (ambientInput && (mode !== "idle" || sleeping || performance.now() < busyUntil)) return;
    if (kind === "nap" && mode === "running") return;
    if (kind === "nap" && sleeping) kind = "wake";
    else if (sleeping && kind !== "wake") kind = "wake";

    sleeping = kind === "nap";
    if (!automatic) lastTouch = performance.now();
    const { duration, cue } = auroraActions[kind];
    const label = character === "fish" ? fishCues[kind] ?? cue : cue;
    if (kind !== "keys" && kind !== "mouse") busyUntil = performance.now() + duration;
    currentAction = kind;
    renderer.setSleeping(sleeping);
    renderer.react(kind);
    clearTimeout(cueTimer);
    onCue(label ?? "", kind, sleeping);
    if (!sleeping && duration) cueTimer = setTimeout(() => {
      currentAction = "";
      onCue("", "", sleeping);
    }, duration);
    scheduleIdle();
  }

  function setMode(next) {
    if (mode === next) return;
    mode = next;
    if (mode === "running") {
      if (sleeping) {
        perform("wake", true);
      } else {
        clearTimeout(cueTimer);
        currentAction = "";
        renderer.react("");
        onCue("", "", sleeping);
      }
    }
    if (mode === "idle") lastTouch = performance.now();
    scheduleIdle();
  }

  function setVisible(visible) {
    enabled = visible;
    scheduleIdle();
  }

  document.addEventListener("visibilitychange", scheduleIdle);
  scheduleIdle();
  return { perform, setMode, setVisible,
    setCharacter(next) {
      if (character === next) return;
      character = next;
      if (sleeping) {
        onCue(character === "fish" ? fishCues.nap : auroraActions.nap.cue, "nap", true);
      } else if (currentAction) {
        clearTimeout(cueTimer);
        currentAction = "";
        busyUntil = 0;
        renderer.react("");
        onCue("", "", false);
      }
    },
  };
}
