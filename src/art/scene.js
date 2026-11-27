/**
 * 场景绘制
 * ------------------------------------------------------------------
 * 层次（由远到近）：天空底色 → 远景草甸 → 阳光/光束 → 漂浮孢子 →
 *                   中景灌木 → 狗 → 鸭子 → 前景草丛 → 暗角 → 色调
 * 全部使用真实绘制素材，没有线框或纯色块拼接。
 */
import { GAME_CONFIG } from "../../config/game.config.js";

const V = GAME_CONFIG.view;

export class Scene {
  constructor(assets) {
    this.assets = assets;
    this.t = 0;
    this.spores = [];
    this.grassPhase = 0;
    this.cloudDrift = 0;
    this._initSpores();
    this.sunGlow = null;
    this._makeSunGlow();
  }

  _initSpores() {
    const rnd = mulberry(20261022);
    for (let i = 0; i < 34; i++) {
      this.spores.push({
        x: rnd() * V.width,
        y: 120 + rnd() * 820,
        r: 1.6 + rnd() * 3.4,
        vy: -6 - rnd() * 16,
        vx: -8 - rnd() * 18,
        a: 0.1 + rnd() * 0.3,
        ph: rnd() * Math.PI * 2
      });
    }
  }

  _makeSunGlow() {
    if (typeof document === "undefined") return;
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 640;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(320, 320, 10, 320, 320, 320);
    grad.addColorStop(0, "rgba(255,246,205,0.95)");
    grad.addColorStop(0.22, "rgba(255,236,168,0.55)");
    grad.addColorStop(0.55, "rgba(255,222,140,0.16)");
    grad.addColorStop(1, "rgba(255,220,140,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 640, 640);
    this.sunGlow = c;
  }

  update(dt) {
    this.t += dt;
    this.cloudDrift += dt * 3.2;
    this.grassPhase += dt * 1.35;
    for (const s of this.spores) {
      s.x += (s.vx - Math.sin(this.t * 0.6 + s.ph) * 6) * dt;
      s.y += s.vy * dt;
      if (s.y < 60) {
        s.y = 980;
        s.x = Math.random() * V.width;
      }
      if (s.x < -20) s.x = V.width + 20;
    }
  }

  /** 远景 + 天空（不含前景草），在狗和鸭子之前调用 */
  drawBack(ctx, cam, tint) {
    const img = this.assets.get("bg");
    const over = 1.075; // 留出摄像机移动余量
    const w = V.width * over;
    const h = V.height * over;
    const ox = -cam.x * 0.35 - (w - V.width) / 2;
    const oy = -cam.y * 0.22 - (h - V.height) / 2 - 8;

    ctx.save();
    if (img) {
      ctx.drawImage(img, ox, oy, w, h);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, V.height);
      g.addColorStop(0, "#8fd3f4");
      g.addColorStop(1, "#dff3c6");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, V.width, V.height);
    }
    ctx.restore();

    // 阳光 + 光束
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    if (this.sunGlow) {
      const sx = 250 - cam.x * 0.5;
      const sy = 120 - cam.y * 0.3;
      const pulse = 1 + Math.sin(this.t * 0.7) * 0.03;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(this.sunGlow, sx - 320 * pulse, sy - 320 * pulse, 640 * pulse, 640 * pulse);
    }
    ctx.globalAlpha = 0.12;
    ctx.translate(240, 90);
    ctx.rotate(-0.42 + Math.sin(this.t * 0.18) * 0.01);
    for (let i = 0; i < 4; i++) {
      const w = 90 + i * 26;
      const grad = ctx.createLinearGradient(0, 0, w, 1100);
      grad.addColorStop(0, "rgba(255,248,205,0.75)");
      grad.addColorStop(1, "rgba(255,248,205,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(i * 150, 0, w, 1100);
    }
    ctx.restore();

    // 远景空气雾（让层次更明显）
    ctx.save();
    const haze = ctx.createLinearGradient(0, V.horizonY - 220, 0, V.horizonY + 120);
    haze.addColorStop(0, "rgba(214,240,255,0)");
    haze.addColorStop(0.65, "rgba(219,242,255,0.35)");
    haze.addColorStop(1, "rgba(219,242,255,0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, V.horizonY - 220, V.width, 340);
    ctx.restore();

    // 漂浮孢子
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const s of this.spores) {
      const a = s.a * (0.6 + 0.4 * Math.sin(this.t * 2 + s.ph));
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 3.2);
      g.addColorStop(0, "rgba(206,255,150,0.95)");
      g.addColorStop(1, "rgba(160,230,90,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 关卡时段色调
    if (tint) {
      ctx.save();
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, V.width, V.height);
      ctx.restore();
    }
  }

  /** 中景地面阴影带，让鸭子与草地有接触感 */
  drawGroundShadow(ctx) {
    ctx.save();
    const g = ctx.createLinearGradient(0, V.grassTopY - 40, 0, V.height);
    g.addColorStop(0, "rgba(28,58,20,0)");
    g.addColorStop(0.55, "rgba(28,58,20,0.16)");
    g.addColorStop(1, "rgba(20,42,14,0.28)");
    ctx.fillStyle = g;
    ctx.fillRect(0, V.grassTopY - 40, V.width, V.height - V.grassTopY + 40);
    ctx.restore();
  }

  /** 前景草（会挡住狗的下半身）+ 暗角 */
  drawFront(ctx, cam) {
    const img = this.assets.get("fgGrass");
    if (img) {
      const scale = (V.width + 120) / img.width;
      const w = img.width * scale;
      const h = img.height * scale;
      const sway = Math.sin(this.grassPhase) * 4 - cam.x * 0.9;
      // 向下多埋 8px：草根部必须压进屏幕底边之外，杜绝任何透明缝让草"飘起来"
      const sink = 8;
      ctx.save();
      // 三层叠加：轻微错位 + 不同透明度，产生风吹草动
      ctx.globalAlpha = 0.55;
      ctx.drawImage(img, sway - 60 - 26, V.height - h + 6 + sink, w, h);
      ctx.globalAlpha = 1;
      ctx.drawImage(img, sway - 60, V.height - h + sink, w, h);
      ctx.restore();
    }

    // 暗角
    if (!this._vignette) this._makeVignette();
    if (this._vignette) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.drawImage(this._vignette, 0, 0, V.width, V.height);
      ctx.restore();
    }
  }

  _makeVignette() {
    if (typeof document === "undefined") return;
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 270;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(240, 130, 60, 240, 140, 300);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(0.62, "rgba(12,26,10,0.05)");
    grad.addColorStop(1, "rgba(10,22,8,0.42)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 480, 270);
    this._vignette = c;
  }
}

/** 确定性随机，保证每局孢子/装饰分布稳定 */
export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default Scene;
