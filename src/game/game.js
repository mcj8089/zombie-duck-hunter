/**
 * 主循环 · 关卡流程 · 射击判定
 * ------------------------------------------------------------------
 * 状态机：menu → intro(猎犬入场) → wave(打鸭子) → resolve(猎犬叼战利品)
 *        → wave… → roundEnd → 下一关 / gameOver
 *
 * 复刻原作规则：
 *   · 每关 10 只鸭子
 *   · 每波 3 发霰弹，打完没命中鸭子就飞走
 *   · 打下 ≥6 只过关，10/10 额外 +1000
 *   · 黑鸭 500 / 蓝鸭 1000 / 红鸭 1500
 * 扩展：每 5 关一场 BOSS「变异母鸭」战。
 */
import { GAME_CONFIG } from "../../config/game.config.js";
import { levelConfig } from "../../config/levels.js";
import { Scene } from "../art/scene.js";
import { FX } from "../art/fx.js";
import { Dog } from "../art/dog.js";
import { Duck, BossDuck } from "./ducks.js";

const V = GAME_CONFIG.view;
const A = GAME_CONFIG.aim;
const SH = GAME_CONFIG.shoot;

export class Game {
  constructor({ canvas, assets, audio, input, save, i18n, ads, ui }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.assets = assets;
    this.audio = audio;
    this.input = input;
    this.save = save;
    this.i18n = i18n;
    this.ads = ads;
    this.ui = ui;

    this.scene = new Scene(assets);
    this.fx = new FX(assets);
    this.dog = new Dog(assets);

    this.state = "menu";
    this.prevState = null;
    this.time = 0;
    this.dt = 0;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.view = { scale: 1, offsetX: 0, offsetY: 0, visX: 0, visY: 0, visW: V.width, visH: V.height };

    this.cam = { x: 0, y: 0 };
    this.aim = { x: V.width * A.startX, y: V.height * A.startY, vx: 0, vy: 0 };
    this.recoil = 0;
    this.aimPulse = 0;
    this.hitMark = 0;

    this.round = 1;
    this.cfg = levelConfig(1);
    this.score = 0;
    this.displayScore = 0;
    this.kills = 0;
    this.ducksSpawned = 0;
    this.shells = SH.shells;
    this.ducks = [];
    this.cooldown = 0;
    this.waveTimer = 0;
    this.waveSpawned = false;
    this.waveKills = 0;
    this.pendingRoundEnd = null;
    this.bossWave = false;
    this.boss = null;
    this.running = false;
    this.paused = false;
    this.lastHud = {};
    this.rng = Math.random;

    this.listeners = {};
    this._resize = this._resize.bind(this);
    window.addEventListener("resize", this._resize);
    window.addEventListener("orientationchange", this._resize);
    this._resize();
  }

  // ---------------------------------------------------------------- 事件
  on(name, fn) {
    (this.listeners[name] = this.listeners[name] || []).push(fn);
    return this;
  }

  emit(name, payload) {
    const list = this.listeners[name];
    if (!list) return;
    for (const fn of list) fn(payload);
  }

  // ---------------------------------------------------------------- 尺寸
  _resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";

