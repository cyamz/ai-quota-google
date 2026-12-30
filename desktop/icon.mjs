// 托盘 / 窗口图标：像素画在 icon-png.mjs 里（纯 Node），这里只是包成 Electron 的 nativeImage。
import { nativeImage } from 'electron';
import { renderIconPng } from './icon-png.mjs';

export { renderIconPng };

/** 1x=16px、2x=32px 两种表示的托盘图标 */
export function makeTrayIcon() {
  const img = nativeImage.createFromBuffer(renderIconPng(16), { scaleFactor: 1 });
  img.addRepresentation({ scaleFactor: 2, buffer: renderIconPng(32) });
  return img;
}

export function makeAppIcon() {
  return nativeImage.createFromBuffer(renderIconPng(256));
}
