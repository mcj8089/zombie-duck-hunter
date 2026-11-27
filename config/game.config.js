/**
 * 僵尸鸭猎手 · 全局参数
 * ------------------------------------------------------------------
 * 所有手感相关数值集中在这里：物理、准星、镜头、配色、音频音量。
 * 改数值不用碰逻辑代码。
 */

export const GAME_CONFIG = {
  name: "Zombie Duck Hunter",
  nameZh: "僵尸鸭猎手",
  version: "1.0.0",
  storageKey: "zdh.save.v1",

  // 设计分辨率（逻辑坐标系）；渲染时等比缩放到窗口
  view: {
    width: 1920,
    height: 1080,
    // 地平线 / 草地 / 泥土 的横向分界（逻辑坐标）
    horizonY: 690,
    grassTopY: 780,
    groundY: 960,
    // 狗站立的基线
    dogBaselineY: 1010
  },

  // 摄像机：轻微跟随准星 + 射击震动
  camera: {
    lag: 2.4,          // 跟随准星的比例（0 = 不动）
    maxOffsetX: 34,
    maxOffsetY: 18,
    shakeDecay: 7.5,   // 抖动衰减
    shakeOnShoot: 14,
    shakeOnKill: 9
  },

  // 准星 / 瞄准
  aim: {
    speed: 960,        // 最高速度 px/s
    accel: 5200,
    friction: 4200,
    startX: 0.5,
    startY: 0.46,
    reticleSize: 118,
    recoilKick: 26,    // 开火后准星回弹
    recoilRecover: 12
  },

  // 射击
  shoot: {
    pellets: 7,        // 霰弹弹丸数
    spread: 58,        // 散布半径 px
    shells: 3,         // 每波 3 发
    cooldown: 0.34,    // 两发之间最短间隔
    hitPadding: 6,     // 命中判定的宽容度
    lockAfterShot: 0.1 // 开火后短暂锁定，避免连点
  },

  // 鸭子飞行
  duck: {
    riseSpeed: 232,        // 起飞上升速度
    speedGrowth: 30,       // 每关加速
    maxSpeed: 720,
    turnEvery: [1.0, 2.1], // 随机转向间隔
    bounceTurn: 0.55,      // 撞墙后转身幅度
    escapeGrace: 1.1,      // 没有子弹时鸭子逃走前的宽限
    flapFps: 11,
    scale: 1.0,
    bodyRadius: 46,
    // 死亡下落
    fallGravity: 2100,
    fallSpin: 520
  },

  // 狗的行为时间（秒）
  dog: {
    enterTime: 1.15,   // 从左跑入到草后
    sniffTime: 1.25,
    jumpTime: 0.55,
    holdTime: 1.5,
    laughTime: 1.6,
    walkSpeed: 620
  },

  // 判分
  score: {
    black: 500,
    blue: 1000,
    red: 1500,
    perfectBonus: 1000,
    passKills: 6,
    ducksPerRound: 10,
    countUpPerSecond: 2200  // 分数滚动速度
  },

  // 音频
  audio: {
    musicVolume: 0.34,
    sfxVolume: 0.85,
    crossfade: 0.9,
    duckVolume: 0.7
  },

  theme: {
    sky: "#8fd3f4",
    grass: "#6fc03e",
    ink: "#2a1a10",
    accent: "#ffb43a",
    danger: "#ff4d4d",
    zombie: "#8ddb3c",
    panel: "#f6d067"
  },

  // 存档
  save: {
    maxRounds: 99
  }
};

export default GAME_CONFIG;
