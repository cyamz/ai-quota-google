// 生成桌面快捷方式用的多尺寸图标：node scripts/make-icon.mjs → desktop/app.ico
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIco, renderIconPng } from '../desktop/icon-png.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ico = path.join(root, 'desktop', 'app.ico');
fs.writeFileSync(ico, buildIco());
// 顺带导出一张 256px PNG，README / 文档要用
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs', 'icon.png'), renderIconPng(256));
console.log(`written ${ico} (${fs.statSync(ico).size} bytes) and docs/icon.png`);
