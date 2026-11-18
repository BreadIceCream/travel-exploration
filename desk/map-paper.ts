import { Group, PlaneGeometry } from "three";
import { horizontal, surface, texture } from "./geometry";

export function createMapPaper(image: HTMLImageElement) {
  const paper = new Group();
  paper.name = "中国地图";
  const aspect = image.naturalWidth / image.naturalHeight;
  const width = Math.min(0.420, 0.297 * aspect);
  const depth = width / aspect;
  const map = texture(image.naturalWidth, image.naturalHeight, (ctx) => {
    ctx.filter = "saturate(1.73) contrast(1.16) brightness(0.69)";
    ctx.drawImage(image, 0, 0);
  });
  const geometry = new PlaneGeometry(width, depth, 92, 68);
  const vertices = geometry.getAttribute("position");
  for (let index = 0; index < vertices.count; index++) {
    const x = vertices.getX(index);
    const y = vertices.getY(index);
    const verticalFold = 0.0025 * Math.exp(-Math.abs(x + width * 0.13) / 0.008);
    const horizontalFold = 0.0019 * Math.exp(-Math.abs(y - depth * 0.15) / 0.006);
    const edge = 0.0024 * Math.abs(2 * x / width) ** 7 * (0.5 + 0.5 * Math.sin(y * 19 + 0.3));
    vertices.setZ(index, 0.0017 + verticalFold + horizontalFold + edge);
  }
  const sheet = horizontal(paper, geometry, surface("#f1e6d2", { map, roughness: 0.95 }));
  sheet.geometry.computeVertexNormals();
  return paper;
}
