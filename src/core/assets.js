/**
 * 美术 / 音频清单与加载器
 * ------------------------------------------------------------------
 * 所有素材都从这里引用，单文件构建时可以把 URL 换成内联 data URI
 * （构建脚本会注入 window.__ASSETS__ 映射）。
 */

export const IMAGES = {
  bg: "assets/images/bg-meadow.jpg",
  fgGrass: "assets/images/fg-grass.png",
  logo: "assets/images/logo.png",
  reticle: "assets/images/ui-reticle.png",
  shell: "assets/images/ui-shell.png",
  dogIdle: "assets/images/dog-idle.png",
  dogRun: "assets/images/dog-run.png",
  dogSniff: "assets/images/dog-sniff.png",
  dogJump: "assets/images/dog-jump.png",
  dogLaugh: "assets/images/dog-laugh.png",
  dogHold: "assets/images/dog-hold1.png",
  duckDead: "assets/images/duck-dead.png",
  duckBlack0: "assets/images/duck-black-0.png",
  duckBlack1: "assets/images/duck-black-1.png",
  duckBlack2: "assets/images/duck-black-2.png",
  duckBlue0: "assets/images/duck-blue-0.png",
  duckBlue1: "assets/images/duck-blue-1.png",
  duckBlue2: "assets/images/duck-blue-2.png",
  duckRed0: "assets/images/duck-red-0.png",
  duckRed1: "assets/images/duck-red-1.png",
  duckRed2: "assets/images/duck-red-2.png",
  boss0: "assets/images/boss-0.png",
  boss1: "assets/images/boss-1.png",
  boss2: "assets/images/boss-2.png"
};

export const AUDIO = {
  shot: "assets/audio/sfx-shot.wav",
  shotEmpty: "assets/audio/sfx-empty.wav",
  reload: "assets/audio/sfx-reload.wav",
  pump: "assets/audio/sfx-pump.wav",
  quack1: "assets/audio/sfx-quack1.wav",
  quack2: "assets/audio/sfx-quack2.wav",
  quack3: "assets/audio/sfx-quack3.wav",
  wings: "assets/audio/sfx-wings.wav",
  duckDown: "assets/audio/sfx-duck-down.wav",
  duckFall: "assets/audio/sfx-fall.wav",
  dogBark: "assets/audio/sfx-dog-bark.wav",
  dogLaugh: "assets/audio/sfx-dog-laugh.wav",
  dogSniff: "assets/audio/sfx-dog-sniff.wav",
  dogPain: "assets/audio/sfx-dog-pain.wav",
  score: "assets/audio/sfx-score.wav",
  perfect: "assets/audio/sfx-perfect.wav",
  roundClear: "assets/audio/sfx-round.wav",
  gameOver: "assets/audio/sfx-gameover.wav",
  ui: "assets/audio/sfx-ui.wav",
  bossRoar: "assets/audio/sfx-boss-roar.wav",
  bgmMenu: "assets/audio/bgm-menu.wav",
  bgmPlay: "assets/audio/bgm-play.wav",
  bgmBoss: "assets/audio/bgm-boss.wav"
};

/** 单文件版把所有素材内联进 window.__ASSETS__，这里统一做一次映射 */
export function assetUrl(path) {
  const inline = typeof window !== "undefined" && window.__ASSETS__;
  if (inline && inline[path]) return inline[path];
  return path;
}

export class Assets {
  constructor() {
    this.images = {};
    this.paths = IMAGES;
  }

  get(name) {
    return this.images[name] || null;
  }

  loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image failed: " + url));
      img.src = assetUrl(url);
    });
  }

  async loadAll(onProgress) {
    const keys = Object.keys(IMAGES);
    let done = 0;
    await Promise.all(
      keys.map(async (key) => {
        try {
          this.images[key] = await this.loadImage(IMAGES[key]);
        } catch (e) {
          console.warn("[Assets]", e.message);
        }
        done += 1;
        if (onProgress) onProgress(done / keys.length, key);
      })
    );
    const missing = keys.filter((k) => !this.images[k]);
    if (missing.length) console.warn("[Assets] 缺失素材:", missing.join(", "));
    return this.images;
  }
}

export default Assets;
