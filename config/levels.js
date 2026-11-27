/**
 * 关卡与难度曲线
 * ------------------------------------------------------------------
 * 复刻原作规则：每关 10 只鸭子、每波 3 发霰弹、杀死 ≥6 只过关、全中额外 +1000。
 * 扩展：每 5 关一次 BOSS 波（变异母鸭），需要累计 3 次命中才能击落。
 */

import { GAME_CONFIG } from "./game.config.js";

const S = GAME_CONFIG.score;

/** 鸭子配色权重：越往后越容易出现高分（也更快）的僵尸鸭 */
const COLOR_TABLE = [
  { upTo: 2, pool: ["black", "black", "black", "blue"] },
  { upTo: 4, pool: ["black", "blue", "blue", "red"] },
  { upTo: 7, pool: ["black", "blue", "red", "red"] },
  { upTo: 99, pool: ["blue", "red", "red", "black"] }
];

function colorPool(level) {
  const row = COLOR_TABLE.find((r) => level <= r.upTo) || COLOR_TABLE[COLOR_TABLE.length - 1];
  return row.pool;
}

/** 场景时段：让后期画面有推进感（渲染层做整体色调叠加） */
const TIMES = [
  { upTo: 3, key: "noon", tint: "rgba(255,236,180,0.10)" },
  { upTo: 6, key: "afternoon", tint: "rgba(255,205,120,0.16)" },
  { upTo: 9, key: "dusk", tint: "rgba(255,150,90,0.20)" },
  { upTo: 12, key: "sunset", tint: "rgba(220,110,90,0.24)" },
  { upTo: 99, key: "night", tint: "rgba(60,90,160,0.26)" }
];

export function levelConfig(level) {
  const lv = Math.max(1, Math.min(99, Math.floor(level)));
  const boss = lv % 5 === 0;
  const speed = Math.min(GAME_CONFIG.duck.maxSpeed, GAME_CONFIG.duck.riseSpeed + (lv - 1) * GAME_CONFIG.duck.speedGrowth);
  const time = TIMES.find((t) => lv <= t.upTo) || TIMES[TIMES.length - 1];

  return {
    level: lv,
    boss,
    // 同屏鸭子数量：1~2 关单只，3 关起双鸭，BOSS 关单只（小鸭作为随从）
    simultaneous: lv >= 3 ? 2 : 1,
    minions: boss ? (lv >= 10 ? 2 : 1) : 0,
    ducks: S.ducksPerRound,
    passKills: S.passKills,
    shells: GAME_CONFIG.shoot.shells,
    speed,
    riseSpeed: speed,
    turnEvery: [Math.max(0.55, 1.15 - lv * 0.035), Math.max(1.1, 2.3 - lv * 0.06)],
    colors: colorPool(lv),
    timeOfDay: time.key,
    tint: time.tint,
    // BOSS 参数
    bossHp: boss ? 3 + Math.floor(lv / 10) : 0,
    bossSweep: 0.9 + Math.min(1.4, lv * 0.045),
    bossSpeed: Math.max(150, speed * 0.62),
    scoreOf: {
      black: S.black,
      blue: S.blue,
      red: S.red
    }
  };
}

/** 前十关的显式表，方便策划改数（之后的关按公式生成） */
export const LEVELS = Array.from({ length: 10 }, (_, i) => {
  const cfg = levelConfig(i + 1);
  return {
    level: cfg.level,
    boss: cfg.boss,
    speed: Math.round(cfg.speed),
    simultaneous: cfg.simultaneous,
    note: cfg.boss ? "boss" : cfg.simultaneous > 1 ? "double" : "single"
  };
});

export default LEVELS;
