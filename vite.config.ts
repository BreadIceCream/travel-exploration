import { createReadStream } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import config from "./config/albums.json" with { type: "json" };

const mimeTypes = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
]);

function localAlbumPhotos(): Plugin {
  const photoRoot = resolve(fileURLToPath(new URL(".", import.meta.url)), config.photoRoot);
  const albums = config.albums.map(({ photos, ...album }, albumIndex) => ({
    ...album,
    photos: photos.map(({ file: _file, ...photo }, photoIndex) => ({
      ...photo,
      url: `/trip-photo/${albumIndex}/${photoIndex}`,
    })),
  }));
  const photoRoutes = new Map(config.albums.flatMap(({ photos }, albumIndex) =>
    photos.map(({ file }, photoIndex) => [albums[albumIndex].photos[photoIndex].url, file] as const),
  ));

  async function sendPhoto(file: string, req: IncomingMessage, res: ServerResponse) {
    try {
      const root = await realpath(photoRoot);
      const path = await realpath(resolve(root, file));
      const fromRoot = relative(root, path);
      const type = mimeTypes.get(extname(path).toLowerCase());
      if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`) || !type) {
        res.writeHead(404).end();
        return;
      }
      const info = await stat(path);
      if (!info.isFile()) {
        res.writeHead(404).end();
        return;
      }
      const etag = `W/"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;
      res.setHeader("ETag", etag);
      res.setHeader("Cache-Control", "private, no-cache");
      if (req.headers["if-none-match"] === etag) {
        res.writeHead(304).end();
        return;
      }
      res.setHeader("Content-Type", type);
      res.setHeader("Content-Length", info.size);
      if (req.method === "HEAD") res.end();
      else await pipeline(createReadStream(path), res);
    } catch {
      if (!res.headersSent && !res.destroyed) res.writeHead(404).end();
    }
  }

  function serve(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const path = req.url?.split("?", 1)[0];
    if (path !== "/trip-albums.json" && !path?.startsWith("/trip-photo/")) return next();
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    if (path === "/trip-albums.json") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(req.method === "HEAD" ? undefined : JSON.stringify(albums));
      return;
    }
    const file = photoRoutes.get(path);
    if (file) void sendPhoto(file, req, res);
    else res.writeHead(404).end();
  }

  return {
    name: "local-album-photos",
    configureServer: ({ middlewares }) => { middlewares.use(serve); },
    configurePreviewServer: ({ middlewares }) => { middlewares.use(serve); },
  };
}

export default defineConfig({
  plugins: [localAlbumPhotos()],
  server: {
    host: "127.0.0.1",
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.npmrc", "**/albums.json", "**/photos/**"] },
  },
  preview: { host: "127.0.0.1" },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "three-core", test: /three\.core\.js$/ },
            { name: "three-renderer", test: /three\.module\.js$/ },
            { name: "area-light-tables", test: /RectAreaLightTexturesLib\.js$/ },
          ],
        },
      },
    },
  },
});
