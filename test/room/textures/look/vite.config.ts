// npx vite --config test/room/textures/look/vite.config.ts
export default {
  root: import.meta.dirname,
  publicDir: "../../../../public",
  envDir: false,
  build: { outDir: "dist" },
  server: { host: "127.0.0.1", port: 5961, strictPort: true },
};
