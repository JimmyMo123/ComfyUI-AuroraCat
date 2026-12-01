import { DaFeiYuRenderer } from "./kurocat-dafeiyu.js";

export const dafeiyuFiles = {
  idle: "notail_idle.webp",
  blink: "notail_blink.webp",
  happy: "notail_happy2.webp",
  shy: "notail_shy.webp",
};

const fishKeyboard = { x: 234, y: 353, width: 266, height: 66 };
const fishMouse = { x: 84, y: 351 };
const fishKeys = [
  [151, 340], [178, 324], [203, 353], [230, 339],
  [255, 325], [280, 353], [306, 338], [332, 351],
];
const restingHands = [[.43, .83], [.57, .83]];
const cheerHands = [[.29, .54], [.71, .54]];

function fishPose(kind, amount, look, carried, hopping) {
  const beat = Math.sin(Math.PI * amount);
  if (carried || hopping) {
    return { y: -9, tilt: look.x * .07, scale: 1.04, hands: [[.34, .77], [.66, .77]] };
  }
  switch (kind) {
    case "nap":
      return { y: 10, tilt: -.17, scale: .75, expression: "blink", hands: restingHands };
    case "wake": {
      const rest = (1 - amount) ** 2;
      return { y: 10 * rest - 21 * beat, tilt: -.17 * rest + .05 * beat,
        scale: 1 - .25 * rest + .09 * beat, expression: amount < .25 ? "blink" : "idle",
        hands: amount < .28 ? restingHands : cheerHands };
    }
    case "pet":
      return { y: 14 * beat, tilt: -.1 * beat, expression: "happy", energy: .7 * beat };
    case "chin":
      return { y: -20 * beat, tilt: .09 * beat, expression: "shy", energy: .5 * beat };
    case "boop":
      return { x: Math.sin(amount * 27) * (1 - amount) * 22, y: 19 * beat,
        scale: 1 - .13 * beat, expression: amount < .48 ? "blink" : "shy",
        hands: [[.42, .56], [.58, .56]] };
    case "feed":
      return { x: 20 * beat, y: 4 * Math.sin(amount * 38) * beat,
        expression: amount > .43 ? "happy" : "idle", hands: amount > .2 ? [[.44, .65], [.57, .6]] : undefined };
    case "chase":
      return { x: look.x * 34 * beat, y: -12 * beat, tilt: look.x * .13 * beat,
        hands: look.x < 0 ? [[.20, .49], [.63, .78]] : [[.37, .78], [.8, .49]] };
    case "stretch":
      return { y: -20 * beat, scale: 1 + .17 * beat, expression: "blink", hands: [[.27, .48], [.73, .48]] };
    case "groom":
      return { tilt: -.1 * beat, expression: "shy", hands: [[.4, .50 + .07 * Math.sin(amount * 21)], [.64, .79]] };
    case "yawn":
      return { y: -16 * beat, tilt: -.08 * beat, expression: "blink", mouth: beat, hands: [[.36, .77], [.57, .56]] };
    case "land":
      return { y: 18 * beat, scale: 1 - .12 * beat, hands: restingHands };
    case "success":
      return { y: -22 * beat, expression: "happy", energy: .6 * beat, hands: cheerHands };
    case "error":
      return { y: 13 * beat, tilt: -.12 * beat, expression: "shy", hands: [[.36, .55], [.64, .55]] };
    case "interrupted":
      return { y: -12 * beat, tilt: .09 * beat, expression: "shy", hands: [[.32, .59], [.64, .8]] };
    default:
      return {};
  }
}

function fishDesk(ctx, key, mouseDown) {
  const { x, y, width, height } = fishKeyboard;
  ctx.save();
  ctx.translate(x, y);
  const deck = ctx.createLinearGradient(0, -35, 0, 39);
  deck.addColorStop(0, "#4e628d");
  deck.addColorStop(.56, "#293955");
  deck.addColorStop(1, "#111b34");
  ctx.fillStyle = deck;
  ctx.strokeStyle = "#98bde4";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, 10);
  ctx.fill();
  ctx.stroke();
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 11; col++) {
      const left = -124 + col * 22.4;
      const top = -25 + row * 16;
      const active = key && Math.abs(key[0] - x - left - 9) < 12 && Math.abs(key[1] - y - top - 6) < 8;
      ctx.beginPath();
      ctx.roundRect(left, top, 18, 11, 2.5);
      ctx.fillStyle = active ? "#8dddf9" : row % 2 ? "#607ca2" : "#7891b6";
      ctx.fill();
      ctx.fillStyle = active ? "#f3fffd" : "#b9ccdf";
      ctx.fillRect(left + 6, top + 3, 6, 1.4);
    }
  }
  ctx.restore();
  ctx.save();
  ctx.translate(fishMouse.x, fishMouse.y);
  ctx.fillStyle = mouseDown ? "#a8eaff" : "#6283ae";
  ctx.strokeStyle = "#b3d7f7";
  ctx.beginPath();
  ctx.ellipse(0, 10, 15, 24, -.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, -12);
  ctx.lineTo(-1, 7);
  ctx.moveTo(-13, 1);
  ctx.lineTo(13, 1);
  ctx.stroke();
  ctx.restore();
}

