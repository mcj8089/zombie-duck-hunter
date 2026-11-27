/**
 * 域名授权
 * ------------------------------------------------------------------
 * 只在「本地 localhost」与 pipygames.com 下正常运行；其它域名加载完成后
 * 等待 3 秒自动跳转到 https://pipygames.com。
 *
 * 公共 SDK 存在时由 SDK.protect.guardDomain 接管（同一份白名单），
 * 本文件是 SDK 缺失时的兜底，规则保持不变。
 */
export const DOMAIN_CONFIG = {
  allowedHosts: [
    "localhost",
    "127.0.0.1",
    "::1",
    "pipygames.com",
    "www.pipygames.com",
    "*.pipygames.com"
  ],
  redirectUrl: "https://pipygames.com",
  redirectDelayMs: 3000,
  allowFileProtocol: true,
  allowIframe: true,
  debug: false
};

export default DOMAIN_CONFIG;
