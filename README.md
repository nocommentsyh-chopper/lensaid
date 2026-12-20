<p align="center">
  <img src="docs/images/cover.jpg" width="100%" alt="Lensaid 光笺 · 雪山日出、富士暮色与东京蓝调的三张装裱样片">
</p>

<h1 align="center">Lensaid · 光笺</h1>

<p align="center">
  Lensaid 取自 Lens + Said。用相机参数和边框，讲述照片背后的故事。<br>批量加框，原图留在本机，离线也能用。<br>
  <sub>A local-first EXIF frame editor for photographers. One HTML file, no account, no photo uploads.</sub>
</p>

<p align="center">
  <a href="https://github.com/nocommentsyh-chopper/lensaid/releases/latest/download/Lensaid-Offline.html"><strong>下载单文件版</strong></a>
  &nbsp; · &nbsp; <a href="#gallery">浏览八款边框</a>
  &nbsp; · &nbsp; <a href="#brands">本地 Logo 库</a>
  &nbsp; · &nbsp; <a href="docs/logo-guide.md">查找图案</a> · <a href="#start">使用指南</a>
  &nbsp; · &nbsp; <a href="#dev">本地运行</a>
  &nbsp; · &nbsp; <a href="src/icon.svg">应用图标</a>
  &nbsp; · &nbsp; <a href="LICENSE">MIT</a>
</p>

---

<a id="gallery"></a>
## 01　样片集

想让日照金山的暖色突出，可以选「曜石金线」。想让整组照片使用统一版式，又保留每张照片的颜色，可以选「光影色谱」。它会逐张提取五个代表色，按明暗排在照片下方。

| [![曜石金线 · 雪山日出](docs/images/noir.jpg)](docs/images/noir.jpg) | [![棉纸装裱 · 富士山暮色](docs/images/paper.jpg)](docs/images/paper.jpg) |
| :--- | :--- |
| **01　曜石金线**　深色底与两道细金线 | **02　棉纸装裱**　暖白纸纹与画芯阴影 |
| [![胶片印样 · 东京塔](docs/images/film.jpg)](docs/images/film.jpg) | [![光影色谱 · 雪山日出](docs/images/palette.jpg)](docs/images/palette.jpg) |
| **03　胶片印样**　齿孔、琥珀色与等宽字 | **04　光影色谱**　从每张照片里取五种颜色 |
| [![经典白边 · 雪山日出](docs/images/classic.jpg)](docs/images/classic.jpg) | [![画廊留白 · 东京塔](docs/images/gallery.jpg)](docs/images/gallery.jpg) |
| **05　经典白边**　品牌和参数分列两端 | **06　画廊留白**　浅色衬底与居中落款 |
| [![柔焦氛围 · 富士山暮色](docs/images/blur.jpg)](docs/images/blur.jpg) | [![深色电影 · 东京塔](docs/images/dark.jpg)](docs/images/dark.jpg) |
| **07　柔焦氛围**　将照片色彩延伸到边缘 | **08　深色电影**　深底白字，适合蓝调时刻 |

点击样片可放大。以上均由光笺导出后缩小。东京塔保留原片的索尼机型与曝光信息，雪山与富士山使用演示参数。[查看摄影来源与署名](NOTICE.md)

<a id="brands"></a>
### 本地 Logo 管理中心

公开版默认使用普通文字显示机型和品牌，支持 30 种品牌名称匹配。想加个人签名或已获授权的图案，可以点击编辑器里的 **本地 Logo 库**。

[按品牌查找素材与使用规范](docs/logo-guide.md) · [在共享资源中搜索](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=logo%20svg)

1. 选中照片，打开「本地 Logo 库」。程序会预选识别到的品牌，也可选择「个人签名 / 工作室」。
2. 导入你有权使用的 PNG 或静态 SVG，单张不超过 4 MB，建议使用透明背景。图案会在本机转换成 PNG 并绑定品牌。
3. 同品牌照片自动套用。个人签名可覆盖全部品牌。在「Logo 与参数排版」里调整位置、大小及颜色，选「自动」保留原图色彩。
4. 换设备、改动离线文件路径或清理浏览器数据前，先导出 JSON 备份。恢复时会合并图库，重名图案经确认后替换。

外部检索仅在点击时打开，不发送照片、机型或 GPS。搜索结果不代表许可，请自行核对使用范围。

<a id="start"></a>
## 02　第一组照片

