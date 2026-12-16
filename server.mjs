import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LocalStorageEngine } from './src/storage.mjs';
import { openLocalTarget } from './src/launcher.mjs';
import { CloudSyncService } from './src/sync-provider.mjs';

const IS_PKG = Boolean(process.pkg);
const RUNTIME_DIR = typeof __dirname !== 'undefined'
  ? __dirname
  : path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = fs.existsSync(path.join(RUNTIME_DIR, 'public'))
  ? RUNTIME_DIR
  : path.resolve(RUNTIME_DIR, '..');

const PORT = Number(process.env.PORT || 3456);
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(APP_ROOT, 'public');
const DATA_BASE_DIR = IS_PKG ? path.dirname(process.execPath) : APP_ROOT;
const DATA_FILE = path.join(DATA_BASE_DIR, 'data', 'dailyhub.json');

const storage = new LocalStorageEngine(DATA_FILE);
const syncService = new CloudSyncService(storage);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const resolved = path.resolve(PUBLIC_DIR, `.${safePath}`);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    const fallback = path.join(PUBLIC_DIR, 'index.html');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(fallback));
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache'
  });
  res.end(fs.readFileSync(resolved));
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${HOST}:${PORT}`);
  const { pathname } = urlObj;
  const method = req.method || 'GET';

  try {
    // 健康检查与环境信息
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        app: 'DailyHub',
        version: '0.0.3',
        platform: process.platform,
        dataFile: DATA_FILE
      });
    }

    // 读取完整本地数据
    if (pathname === '/api/data' && method === 'GET') {
      return sendJson(res, 200, storage.read());
    }

    // 保存完整本地数据
    if (pathname === '/api/data' && method === 'PUT') {
      const body = await readJsonBody(req);
      const saved = storage.write(body);
      return sendJson(res, 200, { ok: true, data: saved });
    }

    // 重置为厦门大学默认示例数据
    if (pathname === '/api/data/reset' && method === 'POST') {
      const seed = storage.resetToSeed();
      return sendJson(res, 200, { ok: true, data: seed });
    }

    // 一键打开本地文件 / PDF / 文件夹 / 网页链接
    if (pathname === '/api/open' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = openLocalTarget(body.target, body.type);
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    // 云端同步预留接口组
    if (pathname === '/api/sync/status' && method === 'GET') {
      return sendJson(res, 200, syncService.getStatus());
    }
    if (pathname === '/api/sync/config' && method === 'PUT') {
      const body = await readJsonBody(req);
      return sendJson(res, 200, { ok: true, status: syncService.updateConfig(body) });
    }
    if (pathname === '/api/sync/push' && method === 'POST') {
      const result = await syncService.push();
      return sendJson(res, result.ok ? 200 : 400, result);
    }
    if (pathname === '/api/sync/pull' && method === 'POST') {
      const result = await syncService.pull();
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    // 静态页面托管
    return serveStatic(pathname, res);
  } catch (err) {
    console.error('[DailyHub Server Error]', err);
    return sendJson(res, 500, { ok: false, message: err.message || '服务器内部错误' });
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  [错误] 端口 ${PORT} 已被占用，DailyHub 可能已在运行中。`);
    console.error(`  请直接打开浏览器访问: http://${HOST}:${PORT}`);
    console.error(`  或设置其他端口运行，例如: set PORT=3457 && node server.mjs\n`);
  } else {
    console.error('\n  [启动失败]', err.message, '\n');
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}`;
  console.log(`\n  DailyHub v0.0.3 已启动（本地优先 Web 预览模式）`);
  console.log(`  访问地址: ${url}`);
  console.log(`  数据文件: ${DATA_FILE}\n`);

  if (process.env.AUTO_OPEN === '1' || (IS_PKG && process.env.AUTO_OPEN !== '0')) {
    openLocalTarget(url, 'url');
  }
});
