/**
 * 特效层
 * ------------------------------------------------------------------
 * 羽毛、绿色组织液、枪口火焰、硝烟、抛壳、冲击波、飘分文字。
 * 每个特效都有完整的「发生 → 存续 → 消散」三段，不做简单的缩放闪烁。
 */
import { mulberry } from "./scene.js";

const rnd = mulberry(777001);

const FEATHER_COLOR = {
  black: ["#2b2b33", "#454452", "#1b1b22"],
  blue: ["#24356b", "#3d55a6", "#1a2547"],
  red: ["#7a1f22", "#a8342f", "#5a1416"],
  boss: ["#3b2547", "#5b3a6d", "#26182f"]
};

function rand(a, b) {
  return a + rnd() * (b - a);
}

export class FX {
  constructor(assets) {
    this.assets = assets;
    this.parts = [];
    this.texts = [];
    this.shakeAmount = 0;
    this.flash = 0;
    this._shakeX = 0;
    this._shakeY = 0;
    this.time = 0;
  }

  shake(amount) {
    this.shakeAmount = Math.min(30, this.shakeAmount + amount);
  }

  screenFlash(v) {
    this.flash = Math.max(this.flash, v);
  }

  feathers(x, y, color, n) {
    const palette = FEATHER_COLOR[color] || FEATHER_COLOR.black;
    for (let i = 0; i < n; i++) {
      const ang = rand(-Math.PI, Math.PI);
      const sp = rand(90, 420);
      this.parts.push({
        type: "feather",
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 90,
        g: 360,
        rot: rand(-1, 1),
        vr: rand(-9, 9),
        life: 0,
        max: rand(1.1, 2.0),
        size: rand(7, 15),
        color: palette[(rnd() * palette.length) | 0],
        drag: 1.9
      });
    }
  }

  goo(x, y, n) {
    for (let i = 0; i < n; i++) {
      const ang = rand(-Math.PI, Math.PI);
      const sp = rand(60, 330);
      this.parts.push({
        type: "goo",
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 60,
        g: 900,
        r: rand(3, 8),
        life: 0,
        max: rand(0.5, 1.0),
        color: rnd() > 0.4 ? "#8ddb3c" : "#5faa22",
        drag: 1.2
      });
    }
  }

  smoke(x, y, n, spread, power) {
    for (let i = 0; i < n; i++) {
      this.parts.push({
        type: "smoke",
        x: x + rand(-spread, spread),
        y: y + rand(-spread, spread),
        vx: rand(-40, 40) * (power || 1),
        vy: rand(-90, -20) * (power || 1),
        r: rand(12, 26),
        grow: rand(20, 44),
        life: 0,
        max: rand(0.6, 1.15),
        color: "rgba(238,236,228,0.55)",
        drag: 0.9
      });
    }
  }

  sparks(x, y, n, dir, spread) {
    for (let i = 0; i < n; i++) {
      const ang = (dir || 0) + rand(-spread, spread);
      const sp = rand(280, 900);
      this.parts.push({
        type: "spark",
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        g: 700,
        life: 0,
        max: rand(0.18, 0.4),
        len: rand(6, 16),
        color: rnd() > 0.5 ? "#fff2b0" : "#ffc247",
        drag: 2.4
      });
    }
  }

  muzzle(x, y, angle) {
    this.parts.push({
      type: "muzzle",
      x,
      y,
      rot: angle || 0,
      life: 0,
      max: 0.16
    });
    this.smoke(x, y, 7, 26, 1.3);
    this.sparks(x, y, 14, angle || 0, 0.7);
  }

  shell(x, y) {
    this.parts.push({
      type: "shell",
      x,
      y,
      vx: rand(90, 220),
      vy: rand(-520, -360),
      g: 1500,
      rot: rand(-0.4, 0.4),
      vr: rand(-14, 14),
      life: 0,
      max: 1.6,
      drag: 0.1
    });
  }

  ring(x, y, r0, r1, color, dur) {
    this.parts.push({
      type: "ring",
      x,
      y,
      r0,
      r1,
      life: 0,
      max: dur || 0.42,
      color: color || "rgba(255,255,255,0.85)"
    });
  }

  splat(x, y, color) {
    this.parts.push({ type: "splat", x, y, life: 0, max: 2.4, color: color || "rgba(90,160,40,0.5)", r: rand(26, 44) });
  }

  popText(x, y, text, color, size) {
    this.texts.push({
      x,
      y,
      text,
      color: color || "#fff6c8",
      size: size || 42,
      life: 0,
      max: 1.05
    });
  }

