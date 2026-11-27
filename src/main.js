/**
 * 启动流程
 * ------------------------------------------------------------------
 * 1. 文案 / 域名锁 / SDK 初始化
 * 2. 开屏：站点地址 → 健康游戏忠告 → 加载进度
 * 3. 加载美术与音频（真实进度）
 * 4. 进入主菜单 → 主循环
 */

import { GAME_CONFIG } from "../config/game.config.js";
import { DOMAIN_CONFIG } from "../config/domains.config.js";
import { ADS_CONFIG } from "../config/ads.config.js";
import { i18n } from "./core/i18n.js";
import { DomainLock } from "./core/domain-lock.js";
import { Assets, AUDIO, assetUrl } from "./core/assets.js";
import { AudioManager } from "./core/audio.js";
import { Ads } from "./core/ads.js";
import { Input } from "./core/input.js";
import { SaveStore } from "./core/save.js";
import { Game } from "./game/game.js";
import { UI } from "./ui/ui.js";

const SDK = typeof window !== "undefined" ? window.GameSDK : null;

async function boot() {
  const assets = new Assets();
  const audio = new AudioManager(GAME_CONFIG.audio);
  const save = new SaveStore(null);
  const ads = new Ads(ADS_CONFIG, null);
  const ui = new UI({ i18n, assets, audio, save, ads });
  ui.applyI18n();

  // ---------- SDK ----------
  if (SDK) {
    try {
      SDK.init();
      save.sdk = SDK;
      ads.sdk = SDK;
      SDK.protect.guardDomain({
        onLock: (delay) => ui.showLock(delay),
        onTick: () => {}
      });
      SDK.protect.onPauseRequest(() => {
        if (window.__zdh) window.__zdh.pause();
      });
    } catch (e) {
      console.warn("[SDK] init failed", e);
    }
  } else {
    // 兜底：SDK 文件缺失时仍然执行域名锁
    const lock = new DomainLock(DOMAIN_CONFIG);
    const r = lock.inspect();
    if (!r.allowed) lock.enforce({ onLock: (delay) => ui.showLock(delay) });
  }

  // ---------- 开屏进度 ----------
  ui.setBoot("boot.stage.art", 4);
  const images = await assets.loadAll((p) => ui.setBoot("boot.stage.art", 4 + p * 56));

  ui.setBoot("boot.stage.audio", 62);
  const audioUrls = {};
  Object.keys(AUDIO).forEach((k) => (audioUrls[k] = assetUrl(AUDIO[k])));
  await audio.load(audioUrls, (p) => ui.setBoot("boot.stage.audio", 62 + p * 32));

  if (!Object.keys(images).length) ui.showBootError();
  ui.setBoot("boot.stage.ready", 98);

  // ---------- 等待玩家点击开始（解锁音频上下文） ----------
  await ui.readyToPlay();
  if (save.get("muted")) audio.setMuted(true);

  // ---------- 组装游戏 ----------
  const canvas = document.getElementById("game-canvas");
  const input = new Input(canvas);
  const game = new Game({ canvas, assets, audio, input, save, i18n, ads, ui });
  window.__zdh = game;
  ui.bindGame(game);
  ads.bindOverlay(ui.adOverlay());
  ads.setHandlers(
    () => {
      game.pause();
      audio.setDucked(true);
    },
    () => {
      audio.setDucked(false);
      game.resume();
    }
  );

  game.on("hud", (d) => ui.updateHUD(d));
  game.on("roundStart", (d) => {
    ui.showHUD();
    ui.hideAllPanels();
    if (SDK && SDK.trackStart) SDK.trackStart({ round: d.round, boss: !!d.cfg.boss });
    if (d.cfg.boss) ui.toastText(i18n.t("boss.intro"));
  });
  game.on("bossWave", (d) => ui.toastText(i18n.t("boss.name")));
  game.on("outOfShells", () => ui.toast("toast.escaped"));
  game.on("roundEnd", (p) => {
    game.pauseState = true;
    if (SDK && SDK.trackWin && p.passed) SDK.trackWin({ round: p.round, score: p.score, kills: p.kills });
    if (SDK && SDK.trackFail && !p.passed) SDK.trackFail({ round: p.round, score: p.score, kills: p.kills });
    ads.onLevelCleared();
    if (p.passed && ads.enabled) ads.showInterstitial("roundClear", { round: p.round });
    ui.showRoundEnd(p);
    if (p.isBest) ui.toast("toast.best");
  });
  game.on("gameOver", (p) => {
    if (SDK && SDK.trackFail) SDK.trackFail({ round: p.round, score: p.score, kills: p.kills });
    if (ads.enabled) ads.showInterstitial("gameOver", { round: p.round });
    ui.showGameOver(p);
  });
  game.on("pause", () => {
    if (game.state === "wave" || game.state === "intro") ui.showPanel("panel-pause");
  });
  game.on("resume", () => ui.hidePanel("panel-pause"));

  // ---------- 主菜单 ----------
  ui.hideSplash();
  ui.showMenu();
  game.showMenu();
  game.dog.state = "idle";
  game.dog.x = 980;
  game.dog.alpha = 1;
  audio.playMusic("bgmMenu");

  if (SDK && SDK.trackLoad) SDK.trackLoad({ level: 1 });

  // ---------- 主循环 ----------
  let last = performance.now();
  function frame(now) {
    const raw = (now - last) / 1000;
    last = now;
    const dt = Math.min(0.05, Math.max(0, raw));
    try {
      if (game.state !== "menu") game.update(dt);
      else {
        game.scene.update(dt);
        game.dog.update(dt);
        game.fx.update(dt);
      }
      game.render();
    } catch (e) {
      console.error("[Loop]", e);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 页面隐藏时自动暂停
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && (game.state === "wave" || game.state === "intro")) game.pause();
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
