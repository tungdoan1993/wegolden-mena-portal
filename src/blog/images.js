import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';

const ALLOWED = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp']);

function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    if (marker === 0xd8 || marker === 0xd9) {
      i += 2;
      continue;
    }
    const len = buf.readUInt16BE(i + 2);
    if (len < 2) return null;
    const isStart = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isStart && i + 8 < buf.length) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  return null;
}

function webpSize(buf) {
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const format = buf.toString('ascii', 12, 16);
  if (format === 'VP8X' && buf.length >= 30) {
    return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  }
  if (format === 'VP8 ' && buf.length >= 30 && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (format === 'VP8L' && buf.length >= 25 && buf[20] === 0x2f) {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

/** Pixel size for PNG, GIF, JPEG, and WEBP, or null when the file has no readable header. */
export function imageSize(buf) {
  if (buf.length >= 24 && buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 10 && buf.toString('ascii', 0, 3) === 'GIF') {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  return jpegSize(buf) || webpSize(buf);
}

/**
 * Resolve a Markdown image src against an article's images/ directory.
 * External http(s) URLs are returned as-is. Anything else must be images/<path>.
 */
export function resolveImage(src, imagesDir) {
  const trimmed = String(src).trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    if (/^https?:\/\//i.test(trimmed)) return { external: true, src: trimmed, width: null, height: null, file: null };
    const error = new Error('unsupported image URL');
    error.src = trimmed;
    throw error;
  }
  const rel = trimmed.replace(/^\.\//, '');
  if (rel.startsWith('/') || !rel.startsWith('images/')) {
    const error = new Error(rel.startsWith('/') ? 'absolute image paths are not allowed' : 'local images must be under images/');
    error.src = trimmed;
    throw error;
  }
  const parts = rel.slice('images/'.length).split('/');
  if (parts.some((part) => part === '' || part === '.' || part === '..')) {
    const error = new Error('local image path is not allowed');
    error.src = trimmed;
    throw error;
  }
  const abs = resolve(imagesDir, ...parts);
  const root = resolve(imagesDir);
  if (abs !== root && !abs.startsWith(root + sep)) {
    const error = new Error('local image path is not allowed');
    error.src = trimmed;
    throw error;
  }
  if (!existsSync(abs)) {
    const error = new Error('local image not found');
    error.src = trimmed;
    throw error;
  }
  const ext = extname(abs).toLowerCase();
  if (!ALLOWED.has(ext)) {
    const error = new Error(`unsupported image type ${ext} (use png, jpg, gif, or webp)`);
    error.src = trimmed;
    throw error;
  }
  const size = imageSize(readFileSync(abs));
  return {
    external: false,
    src: trimmed,
    file: parts.map((part) => encodeURIComponent(part)).join('/'),
    width: size?.width || null,
    height: size?.height || null,
  };
}