export function createDafeiyu(sources, redraw) {
  const native = new DaFeiYuRenderer(sources, redraw);
  const layout = {
    logicalW: 420,
    kbCenterX: fishKeyboard.x, kbCenterY: fishKeyboard.y,
    kbWidth: fishKeyboard.width, kbHeight: fishKeyboard.height, kbTiltRad: 0,
    mouseBtnX: fishMouse.x, mouseBtnY: fishMouse.y, cursor: null, mouseNX: .5,
    mouseLeft: false, mouseRight: false, mouseActiveAt: -10000, mouseClickAt: -10000,
    petEnergy: 0, privacyMode: false, privacyTypingAt: -10000, is108: false,
  };
  let last = 0;
  let lastReaction = 0;
  let lastKey = -10000;
  let keyIndex = 0;
  let key;
  let keyUpAt = 0;
  let pressedId = 0;
  let lastHopping = false;
  let landingAt = -10000;
  let sleepBlend = 0;

  function tap(now, tail = false, index = keyIndex % fishKeys.length) {
    if (pressedId) native.onKeyUp(pressedId);
    key = fishKeys[index] ?? fishKeys[0];
    keyIndex++;
    if (tail) key = fishKeys.at(-1);
    pressedId = 1 + keyIndex;
    native.onKeyDown(pressedId, { x: key[0], y: key[1] }, layout, false, tail);
    lastKey = now;
    keyUpAt = now + 78;
  }

  return {
    draw(ctx, { now, look, mode, pose, reduced, sleeping, carried, hopping, activity, strength, effects }) {
      const elapsed = last ? (now - last) / 1000 : 1 / 60;
      const dt = Math.max(1 / 240, Math.min(.044, elapsed));
      last = now;
      layout.cursor = reduced ? null : { x: 192 + look.x * 170 * strength, y: 208 + look.y * 165 * strength };
      layout.mouseNX = (look.x + 1) / 2;
      if (lastHopping && !hopping) landingAt = now;
      lastHopping = hopping;
      const landing = now - landingAt;
      const landed = landing < 430;
      const kind = sleeping ? "nap" : landed && pose.kind !== "wake" ? "land" : pose.kind;
      const amount = kind === "land" && landed ? landing / 430 : pose.amount;
      const motion = fishPose(kind, amount, look, carried, hopping);
      const amplitude = reduced ? 0 : strength;
      const resting = kind === "nap" || kind === "wake";
      if (sleeping) sleepBlend = reduced ? 1 : Math.min(1, sleepBlend + dt * 2.6);
      else sleepBlend = 0;
      const poseAmount = (resting && reduced ? 1 : amplitude) * (kind === "nap" ? sleepBlend : 1);
      layout.petEnergy = motion.energy ?? 0;
      layout.effects = effects;
      layout.motionScale = sleeping ? amplitude * .27 : amplitude;
      layout.poseX = (motion.x ?? 0) * amplitude;
      layout.poseY = (motion.y ?? 0) * poseAmount;
      layout.poseTilt = (motion.tilt ?? 0) * poseAmount;
      layout.poseScale = 1 + ((motion.scale ?? 1) - 1) * poseAmount;
      layout.expression = motion.expression;
      layout.hands = motion.hands;
      layout.openMouth = motion.mouth ?? 0;
      if (sleeping) layout.cursor = null;
      if (now >= keyUpAt && pressedId) {
        native.onKeyUp(pressedId);
        pressedId = 0;
      }
      if (pose.at && pose.at !== lastReaction) {
        lastReaction = pose.at;
        if (pose.kind === "tail" && !reduced) {
          const [x, y] = fishKeys.at(-1);
          native.triggerTailPreview({ x, y }, layout);
        } else if (pose.kind === "keys" && !reduced && !(activity?.kind === "keys" && now - activity.at < 125)) {
          tap(now);
        } else if (pose.kind === "mouse") {
          native.onMouseAction(now);
          layout.mouseActiveAt = now;
          layout.mouseClickAt = now;
        }
      }
      layout.mouseLeft = now - layout.mouseClickAt < 180;
      const sampling = mode === "running" && !sleeping && !hopping && !carried;
      if (!reduced && sampling && now - lastKey > 160 / Math.max(.4, strength)) tap(now, keyIndex % 6 === 5);
      if (!reduced && !sleeping && activity?.at && now - activity.at < 125 && activity.at > lastKey && activity.kind === "keys") {
        tap(now, activity.key === fishKeys.length - 1, activity.key);
      }
      if (activity?.at && activity.kind === "mouse" && activity.at > layout.mouseClickAt) {
        layout.mouseActiveAt = activity.at;
        layout.mouseClickAt = activity.at;
      }
      native.update(dt, now, layout);
      ctx.save();
      ctx.translate(63, 7 - (carried ? 13 : 0));
      ctx.scale(.61, .61);
      native.renderBody(ctx, now, layout);
      fishDesk(ctx, now < keyUpAt ? key : undefined, layout.mouseLeft);
      native.renderForeground(ctx, dt, now, layout);
      ctx.restore();
    },
    dispose() { native.releaseSprites(); },
  };
}
