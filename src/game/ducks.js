/**
 * 僵尸鸭 / BOSS 的行为
 * ------------------------------------------------------------------
 * 复刻原作飞行手感：鸭子从底部草丛里窜出（前景草画在鸭子之上，
 * 起飞时先被草丛遮挡，钻出来才有"从草丛里飞出"的感觉），
 * 飞行轨迹叠加正弦摆动（原作 Sine 行为）并会周期性随机变向，
 * 偶尔急转弯；撞到左/右/上边界会折返，没被打中就从下方飞走。
 * BOSS「变异母鸭」在此基础上加入横扫与俯冲。
 */
import { GAME_CONFIG } from "../../config/game.config.js";
import { drawDuck, drawShadow, drawFallenDuck } from "../art/duck.js";

const V = GAME_CONFIG.view;
const CFG = GAME_CONFIG.duck;

let uid = 1;

export class Duck {
  constructor(assets, fx, level, color) {
    this.id = uid++;
    this.assets = assets;
    this.fx = fx;
    this.level = level;
    this.color = color || "black";
    this.scale = CFG.scale;
    this.hp = 1;
    this.maxHp = 1;
    this.kind = "duck";
    this.reset();
  }

  reset() {
    // 出生点：底部草丛之外（原作机制——鸭子从草丛里起飞）
    this.x = 340 + Math.random() * (V.width - 680);
    this.y = V.height + 130;
    const ang = (-90 + (Math.random() * 76 - 38)) * (Math.PI / 180);
    this.speed = this.level.speed * (0.92 + Math.random() * 0.18);
    this.vx = Math.cos(ang) * this.speed;
    this.vy = Math.sin(ang) * this.speed;
    this.rot = ang + Math.PI;
    this.targetRot = this.rot;
    this.flip = false;
    this.state = "fly";
    this.t = 0;
    this.turnT = rand(this.level.turnEvery[0], this.level.turnEvery[1]);
    // 正弦摆动（原作 Sine 行为）：每只鸭子随机摆动频率与幅度
    this.swayFreq = rand(2.2, 4.4);
    this.swayAmp = rand(0.9, 2.0);
    this.swayPhase = Math.random() * Math.PI * 2;
    // 起飞冲刺期：先垂直冲出草丛，不受转向/摆动干扰
    this.rushT = 0.45 + Math.random() * 0.3;
    // 俯冲计时（触顶折返/逃走期间 > 0，跳过回归力）
    this.diveT = 0;
    this.hitFlash = 0;
    this.squash = 1;
    this.alpha = 1;
    this.dead = false;
    this.dying = false;
    this.spin = 0;
    this.alive = true;
    this.escaped = false;
  }

  get radius() {
    return CFG.bodyRadius * this.scale;
  }

  update(dt) {
    this.t += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt * 4.2);
    this.squash += (1 - this.squash) * Math.min(1, dt * 8);

