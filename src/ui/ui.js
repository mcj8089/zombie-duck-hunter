/**
 * DOM 界面层
 * ------------------------------------------------------------------
 * 负责开屏、主菜单、HUD、各类面板、分享弹窗、域名锁与提示条。
 * 游戏逻辑只管发事件，界面只负责表现，两边不互相引用内部状态。
 */
import { IMAGES, assetUrl } from "../core/assets.js";
import { GAME_CONFIG } from "../../config/game.config.js";
import {
  shareTargets,
  buildShareText,
  copyText,
  nativeShare,
  buildScoreCard,
  downloadCanvas
} from "./share.js";

const $ = (id) => document.getElementById(id);

export class UI {
  constructor({ i18n, assets, audio, save, ads }) {
    this.i18n = i18n;
    this.assets = assets;
    this.audio = audio;
    this.save = save;
    this.ads = ads;
    this.game = null;
    this.shareCtx = { score: 0, round: 1, name: "" };
    /** 上一轮是否通关，决定结算面板按钮是「下一关」还是「重试」 */
    this._roundPassed = true;
    this._toastTimer = 0;
    this._buildDynamic();
    this._bindBasics();
  }

  // ------------------------------------------------------------- 构建动态元素
  _buildDynamic() {
    const track = $("duck-track");
    if (track) {
      track.innerHTML = "";
      for (let i = 0; i < GAME_CONFIG.score.ducksPerRound; i++) {
        const img = document.createElement("img");
        img.src = assetUrl(IMAGES.duckBlack0);
        img.alt = "";
        img.draggable = false;
        track.appendChild(img);
      }
    }
    const shells = $("shell-row");
    if (shells) {
      shells.innerHTML = "";
      for (let i = 0; i < GAME_CONFIG.shoot.shells; i++) {
        const img = document.createElement("img");
        img.src = assetUrl(IMAGES.shell);
        img.alt = "";
        img.draggable = false;
        shells.appendChild(img);
      }
    }
    const plats = $("share-platforms");
    if (plats) {
      plats.innerHTML = "";
      for (const t of shareTargets(this.i18n, { name: "", score: 0, round: 1 })) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "share-plat";
        b.dataset.plat = t.id;
        b.innerHTML = '<i style="background:' + platColor(t.id) + '">' + t.glyph + "</i><span>" + t.label + "</span>";
        plats.appendChild(b);
      }
    }
  }

  _bindBasics() {
    // 关闭按钮
    document.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", () => this.hidePanel(el.getAttribute("data-close")));
    });

    // 声音开关
    const sound = $("menu-sound");
    if (sound) {
      sound.addEventListener("click", () => {
        const muted = !this.audio.muted;
        this.audio.setMuted(muted);
        this.save.set("muted", muted);
        document.body.classList.toggle("muted", muted);
        this.toast(muted ? "toast.muted" : "toast.unmuted");
        if (!muted) this.audio.play("ui");
      });
    }
    document.body.classList.toggle("muted", !!this.save.get("muted"));

    // 昵称
    const nick = $("share-nick");
    if (nick) {
      nick.value = this.save.get("nick") || "";
      nick.addEventListener("input", () => {
        const v = nick.value.slice(0, 16);
        this.save.setNick(v);
        this.shareCtx.name = v;
        this._refreshSharePreview();
      });
    }

    // 分享
    const shareBtn = $("menu-share");
    if (shareBtn) shareBtn.addEventListener("click", () => this.openShare({ score: this.save.get("best"), round: this.save.get("bestRound") }));

    const plats = $("share-platforms");
    if (plats) {
      plats.addEventListener("click", (e) => {
        const btn = e.target.closest(".share-plat");
        if (!btn) return;
        this._handleSharePlatform(btn.dataset.plat);
      });
    }

    const copyBtn = $("share-copy");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const text = buildShareText(this.i18n, this.shareCtx) + " " + siteUrl();
        const ok = await copyText(text);
        this.audio.play("ui");
        this.toastText(ok ? this.i18n.t("share.copied") : this.i18n.t("share.copy"));
        if (navigator.share) nativeShare({ title: this.i18n.t("brand.name"), text, url: siteUrl() });
      });
    }

    const cardBtn = $("share-card");
    if (cardBtn) {
      cardBtn.addEventListener("click", () => {
        const canvas = buildScoreCard(this.assets, {
          i18n: this.i18n,
          name: this.shareCtx.name,
          score: this.shareCtx.score,
          round: this.shareCtx.round,
          best: this.save.get("best")
        });
        downloadCanvas(canvas, "zombie-duck-hunter-score.png");
        this.audio.play("ui");
      });
    }

    // 竖屏提示：允许玩家坚持用竖屏玩
    const rotateSkip = $("rotate-skip");
    if (rotateSkip) {
      rotateSkip.addEventListener("click", () => {
        this.audio.unlock();
        this.audio.play("ui");
        document.body.classList.add("portrait-ok");
      });
    }

    // 开屏点击 Anywhere 也允许开始（移动端更顺）
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.game) {
        if (this.game.paused) this.game.resume();
        else if (["wave", "intro", "resolve"].includes(this.game.state)) this.game.pause();
      }
    });
  }

  // ------------------------------------------------------------- 与游戏对接
  bindGame(game) {
    this.game = game;

    $("menu-play").addEventListener("click", () => {
      this.audio.unlock();
      this.audio.play("ui");
      this.hideMenu();
      this.hidePanel("panel-howto");
      game.startGame();
    });
    $("menu-how").addEventListener("click", () => {
      this.audio.play("ui");
      this.showPanel("panel-howto");
    });

    $("hud-pause").addEventListener("click", () => {
      this.audio.play("ui");
      game.pause();
      this.showPanel("panel-pause");
    });
    $("pause-resume").addEventListener("click", () => {
      this.audio.play("ui");
      this.hidePanel("panel-pause");
      game.resume();
    });
    $("pause-restart").addEventListener("click", () => {
      this.audio.play("ui");
      this.hidePanel("panel-pause");
      game.resume();
      game.startRound();
    });
    $("pause-quit").addEventListener("click", () => {
      this.audio.play("ui");
      this.hidePanel("panel-pause");
      this.hideHUD();
      this.hideAllPanels();
      game.showMenu();
      this.showMenu();
    });

    $("result-next").addEventListener("click", () => {
      this.audio.play("ui");
      this.hidePanel("panel-round");
      // 通关 → 下一轮；失败 → 从头再来（由 showRoundEnd 记录本次结果）
      if (this._roundPassed === false) this.game.startGame();
      else this.game.nextRound();
    });
    $("result-share").addEventListener("click", () => {
      this.audio.play("ui");
      this.openShare({ score: this.shareCtx.score, round: this.shareCtx.round });
    });

    $("over-retry").addEventListener("click", () => {
      this.audio.play("ui");
      this.hidePanel("panel-over");
      game.startGame();
    });
    $("over-menu").addEventListener("click", () => {
      this.audio.play("ui");
      this.hidePanel("panel-over");
      this.hideHUD();
      game.showMenu();
      this.showMenu();
    });
    $("over-share").addEventListener("click", () => {
      this.audio.play("ui");
      this.openShare({ score: this.shareCtx.score, round: this.shareCtx.round });
    });
    $("over-revive").addEventListener("click", async () => {
      if (!this.ads || !this.ads.enabled) return;
      const ok = await this.ads.showRewarded("revive");
      if (!ok) return;
      this.hidePanel("panel-over");
      this.showHUD();
      game.revive();
    });
    if (!this.ads || !this.ads.enabled) {
      const rv = $("over-revive");
      if (rv) rv.classList.add("hidden");
    }

    // 触屏开火
    const shoot = $("shoot-btn");
    if (shoot) {
      shoot.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        game.requestShoot();
      });
    }
    const onTouch = () => document.body.classList.add("touch-mode");
    window.addEventListener("touchstart", onTouch, { once: true, passive: true });
  }

  // ------------------------------------------------------------- 开屏
  setBoot(key, pct) {
    const stage = $("boot-stage");
    if (stage && key) stage.textContent = this.i18n.t(key);
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    const fill = $("boot-fill");
    const pctEl = $("boot-pct");
    if (fill) fill.style.width = p + "%";
    if (pctEl) pctEl.textContent = p + "%";
  }

  showBootError() {
    const p = $("boot-error");
    if (p) p.classList.remove("hidden");
  }

  readyToPlay() {
    const b = $("boot-play");
    if (b) b.classList.remove("hidden");
    this.setBoot("boot.stage.ready", 100);
    return new Promise((resolve) => {
      const handler = () => {
        this.audio.unlock();
        this.audio.play("ui");
        b.removeEventListener("click", handler);
        resolve();
      };
      if (b) b.addEventListener("click", handler);
    });
  }

  hideSplash() {
    const s = $("splash");
    if (!s) return;
    s.classList.add("is-out");
    setTimeout(() => s.classList.add("hidden"), 620);
  }

  // ------------------------------------------------------------- 屏幕切换
  showMenu() {
    $("app").classList.remove("hidden");
    $("menu-screen").classList.remove("hidden");
    document.body.classList.remove("playing");
    this._refreshMenuStats();
  }

  hideMenu() {
    $("menu-screen").classList.add("hidden");
  }

  _refreshMenuStats() {
    const best = $("menu-best");
    const round = $("menu-round");
    if (best) best.textContent = this.i18n.num(this.game ? this.game.score || this.save.get("best") : this.save.get("best"));
    if (round) round.textContent = String(this.save.get("bestRound") || 1);
    if (best) best.textContent = this.i18n.num(this.save.get("best"));
  }

  showHUD() {
    $("app").classList.remove("hidden");
    $("hud").classList.remove("hidden");
    document.body.classList.add("playing");
  }

  hideHUD() {
    $("hud").classList.add("hidden");
    document.body.classList.remove("playing");
  }

  // ------------------------------------------------------------- HUD
  updateHUD(data) {
    const s = $("hud-score");
    if (s) s.textContent = this.i18n.num(data.score);
    const r = $("hud-round");
    if (r) r.textContent = String(data.round);

    const track = $("duck-track");
    if (track) {
      const imgs = track.children;
      for (let i = 0; i < imgs.length; i++) {
        imgs[i].classList.toggle("down", i < data.kills);
      }
    }
    const shells = $("shell-row");
    if (shells) {
      const imgs = shells.children;
      for (let i = 0; i < imgs.length; i++) {
        imgs[i].classList.toggle("spent", i >= data.shells);
      }
    }
    const bossBar = $("boss-bar");
    if (bossBar) {
      if (data.boss) {
        bossBar.classList.remove("hidden");
        const fill = $("boss-fill");
        if (fill) fill.style.width = Math.max(0, (data.boss.hp / data.boss.maxHp) * 100) + "%";
      } else {
        bossBar.classList.add("hidden");
      }
    }
  }

  // ------------------------------------------------------------- 面板
  showPanel(id) {
    const el = $(id);
    if (el) el.classList.remove("hidden");
  }

  hidePanel(id) {
    const el = $(id);
    if (el) el.classList.add("hidden");
  }

  hideAllPanels() {
    ["panel-howto", "panel-pause", "panel-round", "panel-over", "panel-share"].forEach((id) => this.hidePanel(id));
  }

  // ------------------------------------------------------------- 结算
  showRoundEnd(p) {
    const badge = $("result-badge");
    const title = $("result-title");
    const kills = $("result-kills");
    const bonus = $("result-bonus");
    const score = $("result-score");
    const next = $("result-next");

    if (badge) {
      badge.textContent = p.perfect ? "★" : p.passed ? "✓" : "✗";
      badge.classList.toggle("bad", !p.passed);
    }
    if (title) {
      title.textContent = this.i18n.t(p.perfect ? "round.perfect" : p.passed ? "round.completed" : "round.failed");
    }
    if (kills) kills.textContent = this.i18n.t("round.kills", { kills: p.kills, total: p.total });
    if (bonus) {
      bonus.classList.toggle("hidden", !p.bonus);
      bonus.textContent = this.i18n.t("round.bonus", { bonus: this.i18n.num(p.bonus || 0) });
    }
    if (score) score.textContent = this.i18n.num(p.score);
    if (next) {
      const label = next.querySelector("span");
      if (label) label.textContent = this.i18n.t(p.passed ? "round.continue" : "round.retry");
    }
    // 记住本局结果，点击按钮时决定「下一关」还是「重新开始」
    this._roundPassed = !!p.passed;
    this.shareCtx = { score: p.score, round: p.round, name: this.save.get("nick") || "" };
    this.showPanel("panel-round");
  }

  showGameOver(p) {
    const score = $("over-score");
    const round = $("over-round");
    const best = $("over-best");
    if (score) score.textContent = this.i18n.num(p.score);
    if (round) round.textContent = this.i18n.t("gameover.round", { n: p.round });
    if (best) best.classList.toggle("hidden", !p.isBest);
    this.shareCtx = { score: p.score, round: p.round, name: this.save.get("nick") || "" };
    this.showPanel("panel-over");
  }

  // ------------------------------------------------------------- 分享
  openShare(ctx) {
    this.shareCtx = {
      score: ctx && ctx.score != null ? ctx.score : this.save.get("best"),
      round: ctx && ctx.round != null ? ctx.round : this.save.get("bestRound"),
      name: this.save.get("nick") || ""
    };
    const nick = $("share-nick");
    if (nick) nick.value = this.shareCtx.name;
    this._refreshSharePreview();
    this.showPanel("panel-share");
  }

  _refreshSharePreview() {
    const prev = $("share-preview");
    if (!prev) return;
    const text = buildShareText(this.i18n, this.shareCtx);
    prev.textContent = "“" + text + "”";
  }

  async _handleSharePlatform(id) {
    const target = shareTargets(this.i18n, this.shareCtx).find((t) => t.id === id);
    if (!target) return;
    this.audio.play("ui");
    const text = buildShareText(this.i18n, this.shareCtx) + " " + siteUrl();
    if (target.href) {
      window.open(target.href, "_blank", "noopener,width=680,height=640");
      return;
    }
    // 无网页分享入口的平台：优先系统分享，其次复制文案
    const shared = await nativeShare({ title: this.i18n.t("brand.name"), text, url: siteUrl() });
    if (shared) return;
    const ok = await copyText(text);
    this.toastText(ok ? this.i18n.t("share.igCaption") : target.label);
  }

  // ------------------------------------------------------------- 提示
  toast(key) {
    this.toastText(this.i18n.t(key));
  }

  toastText(text) {
    const el = $("toast");
    if (!el) return;
    el.textContent = text;
    el.classList.remove("hidden");
    el.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.classList.add("hidden"), 280);
    }, 1900);
  }

  // ------------------------------------------------------------- 域名锁
  showLock(delay) {
    const p = $("panel-lock");
    const text = $("lock-text");
    if (!p) return;
    // 未授权时立刻把开屏收掉，让玩家看到提示而不是一直等加载
    const splash = $("splash");
    if (splash) splash.classList.add("hidden");
    p.classList.remove("hidden");
    const started = Date.now();
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((delay - (Date.now() - started)) / 1000));
      if (text) text.textContent = this.i18n.t("lock.text", { s: left });
      if (left <= 0) clearInterval(timer);
    }, 200);
    if (text) text.textContent = this.i18n.t("lock.text", { s: Math.ceil(delay / 1000) });
  }

  // ------------------------------------------------------------- 广告占位
  adOverlay() {
    return {
      show: () => {
        const el = $("ad-overlay");
        if (!el) return;
        const t = $("ad-text");
        if (t) t.textContent = this.i18n.t("ad.placeholder");
        el.classList.remove("hidden");
      },
      hide: () => {
        const el = $("ad-overlay");
        if (el) el.classList.add("hidden");
      }
    };
  }

  applyI18n() {
    this.i18n.applyToDom(document);
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.setAttribute("placeholder", this.i18n.t(el.getAttribute("data-i18n-placeholder")));
    });
    this._refreshSharePreview();
    this._refreshMenuStats();
  }
}

function siteUrl() {
  return "https://pipygames.com";
}

function platColor(id) {
  switch (id) {
    case "facebook":
      return "linear-gradient(180deg,#4a7cf7,#1d4ed8)";
    case "reddit":
      return "linear-gradient(180deg,#ff7a3d,#e04a12)";
    case "instagram":
      return "linear-gradient(160deg,#f7b733,#e1306c 55%,#833ab4)";
    case "youtube":
      return "linear-gradient(180deg,#ff5b5b,#cc1010)";
    default:
      return "linear-gradient(160deg,#25f4ee,#0f0f0f 58%,#fe2c55)";
  }
}

export default UI;
