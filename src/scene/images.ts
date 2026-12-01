export async function loadImage(url: string): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

export function drawPhoto(
  ctx: CanvasRenderingContext2D, image: HTMLImageElement | null,
  x: number, y: number, width: number, height: number,
) {
  if (!image) {
    ctx.save();
    ctx.fillStyle = "#c8bca7";
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = "#625348";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "24px 'Microsoft YaHei', sans-serif";
    ctx.fillText("照片待补", x + width / 2, y + height / 2, width - 12);
    ctx.restore();
    return;
  }
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  ctx.drawImage(image, (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2,
    sourceWidth, sourceHeight, x, y, width, height);
}