  update(dt) {
    this.time += dt;
    const dec = Math.exp(-6.5 * dt);
    this.shakeAmount *= dec;
    this.flash *= Math.exp(-8 * dt);
    if (this.shakeAmount < 0.15) this.shakeAmount = 0;
    this._shakeX = (Math.random() * 2 - 1) * this.shakeAmount;
    this._shakeY = (Math.random() * 2 - 1) * this.shakeAmount;

    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life += dt;
      const k = p.life / p.max;
      if (k >= 1) {
        this.parts.splice(i, 1);
        continue;
      }
      if (p.type === "muzzle" || p.type === "ring" || p.type === "splat") continue;
      if (p.g) p.vy += p.g * dt;
      if (p.drag) {
        const d = Math.exp(-p.drag * dt);
        p.vx *= d;
        p.vy *= d;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.rot != null) p.rot += (p.vr || 0) * dt;
      if (p.grow) p.r += p.grow * dt;
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life += dt;
      if (t.life >= t.max) this.texts.splice(i, 1);
    }
  }

  get offsetX() {
    return this._shakeX;
  }

  get offsetY() {
    return this._shakeY;
  }

  /** 世界层特效（在鸭子之后、前景草之前绘制） */
  draw(ctx) {
    for (const p of this.parts) {
      const k = p.life / p.max;
      const fade = 1 - k;
      ctx.save();
      if (p.type === "feather") {
        ctx.globalAlpha = Math.min(1, fade * 1.6);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const s = p.size * (0.7 + 0.3 * fade);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.bezierCurveTo(s * 0.75, -s * 0.5, s * 0.5, s * 0.7, 0, s);
        ctx.bezierCurveTo(-s * 0.5, s * 0.7, -s * 0.75, -s * 0.5, 0, -s);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = "rgba(20,12,6,0.55)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.85);
        ctx.lineTo(0, s * 0.9);
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (p.type === "goo" || p.type === "spark") {
        ctx.globalAlpha = Math.min(1, fade * 1.8);
        if (p.type === "spark") {
          const len = p.len * fade;
          const ang = Math.atan2(p.vy, p.vx);
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          const g = ctx.createLinearGradient(0, 0, len, 0);
          g.addColorStop(0, p.color);
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = g;
          ctx.fillRect(0, -1.6, len, 3.2);
        } else {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, p.color);
          g.addColorStop(1, "rgba(80,140,30,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (p.type === "smoke") {
        ctx.globalAlpha = fade * 0.55;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, "rgba(250,248,240,0.9)");
        g.addColorStop(0.6, "rgba(230,226,214,0.35)");
        g.addColorStop(1, "rgba(210,206,196,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "muzzle") {
        const a = 1 - k;
        ctx.globalAlpha = a;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalCompositeOperation = "screen";
        const s = 40 + 120 * k;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
        g.addColorStop(0, "rgba(255,255,240,1)");
        g.addColorStop(0.25, "rgba(255,226,128,0.95)");
        g.addColorStop(0.55, "rgba(255,150,40,0.55)");
        g.addColorStop(1, "rgba(255,120,20,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        // 火焰轮廓：多层星形，避免“一个圆”的廉价感
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2;
          const rr = i % 2 === 0 ? s : s * 0.52;
          const px = Math.cos(ang) * rr * (1 + 0.25 * Math.sin(i * 2.7 + k * 9));
          const py = Math.sin(ang) * rr * 0.8;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else if (p.type === "shell") {
        const img = this.assets.get("shell");
        ctx.globalAlpha = Math.min(1, fade * 2);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (img) ctx.drawImage(img, -13, -20, 26, 40);
      } else if (p.type === "ring") {
        const r = p.r0 + (p.r1 - p.r0) * easeOut(k);
        ctx.globalAlpha = (1 - k) * 0.75;
        const g = ctx.createRadialGradient(p.x, p.y, Math.max(1, r * 0.65), p.x, p.y, r);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(0.75, p.color);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "splat") {
        ctx.globalAlpha = Math.min(0.6, (1 - k) * 0.8);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, p.color);
        g.addColorStop(1, "rgba(80,140,30,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r, p.r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 飘分文字
    for (const t of this.texts) {
      const k = t.life / t.max;
      const pop = k < 0.22 ? easeOut(k / 0.22) * 1.12 : 1.12 - (k - 0.22) * 0.12;
      ctx.save();
      ctx.globalAlpha = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1;
      ctx.translate(t.x, t.y - k * 86);
      ctx.scale(pop, pop);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "800 " + t.size + 'px "Baloo 2", "Segoe UI", system-ui, sans-serif';
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(42,26,16,0.92)";
      ctx.lineWidth = t.size * 0.22;
      ctx.strokeText(t.text, 0, 0);
      const g = ctx.createLinearGradient(0, -t.size * 0.6, 0, t.size * 0.6);
      g.addColorStop(0, "#fffbe6");
      g.addColorStop(1, t.color);
      ctx.fillStyle = g;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
  }

  /** 屏幕层：枪口白闪 */
  drawScreen(ctx, w, h) {
    if (this.flash > 0.01) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.42, this.flash);
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = "#fff4cf";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  clear() {
    this.parts.length = 0;
    this.texts.length = 0;
    this.shakeAmount = 0;
    this.flash = 0;
  }
}

function easeOut(k) {
  return 1 - Math.pow(1 - k, 3);
}

export default FX;
