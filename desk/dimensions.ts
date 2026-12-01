// Metres. Keep the front edge as the common datum for the furniture and the seat.
export const deskWidth = 1.05;
export const deskDepth = 0.62;
export const deskFrontZ = 0.495;
export const backWallZ = deskFrontZ - deskDepth;
export const rightWallX = deskWidth / 2;
export const albumSize = { thickness: 0.032, height: 0.225, depth: 0.240 };
export const albumPageInset = { width: 0.016, height: 0.010 };
export const printMargin = 0.0035;
export const printThickness = 0.00038;
export const printPaper = "#fffaf2";

export function albumPrintSize(
  ratio: number, pageWidth = albumSize.depth - albumPageInset.width, pageHeight = albumSize.height - albumPageInset.height,
) {
  const imageWidth = Math.min(pageWidth * 0.80 - 2 * printMargin, (pageHeight * 0.65 - 2 * printMargin) * ratio);
  return { width: imageWidth + 2 * printMargin, height: imageWidth / ratio + 2 * printMargin };
}
