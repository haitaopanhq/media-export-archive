import { capture } from "./capture.js";

const result = document.querySelector("#result");
const buttons = [...document.querySelectorAll("button[data-mode]")];

function safeName(value) {
  return [...value.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").trim().replace(/^[. ]+|[. ]+$/g, "")].slice(0, 80).join("") || "未命名";
}

async function saveText(filename, text) {
  const url = "data:text/plain;charset=utf-8," + encodeURIComponent(text);
  return chrome.downloads.download({ url, filename, conflictAction: "uniquify", saveAs: false });
}

async function exportPage(mode) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("没有可用的活动标签页。");
  const [captureResult] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: capture, args: [mode] });
  const data = captureResult?.result;
  if (!data) throw new Error("无法读取页面，请确认作品已加载。");
  if (data.records) {
    const lines = data.records.map(item => item.platform + ": " + item.url);
    await saveText("自媒体备份/本页作品链接.md", "# 本页作品链接\n\n" + lines.join("\n\n") + "\n");
    return "已提交 " + lines.length + " 条链接。只包含当前页可见链接。";
  }

  const publication = safeName(data.platform) + "-" + safeName(data.title) + "-" + (data.date || "日期待核");
  const attempt = crypto.randomUUID().slice(0, 8);
  const folder = "自媒体备份/" + publication + "/发布版-" + attempt;
  const includeMedia = document.querySelector("#media").checked;
  const queued = [];
  const failures = [];
  let markdown = data.markdown;
  for (const asset of data.media) {
    const path = "媒体/" + asset.name;
    let attachment = null;
    if (includeMedia) {
      try {
        const id = await chrome.downloads.download({ url: asset.url, filename: folder + "/" + path, conflictAction: "uniquify" });
        attachment = { asset, id };
        queued.push(attachment);
      } catch {
        failures.push(asset.kind);
      }
    }
    if (!attachment) markdown = markdown.replaceAll("![" + asset.kind + "](" + path + ")", asset.kind + "（媒体待补）").replaceAll("[" + asset.kind + "](" + path + ")", asset.kind + "（媒体待补）");
  }

  const receipts = queued.map(({ asset, id }) => "- " + asset.kind + "，Chrome 下载编号 " + id + "，完成状态请查下载记录");
  const text = [
    "# " + data.title, "原文: " + data.source,
    "发布日期: " + (data.date || "待核对"),
    markdown,
    receipts.length ? "## 媒体下载记录\n\n" + receipts.join("\n") : ""
  ].filter(Boolean).join("\n\n");
  const format = document.querySelector("#format").value;
  const payload = format === "json"
    ? JSON.stringify({ title: data.title, source: data.source, publishedDate: data.date, markdown, media: queued.map(({asset}) => ({kind: asset.kind, path: "媒体/" + asset.name})) }, null, 2)
    : format === "txt" ? text.replace(/^#+\s+/gm, "").replace(/!?\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)").replace(/\*+/g, "") : text;
  await saveText(folder + "/正文." + format, payload + "\n");
  return "已提交正文和 " + queued.length + " 个媒体下载。"
    + (failures.length ? "\n未能提交 " + failures.length + " 个媒体文件。" : "")
    + "\n完成状态请查看 Chrome 下载记录。";
}

for (const button of buttons) {
  button.addEventListener("click", async () => {
    buttons.forEach(control => { control.disabled = true; });
    result.textContent = "正在读取当前页面…";
    try {
      result.textContent = await exportPage(button.dataset.mode);
    } catch (error) {
      result.textContent = error.message;
    } finally {
      buttons.forEach(control => { control.disabled = false; });
    }
  });
}

document.querySelector("#destination").addEventListener("click", () => chrome.tabs.create({ url: "chrome://settings/downloads" }));
