/**
 * 社媒分享
 * ------------------------------------------------------------------
 * 海外主流平台：Facebook / Reddit 走官方分享链接（带 u + quote/title），
 * Instagram / YouTube / TikTok 没有网页分享入口，走「复制文案 + 下载战绩卡」
 * 的组合，玩家发帖时直接粘贴。
 * 分享文案支持玩家自填昵称（可不填）。
 */
import { GAME_CONFIG } from "../../config/game.config.js";

export const SITE = "https://pipygames.com";

export function buildShareText(i18n, { name, score, round }) {
  return i18n.t("share.text", {
    name: name || i18n.t("share.anon"),
    score: i18n.num(score || 0),
    round: round || 1
  });
}

export function shareTargets(i18n, { name, score, round }) {
  const text = buildShareText(i18n, { name, score, round });
  const url = SITE;
  return [
    {
      id: "facebook",
      label: i18n.t("share.fb"),
      glyph: "f",
      href:
        "https://www.facebook.com/sharer/sharer.php?u=" +
        encodeURIComponent(url) +
        "&quote=" +
        encodeURIComponent(text)
    },
    {
      id: "reddit",
      label: i18n.t("share.reddit"),
      glyph: "r",
      href:
        "https://www.reddit.com/submit?url=" +
        encodeURIComponent(url) +
        "&title=" +
        encodeURIComponent(text)
    },
    { id: "instagram", label: i18n.t("share.ig"), glyph: "ig", copy: text },
    { id: "youtube", label: i18n.t("share.yt"), glyph: "yt", copy: text },
    { id: "tiktok", label: i18n.t("share.tt"), glyph: "tt", copy: text }
  ];
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    /* 降级到 execCommand */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}

/** 原生分享（移动端支持时优先用系统面板） */
export async function nativeShare({ title, text, url }) {
  if (!navigator.share) return false;
  try {
    await navigator.share({ title, text, url });
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * 生成战绩卡（1080x1080），用于 Instagram / TikTok 等需要配图的平台。
 * 全部用已加载的原创素材绘制。
 */
export function buildScoreCard(assets, { i18n, name, score, round, best }) {
  const size = 1080;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");

  // 天空渐变
  const sky = g.createLinearGradient(0, 0, 0, size * 0.72);
  sky.addColorStop(0, "#8ed3f4");
  sky.addColorStop(0.55, "#b9e6f9");
  sky.addColorStop(1, "#e6f6c9");
  g.fillStyle = sky;
  g.fillRect(0, 0, size, size);

  // 远景背景图（复用游戏场景）
  const bg = assets.get("bg");
  if (bg) {
    const bh = size * 0.72;
    const bw = bh * (bg.width / bg.height);
    g.save();
    g.globalAlpha = 0.9;
    g.drawImage(bg, (size - bw) / 2, size * 0.02, bw, bh);
    g.restore();
  }

  // 前景草丛
  const grass = assets.get("fgGrass");
  if (grass) {
    const gh = size * 0.42;
    const gw = gh * (grass.width / grass.height);
    g.drawImage(grass, (size - gw) / 2, size - gh + 20, gw, gh);
  }

  // 木质面板
  const pw = size - 130;
  const ph = 470;
  const px = 65;
  const py = size * 0.28 - 30;
  g.save();
  g.shadowColor = "rgba(8,18,6,0.45)";
  g.shadowBlur = 40;
  g.shadowOffsetY = 18;
  roundRect(g, px, py, pw, ph, 44);
  const panel = g.createLinearGradient(0, py, 0, py + ph);
  panel.addColorStop(0, "#fffbea");
  panel.addColorStop(0.6, "#f7e4b6");
  panel.addColorStop(1, "#e9cd94");
  g.fillStyle = panel;
  g.fill();
  g.restore();
  g.lineWidth = 12;
  g.strokeStyle = "#4a2f12";
  roundRect(g, px, py, pw, ph, 44);
  g.stroke();

  // 标题：用游戏 logo
  const logo = assets.get("logo");
  if (logo) {
    const lw = pw * 0.74;
    const lh = lw * (logo.height / logo.width);
    g.drawImage(logo, px + (pw - lw) / 2, py - lh * 0.52, lw, lh);
  }

  // 昵称
  g.textAlign = "center";
  g.fillStyle = "#6b4a24";
  g.font = '700 34px "Trebuchet MS", "PingFang SC", system-ui, sans-serif';
  const who = name || i18n.t("share.anon");
  g.fillText(who, size / 2, py + 150);

  // 分数
  const grad = g.createLinearGradient(0, py + 190, 0, py + 330);
  grad.addColorStop(0, "#ffd76e");
  grad.addColorStop(1, "#e2701a");
  g.font = '900 150px "Trebuchet MS", "PingFang SC", system-ui, sans-serif';
  g.lineWidth = 18;
  g.strokeStyle = "#4a2a08";
  g.lineJoin = "round";
  g.strokeText(i18n.num(score), size / 2, py + 320);
  g.fillStyle = grad;
  g.fillText(i18n.num(score), size / 2, py + 320);

  // 关卡 / 最高分
  g.font = '800 34px "Trebuchet MS", "PingFang SC", system-ui, sans-serif';
  g.fillStyle = "#7a4a18";
  g.fillText(i18n.t("gameover.round", { n: round }) + "  ·  " + i18n.t("hud.best") + " " + i18n.num(best), size / 2, py + 390);

  // 挂着的僵尸鸭
  const duck = assets.get("duckBlack1") || assets.get("duckRed1");
  if (duck) {
    const dw = 240;
    const dh = dw * (duck.height / duck.width);
    g.save();
    g.translate(size * 0.2, size * 0.85);
    g.rotate(-0.12);
    g.drawImage(duck, -dw / 2, -dh / 2, dw, dh);
    g.restore();
  }
  // 猎犬
  const dog = assets.get("dogHold") || assets.get("dogIdle");
  if (dog) {
    const dh2 = 300;
    const dw2 = dh2 * (dog.width / dog.height);
    g.drawImage(dog, size * 0.52, size - dh2 - 30, dw2, dh2);
  }

  // 水印站点
  g.textAlign = "right";
  g.font = '800 28px "Trebuchet MS", system-ui, sans-serif';
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.shadowColor = "rgba(0,0,0,0.35)";
  g.shadowBlur = 10;
  g.fillText("pipygames.com", size - 44, 64);

  return c;
}

export function downloadCanvas(canvas, filename) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || "zombie-duck-hunter-score.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, "image/png");
}

function roundRect(g, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

export const SHARE_META = { hashtag: "#ZombieDuckHunter", site: SITE, game: GAME_CONFIG.name };
