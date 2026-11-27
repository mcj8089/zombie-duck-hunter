/**
 * 猎犬模型
 * ------------------------------------------------------------------
 * 复刻原作节奏：从左跑进 → 低头嗅地 → 扑进草丛消失；
 * 一波结束后：叼着战利品弹出来炫耀，或者仰头嘲笑玩家。
 * 只画素材，状态由 game.js 推动。
 */
import { GAME_CONFIG } from "../../config/game.config.js";

const V = GAME_CONFIG.view;
const D = GAME_CONFIG.dog;

const SPRITES = {
  idle: "dogIdle",
  run: "dogRun",
  sniff: "dogSniff",
  jump: "dogJump",
  laugh: "dogLaugh",
  hold: "dogHold"
};

export class Dog {
  constructor(assets) {
    this.assets = assets;
    this.state = "hidden";
    this.t = 0;
    this.dur = 0;
    this.x = 620;
    this.y = V.dogBaselineY;
    this.baseX = 620;
    this.bob = 0;
    this.alpha = 1;
    this.flip = false;
    this.height = 430;
    this.onDone = null;
    this.result = null;
  }

  /** 播放一段动作；done 在动作结束时回调 */
  play(state, opts) {
    const o = opts || {};
    this.state = state;
    this.t = 0;
    this.result = o.result || null;
    this.onDone = o.onDone || null;
    this.startX = o.fromX != null ? o.fromX : this.x;
    this.targetX = o.toX != null ? o.toX : this.x;
    switch (state) {
      case "enter":
        this.dur = D.enterTime;
        break;
      case "sniff":
        this.dur = D.sniffTime;
        break;
      case "jump":
        this.dur = D.jumpTime;
        break;
      case "hold":
        this.dur = D.holdTime;
        break;
      case "laugh":
        this.dur = D.laughTime;
        break;
      default:
        this.dur = o.dur || 1;
    }
    return this;
  }

  get sprite() {
    switch (this.state) {
      case "enter":
        return SPRITES.run;
      case "sniff":
        return SPRITES.sniff;
      case "jump":
        return SPRITES.jump;
      case "hold":
        return SPRITES.hold;
      case "laugh":
        return SPRITES.laugh;
      default:
        return SPRITES.idle;
    }
  }

  update(dt) {
    this.t += dt;
    const k = this.dur ? Math.min(1, this.t / this.dur) : 1;
    this.bob = 0;
    this.y = V.dogBaselineY;

    if (this.state === "enter") {
      const e = easeInOut(k);
      this.x = this.startX + (this.targetX - this.startX) * e;
      this.bob = Math.abs(Math.sin(this.t * 15)) * -12;
      this.y += this.bob;
    } else if (this.state === "sniff") {
      this.bob = Math.sin(this.t * 9) * 3;
      this.y += this.bob;
    } else if (this.state === "jump") {
      // 向草丛里扑：先上抛再落下，同时向右位移
      const arc = Math.sin(k * Math.PI);
      this.y -= arc * 210;
      this.x = this.startX + (this.targetX - this.startX) * k;
      this.alpha = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1;
    } else if (this.state === "hold") {
      // 从草后弹出来，带一点滞后的回弹
      const pop = k < 0.24 ? easeOut(k / 0.24) : 1;
      this.y += (1 - pop) * 260;
      this.bob = Math.sin(this.t * 7.5) * 5;
    } else if (this.state === "laugh") {
      const pop = k < 0.18 ? easeOut(k / 0.18) : 1;
      this.y += (1 - pop) * 260;
      this.bob = Math.abs(Math.sin(this.t * 11)) * -16;
      this.y += this.bob;
    }

    if (k >= 1) {
      const cb = this.onDone;
      const res = this.result;
      this.onDone = null;
      if (this.state === "jump" || this.state === "hold" || this.state === "laugh") {
        this.state = "hidden";
        this.alpha = 0;
      }
      if (cb) cb(res);
    }
  }

  draw(ctx) {
    if (this.state === "hidden") return;
    const img = this.assets.get(this.sprite);
    if (!img) return;
    const h = this.height;
    const w = (img.width / img.height) * h;
    const x = this.x;
    const y = this.y;

    // 脚下阴影
    ctx.save();
    ctx.globalAlpha = 0.22 * (this.alpha == null ? 1 : this.alpha);
    const g = ctx.createRadialGradient(x, V.dogBaselineY + 6, 2, x, V.dogBaselineY + 6, w * 0.42);
    g.addColorStop(0, "rgba(24,34,14,0.9)");
    g.addColorStop(1, "rgba(24,34,14,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, V.dogBaselineY + 4, w * 0.42, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = this.alpha == null ? 1 : this.alpha;
    ctx.translate(x, y);
    if (this.flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }
}

function easeOut(k) {
  return 1 - Math.pow(1 - k, 3);
}
function easeInOut(k) {
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

export default Dog;
