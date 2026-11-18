// 在这里更换照片、调整顺序或添加相册。站点名称使用 route.js 中的 id。
// file 填写相对目录中的文件名，也可以直接填写完整的 file:/// 地址。
// 每站前两张用作预览，打开后可浏览该站全部照片。
const photoConfig = {
  root: "file:///D:/Bread/Photos/2611旅行/",
  folders: {
    qinggan: "青甘大环线/抖音精选/",
    xian: "西安/",
  },
  albums: {
    xining: {
      folder: "qinggan",
      photos: [
        { file: "DSC_1389.JPG", caption: "暮色落在草坡上", alt: "暮色中的草坡和远处的雪山" },
        { file: "DSC_1378.JPG", caption: "山坡上的逆光", alt: "夕阳照亮碎石坡，远处有一个背影" },
      ],
    },
    delingha: {
      folder: "qinggan",
      photos: [
        { file: "DSC_1462.JPG", caption: "山谷里的牧场", alt: "金褐色的牧场铺在雪山脚下" },
        { file: "DSC_1475.JPG", caption: "雪山下的经幡" },
        { file: "DSC_1456.JPG", caption: "后视镜里的山路" },
        { file: "DSC_1500.JPG", caption: "傍晚的湖湾", alt: "云层在天边散开，湖岸的草泛着金色" },
      ],
    },
    "salt-lakes": {
      folder: "qinggan",
      photos: [
        { file: "DSC_1554.JPG", caption: "绿水与白盐", date: "11 月 4 日" },
        { file: "DSC_1547.JPG", caption: "盐湖边的摩天轮", date: "11 月 4 日" },
        { file: "DSC_1561.JPG", caption: "道路穿过彩色盐池", date: "11 月 5 日" },
        { file: "DSC_1581.JPG", caption: "红色风车的倒影", date: "11 月 5 日" },
        { file: "DSC_1596.JPG", caption: "盐岸与山影", date: "11 月 5 日" },
      ],
    },
    dunhuang: {
      folder: "qinggan",
      photos: [
        { file: "DSC_1687.JPG", caption: "沙脊上的明暗分界" },
        { file: "DSC_1688.JPG", caption: "沙丘下的越野车" },
      ],
    },
    zhangye: {
      folder: "qinggan",
      photos: [
        { file: "DSC_1730.JPG", caption: "岩壁间的一线天", date: "11 月 7 日" },
        { file: "DSC_1758.JPG", caption: "雪山前的牌楼", date: "11 月 8 日" },
        { file: "DSC_1737.JPG", caption: "蜿蜒的峡谷栈道", date: "11 月 7 日" },
        { file: "DSC_1805.JPG", caption: "雪山下的牧马与木屋", date: "11 月 8 日" },
      ],
    },
    xian: {
      folder: "xian",
      photos: [
        { file: "DSC_1877.JPG", caption: "夜里的西安钟楼" },
        { file: "DSC_1854.JPG", caption: "清晨的西安钟楼" },
        { file: "DSC_1867.JPG", caption: "夕阳下的西安城墙" },
        { file: "DSC_1872.JPG", caption: "日落后的城墙步道" },
      ],
    },
    chongqing: { photos: [] },
    chengdu: { photos: [] },
    jiuzhaigou: { photos: [] },
  },
};