    if (this.state === "fly") {
      this.rushT -= dt;
      this.diveT -= dt;
      this.turnT -= dt;
      if (this.rushT <= 0) {
        if (this.diveT > 0) {
          // 俯冲段（触顶折返 / 逃走）：直线加速下冲，不受摆动与回归力影响
          const sp = Math.min(560, Math.hypot(this.vx, this.vy) * (1 + dt * 0.7));
          const ang = Math.atan2(this.vy, this.vx);
          this.vx = Math.cos(ang) * sp;
          this.vy = Math.sin(ang) * sp;
        } else {
          // 爬升段：正弦摆动（原作 Sine 行为）+ 周期性随机变向
          this._turn(Math.sin(this.t * this.swayFreq + this.swayPhase) * this.swayAmp * dt);
          if (this.turnT <= 0) {
            this.turnT = rand(this.level.turnEvery[0], this.level.turnEvery[1]);
            const wild = Math.random() < 0.3;
            this._turn(wild ? rand(1.5, 2.3) * (Math.random() < 0.5 ? 1 : -1) : rand(-0.9, 0.9));
            // 急转不允许把鸭子转成向下/纯水平：至少保留 ~11° 的向上分量
            const sp = Math.hypot(this.vx, this.vy);
            if (this.vy > -sp * 0.2) {
              this.vx = Math.cos(0.2) * sp * (this.vx >= 0 ? 1 : -1);
              this.vy = -Math.sin(0.2) * sp;
            }
          }
          // 向上回归力：保证鸭子冲向天空乱窜，而不是贴着草丛打转
          const sp = Math.hypot(this.vx, this.vy) || this.speed;
          let k;
          if (this.vy > 0) k = 2.8;                        // 向下飞：强拉回
          else if (this.y > V.height * 0.55) k = 1.3;      // 低位平飞：中拉回
          else k = 0.4;                                    // 高位：弱拉回，保留乱飞感
          k = Math.min(1, k * dt);
          let nx = this.vx * (1 - k);
          let ny = this.vy * (1 - k) - sp * k;
          const nl = Math.hypot(nx, ny) || 1;
          this.vx = nx / nl * sp;
          this.vy = ny / nl * sp;
        }
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      const pad = this.radius * 0.7;
      if (this.x < pad) {
        this.x = pad;
        this.vx = Math.abs(this.vx);
        this._turnBounce();
      } else if (this.x > V.width - pad) {
        this.x = V.width - pad;
        this.vx = -Math.abs(this.vx);
        this._turnBounce();
      }
      if (this.y < 105 && this.diveT <= 0) {
        this.y = 105;
        // 触顶折返（原作经典）：低头俯冲一阵，之后回归力会把它拉回高空
        const sp = Math.hypot(this.vx, this.vy) || this.speed;
        const dive = rand(0.45, 1.15);
        this.vx = Math.cos(dive) * sp * (this.vx >= 0 ? 1 : -1);
        this.vy = Math.sin(dive) * sp;
        this.diveT = 1.3 + Math.random() * 0.5;
        this.onHedge && this.onHedge("top");
      }
      if (this.y > V.height + 140) {
        this.alive = false;
        this.escaped = true;
        this.state = "gone";
      }
    } else if (this.state === "fall") {
      this.vy += CFG.fallGravity * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.spin += CFG.fallSpin * dt * (this.vx >= 0 ? 1 : -1);
      if (this.y > V.groundY - 40) {
        this.y = V.groundY - 40;
        this.state = "splat";
        this.splashT = 0;
        if (this.fx) {
          this.fx.goo(this.x, this.y, 14);
          this.fx.splat(this.x, V.groundY + 6, "rgba(96,170,44,0.55)");
          this.fx.feathers(this.x, this.y, this.color, 6);
        }
      }
    } else if (this.state === "splat") {
      this.splashT += dt;
      this.alpha = Math.max(0, 1 - this.splashT / 0.7);
      if (this.splashT > 0.7) {
        this.alive = false;
        this.state = "gone";
      }
    }

    // 朝向 + 平滑倾角
    if (this.state !== "fall") {
      const movingRight = this.vx >= 0;
      this.flip = movingRight;
      // 只做「倾斜」不做「翻转」：俯仰角限制在 ±28° 内，
      // 否则垂直爬升时整只鸭子会横过来，看起来像倒着飞。
      const ang = Math.atan2(this.vy, Math.abs(this.vx));
      const bank = Math.max(-0.5, Math.min(0.5, ang));
      this.targetRot = movingRight ? bank : -bank;
    }
    let diff = this.targetRot - this.rot;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.rot += diff * Math.min(1, dt * 7);
  }

  _turn(delta) {
    const ang = Math.atan2(this.vy, this.vx) + delta;
    const sp = Math.hypot(this.vx, this.vy) || this.speed;
    this.vx = Math.cos(ang) * sp;
    this.vy = Math.sin(ang) * sp;
    this.squash = 1.12;
  }

  _turnBounce() {
    this.squash = 1.18;
    this._turn(rand(-0.35, 0.35));
  }

  get frame() {
    return Math.floor(this.t * CFG.flapFps) % 3;
  }

  /** 返回 true 表示这一击把它打下来了 */
  hit() {
    this.hp -= 1;
    this.hitFlash = 1;
    this.squash = 0.9;
    if (this.hp > 0) return false;
    this.dying = true;
    this.state = "fall";
    this.vy = 40;
    this.vx *= 0.35;
    this.spin = 0;
    return true;
  }

  draw(ctx) {
    if (this.state === "gone") return;
    drawShadow(ctx, this.x, this.y, this.scale * 1.1, V.groundY);
    if (this.state === "splat") {
      drawFallenDuck(ctx, this.assets, {
        x: this.x,
        y: this.y,
        rot: Math.PI * 0.5,
        scale: this.scale,
        alpha: this.alpha
      });
      return;
    }
    drawDuck(ctx, this.assets, {
      x: this.x,
      y: this.y,
      rot: this.state === "fall" ? this.rot + this.spin : this.rot,
      flip: this.flip,
      scale: this.scale,
      color: this.color,
      frame: this.frame,
      hitFlash: this.hitFlash,
      squash: this.squash,
      alpha: this.alpha,
      t: this.t,
      maxHp: this.maxHp,
      hp: this.hp,
      dying: this.dying
    });
  }
}

