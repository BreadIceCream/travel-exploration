import type { Album, Photo } from "./albums";

export type Spread = [Photo | undefined, Photo | undefined];

export function albumSpreads(album: Album): Spread[] {
  const right = album.photos.find(photo => photo.openingPage === "right");
  const left = album.photos.find(photo => photo.openingPage === "left") ?? album.photos.find(photo => photo !== right);
  const openingRight = right ?? album.photos.find(photo => photo !== left);
  const remaining = album.photos.filter(photo => photo !== left && photo !== openingRight);
  const spreads: Spread[] = [[left, openingRight]];
  for (let i = 0; i < remaining.length; i += 2) spreads.push([remaining[i], remaining[i + 1]]);
  return spreads;
}
