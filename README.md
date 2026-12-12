# 自媒体备份

在自己的 Chrome 账号会话中备份微信公众号、小红书和 X 的已发布内容。

## Chrome 扩展

在 Chrome 的 `chrome://extensions` 开启开发者模式，选择「加载未打包的扩展程序」，指定本仓库的 `extension/`。从平台官方入口登录，打开自己的作品，点击扩展按钮，再选择全文、选区或当前列表页链接。

正文支持 Markdown、纯文本与 JSON。图片和视频使用当前页面提供的地址，Chrome 下载记录显示每个文件的实际完成状态。流式播放器、登录验证和受限资源由平台控制。作品列表仅导出当前页可见链接。

## 保存到 Google Drive

使用 Google Drive 桌面同步时，将 Chrome 的下载位置设为目标同步目录。此设置影响该 Chrome 配置的全部下载。也可以保留默认下载位置，用 Skill 将已下载作品逐篇校验并归档。归档使用「类别-标题-日期」，同名不同内容保留独立版本。

## Codex Skill

将 `skill/media-export-archive/` 安装到本机 Codex 的技能目录，并调用 `$media-export-archive`。归档脚本通过 `--destination` 接收实际备份目录。扩展只在用户触发时访问活动标签页。
