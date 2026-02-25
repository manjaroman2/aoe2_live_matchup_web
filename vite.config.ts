import { defineConfig } from "vite";
import { resolve, extname, join } from "node:path";
import { createReadStream, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const SPRITES_DIR = resolve(__dirname, "../genie-backend/sprites");

const TECHTREE_DIR = resolve(__dirname, "aoe2techtree");

const MIME: Record<string, string> = {
  ".html": "text/html",
  ".css":  "text/css",
  ".js":   "application/javascript",
  ".json": "application/json",
  ".png":  "image/png",
  ".svg":  "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf":  "font/ttf",
};

export default defineConfig({
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      input: {
        main:    resolve(__dirname, "index.html"),
        testing: resolve(__dirname, "testing.html"),
      },
    },
  },
  plugins: [
    {
      name: "sprites-dev-server",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === "/sprites/list.json") {
            const files = readdirSync(SPRITES_DIR)
              .filter(f => f.endsWith("_x1.json") && !f.includes("_shadow"))
              .map(f => f.replace(/_x1\.json$/, ""));
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(files));
            return;
          }
          if (!req.url?.startsWith("/sprites/")) return next();
          const filePath = join(SPRITES_DIR, req.url.slice("/sprites/".length).split("?")[0]);
          if (!existsSync(filePath)) return next();
          res.setHeader("Content-Type", MIME[extname(filePath)] ?? "application/octet-stream");
          createReadStream(filePath).pipe(res as NodeJS.WritableStream);
        });

        // Serve aoe2techtree submodule for the embedded tech tree iframe
        server.middlewares.use((req, res, next) => {
          if (!req.url?.startsWith("/aoe2techtree/")) return next();
          const filePath = join(TECHTREE_DIR, req.url.slice("/aoe2techtree/".length).split("?")[0].split("#")[0]);
          if (!existsSync(filePath)) return next();
          res.setHeader("Content-Type", MIME[extname(filePath)] ?? "application/octet-stream");
          createReadStream(filePath).pipe(res as NodeJS.WritableStream);
        });
      },
    },
  ],
});
