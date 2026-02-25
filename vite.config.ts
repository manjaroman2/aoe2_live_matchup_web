import { defineConfig } from "vite";
import { resolve, extname, join } from "node:path";
import { createReadStream, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const SPRITES_DIR = resolve(__dirname, "../genie-backend/sprites");

const SPRITE_MIME: Record<string, string> = {
  ".png":  "image/png",
  ".json": "application/json",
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
          res.setHeader("Content-Type", SPRITE_MIME[extname(filePath)] ?? "application/octet-stream");
          createReadStream(filePath).pipe(res as NodeJS.WritableStream);
        });
      },
    },
  ],
});
