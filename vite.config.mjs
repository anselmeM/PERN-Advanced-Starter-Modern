import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(rootDir, "src");
const srcExtensions = ["", ".js", ".jsx", ".mjs", ".json", "/index.js", "/index.jsx"];

// Mirrors webpack's `resolve.modules: [src, node_modules]`: bare imports such as
// "components/Header/Header.js" or "assets/scss/material-kit-react.scss"
// resolve from src/ first, then fall back to node_modules.
function resolveFromSrc() {
  return {
    name: "resolve-from-src",
    enforce: "pre",
    resolveId(source) {
      if (
        !source ||
        source.startsWith(".") ||
        source.startsWith("/") ||
        source.startsWith("\0") ||
        source.startsWith("node:") ||
        source.startsWith("@") ||
        source.includes("?")
      ) {
        return null;
      }
      for (const ext of srcExtensions) {
        const candidate = path.join(srcDir, source + ext);
        // Import specifier resolved against src/, not user input.
        // eslint-disable-next-line security/detect-non-literal-fs-filename
        if (existsSync(candidate) && statSync(candidate).isFile()) {
          // Return a POSIX path so this id matches Vite's normalized module ids
          // for the same file imported relatively (otherwise the module loads twice).
          return candidate.split(path.sep).join("/");
        }
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [resolveFromSrc(), react()],
  server: {
    port: 3001,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: ["import", "global-builtin", "slash-div"],
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
