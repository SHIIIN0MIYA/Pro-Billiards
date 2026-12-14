import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

/** Serves `site-assets/video/*` at `/video/*` in dev/preview without polluting `public/` (Android APK). */
function serveSiteVideoPlugin(): Plugin {
  const videoDir = fileURLToPath(new URL('./site-assets/video', import.meta.url));
  const attach = (middlewares: { use: Function }) => {
    middlewares.use('/video', (req: any, res: any, next: any) => {
      const cleanName = path.basename(decodeURIComponent((req.url || '/').split('?')[0]));
      const filePath = path.join(videoDir, cleanName);
      if (!cleanName || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return next();
      const stat = fs.statSync(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const mime = ext === '.mp4' ? 'video/mp4' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'application/octet-stream';
      const range = req.headers?.range as string | undefined;
      if (range) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (m) {
          const start = m[1] ? parseInt(m[1], 10) : 0;
          const end = m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1;
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Content-Type': mime,
          });
          fs.createReadStream(filePath, { start, end }).pipe(res);
          return;
        }
      }
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Accept-Ranges': 'bytes',
        'Content-Type': mime,
      });
      fs.createReadStream(filePath).pipe(res);
    });
  };
  return {
    name: 'serve-site-video',
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [serveSiteVideoPlugin()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 4096,
    sourcemap: false,
    target: 'es2020',
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        play: fileURLToPath(new URL('./play.html', import.meta.url)),
      },
    },
  },
});