/** 变异母鸭：更大、更耐打，会横扫与俯冲 */
export class BossDuck extends Duck {
  constructor(assets, fx, level) {
    super(assets, fx, level, "boss");
    this.kind = "boss";
    this.scale = 1.55;
    this.maxHp = level.bossHp;
    this.hp = this.maxHp;
    this.phase = "enter";
    this.phaseT = 0;
    this.baseX = V.width / 2;
    this.amp = 260 * level.bossSweep;
    this.speed = level.bossSpeed;
    this.y = -260;
    this.targetY = 400;
    this.roared = false;
  }

  get radius() {
    return 120 * this.scale;
  }

  update(dt) {
    this.t += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt * 3.2);
    this.squash += (1 - this.squash) * Math.min(1, dt * 8);
    this.phaseT += dt;

    if (this.state === "fly") {
      if (this.phase === "enter") {
        this.y += (this.targetY - this.y) * Math.min(1, dt * 2.2);
        if (Math.abs(this.y - this.targetY) < 6 && !this.roared) {
          this.roared = true;
          this.phase = "sweep";
          this.phaseT = 0;
          this.onRoar && this.onRoar();
        }
      } else if (this.phase === "sweep") {
        // 横向正弦巡航，速度由关卡决定
        this.x = this.baseX + Math.sin(this.phaseT * this.speed * 0.006) * this.amp;
        this.y = this.targetY + Math.sin(this.phaseT * 1.6) * 26;
        this.vx = Math.cos(this.phaseT * this.speed * 0.006) * this.amp * this.speed * 0.006;
        if (this.phaseT > 3.4) {
          this.phase = "dive";
          this.phaseT = 0;
          this.diveFrom = this.y;
          this.onDive && this.onDive();
        }
      } else if (this.phase === "dive") {
        const k = Math.min(1, this.phaseT / 1.25);
        this.y = this.diveFrom + (720 - this.diveFrom) * Math.sin(k * Math.PI * 0.5);
        this.x = this.baseX + Math.sin(this.phaseT * 5) * 120;
        this.vx = Math.cos(this.phaseT * 5) * 240;
        this.vy = 320;
        if (k >= 1) {
          this.phase = "climb";
          this.phaseT = 0;
        }
      } else if (this.phase === "climb") {
        this.y += (this.targetY - this.y) * Math.min(1, dt * 1.8);
        this.x += (this.baseX - this.x) * Math.min(1, dt * 1.2);
        if (Math.abs(this.y - this.targetY) < 12) {
          this.phase = "sweep";
          this.phaseT = 0;
        }
      } else if (this.phase === "retreat") {
        this.y -= 520 * dt;
        this.alpha = Math.max(0, this.alpha - dt * 0.8);
        if (this.y < -320) {
          this.alive = false;
          this.state = "gone";
        }
      }
      const movingRight = this.vx >= 0;
      this.flip = movingRight;
      this.targetRot = Math.sin(this.t * 1.5) * 0.16;
      this.rot += (this.targetRot - this.rot) * Math.min(1, dt * 5);
    } else if (this.state === "fall") {
      this.vy += CFG.fallGravity * 0.55 * dt;
      this.y += this.vy * dt;
      this.spin += 130 * dt;
      this.x += this.vx * dt;
      if (this.y > V.groundY - 70) {
        this.y = V.groundY - 70;
        this.state = "splat";
        this.splashT = 0;
        if (this.fx) {
          this.fx.goo(this.x, this.y, 34);
          this.fx.feathers(this.x, this.y, "boss", 26);
          this.fx.ring(this.x, this.y, 40, 420, "rgba(200,255,140,0.9)", 0.7);
        }
      }
    } else if (this.state === "splat") {
      this.splashT += dt;
      this.alpha = Math.max(0, 1 - this.splashT / 1.1);
      if (this.splashT > 1.1) {
        this.alive = false;
        this.state = "gone";
      }
    }
  }

  retreat() {
    if (this.state === "fly") {
      this.phase = "retreat";
      this.phaseT = 0;
    }
  }

  draw(ctx) {
    if (this.state === "gone") return;
    drawShadow(ctx, this.x, this.y, this.scale * 1.35, V.groundY);
    if (this.state === "splat") {
      drawFallenDuck(ctx, this.assets, {
        x: this.x,
        y: this.y,
        rot: Math.PI * 0.5,
        scale: this.scale,
        alpha: this.alpha
      });
      return;
    }
    drawDuck(ctx, this.assets, {
      x: this.x,
      y: this.y,
      rot: this.state === "fall" ? this.rot + this.spin : this.rot,
      flip: this.flip,
      scale: this.scale,
      color: "boss",
      frame: this.frame,
      hitFlash: this.hitFlash,
      squash: this.squash,
      alpha: this.alpha,
      t: this.t,
      maxHp: this.maxHp,
      hp: this.hp,
      dying: this.dying
    });
  }
}

function rand(a, b) {
  return a + Math.random() * (b - a);
}

export default Duck;
