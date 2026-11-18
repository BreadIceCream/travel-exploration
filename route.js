// Points and bends are positions on the schematic map, from 0 to 1.
const route = [
  {
    id: "xining", title: "在高原迎来傍晚", place: "西宁出发", date: "11 月 1 日", terrain: "plateau",
    point: [0.39, 0.70], label: "bottom", bends: [],
  },
  {
    id: "delingha", title: "路拐进山谷", place: "德令哈", date: "11 月 3 日", terrain: "mountain",
    point: [0.25, 0.46], label: "bottom", bends: [[0.36, 0.60], [0.29, 0.54]],
  },
  {
    id: "salt-lakes", title: "白色盐岸，绿色湖水", place: "青海盐湖", date: "11 月 4–5 日", terrain: "plateau",
    point: [0.13, 0.67], label: "bottom", bends: [[0.20, 0.51], [0.17, 0.59]],
  },
  {
    id: "dunhuang", title: "光落在沙脊上", place: "敦煌", date: "11 月 6 日", terrain: "dune",
    point: [0.17, 0.23], label: "top", bends: [[0.08, 0.55], [0.10, 0.40], [0.15, 0.34]],
  },
  {
    id: "zhangye", title: "峡谷尽头是雪山", place: "张掖", date: "11 月 7–8 日", terrain: "mountain",
    point: [0.43, 0.23], label: "top", bends: [[0.23, 0.27], [0.31, 0.22], [0.36, 0.25]],
  },
  {
    id: "xian", title: "城门下的灯", place: "西安", date: "11 月 10 日", terrain: "city",
    point: [0.69, 0.37], label: "top", bends: [[0.50, 0.31], [0.56, 0.30], [0.62, 0.38]],
  },
  {
    id: "chongqing", title: "灯火沿江而上", place: "重庆", date: "11 月 13 日", terrain: "city",
    point: [0.83, 0.64], label: "right", bends: [[0.75, 0.40], [0.72, 0.51], [0.80, 0.55], [0.77, 0.60]],
  },
  {
    id: "chengdu", title: "沿河慢走", place: "成都", date: "11 月 16 日", terrain: "city",
    point: [0.65, 0.80], label: "bottom", bends: [[0.78, 0.72], [0.72, 0.70], [0.68, 0.76]],
  },
  {
    id: "jiuzhaigou", title: "山中见水", place: "九寨沟", date: null, terrain: "mountain",
    point: [0.53, 0.52], label: "right", bends: [[0.58, 0.76], [0.57, 0.68], [0.52, 0.66], [0.54, 0.60], [0.50, 0.57]],
  },
];
