// Engineered by uncoalesced
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const PUBLIC_ASSET_BUCKETS = new Set(['logo', 'fonts']);

const MIME_TYPES: Record<string, string> = {
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const SENSITIVE_BASENAME = /^(?:\.env(?:\.|$)|\.dev\.vars(?:\.|$)|wrangler\.toml$|\.(?:git|wrangler)$|gemini\.md$|agents\.md$|claude\.md$)/i;

function isBlockedPath(url: string): boolean {
  const clean = url.split('?')[0].split('#')[0];
  let decoded = clean;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    return true;
  }
  const segs = decoded.replace(/\\/g, '/').split('/').filter(Boolean);
  if (segs.includes('..') || segs.includes('.')) return true;
  return segs.some((seg) => SENSITIVE_BASENAME.test(seg) || (seg.startsWith('.') && seg !== '.well-known'));
}

function copyBucketFiles(srcDir: string, dstDir: string): void {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyBucketFiles(srcPath, dstPath);
    } else if (!entry.name.toLowerCase().endsWith('.md') && !entry.name.toLowerCase().endsWith('.py')) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function createAssetsMiddleware(assetsRoot: string) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url ?? '/';
    if (isBlockedPath(rawUrl)) {
      res.statusCode = 404;
      res.setHeader('Cache-Control', 'no-store');
      res.end('Not found');
      return;
    }

    if (!rawUrl.startsWith('/assets/')) {
      next();
      return;
    }

    const pathname = rawUrl.split('?')[0];
    let decoded: string;
    try {
      decoded = decodeURIComponent(pathname.slice('/assets/'.length));
    } catch {
      res.statusCode = 400;
      res.end('Bad Request');
      return;
    }

    const segments = decoded.split('/').filter(Boolean);
    if (segments.length < 2 || !PUBLIC_ASSET_BUCKETS.has(segments[0])) {
      next();
      return;
    }

    const resolved = path.resolve(assetsRoot, ...segments);
    const normalizedRoot = assetsRoot.endsWith(path.sep) ? assetsRoot : `${assetsRoot}${path.sep}`;
    if (!resolved.startsWith(normalizedRoot) || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      next();
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
    fs.createReadStream(resolved).pipe(res);
  };
}

function designAssetsPlugin(): Plugin {
  let rootDir = process.cwd();
  let outDir = 'dist';
  let shouldCopyBundle = false;

  return {
    name: 'scamsniff-design-assets',
    configResolved(config: ResolvedConfig) {
      rootDir = config.root;
      outDir = config.build.outDir;
      shouldCopyBundle = config.command === 'build' && !process.env.VITEST;
    },
    configureServer(server) {
      server.middlewares.use(createAssetsMiddleware(path.resolve(rootDir, 'assets')));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createAssetsMiddleware(path.resolve(rootDir, 'assets')));
    },
    closeBundle() {
      if (!shouldCopyBundle) return;
      const assetsRoot = path.resolve(rootDir, 'assets');
      const distAssetsRoot = path.resolve(rootDir, outDir, 'assets');
      for (const bucket of PUBLIC_ASSET_BUCKETS) {
        copyBucketFiles(path.join(assetsRoot, bucket), path.join(distAssetsRoot, bucket));
      }
      const tokensSrc = path.join(assetsRoot, 'tokens.json');
      if (fs.existsSync(tokensSrc)) {
        fs.mkdirSync(distAssetsRoot, { recursive: true });
        fs.copyFileSync(tokensSrc, path.join(distAssetsRoot, 'tokens.json'));
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), designAssetsPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