**电脑**　下载 [Lensaid-Offline.html](https://github.com/nocommentsyh-chopper/lensaid/releases/latest/download/Lensaid-Offline.html)，用 Chrome、Edge 或 Safari 打开。也可从源码根目录直接打开 `光笺-离线版.html`。单文件已包含程序、示例图和依赖，断网也能导出。

**iPhone**　使用 Safari 打开部署在 HTTPS 上的版本，可从分享菜单添加到主屏幕。iOS「文件」里的 HTML 预览可能无法运行脚本。自建站点见[部署说明](#dev)。

[![光笺编辑器，选中三张照片，预览光影色谱并设置批量导出](docs/images/studio.jpg)](docs/images/studio.jpg)

1. **添加照片**。拖入一组相机原片。点击缩略图切换预览，勾选要导出的照片，可以按拍摄时间排序或指定首图。
2. **调整落款**。展开「Logo 与参数排版」，选择字标位置、大小、颜色及参数顺序。把常用搭配存进「我的预设」。机型、时间与地点可以逐张补充。
3. **导出作品**。在同一个面板里选用途、尺寸和范围。下载单张得到 JPG，多张会打包成 ZIP。支持系统分享的设备还可以选择「相册 / 系统分享」。

| 用途 | 默认或可选尺寸 | 处理方式 |
| --- | --- | --- |
| 通用 | 长边 4096、2560 或原始像素加框 | 保持加框后的比例 |
| 微信朋友圈 | 默认长边 2560，可选短边 1440 或 1080 | 缩图后轻锐化，长边不超过 2560 |
| 小红书 | 默认竖版 1440 × 1920，另有标准竖版、横版、方形及原比例 | 补边保留完整构图，轻锐化 |

尺寸包含边框。小图不放大，超大照片可能受设备内存限制而缩小。两个社交平台预设是建议值，平台仍可能再次压缩图片。

<details>
<summary><strong>为什么部分照片只显示文字？</strong></summary>

默认按 EXIF 显示品牌和机型文字。未绑定图案、浏览器限制存储或照片缺少设备信息时，图案可能无法匹配。可在「匹配品牌」里逐张修正。

</details>

<details>
<summary><strong>为什么看不到机型、日期或地点？</strong></summary>

光笺读取 EXIF、XMP 和 IPTC。聊天软件转发的图片和截图常缺少这些信息，请优先使用相机直出的 JPG。PNG 可导入，HEIC / HEIF 取决于浏览器解码能力。CR3 等 RAW 文件需要先转成 JPG。

拍摄时间来自照片记录。地点默认隐藏，开启后优先使用手填地名，其次用照片内的地名或 GPS 坐标。程序不联网查询地址。导出的 JPG 不复制原始 EXIF，但印在边框上的地点、时间和署名仍对所有看图者可见。

</details>

<details>
<summary><strong>怎样给一组照片保留相同的个人风格？</strong></summary>

例如选择「经典白边」，字标设为左侧、红色、85%，参数选择「左右分栏」并让焦距排第一。在「我的预设」中保存这套设置。之后导入一组照片，选择预设，即可统一样式并分别读取每张照片的拍摄信息。

预设保存在当前浏览器中。清除网站数据或更换设备后需要重新设置。

</details>

<a id="dev"></a>
## 03　开发与部署

建议使用 Node.js 22。构建和核心测试只使用 Node.js 内置模块，无需安装额外依赖。

```sh
git clone https://github.com/nocommentsyh-chopper/lensaid.git
cd lensaid
npm test
npm run build
npm start
```

在浏览器中打开 [本地预览](http://127.0.0.1:5173)。将生成的 `dist/` 目录作为静态站点发布到 HTTPS 主机即可。项目使用相对路径，支持部署在子目录中。

| 想修改的部分 | 从这里开始 |
| --- | --- |
| 曝光参数与输出尺寸 | [src/core.js](src/core.js) |
| 边框、色谱、字标 | [src/frames.js](src/frames.js) · [src/brand.js](src/brand.js) · [src/library.js](src/library.js) |
| 相册、预览与批量导出 | [src/app.js](src/app.js) |
| 单文件版与静态站点 | [scripts/build.mjs](scripts/build.mjs) |

欢迎提交新边框或兼容性改进。修改静态资源后请更新 [缓存版本](src/sw.js)，并运行构建与测试。遇到问题可[提交 Issue](https://github.com/nocommentsyh-chopper/lensaid/issues)，附浏览器版本、图片格式与复现步骤。请先移除照片中的私人信息。

---

原创代码按 [MIT](LICENSE) 许可发布。感谢 [exifr](https://github.com/MikeKovarik/exifr) 和 [fflate](https://github.com/101arrowz/fflate)。设备名称及照片见[致谢与权利说明](NOTICE.md)。
