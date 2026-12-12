---
name: media-export-archive
description: Export the user's own published WeChat Official Account (微信公众号) articles Xiaohongshu (小红书, XHS) notes, and X posts using normal browser sessions, then verify and archive their text, snapshots, images, and videos to Google Drive 自媒体.
---

# 微信公众号、小红书与 X 素材导出

## 浏览器会话

- 通过浏览器打开用户指定的平台，优先复用该平台已登录的会话。核对当前账号和目标作品。需要登录时，打开官方登录界面，交给用户在浏览器扫码、输入凭证或完成验证。登录完成后从原标签页继续。
- 通过浏览器中的正常页面和平台提供的功能读取作品。不要提取、导出、复制或转交 Cookie、令牌、浏览器存储或登录配置。公众号和小红书的会话各自在对应平台使用。
- 独立下载器只用于无需登录即可访问的作品分享链接。原迹下载器须关闭「自动读取 Chrome Cookie」。XHS-Downloader 不传 Cookie、不导入浏览器配置。SingleFile CLI 仅用于公开文章，使用独立的浏览器上下文。若公开入口返回登录页、验证页或访问限制，回到已登录的浏览器处理。
- 仅处理用户本人或其管理账号已发布的作品。先核对归属，再把公开分享链接交给工具。归档用原文链接保留作品定位信息，去除会话或验证参数。若无法取得媒体文件，记录缺失项。

## 工具来源与本机入口

| 工具 | 用户维护的源码 | 当前本机入口 |
|---|---|---|
| XHS-Downloader | [haitaopanhq/XHS-Downloader](https://github.com/haitaopanhq/XHS-Downloader)，SSH 为 `git@github.com:haitaopanhq/XHS-Downloader.git` | `~/.local/share/media-export/xhs-downloader/XHS-Downloader`，当前为上游 v2.9 发布版 |
| SingleFile | [haitaopanhq/SingleFile](https://github.com/haitaopanhq/SingleFile)，浏览器扩展源码 fork | `~/.local/share/media-export/singlefile/node_modules/.bin/single-file`，当前 CLI 来自 [single-file-cli](https://github.com/gildas-lormeau/single-file-cli) |
| 原迹下载器 | [rednote_downloader](https://github.com/SeanLi-Coder/rednote_downloader) | `http://127.0.0.1:8766/` |

先核对两款 CLI 可启动、原迹下载器健康且「自动读取 Chrome Cookie」关闭。工具启动、账号页面访问和作品导出分别验收。用 fork 改动替换现有程序前，先核对源码版本并单独验证构建和导出结果。

## 浏览器扩展

本机源码目录为 `~/.local/share/media-export/browser-extension`。在 Chrome 扩展管理页使用「加载已解压的扩展程序」。先正常登录，在作品页选中正文或打开全文，通过扩展导出 Markdown 和页面直接提供的媒体。列表页可导出本页可见作品链接，整号范围需要逐页核对。Chrome 下载完成后先验证每项，再用归档脚本写入 Google Drive。浏览器扩展只请求当前活动标签页的临时访问，用户在作品页主动触发后才读取页面。

## 微信公众号

1. 在浏览器打开 [微信公众平台](https://mp.weixin.qq.com/)，在用户公众号的已发布内容中收集原文链接、标题和发布日期。用户也可提供原文或合集链接。先处理一篇并验收，再按链接逐篇执行。
2. 在该浏览器打开原文，确认显示完整正文。已安装的浏览器版 SingleFile 可在当前标签页保存离线 HTML。也可使用浏览器的正常保存功能。未安装扩展且文章公开时，可用下方 CLI 导出。
3. 归档发布快照、可提取的正文、可保存的图片或视频，以及原文链接。逐项检查 HTML 中的正文和图片。需要另外保存的内嵌媒体单独核对。

公开文章的工具路径为 `~/.local/share/media-export/singlefile/node_modules/.bin/single-file`。示例：

```bash
"$HOME/.local/share/media-export/singlefile/node_modules/.bin/single-file" \
  --browser-executable-path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  "$url" "$stage/发布快照.html"
```

## 小红书 XHS

1. 在浏览器打开 [小红书创作服务平台](https://creator.xiaohongshu.com/) 或用户提供的主页，在「已发布」或「笔记」中确认作品归属。使用页面的分享功能取得单篇链接。先试一篇图文，有视频时再试一篇视频。
2. 对公开分享链接，可用 XHS-Downloader 导出 Markdown 和媒体，或用关闭 Cookie 读取的原迹下载器下载物料。主页跳转国际站导致发现失败时，改用创作后台可见的单篇分享入口。需要登录才能访问的作品，优先使用已登录页面的官方保存或浏览器保存功能。
3. 检查笔记 ID、作者、日期和正文。多图逐张核对，有视频时用 ffprobe 确认时长和视频轨。工具退出成功但没有作品文件，计入失败。

公开笔记的示例：

```bash
"$HOME/.local/share/media-export/xhs-downloader/XHS-Downloader" \
  --url "$url" --work_path "$stage" --note_format md
```

## X

正常登录 X 后，打开自己的单篇帖子或长文页。扩展按当前帖子 ID 识别正文和页面直接提供的媒体，避免把同页的其他帖子计入。需要下载到 Google Drive 时，从扩展打开 Chrome 下载设置，选择 Google Drive 同步目录。此设置影响整个 Chrome 配置的下载位置。

## 整号扫描与配对清单

用户要求整号扫描时，先在各自已登录的创作后台盘点「已发布」，核对账号身份，翻页到末页，再按平台和作品 ID 去重。记录已发现总数、成功数、缺失项和是否扫到末页。只拿到分享链接时，先跑已知链接，标明是部分清单。不要把一个平台上的内容链接猜成另一个平台的同题作品。

输出 Markdown 清单。保留用户已明确的配对。自动配对需核对两边的标题和正文或媒体，证据不足时单列未配对项。每组使用下面的格式，并在状态行标明各自实际得到的正文、无水印图片和视频。

```text
公众号: https://mp.weixin.qq.com/s/...
小红书: https://www.xiaohongshu.com/explore/...
```

每篇有正文时输出 `正文.md`，有媒体时另存媒体文件。优先使用平台正常提供的无水印媒体，并核对可见水印与文件完整性；无法验证时标明状态。视频封面与视频分开计数。

## 校验与归档

每篇使用单独的临时目录，将确认可用的正文、离线快照、原文链接和独立媒体归档到 `类别-标题-YYYY-MM-DD`。类别使用「公众号」「小红书」或「X」，日期使用北京时间的实际发布日期。无法确认日期时，先保留暂存文件。

```bash
python3 scripts/archive.py --category 小红书 --title '作品标题' --date 2026-12-12 --source "$stage" --destination "$archive"
```

使用 `--destination` 指向已存在的 Google Drive「自媒体」目录。用 `--dry-run` 查看计划。逐文件校验 SHA-256，重复内容跳过，同名不同内容另存。交付时给出目录链接、已导出的作品数、缺失项，并分别报告本地校验和云端同步状态。
