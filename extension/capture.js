export function capture(mode) {
  const host = location.hostname;
  const wechat = host === "mp.weixin.qq.com";
  const xhs = ["xiaohongshu.com", "rednote.com"].some(
    domain => host === domain || host.endsWith("." + domain)
  );
  const isX = /^(?:www\.)?(?:x|twitter)\.com$/.test(host);
  if (!wechat && !xhs && !isX) throw new Error("请在公众号、小红书或 X 作品页面使用。");

  function canonical(href) {
    const url = new URL(href, location.href);
    if (url.hostname === "mp.weixin.qq.com" && url.pathname === "/s") {
      const params = new URLSearchParams();
      for (const key of ["__biz", "mid", "idx", "sn"]) {
        if (url.searchParams.has(key)) params.set(key, url.searchParams.get(key));
      }
      return url.origin + url.pathname + (params.size ? "?" + params : "");
    }
    return url.origin + url.pathname.replace(/\/$/, "");
  }

  const platform = wechat ? "公众号" : xhs ? "小红书" : "X";
  const source = canonical(location.href);
  if (mode === "index") {
    const records = new Map();
    for (const link of document.querySelectorAll("a[href]")) {
      if (!link.getClientRects().length) continue;
      const url = new URL(link.href, location.href);
      const isWechat = url.hostname === "mp.weixin.qq.com" && /^\/s(?:\/[\w-]+)?$/.test(url.pathname);
      const isXhs = ["xiaohongshu.com", "rednote.com"].some(
        domain => url.hostname === domain || url.hostname.endsWith("." + domain)
      ) && /\/(?:explore|discovery\/item)\/[a-f\d]{24}\/?$/i.test(url.pathname);
      const xStatus = /^(?:www\.)?(?:x|twitter)\.com$/.test(url.hostname) && /\/status\/\d+\/?$/.test(url.pathname);
      if (!isWechat && !isXhs && !xStatus) continue;
      const identity = isXhs ? "xhs:" + url.pathname.match(/[a-f\d]{24}/i)[0] : xStatus ? "x:" + url.pathname.match(/\d+\/?$/)[0].replace("/", "") : canonical(url);
      records.set(identity, { platform: isWechat ? "公众号" : isXhs ? "小红书" : "X", url: canonical(url) });
    }
    if (!records.size) throw new Error("当前页面没有可识别的作品链接。请翻到作品列表或打开单篇作品。");
    return { records: [...records.values()], platform, source };
  }

  const statusId = isX ? location.pathname.match(/\/status\/(\d+)/)?.[1] : null;
  const xArticle = statusId ? [...document.querySelectorAll("article")].find(
    article => [...article.querySelectorAll("a[href] time")].some(time => time.parentElement.pathname?.endsWith("/status/" + statusId))
  ) : null;
  if (isX && !xArticle) throw new Error("请打开你自己的 X 单篇帖子详情，等正文加载后再导出。");
  const titleNode = xArticle?.querySelector('[data-testid="articleTitle"]') || (!isX && document.querySelector(wechat ? "#activity-name" : "#detail-title, .note-detail-mask .title"));
  const body = xArticle?.querySelector('[data-testid="longformRichTextComponent"], [data-testid="tweetText"]') || xArticle || document.querySelector(wechat ? "#js_content" : "#detail-desc, .note-detail-mask .desc");
  if (!titleNode && !body) throw new Error("没有识别到已打开的作品正文。请先打开单篇作品。");
  const title = titleNode?.textContent.trim() || (isX ? body.textContent.trim().slice(0, 65) || "帖子 " + statusId : document.title.trim());
  const selection = getSelection();
  if (mode === "selection" && (!selection?.rangeCount || selection.isCollapsed)) {
    throw new Error("请先用鼠标选中作品中的内容。");
  }
  if (mode === "article" && !body) throw new Error("作品正文尚未加载。");
  const fragment = mode === "selection" ? selection.getRangeAt(0).cloneContents() : body.cloneNode(true);
  if (mode === "selection") {
    const container = xArticle || document.querySelector(wechat ? "#js_article" : ".note-detail-mask, .note-container") || body;
    if (!container?.contains(selection.anchorNode) || !container.contains(selection.focusNode)) {
      throw new Error("请在作品内容区域内选取。");
    }
  }
  const scope = xArticle || document.querySelector(wechat ? "#js_article" : ".note-detail-mask, .note-container") || body;
  const media = new Map();
  function mediaURL(node) {
    const value = node.currentSrc || node.dataset?.src || node.getAttribute("src");
    if (!value) return null;
    const url = new URL(value, location.href);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  }
  function remember(node) {
    const url = mediaURL(node);
    if (!url) return null;
    const kind = node.tagName === "IMG" ? "图片" : "视频";
    const parsed = new URL(url);
    const key = xhs && kind === "图片" && /(?:^|\.)xhscdn\.com$/.test(parsed.hostname)
      ? parsed.pathname.split("!")[0] : url;
    if (!media.has(key)) {
      const suffix = parsed.pathname.match(/\.(avif|webp|png|jpg|jpeg|gif|mp4|webm|mov)$/i)?.[1]
        || parsed.pathname.match(/(?:_|!)(webp|avif|png|jpg|jpeg|gif)(?:_|$)/i)?.[1]
        || (kind === "视频" ? "" : parsed.searchParams.get("wx_fmt") || parsed.searchParams.get("format") || "");
      if (suffix && !/^(avif|webp|png|jpg|jpeg|gif|mp4|webm|mov)$/i.test(suffix)) return null;
      const name = kind + "-" + String(media.size + 1).padStart(2, "0") + (suffix ? "." + suffix : "");
      media.set(key, { kind, url, name });
    }
    return media.get(key);
  }

  const blocks = new Set(["DIV", "P", "SECTION", "ARTICLE", "UL", "OL", "BLOCKQUOTE", "PRE"]);
  function render(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent.replace(/[^\S\r\n]+/g, " ").replace(/\r\n?/g, "\n");
    const tag = node.tagName;
    if (["SCRIPT", "STYLE", "NOSCRIPT", "BUTTON"].includes(tag)) return "";
    if (["IMG", "VIDEO", "SOURCE"].includes(tag)) {
      const asset = remember(node);
      return asset ? "\n\n" + (tag === "IMG" ? "!" : "") + "[" + asset.kind + "](媒体/" + asset.name + ")\n\n" : "";
    }
    if (tag === "BR") return "\n";
    const text = Array.from(node.childNodes, render).join("");
    if (/^H[1-6]$/.test(tag || "")) return "\n\n" + "#".repeat(Number(tag[1])) + " " + text.trim() + "\n\n";
    if (tag === "LI") return "\n- " + text.trim();
    if (tag === "STRONG" || tag === "B") return "**" + text + "**";
    if (tag === "EM" || tag === "I") return "*" + text + "*";
    return blocks.has(tag) ? "\n\n" + text.trim() + "\n\n" : text;
  }

  const markdown = render(fragment).trim().replace(/\n{3,}/g, "\n\n");
  if (mode === "article") {
    const gallery = wechat ? body : scope;
    for (const node of gallery.querySelectorAll("img, video, video source")) {
      if (!node.getClientRects().length) continue;
      if (isX && node.tagName === "IMG" && !node.closest('[data-testid="tweetPhoto"]')) continue;
      if (xhs && node.tagName === "IMG" && !node.closest(".swiper, .media-container, .note-slider, #detail-desc")) continue;
      remember(node);
    }
  }
  if (!markdown && !media.size) throw new Error("当前内容没有可导出的正文或媒体。");

  const dateNode = document.querySelector(wechat ? "#publish_time" : ".note-detail-mask .date, .note-container .date");
  const xTime = xArticle?.querySelector("time")?.dateTime;
  const dateText = xTime && !Number.isNaN(Date.parse(xTime)) ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date(xTime)) : dateNode?.textContent.trim() || "";
  const explicitDate = (dateText.startsWith("编辑于") ? "" : dateText).match(/\b(20\d{2})[-/年](\d{1,2})[-/月](\d{1,2})\b/);
  const date = explicitDate ? explicitDate.slice(1).map((part, i) => i ? part.padStart(2, "0") : part).join("-") : null;
  const author = xhs ? [...scope.querySelectorAll('a[href*="/user/profile/"]')].map(link => link.textContent.trim()).find(Boolean) : null;
  const counters = (scope.innerText || "").split("\n").map(line => line.trim().match(/^(\d+)\s*\/\s*(\d+)$/));
  const expectedImages = xhs && mode === "article" ? Number(counters.find(Boolean)?.[2]) || null : null;
  const hasVideoPlayer = mode === "article" && Boolean(scope.querySelector("video"));
  return { platform, title, markdown, source, date, dateText, author, expectedImages, hasVideoPlayer, media: [...media.values()] };
}
