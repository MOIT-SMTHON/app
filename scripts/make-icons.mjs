// 앱 아이콘 생성 (웹 PWA 아이콘과 같은 모양: 보라 바탕 + 흰 동심원). 실행: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };

const BG = [0x5b, 0x4c, 0xdb, 255], WHITE = [255, 255, 255, 255], CLEAR = [0, 0, 0, 0];
/** scale: 동심원 크기 (1 = 웹 아이콘과 같음, 적응형 아이콘은 안전 영역 때문에 작게) */
function png(size, { bg, fg, scale = 1 }) {
  const row = size * 4 + 1, raw = Buffer.alloc(row * size), c = size / 2;
  for (let y = 0; y < size; y++) {
    raw[y * row] = 0;
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / size / scale;
      const ring = Math.abs(d - 0.31) < 0.022 || Math.abs(d - 0.19) < 0.022 || d < 0.08;
      raw.set(ring ? fg : bg, y * row + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const out = new URL('../assets/', import.meta.url);
writeFileSync(new URL('icon.png', out), png(1024, { bg: BG, fg: WHITE }));
writeFileSync(new URL('android-icon-background.png', out), png(1024, { bg: BG, fg: BG }));
writeFileSync(new URL('android-icon-foreground.png', out), png(1024, { bg: CLEAR, fg: WHITE, scale: 0.62 }));
writeFileSync(new URL('android-icon-monochrome.png', out), png(1024, { bg: CLEAR, fg: WHITE, scale: 0.62 }));
writeFileSync(new URL('splash-icon.png', out), png(512, { bg: CLEAR, fg: BG, scale: 0.9 }));
// 알림 작은 아이콘: 흰색 + 투명 (안드로이드가 색을 입힘)
writeFileSync(new URL('notification-icon.png', out), png(96, { bg: CLEAR, fg: WHITE, scale: 1.25 }));
console.log('icons written');
