# 十一月，在路上

旅行书桌使用 Three.js 和 TypeScript 呈现夜间的坐姿视角。台灯照着 Nikon Z50、16–50 mm 与 50–250 mm 镜头、中国地图、冲印照片和竖放的旅行相册。笔记本电脑屏幕呈现《往西的夜车》的原创歌词与静态播放界面。

## 本地预览

相册照片使用 Git LFS 存储。克隆后在项目目录运行以下命令，再用 Chrome 或 Edge 打开终端给出的地址。

```powershell
git lfs install --local
git lfs pull
npm ci
npm run dev
```

`npm run build` 会运行 TypeScript 检查并生成 `dist`。使用 `npm run preview` 预览构建结果。两种预览均从本机读取配置中的照片。

## GitHub Pages

在 `PATH` 中可用 `jpegtran` 时，运行 `npm run build:pages` 生成 `dist-pages/`。该目录包含可直接发布的静态网站、相册清单和去除 EXIF 等元数据的 JPEG。构建会无损修正照片方向。发布仓库只需提交这份静态产物，项目源码和原件由私有仓库管理。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| [src/main.ts](src/main.ts) | 3D 书桌入口，负责场景装配、视点和渲染 |
| [src/scene/](src/scene/) | 房间、家具、相机、灯光及共用的几何和材质 |
| [src/interaction/](src/interaction/) | 物体拾取、视点过渡和景深 |
| [src/albums/](src/albums/) | 相册建模、翻页、相纸和原片浏览 |
| [src/map/](src/map/) | 纸质地图、手绘路线和地图阅读视角 |
| [config/albums.json](config/albums.json) | 由 Vite 读取的相册配置和原片路径 |
| [photos/](photos/) | Git LFS 存储的相册照片 |
| [public/](public/) | 浏览器读取的底图、木材纹理和行程配置 |
| [legacy/](legacy/) | 初版示意地图的源码、样式和配置 |

## 书桌操作

- 点击台灯底座的开关，左右拖动底座上的铜色旋钮调光。台灯默认亮度为 50%，重新开灯时会恢复上次设定的亮度。
- 点击桌面上的地图进入阅读视角。纸面与桌面成 50°，视线向下 40°，水平向右约 9°，视线基本垂直于纸面。原图细线和笔画的对比度会随抬起过程逐步增强。
- 点击桌上的白边散片，可从摆放一侧抬到眼前查看。点击竖放的相册后，相册在桌上完全展开，稍作停留后进入带白边的原片浏览。用箭头、左右方向键或在照片上横滑切换照片，也可展开底部的「缩略图」直接选片。
- 浏览原片时，桌上的相册会直接打开到该照片所在的跨页。点击预览的暗色背景或按 Esc，当前查看的照片会回到该页。点击外侧页边、页脚或按左右方向键翻页。点击相册外的区域或按 Esc 合上相册。
- 再次点击手里的照片或地图可放回。用 Tab 从物体间切换焦点，按 Enter 或空格操作，或用方向键转动已聚焦的旋钮。

## 相册和场景

桌面为 105 × 62 厘米，右后角贴合两面暖米色墙。地图等比放入 A3 横幅，散片为 3.5 × 5 英寸，右前方三张相纸错位叠放。坐姿眼点在桌沿前方 48 厘米、高于桌面 51.5 厘米，视线微微向下。桌旁的双人床垫为 180 × 200 厘米，两只枕头各约 54 × 33 厘米。

- [config/albums.json](config/albums.json) 管理相册标题、封布颜色、照片说明和顺序。`photoRoot` 默认指向仓库内的 `photos/`，也可填写绝对路径。`file` 填相对照片目录的路径。场景摆放前 4 本相册，按配置顺序冲印前 6 张标为 `"print": true` 的照片。每本相册用该册第 1 张照片作封面，空相册保留地名卡。电脑播放器使用第 1 张冲印照片。
- 选片来自 `Like` 目录，按拍摄编号编入青甘环线、西安、重庆、成都与川西四本。黄龙、成都和四姑娘山收录在成都与川西册。同一编号优先选修图版本。
- 照片的 `openingPage` 可设为 `"left"` 或 `"right"`，指定首个跨页的左页或右页。每页固定一张照片，横幅和竖幅都按原比例装裱。其余照片按配置顺序填入内页。
- [vite.config.ts](vite.config.ts) 将配置中指定的照片提供给本机浏览器。在本地文件缺失时，该处相片显示占位。

