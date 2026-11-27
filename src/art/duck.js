/**
 * 僵尸鸭 / BOSS 的绘制模型
 * ------------------------------------------------------------------
 * 只负责“长什么样”：三帧扇翅、朝向翻转、飞行倾角、地面投影、
 * 脑部绿光、受击白闪、坠落旋转。行为逻辑在 src/game/ducks.js。
 */
import { GAME_CONFIG } from "../../config/game.config.js";

const V = GAME_CONFIG.view;

const FRAME_KEYS = {
  black: ["duckBlack0", "duckBlack1", "duckBlack2"],
  blue: ["duckBlue0", "duckBlue1", "duckBlue2"],
  red: ["duckRed0", "duckRed1", "duckRed2"],
  boss: ["boss0", "boss1", "boss2"]
};

const GLOW_COLOR = {
  black: "rgba(150,235,90,0.85)",
  blue: "rgba(120,215,255,0.8)",
  red: "rgba(255,190,120,0.8)",
  boss: "rgba(180,255,120,0.95)"
};

/** 地面投影：越靠近地面越实 */
export function drawShadow(ctx, x, y, scale, groundY) {
  const height = Math.max(0, groundY - y);
  const k = Math.max(0, 1 - height / (groundY + 120));
  if (k <= 0.02) return;
  const w = 74 * scale * (0.45 + k * 0.55);
  const h = w * 0.26;
  ctx.save();
  ctx.globalAlpha = 0.26 * k;
  const g = ctx.createRadialGradient(x, groundY - 6, 0, x, groundY - 6, w);
  g.addColorStop(0, "rgba(20,32,12,0.85)");
  g.addColorStop(1, "rgba(20,32,12,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, groundY - 6, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 脑部绿光（叠加发光，让僵尸感更强） */
export function drawBrainGlow(ctx, x, y, scale, color, t) {
  const pulse = 0.82 + Math.sin(t * 6.2) * 0.18;
  const r = 52 * scale * pulse;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, GLOW_COLOR[color] || GLOW_COLOR.black);
  g.addColorStop(0.45, "rgba(120,220,60,0.28)");
  g.addColorStop(1, "rgba(90,200,40,0)");
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 画一只鸭子。
 * d: { x, y, rot, flip, scale, color, frame, hp, hitFlash, alpha }
 */
export function drawDuck(ctx, assets, d) {
  const keys = FRAME_KEYS[d.color] || FRAME_KEYS.black;
  const img = assets.get(keys[d.frame % 3]) || assets.get(keys[1]);
  if (!img) return;

  const scale = d.scale || 1;
  const w = img.width * scale * 0.5;
  const h = img.height * scale * 0.5;

  // 脑光位置：在身体上方偏前
  drawBrainGlow(ctx, d.x, d.y - h * 0.34, scale, d.color, d.t || 0);

  ctx.save();
  ctx.globalAlpha = d.alpha == null ? 1 : d.alpha;
  ctx.translate(d.x, d.y);
  ctx.rotate(d.rot || 0);
  if (d.flip) ctx.scale(-1, 1);

  // 坠落时轻微透视变形，读起来更像"翻倒"
  const sq = d.squash || 1;
  ctx.scale(1 / sq, sq);
  ctx.drawImage(img, -w, -h, w * 2, h * 2);

  if (d.hitFlash > 0.01) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.min(0.85, d.hitFlash);
    ctx.drawImage(img, -w, -h, w * 2, h * 2);
  }
  if (d.dying && d.hitFlash > 0.2) {
    // 受击瞬间叠加一层绿闪，区别于普通白闪
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = d.hitFlash * 0.5;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w);
    g.addColorStop(0, "rgba(190,255,120,0.9)");
    g.addColorStop(1, "rgba(190,255,120,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, w, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 坠落/倒地的鸭子（用专用素材，比旋转飞行帧更像"被打下来"） */
export function drawFallenDuck(ctx, assets, d) {
  const img = assets.get("duckDead");
  if (!img) return;
  const scale = (d.scale || 1) * 0.9;
  const w = img.width * scale * 0.5;
  const h = img.height * scale * 0.5;
  ctx.save();
  ctx.globalAlpha = d.alpha == null ? 1 : d.alpha;
  ctx.translate(d.x, d.y);
  ctx.rotate(d.rot || 0);
  if (d.flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -w, -h, w * 2, h * 2);
  ctx.restore();
}

export { V };
