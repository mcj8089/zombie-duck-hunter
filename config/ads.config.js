/**
 * 广告位预置
 * ------------------------------------------------------------------
 * 当前没有广告账号 → enabled: false、provider: none。
 * 此时游戏内不出现任何广告按钮/遮罩，流程自动降级（直接回调）。
 *
 * 拿到账号后只需改这里：
 *   1) enabled: true
 *   2) provider: "poki" | "crazygames" | "custom"
 *   3) 填 placements.*.id / sdk
 * 已在 SDK 侧的 sdk.config.js 里同步同一份广告位 id。
 */
export const ADS_CONFIG = {
  enabled: false,
  provider: "none", // none | mock | poki | crazygames | custom
  testMode: false,

  global: {
    pauseGameDuringAd: true,
    muteAudioDuringAd: true,
    fillTimeoutMs: 9000,
    simulateMs: 1400
  },

  // 展示频率控制
  frequency: {
    interstitialEveryRounds: 3,
    interstitialCooldownMs: 60000,
    rewardedMaxPerRun: 1
  },

  placements: {
    // 关卡之间插屏
    roundClear: {
      format: "interstitial",
      id: "",
      enabled: true,
      everyNLevels: 3,
      cooldownMs: 60000,
      sdk: ""
    },
    // 游戏结束插屏
    gameOver: {
      format: "interstitial",
      id: "",
      enabled: true,
      everyNPlays: 2,
      cooldownMs: 45000,
      sdk: ""
    },
    // 复活 / 续命（奖励广告）：失败后多给一波 3 发弹药
    revive: {
      format: "rewarded",
      id: "",
      enabled: true,
      maxPerRun: 1,
      cooldownMs: 0,
      sdk: ""
    },
    // 结算翻倍
    doubleScore: {
      format: "rewarded",
      id: "",
      enabled: false,
      maxPerRun: 1,
      cooldownMs: 0,
      sdk: ""
    }
  },

  providerConfig: {
    poki: { sdkUrl: "https://game-cdn.poki.com/scripts/v2/poki-sdk.js", gameId: "" },
    crazygames: { sdkUrl: "https://sdk.crazygames.com/crazygames-sdk-v3.js" },
    custom: { scriptUrl: "", adapterGlobal: "GameAdAdapter" }
  },

  mockText: { en: "Ad break", zh: "广告时间" }
};

export default ADS_CONFIG;
