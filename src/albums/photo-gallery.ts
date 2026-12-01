import { loadImage } from "../scene/images";
import type { Photo } from "./albums";
import { albumPrintSize, printMargin, printPaper } from "./print-dimensions";

type GalleryPhoto = Photo & { spread: number };
export type GalleryAlbum = { title: string; photos: GalleryPhoto[] };
type GalleryOptions = {
  isCurrent: () => boolean;
  onPhoto: (photo: GalleryPhoto) => void;
  openingSource?: () => DOMRect;
  closingSource: (photo: GalleryPhoto) => Promise<DOMRect | undefined>;
  onClose: () => void;
};
type GallerySession = GalleryOptions & {
  album: GalleryAlbum;
  index: number;
  presented: number;
  opening: Promise<void>;
  closing: boolean;
};

export function createPhotoGallery(
  initialImages: ReadonlyMap<string, HTMLImageElement | null>, reduceMotion: MediaQueryList,
) {
  const dialog = document.querySelector<HTMLDialogElement>("#photo-gallery")!;
  const title = dialog.querySelector<HTMLElement>("#gallery-title")!;
  const stage = dialog.querySelector<HTMLElement>(".gallery-stage")!;
  const print = dialog.querySelector<HTMLElement>(".gallery-print")!;
  const shade = dialog.querySelector<HTMLElement>(".gallery-shade")!;
  const caption = dialog.querySelector<HTMLElement>(".gallery-caption")!;
  const status = dialog.querySelector<HTMLElement>(".gallery-status")!;
  const count = dialog.querySelector<HTMLElement>(".gallery-count")!;
  const toggle = dialog.querySelector<HTMLButtonElement>(".gallery-toggle")!;
  const thumbnails = dialog.querySelector<HTMLElement>(".gallery-thumbs")!;
  const previous = dialog.querySelector<HTMLButtonElement>(".gallery-previous")!;
  const next = dialog.querySelector<HTMLButtonElement>(".gallery-next")!;
  const chrome = dialog.querySelectorAll<HTMLElement>(
    ".gallery-header, .gallery-footer, .gallery-previous, .gallery-next, .gallery-status",
  );
  const cache = new Map<string, Promise<HTMLImageElement | null>>();
  let session: GallerySession | undefined;
  let swipe: { id: number; x: number; y: number } | undefined;
  print.style.background = printPaper;

  function imageFor(photo: Photo) {
    let image = cache.get(photo.url);
    if (!image) {
      const loaded = initialImages.get(photo.url);
      image = loaded ? Promise.resolve(loaded) : loadImage(photo.url);
      cache.set(photo.url, image);
    }
    return image;
  }

  function prepare(album: GalleryAlbum, index: number) {
    const nearby = album.photos.slice(Math.max(0, index - 1), index + 2);
    const wanted = new Set(nearby.map(photo => photo.url));
    for (const url of cache.keys()) if (!wanted.has(url)) cache.delete(url);
    for (const photo of nearby) void imageFor(photo);
  }

  function selectThumbnail(index: number) {
    const old = thumbnails.querySelector("[aria-current]");
    const current = thumbnails.children[index];
    if (old === current || !current) return;
    old?.removeAttribute("aria-current");
    current.setAttribute("aria-current", "true");
    if (!thumbnails.hidden) current.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function paint(current: GallerySession, index: number, image: HTMLImageElement | null) {
    const photo = current.album.photos[index];
    const changed = current.presented !== index;
    current.presented = index;
    stage.setAttribute("aria-busy", "false");
    previous.setAttribute("aria-disabled", String(index === 0));
    next.setAttribute("aria-disabled", String(index === current.album.photos.length - 1));
    print.hidden = !image;
    if (image) {
      const size = albumPrintSize(image.naturalWidth / image.naturalHeight);
      print.style.setProperty("--print-ratio", String(size.width / size.height));
      print.style.setProperty("--margin-x", `${100 * printMargin / size.width}%`);
      print.style.setProperty("--margin-y", `${100 * printMargin / size.height}%`);
      image.alt = photo.caption || current.album.title;
      image.draggable = false;
      print.replaceChildren(image);
    } else {
      print.replaceChildren();
    }
    status.textContent = image ? "" : "无法读取这张原片";
    caption.textContent = photo.caption;
    count.textContent = `${index + 1} / ${current.album.photos.length}`;
    selectThumbnail(index);
    if (changed) current.onPhoto(photo);
  }

  async function display(index: number) {
    const current = session;
    const photo = current?.album.photos[index];
    if (!current || current.closing || !photo) return;
    current.index = index;
    stage.setAttribute("aria-busy", "true");
    prepare(current.album, index);
    const [image] = await Promise.all([imageFor(photo), current.opening]);
    if (session === current && !current.closing && index === current.index) paint(current, index, image);
  }

  function step(direction: -1 | 1) {
    if (session) void display(session.index + direction);
  }

  function setThumbnails(open: boolean) {
    thumbnails.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }

  async function toggleThumbnails() {
    const current = session;
    if (!current || current.closing) return;
    await current.opening;
    if (session !== current || current.closing) return;
    const open = thumbnails.hidden === true;
    if (open && !thumbnails.childElementCount) {
      const buttons = current.album.photos.map((photo, index) => {
        const button = document.createElement("button");
        const image = new Image();
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        image.onerror = () => { button.textContent = String(index + 1); };
        image.src = photo.url;
        button.type = "button";
        button.className = "gallery-thumb";
        button.setAttribute("aria-label", `${index + 1} · ${photo.caption || current.album.title}`);
        button.append(image);
        button.addEventListener("click", () => { void display(index); });
        return button;
      });
      thumbnails.append(...buttons);
    }
    setThumbnails(open);
    if (open) {
      selectThumbnail(current.presented);
      thumbnails.children[current.presented]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  async function animate(open: boolean, source?: DOMRect) {
    if (reduceMotion.matches) return;
    const duration = source ? 360 : 230;
    const opacity = open ? [0, 1] : [1, 0];
    const fade = opacity.map(value => ({ opacity: value }));
    const options = { duration, fill: "both" } as const;
    const shadeFade = source
      ? open
        ? [{ opacity: 0, offset: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 1 }]
        : [{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.7 }, { opacity: 0, offset: 1 }]
      : fade;
    const motions = [...chrome].map(element => element.animate(fade, { ...options, easing: "ease-in-out" }));
    motions.push(shade.animate(shadeFade, options));
    if (!print.hidden) {
      let keyframes: Keyframe[] = fade;
      if (source) {
        const box = print.getBoundingClientRect();
        const x = source.x + source.width / 2 - box.x - box.width / 2;
        const y = source.y + source.height / 2 - box.y - box.height / 2;
        const sx = source.width / box.width, sy = source.height / box.height;
        const fitted = `translate(${x}px, ${y}px) scale(${sx}, ${sy})`;
        const full = "translate(0px, 0px) scale(1, 1)";
        // Crossfade while both versions overlap, then resize the opaque print.
        const resizeEase = "cubic-bezier(.26,.65,.32,1)";
        if (open) {
          keyframes = [
            { transform: fitted, opacity: 0, offset: 0 },
            { transform: fitted, opacity: 1, offset: 0.28, easing: resizeEase },
            { transform: full, opacity: 1, offset: 1 },
          ];
        } else {
          keyframes = [
            { transform: full, opacity: 1, offset: 0, easing: resizeEase },
            { transform: fitted, opacity: 1, offset: 0.72 },
            { transform: fitted, opacity: 0, offset: 1 },
          ];
        }
      }
      motions.push(print.animate(keyframes, options));
    }
    await Promise.allSettled(motions.map(motion => motion.finished));
    for (const motion of motions) motion.cancel();
  }

  async function dismiss() {
    const current = session;
    if (!current || current.closing) return;
    current.closing = true;
    await current.opening;
    const source = await current.closingSource(current.album.photos[current.presented]);
    await animate(false, source);
    session = undefined;
    swipe = undefined;
    dialog.close();
    print.replaceChildren();
    thumbnails.replaceChildren();
    cache.clear();
    current.onClose();
  }

  toggle.addEventListener("click", toggleThumbnails);
  dialog.addEventListener("click", event => {
    if (!(event.target instanceof Element) || event.target.closest("button, .gallery-print, .gallery-thumbs")) return;
    void dismiss();
  });
  previous.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    void dismiss();
  });
  dialog.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Escape") return;
    event.stopPropagation();
    event.preventDefault();
    if (event.key === "Escape") void dismiss();
    else step(event.key === "ArrowLeft" ? -1 : 1);
  });
  print.addEventListener("pointerdown", event => {
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    print.setPointerCapture(event.pointerId);
  });
  print.addEventListener("pointerup", event => {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
    swipe = undefined;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.25) step(dx < 0 ? 1 : -1);
  });
  print.addEventListener("pointercancel", () => { swipe = undefined; });

  return {
    prepare,
    async show(album: GalleryAlbum, index: number, options: GalleryOptions) {
      const image = await imageFor(album.photos[index]);
      if (!options.isCurrent()) return;
      const current: GallerySession = {
        ...options, album, index, presented: -1, opening: Promise.resolve(), closing: false,
      };
      session = current;
      title.textContent = album.title;
      toggle.hidden = album.photos.length < 2;
      setThumbnails(false);
      paint(current, index, image);
      dialog.showModal();
      current.opening = animate(true, current.openingSource?.());
    },
  };
}
