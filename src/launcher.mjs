import fs from 'node:fs';
import { spawn } from 'node:child_process';

function isWebUrl(target) {
  return /^https?:\/\//i.test(target);
}

/**
 * 跨平台打开工作入口（网页链接、本地 PDF/文件、本地文件夹）
 * Windows: 使用 explorer.exe / cmd start 调用默认浏览器或本地 PDF 阅读器
 * macOS:   open
 * Linux:   xdg-open
 */
export function openLocalTarget(target, type = 'auto') {
  const cleaned = String(target || '').trim();
  if (!cleaned) {
    return { ok: false, message: '入口路径或链接为空。' };
  }

  const web = isWebUrl(cleaned) || type === 'url';

  if (!web && !fs.existsSync(cleaned)) {
    return {
      ok: false,
      code: 'PATH_NOT_FOUND',
      message: `本地路径不存在：${cleaned}。请确认该文件或文件夹已创建，或在编辑中修改为你电脑上的实际路径。`
    };
  }

  const platform = process.platform;
  try {
    let child;
    if (platform === 'win32') {
      if (!web && type === 'folder') {
        child = spawn('explorer.exe', [cleaned], {
          detached: true,
          stdio: 'ignore',
          windowsHide: true
        });
      } else {
        // cmd /c start "" "<target>" 会调用 Windows 默认应用（如 PDF 阅读器、浏览器、资源管理器）
        child = spawn('cmd.exe', ['/c', 'start', '', cleaned], {
          detached: true,
          stdio: 'ignore',
          windowsHide: true
        });
      }
    } else if (platform === 'darwin') {
      child = spawn('open', [cleaned], { detached: true, stdio: 'ignore' });
    } else {
      child = spawn('xdg-open', [cleaned], { detached: true, stdio: 'ignore' });
    }

    child.unref();
    return {
      ok: true,
      platform,
      target: cleaned,
      message: web ? '已在默认浏览器中打开链接。' : '已调用系统默认应用打开本地入口。'
    };
  } catch (err) {
    return {
      ok: false,
      message: `无法打开目标：${err.message}`
    };
  }
}
