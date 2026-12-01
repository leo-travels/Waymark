import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const pagesBase = "/Waymark/";

export default defineConfig(({ command, isPreview }) => {
  const base = command === "build" || isPreview ? pagesBase : "/";
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["favicon.svg", "apple-touch-icon.png"],
        manifest: {
          name: "Waymark",
          short_name: "Waymark",
          description: "A personal checklist of U.S. states, national parks, cities, and scenic drives.",
          theme_color: "#1e4a38",
          background_color: "#f6f1e7",
          display: "standalone",
          start_url: base,
          scope: base,
          lang: "en",
          icons: [
            { src: "pwa-192.png", sizes: "192x192", type: "image/png" },
            { src: "pwa-512.png", sizes: "512x512", type: "image/png" },
            {
              src: "pwa-512-maskable.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
        workbox: {
          // The byway lines are a lazy chunk. Precache it with the rest of the app.
          globPatterns: ["**/*.{js,css,html,svg,png,woff2,ico,json}"],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          navigateFallback: "index.html",
          navigateFallbackAllowlist: [/^\/Waymark\/?/],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      host: "0.0.0.0",
      port: 43123,
      strictPort: true,
    },
    preview: {
      host: "0.0.0.0",
      port: 43124,
      strictPort: true,
    },
  };
});
