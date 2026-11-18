# 十一月，在路上

旅行书桌使用 Three.js 和 TypeScript 呈现夜间的坐姿视角。台灯照着 Nikon Z50、16–50 mm 与 50–250 mm 镜头、中国地图、冲印照片和竖放的旅行相册。笔记本电脑屏幕呈现《往西的夜车》的原创歌词与静态播放界面。

## 本地预览

在项目目录运行以下命令，再用 Chrome 或 Edge 打开终端给出的地址。

```powershell
npm ci
npm run dev
```

`npm run build` 会运行 TypeScript 检查并生成 `dist`。使用 `npm run preview` 预览构建结果。两种预览均从本机读取配置中的照片。

## 相册和场景

桌面为 105 × 62 厘米，右后角贴合两面暖灰米色墙。地图等比放入 A3 横幅，散片为 3.5 × 5 英寸，右前方三张相纸错位叠放。坐姿眼点在桌沿前方 53 厘米、高于桌面 51.5 厘米，视线微微向下。桌旁的双人床垫为 180 × 200 厘米，两只枕头各约 54 × 33 厘米。

- [albums.json](albums.json) 管理相册标题、封布颜色、照片说明和顺序。`photoRoot` 填照片目录的绝对路径，`file` 填相对该目录的路径。场景使用前 3 段旅程的书脊，按配置顺序冲印前 6 张标为 `"print": true` 的照片。每本相册用本段旅程的第 1 张照片作封面，空相册保留地名卡。电脑播放器使用第 1 张冲印照片。
- 青甘环线连续归入一本，西安和重庆各有一本独立相册。照片文件补入重庆相册后，可按同样方式选作冲印照片。
- [desk/main.ts](desk/main.ts) 布置桌面、视点与渲染。[desk/camera-model.ts](desk/camera-model.ts) 定义机身、镜头和标识。[desk/room.ts](desk/room.ts) 布置床、壁架与木桌，场景尺寸以米为单位。
- [vite.config.ts](vite.config.ts) 将配置中指定的照片提供给本机浏览器。在本地文件缺失时，该处相片显示占位。

## 素材来源

- 中国地图保留完整图幅和原审图号 GS(2021)5448号，印刷材质调低白底亮度并加强地图色彩的对比。 [外交部中国地图](https://www.mfa.gov.cn/ziliao_674904/zgdt/202607/t20260722_11989560.shtml)
- 木桌使用 CC0 木材纹理。 [ambientCG Wood 049](https://ambientcg.com/view?id=Wood049)
- 机身与镜头由代码建模，尺寸和外观参考尼康产品资料。 [Nikon Z50 机身部件](https://onlinemanual.nikonimglib.com/z50/en/02_getting_to_know_the_camera_01.html) · [50–250 mm 镜头手册](https://onlinemanual.nikonimglib.com/z50/en/90_technical_notes_13.html)
- 13 英寸 MacBook Air（M4）宽 30.41 厘米、深 21.50 厘米、闭合厚度 1.13 厘米。青甘环线选中号相册（21.6 × 25.5 厘米），西安和重庆选横式小相册（21.5 × 16 厘米）。封面宽高参考实物目录，书脊厚度分别取 3.4 和 2.7 厘米。 [Apple 技术规格](https://support.apple.com/zh-cn/122209) · [Semikolon 尺寸目录](https://b2b.semikolon.com/media/cms/files/9349p2034930Semikolon_Katalog_2023.pdf)
- 书架上的兴趣读物包括 Micheal Lanham 的《AI Agents in Action》、周志华的《机器学习》及张阿斯顿、李沐等合著的《动手学深度学习》。 [Manning](https://www.manning.com/books/ai-agents-in-action) · [清华大学出版社](https://www.tup.tsinghua.edu.cn/bookscenter/book_06402703.html) · [《动手学深度学习》官网](https://zh.d2l.ai/)
- 灯罩内的光源按距离平方反比衰减。载入时对实际桌面采样，将光束角度、遮挡和材质颜色换算为一阶漫反射，以朝上的矩形面光源近似返回房间的光。
- 壁架的曲线托臂、相册的亚麻封面和照片窗分别参考 [宜家 BERGSHULT / RAMSHULT](https://www.ikea.com/de/en/p/bergshult-ramshult-wall-shelf-white-s79290596/) 和 [Semikolon Finestra](https://www.semikolon.us/products/photo-album-finestra-medium)。
- 枕头的侧缝和被面的垂褶参考宜家床品实拍。 [ÄNGSLILJA 水洗棉被套与枕套](https://www.ikea.com/my/en/p/aengslilja-duvet-cover-and-pillowcase-grey-green-70585178/)