    // 铺满窗口（cover）而不是等比留边（contain）。
    // 用 Math.min 时，只要窗口不是正好 16:9（几乎所有浏览器都差几个像素），
    // 左右（或上下）就会出现整条纯色黑边，草地看着像没盖满全屏。
    const scale = Math.max(w / V.width, h / V.height);
    this.view.scale = scale;
    // 垂直贴底：草地是画面锚点，宁可裁掉顶部天空，也不能裁掉狗的脚
    this.view.offsetX = (w - V.width * scale) / 2;
    this.view.offsetY = h - V.height * scale;
    // 实际落在屏幕内的逻辑矩形（cover 下会小于设计分辨率 1920x1080）
    this.view.visX = -this.view.offsetX / scale;
    this.view.visY = -this.view.offsetY / scale;
    this.view.visW = w / scale;
    this.view.visH = h / scale;
    if (this.input) this.input.setView(scale, this.view.offsetX, this.view.offsetY);
  }

  /** 准星可达范围：必须留在屏幕可见区域，避免被裁到画面外 */
  _aimBounds() {
    const v = this.view;
    const padX = 40;    // 准星半径 + 呼吸余量
    const padTop = 40;
    const padBottom = 90; // 底部给草丛 / 弹药条留位
    const x0 = Math.max(padX, v.visX + padX);
    const x1 = Math.min(V.width - padX, v.visX + v.visW - padX);
    const y0 = Math.max(padTop, v.visY + padTop);
    const y1 = Math.min(V.height - padBottom, v.visY + v.visH - padBottom);
    // 极端窄屏时上下界可能交叉，兜底成中心点，避免 clamp(min>max) 反向失效
    return {
      x0: Math.min(x0, x1), x1: Math.max(x0, x1),
      y0: Math.min(y0, y1), y1: Math.max(y0, y1)
    };
  }

  _applyTransform(ctx) {
    ctx.setTransform(
      this.dpr * this.view.scale,
      0,
      0,
      this.dpr * this.view.scale,
      this.dpr * this.view.offsetX,
      this.dpr * this.view.offsetY
    );
  }

  // ---------------------------------------------------------------- 流程
  showMenu() {
    this.state = "menu";
    this.running = true;
    this.paused = false;
    this.ducks.length = 0;
    this.fx.clear();
    this.dog.state = "hidden";
    this.aim.x = V.width * 0.5;
    this.aim.y = V.height * 0.42;
    this.emit("menu");
  }

  startGame() {
    this.round = 1;
    this.score = 0;
    this.displayScore = 0;
    this.kills = 0;
    this.startRound();
  }

  startRound() {
    this.cfg = levelConfig(this.round);
    this.kills = 0;
    this.ducksSpawned = 0;
    this.shells = SH.shells;
    this.ducks.length = 0;
    this.boss = null;
    this.bossWave = false;
    this.pendingRoundEnd = null;
    this.waveSpawned = false;
    this.fx.clear();
    this.aim.x = V.width * 0.5;
    this.aim.y = V.height * 0.46;
    this.state = "intro";
    this.paused = false;
    this.emit("roundStart", { round: this.round, cfg: this.cfg });
    this._playRoundIntro();
  }

  _playRoundIntro() {
    // 每关开场：猎犬从左跑进 → 嗅地 → 扑进草丛
    // 注意：每段回调都要确认仍处于 intro 状态，避免玩家在此期间
    // 退出/失败后，动画回调把已经结束的对局又拉起来。
    this.dog.x = -260;
    this.dog.play("enter", {
      fromX: -260,
      toX: 760,
      onDone: () => {
        if (this.state !== "intro") return;
        this.audio.play("dogSniff", { volume: 0.7 });
        this.dog.play("sniff", {
          onDone: () => {
            if (this.state !== "intro") return;
            this.dog.play("jump", {
              fromX: 760,
              toX: 900,
              onDone: () => {
                if (this.state !== "intro") return;
                this.audio.play("dogBark", { volume: 0.5 });
                this.audio.playMusic(this.cfg.boss ? "bgmBoss" : "bgmPlay");
                this.spawnWave();
              }
            });
          }
        });
      }
    });
  }

  spawnWave() {
    // 只放行正常流程状态（intro=开场第一波 / wave=BOSS撤退后 / resolve=波间结算），
    // 拦截 menu/gameover 等退出状态下的过期动画回调，防止把对局重新拉起来
    if (this.state !== "intro" && this.state !== "wave" && this.state !== "resolve") return;
    const cfg = this.cfg;
    this.waveSpawned = true;
    this.waveKills = 0;
    this.shells = SH.shells;
    this.waveTimer = 0;
    this.ducks.length = 0;
    this.state = "wave";
    this.emit("waveStart", { round: this.round });

    if (cfg.boss && !this.bossDone) {
      // BOSS 波
      if (!this.boss) {
        this.boss = new BossDuck(this.assets, this.fx, cfg);
        this.boss.onRoar = () => {
          this.audio.play("bossRoar", { volume: 0.9 });
          this.fx.shake(18);
          this.emit("bossRoar");
        };
        this.boss.onDive = () => {
          this.fx.shake(8);
          this.audio.play("wings", { volume: 0.8 });
        };
      } else {
        this.boss.phase = "enter";
        this.boss.phaseT = 0;
        this.boss.y = -260;
        this.boss.alpha = 1;
        this.boss.state = "fly";
        this.boss.roared = false;
      }
      this.ducks.push(this.boss);
      this.bossWave = true;
      this.emit("bossWave", { hp: this.boss.hp, maxHp: this.boss.maxHp });
      return;
    }

    const count = Math.min(cfg.simultaneous, GAME_CONFIG.score.ducksPerRound - this.ducksSpawned);
    for (let i = 0; i < count; i++) {
      const color = cfg.colors[(Math.random() * cfg.colors.length) | 0];
      const d = new Duck(this.assets, this.fx, cfg, color);
      d.spawnDelay = i * 0.42;
      d.reset();
      d.x = 340 + Math.random() * (V.width - 680) - i * 60;
      this.ducks.push(d);
      this.ducksSpawned += 1;
    }
    this.audio.play("wings", { volume: 0.75 });
    this.audio.play("quack" + (1 + ((Math.random() * 3) | 0)), { volume: 0.62 });
  }

  // ---------------------------------------------------------------- 射击
  requestShoot() {
    if (this.state !== "wave" || this.paused) return;
    if (this.shells <= 0 || this.cooldown > 0) {
      if (this.shells <= 0) this.audio.play("shotEmpty", { volume: 0.55 });
      return;
    }
    this._shoot();
  }

  _shoot() {
    this.shells -= 1;
    this.cooldown = SH.cooldown;
    this.recoil = A.recoilKick;
    this.fx.muzzle(this.aim.x, this.aim.y - 12, -Math.PI / 2);
    this.fx.shell(this.aim.x - 26, this.aim.y + 10);
    this.fx.screenFlash(0.5);
    this.fx.shake(GAME_CONFIG.camera.shakeOnShoot);
    this.audio.play("shot", { volume: 1, rate: 0.97 + Math.random() * 0.06 });
    this.emit("shot", { shells: this.shells });

    let hitAny = false;
    for (const d of this.ducks) {
      if (d.state !== "fly") continue;
      if (this._pelletsHit(d)) {
        hitAny = true;
        this._damageDuck(d);
      }
    }
    if (hitAny) {
      this.hitMark = 1;
    } else {
      this.fx.smoke(this.aim.x, this.aim.y, 3, 20, 0.5);
    }

    // 弹壳打空：给鸭子一点逃跑的缓冲，然后结算
    if (this.shells <= 0) {
      this.waveTimer = GAME_CONFIG.duck.escapeGrace;
    }
    this._hud(true);
  }

  _pelletsHit(duck) {
    const r = duck.radius + SH.hitPadding;
    const spread = SH.spread;
    // 中心命中率最高，向外递减：用弹丸采样近似霰弹散布
    for (let i = 0; i < SH.pellets; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * spread;
      const px = this.aim.x + Math.cos(ang) * rad;
      const py = this.aim.y + Math.sin(ang) * rad;
      const dx = px - duck.x;
      const dy = py - duck.y;
      if (dx * dx + dy * dy <= r * r) return true;
    }
    return false;
  }

  _damageDuck(duck) {
    const killed = duck.hit();
    this.fx.feathers(duck.x, duck.y, duck.color, killed ? 14 : 6);
    this.fx.goo(duck.x, duck.y, killed ? 10 : 4);
    this.fx.ring(duck.x, duck.y, 20, killed ? 180 : 110, "rgba(230,255,180,0.9)", 0.36);
    this.fx.shake(GAME_CONFIG.camera.shakeOnKill);

    if (!killed) {
      this.audio.play("dogPain", { volume: 0.45, rate: 1.35 });
      this.audio.play("quack" + (1 + ((Math.random() * 3) | 0)), { volume: 0.5 });
      this.emit("bossHit", { hp: duck.hp, maxHp: duck.maxHp });
      return;
    }

    this.audio.play("duckDown", { volume: 0.85 });
    if (duck.kind === "boss") {
      this.bossDone = true;
      this.kills += 1;
      this.score += 3000;
      this.fx.popText(duck.x, duck.y - 120, "+3000", "#c8ff6a", 64);
      this.fx.shake(26);
      this.fx.screenFlash(0.7);
      this.audio.play("bossRoar", { volume: 0.8, rate: 0.8 });
      this.emit("bossDown");
    } else {
      this.kills += 1;
      this.waveKills += 1;
      const pts = this.cfg.scoreOf[duck.color] || 500;
      this.score += pts;
      this.fx.popText(duck.x, duck.y - 60, "+" + pts, "#fff2b0", 46);
      this.audio.play("score", { volume: 0.5, rate: 1.1 });
      this.emit("kill", { kills: this.kills, color: duck.color, points: pts });
    }
    this.save.addKills(1);
    this._hud(true);
  }

  // ---------------------------------------------------------------- 主循环
  pause() {
    if (this.state === "menu" || this.state === "gameover") return;
    if (this.paused) return;
    this.paused = true;
    this.prevState = this.state;
    this.audio.setPaused(true);
    this.emit("pause");
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.audio.setPaused(false);
    this.emit("resume");
  }

  update(dt) {
    this.dt = dt;
    this.time += dt;
    if (!this.running) return;

    if (this.paused) {
      this.scene.update(dt * 0.15);
      return;
    }

    this.scene.update(dt);
    this.fx.update(dt);
    this.dog.update(dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.recoil = Math.max(0, this.recoil - dt * A.recoilRecover);
    this.hitMark = Math.max(0, this.hitMark - dt * 3.2);

    this._updateAim(dt);

    // 分数滚动
    if (this.displayScore !== this.score) {
      const diff = this.score - this.displayScore;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), GAME_CONFIG.score.countUpPerSecond * dt);
      this.displayScore += step;
      if (Math.abs(this.score - this.displayScore) < 1) this.displayScore = this.score;
      this._hud();
    }

    if (this.state === "wave") {
      this.waveTimer -= dt;
      for (const d of this.ducks) {
        if (d.spawnDelay > 0) {
          d.spawnDelay -= dt;
          continue;
        }
        d.update(dt);
        if (d.state === "fly" && d.t > 0.2 && Math.random() < dt * 0.25) {
          // 偶尔的振翅声
          this.audio.playThrottled("wings", 900, { volume: 0.25 });
        }
      }

      const anyFlying = this.ducks.some((d) => d.state === "fly");
      const bossAlive = this.boss && this.boss.state === "fly";

      if (this.shells <= 0 && this.waveTimer <= 0 && anyFlying) {
        // 没子弹了：剩下的鸭子俯冲逃走
        for (const d of this.ducks) if (d.state === "fly") d.flee ? d.flee() : this._flee(d);
        this.waveTimer = 3;
        this.emit("outOfShells");
      }

      const allGone = !this.ducks.some((d) => d.state === "fly" || d.state === "fall");

      if (allGone && this.waveSpawned) {
        this._resolveWave();
      }
    }

    if (this.state === "wave") this._hud();
  }

  _flee(d) {
    d.vx *= 0.45;
    d.vy = Math.abs(d.vy) + 520;
    d.turnT = 99;
    d.diveT = 99;   // 逃走期间跳过"向上回归力"，否则鸭子会被拉回天空永远逃不走
    d.speed = 999;
  }

  _updateAim(dt) {
    const axis = this.input ? this.input.axis() : { x: 0, y: 0 };
    const pointer = this.input ? this.input.pointer : null;
    const usePointer = pointer && pointer.active && (this.input.aimMode === "pointer" || this.input.touchMode || pointer.dragging);

    const b = this._aimBounds();
    if (usePointer) {
      const tx = clamp(pointer.x, b.x0, b.x1);
      const ty = clamp(pointer.y, b.y0, b.y1);
      this.aim.vx = (tx - this.aim.x) * 12;
      this.aim.vy = (ty - this.aim.y) * 12;
      this.aim.x = tx;
      this.aim.y = ty;
    } else {
      const accel = A.accel;
      this.aim.vx += axis.x * accel * dt;
      this.aim.vy += axis.y * accel * dt;
      const fr = Math.exp(-A.friction * dt / A.speed * 4);
      if (!axis.x) this.aim.vx *= fr;
      if (!axis.y) this.aim.vy *= fr;
      const speed = Math.hypot(this.aim.vx, this.aim.vy);
      const max = A.speed;
      if (speed > max) {
        this.aim.vx = (this.aim.vx / speed) * max;
        this.aim.vy = (this.aim.vy / speed) * max;
      }
      this.aim.x += this.aim.vx * dt;
      this.aim.y += this.aim.vy * dt;
      this.aim.x = clamp(this.aim.x, b.x0, b.x1);
      this.aim.y = clamp(this.aim.y, b.y0, b.y1);
    }

    // 边界吸附
    if (this.aim.x <= b.x0 || this.aim.x >= b.x1) this.aim.vx = 0;
    if (this.aim.y <= b.y0 || this.aim.y >= b.y1) this.aim.vy = 0;

    // 摄像机轻微跟随
    const tx = (this.aim.x - V.width / 2) * 0.035;
    const ty = (this.aim.y - V.height / 2) * 0.02;
    this.cam.x += (clamp(tx, -GAME_CONFIG.camera.maxOffsetX, GAME_CONFIG.camera.maxOffsetX) - this.cam.x) * Math.min(1, dt * GAME_CONFIG.camera.lag);
    this.cam.y += (clamp(ty, -GAME_CONFIG.camera.maxOffsetY, GAME_CONFIG.camera.maxOffsetY) - this.cam.y) * Math.min(1, dt * GAME_CONFIG.camera.lag);

    // 射击
    if (this.input && this.input.consumeShoot()) this.requestShoot();
  }

  _resolveWave() {
    this.state = "resolve";
    const hitAny = this.ducks.some((d) => d.dying || d.state === "splat");
    const bossKilled = this.bossDone;

    if (bossKilled) {
      // BOSS 击杀即过关，但不算「完美一轮」——那是 10/10 全中的荣誉，
      // 也不吃 +1000 全中奖励（BOSS 本身已 +3000）
      this._endRound(true, false);
      return;
    }

    const got = this.ducks.some((d) => d.state === "splat" || d.state === "gone");
    const anyDying = this.ducks.some((d) => d.dying);
    if (anyDying || got) {
      this.audio.play("dogBark", { volume: 0.55 });
      this.dog.x = 900;
      this.dog.play("hold", {
        onDone: () => this._afterWave()
      });
    } else {
      this.audio.play("dogLaugh", { volume: 0.8 });
      this.dog.x = 900;
      this.dog.play("laugh", {
        onDone: () => this._afterWave()
      });
    }
  }

  _afterWave() {
    // BOSS 关：BOSS 还活着就退场再回来（换一波弹药）
    if (this.cfg.boss && this.boss && this.boss.state === "fly" && !this.bossDone) {
      this.boss.retreat();
      this.ducks = [];
      this.state = "intro";
      this.emit("bossRetreat");
      setTimeout(() => {
        if (this.state === "intro") this.spawnWave();
      }, 900);
      return;
    }

    if (this.cfg.boss) {
      this._endRound(true, false);
      return;
    }

    if (this.ducksSpawned >= GAME_CONFIG.score.ducksPerRound) {
      this._endRound(this.kills >= this.cfg.passKills, this.kills >= GAME_CONFIG.score.ducksPerRound);
      return;
    }
    this.spawnWave();
  }

  _endRound(passed, perfect) {
    const bonus = perfect ? GAME_CONFIG.score.perfectBonus : 0;
    if (bonus) this.score += bonus;
    const isBest = this.save.submitRun({ score: this.score, round: this.round, kills: this.kills });
    const payload = {
      passed,
      perfect,
      bonus,
      kills: this.kills,
      total: GAME_CONFIG.score.ducksPerRound,
      score: this.score,
      round: this.round,
      isBest
    };

    // 没打过及格线：原作直接进 Game Over（不给「本轮完成」面板）
    if (!passed) {
      this.gameOver(payload, "gameOver");
      return;
    }

    this.state = "roundEnd";
    this.audio.play(perfect ? "perfect" : "roundClear", { volume: 0.9 });
    this.emit("roundEnd", payload);
  }

  nextRound() {
    this.round += 1;
    this.bossDone = false;
    this.audio.play("ui");
    this.startRound();
  }

  gameOver(extra, sfx) {
    this.state = "gameover";
    if (sfx !== "silent") this.audio.play("gameOver", { volume: 0.9 });
    this.audio.stopMusic(0.6);
    this.emit("gameOver", Object.assign({
      score: this.score,
      round: this.round,
      kills: this.kills,
      total: GAME_CONFIG.score.ducksPerRound
    }, extra || {}));
  }

  /** 复活：奖励广告后多给一波弹药（广告关闭时直接生效） */
  revive() {
    this.state = "wave";
    this.shells = SH.shells;
    this.waveTimer = 0;
    this.ducks = this.ducks.filter((d) => d.state === "fly");
    if (!this.ducks.length) this.spawnWave();
  }

  // ---------------------------------------------------------------- HUD
  _hud(force) {
    const data = {
      score: Math.round(this.displayScore),
      round: this.round,
      kills: this.kills,
      total: GAME_CONFIG.score.ducksPerRound,
      shells: this.shells,
      boss: this.state === "wave" && this.cfg.boss ? { hp: this.boss ? this.boss.hp : 0, maxHp: this.boss ? this.boss.maxHp : this.cfg.bossHp } : null
    };
    const key = data.score + "|" + data.round + "|" + data.kills + "|" + data.shells + "|" + (data.boss ? data.boss.hp : "");
    if (!force && key === this.lastHud.key) return;
    this.lastHud.key = key;
    this.emit("hud", data);
  }

  // ---------------------------------------------------------------- 渲染
  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#0d1a0c";
    ctx.fillRect(0, 0, w, h);

    this._applyTransform(ctx);
    const sx = this.fx.offsetX + this.cam.x;
    const sy = this.fx.offsetY + this.cam.y;
    ctx.save();
    ctx.translate(sx, sy);

    this.scene.drawBack(ctx, this.cam, this.cfg ? this.cfg.tint : null);
    this.scene.drawGroundShadow(ctx);

    // 鸭子按 y 排序，远的先画
    const list = this.ducks.slice().sort((a, b) => a.y - b.y);
    for (const d of list) d.draw(ctx);

    // 猎犬站在草丛前面（原作里狗始终完整可见，不被草挡住）
    this.scene.drawFront(ctx, this.cam);
    this.dog.draw(ctx);
    this.fx.draw(ctx);
    ctx.restore();

    // 准星（不吃摄像机抖动，跟手）
    if (this.state === "wave" || this.state === "intro" || this.state === "resolve") {
      this._drawReticle(ctx);
    }

    this.fx.drawScreen(ctx, V.width, V.height);
  }

  _drawReticle(ctx) {
    const img = this.assets.get("reticle");
    const size = A.reticleSize * (1 + this.recoil / 260);
    const bob = Math.sin(this.time * 2.4) * 2.5;
    const x = this.aim.x;
    const y = this.aim.y + bob + this.recoil * 0.4;

    ctx.save();
    // 命中标记：四向短线，打中时闪一下
    if (this.hitMark > 0.02) {
      ctx.globalAlpha = Math.min(1, this.hitMark);
      ctx.strokeStyle = "rgba(255,246,190,0.95)";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      const rr = size * 0.42;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        ctx.lineTo(x + Math.cos(a) * (rr + 16), y + Math.sin(a) * (rr + 16));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (img) {
      ctx.globalAlpha = 0.96;
      ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    } else {
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export default Game;
