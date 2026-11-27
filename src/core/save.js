/**
 * 存档
 * ------------------------------------------------------------------
 * 只存「最高分 / 最高关卡 / 总击杀 / 静音 / 昵称」，并且做范围钳制，
 * 避免手动改 localStorage 刷分（SDK 的 Shield 也在这一层做二次校验）。
 */
import { GAME_CONFIG } from "../../config/game.config.js";

function fresh() {
  return {
    v: 1,
    best: 0,
    bestRound: 1,
    totalKills: 0,
    plays: 0,
    muted: false,
    nick: "",
    lastRound: 1
  };
}

function clampInt(v, min, max, fallback) {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export class SaveStore {
  constructor(sdk) {
    this.sdk = sdk || null;
    this.data = this._load();
    this._normalise();
  }

  _load() {
    try {
      const raw = localStorage.getItem(GAME_CONFIG.storageKey);
      if (!raw) return fresh();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return fresh();
      // 逐键白名单合并：直接 Object.assign(fresh(), parsed) 会把存档里的 "__proto__"
      // 当成原型赋值，等于让一段手写的 localStorage 换掉存档对象的原型链。
      const out = fresh();
      for (const k of Object.keys(out)) {
        if (Object.prototype.hasOwnProperty.call(parsed, k)) out[k] = parsed[k];
      }
      return out;
    } catch (e) {
      console.warn("[Save] 读取失败:", e);
      return fresh();
    }
  }

  _normalise() {
    const d = this.data;
    d.v = 1;
    d.best = clampInt(d.best, 0, 99999999, 0);
    d.bestRound = clampInt(d.bestRound, 1, 99, 1);
    d.totalKills = clampInt(d.totalKills, 0, 9999999, 0);
    d.plays = clampInt(d.plays, 0, 999999, 0);
    d.lastRound = clampInt(d.lastRound, 1, 99, 1);
    d.muted = !!d.muted;
    d.nick = String(d.nick || "").slice(0, 16);
  }

  get(key) {
    return this.data[key];
  }

  set(key, value) {
    this.data[key] = value;
    this.flush();
  }

  addKills(n) {
    this.data.totalKills += Math.max(0, Math.floor(n));
    this.flush();
  }

  /** 记录一局结果，返回是否刷新了最高分 */
  submitRun({ score, round, kills }) {
    const d = this.data;
    d.plays += 1;
    d.totalKills += Math.max(0, Math.floor(kills || 0));
    d.lastRound = clampInt(round, 1, 99, 1);
    const isBest = score > d.best;
    if (isBest) {
      d.best = clampInt(score, 0, 99999999, 0);
      d.bestRound = Math.max(d.bestRound, clampInt(round, 1, 99, 1));
    }
    this.flush();
    return isBest;
  }

  setNick(nick) {
    this.data.nick = String(nick || "").slice(0, 16);
    this.flush();
  }

  flush() {
    try {
      localStorage.setItem(GAME_CONFIG.storageKey, JSON.stringify(this.data));
    } catch (e) {
      console.warn("[Save] 写入失败:", e);
    }
    if (this.sdk && this.sdk.protect && this.sdk.protect.shield) {
      try {
        this.sdk.protect.shield.sign(this.data);
      } catch (e) {
        /* SDK 未启用完整性校验时忽略 */
      }
    }
  }

  reset() {
    this.data = fresh();
    this.flush();
  }
}

export default SaveStore;