## 地图行程配置

[public/trip-route.json](public/trip-route.json) 控制地图上的三段路线。圈标出城市，小圈标出沿途地标，箭头指向下一站。兰州和重庆使用双色圆圈衔接相邻行程，成都的往返线分开绘制。虚线标记计划中的返程。线路按到访顺序示意。

- `mapSize` 是底图尺寸，当前为 `[2800, 1966]`。坐标从图片左上角起算，向右和向下增加。
- `places` 按编号存地点。修改 `name` 可改标签，`point: [x, y]` 可移动圆圈，`labelOffset: [dx, dy]` 可单独挪动标签。需要较小的圈时设 `small: true`。
- `stages` 按行程先后排列。每段有 `name`、`color` 和 `stops`。调整 `stops` 顺序即可改路线，往返可重复使用地点编号。某站的 `via` 指定从上一站到该站的折点，`planned: true` 将同一段连线画成虚线。
- 开发服务中修改 JSON 后刷新页面。预览构建版时先运行 `npm run build`，再刷新页面。原示意地图的配置位于 [legacy/atlas-config.json](legacy/atlas-config.json)。

## 素材来源

- 中国地图保留完整图幅和原审图号 GS(2021)5448号，印刷材质调低白底亮度并加强地图色彩的对比。 [外交部中国地图](https://www.mfa.gov.cn/ziliao_674904/zgdt/202607/t20260722_11989560.shtml)
- 木桌使用 CC0 木材纹理。 [ambientCG Wood 049](https://ambientcg.com/view?id=Wood049)
- 机身与镜头由代码建模，尺寸和外观参考尼康产品资料。 [Nikon Z50 机身部件](https://onlinemanual.nikonimglib.com/z50/en/02_getting_to_know_the_camera_01.html) · [50–250 mm 镜头手册](https://onlinemanual.nikonimglib.com/z50/en/90_technical_notes_13.html)
- 13 英寸 MacBook Air（M4）宽 30.41 厘米、深 21.50 厘米、闭合厚度 1.13 厘米。相册的封面统一为 24 × 22.5 厘米，闭合厚度 3.2 厘米。 [Apple 技术规格](https://support.apple.com/zh-cn/122209)
- 书架上的兴趣读物包括 Micheal Lanham 的《AI Agents in Action》、周志华的《机器学习》及张阿斯顿、李沐等合著的《动手学深度学习》。 [Manning](https://www.manning.com/books/ai-agents-in-action) · [清华大学出版社](https://www.tup.tsinghua.edu.cn/bookscenter/book_06402703.html) · [《动手学深度学习》官网](https://zh.d2l.ai/)
- 灯罩内的光源按距离平方反比衰减。载入时对实际桌面采样，将光束角度、遮挡和材质颜色换算为一阶漫反射，以朝上的矩形面光源近似返回房间的光。
- 壁架的曲线托臂、相册的亚麻封面和照片窗分别参考 [宜家 BERGSHULT / RAMSHULT](https://www.ikea.com/de/en/p/bergshult-ramshult-wall-shelf-white-s79290596/) 和 [Semikolon Finestra](https://www.semikolon.us/products/photo-album-finestra-medium)。
- 布面相册使用奶油色卡纸、封板衬纸、带织纹的堵头布、线缝书脊和半透明隔页。照片作为独立相纸，由四枚纸质相角固定。 [Semikolon Classic Medium](https://www.semikolon.us/products/photo-album-classic-medium) · [Semikolon 相角](https://www.semikolon.us/products/photo-corners) · [Goldbuch Bella Vista](https://www.goldbuch.de/fotoalben/unsere-klassiker/bella-vista/3509/fotoalbum-bella-vista)
- 枕头的侧缝和被面的垂褶参考宜家床品实拍。 [ÄNGSLILJA 水洗棉被套与枕套](https://www.ikea.com/my/en/p/aengslilja-duvet-cover-and-pillowcase-grey-green-70585178/)
