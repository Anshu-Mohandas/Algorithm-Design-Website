/** Text drawn to a canvas and reused as a texture. No font is fetched at runtime. */
import { useEffect, useState } from 'react';
import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three';

const FAMILY = '"Atkinson Hyperlegible Next Variable", system-ui, sans-serif';
const SCALE = 72; // canvas pixels per world unit of text height, before fontSize
const cache = new Map<string, Label>();

export interface Label {
  texture: CanvasTexture;
  width: number;
  height: number;
}

export interface LabelStyle {
  size: number;
  color: string;
  weight?: number;
  /** Draws a rounded pill behind the text. */
  background?: string;
}

export function makeLabel(text: string, style: LabelStyle, epoch: number): Label {
  const key = JSON.stringify([text, style, epoch]);
  const hit = cache.get(key);
  if (hit) return hit;
  const px = 64;
  const padX = style.background ? 26 : 6;
  const padY = style.background ? 12 : 6;
  const font = `${style.weight ?? 700} ${px}px ${FAMILY}`;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + padX * 2;
  canvas.height = px + padY * 2;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (style.background) {
    ctx.fillStyle = style.background;
    ctx.beginPath();
    ctx.roundRect(0, 0, canvas.width, canvas.height, canvas.height / 2);
    ctx.fill();
  }
  ctx.fillStyle = style.color;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + px * 0.05);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = 4;
  const unit = (style.size / SCALE) * (SCALE / px);
  const label = { texture, width: canvas.width * unit, height: canvas.height * unit };
  if (cache.size > 600) {
    for (const old of cache.values()) old.texture.dispose();
    cache.clear();
  }
  cache.set(key, label);
  return label;
}

/** Changes once, when the web font is ready, so labels are redrawn with it. */
export function useFontEpoch(): number {
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    let live = true;
    document.fonts.load(`700 64px ${FAMILY}`).then(() => live && setEpoch(1), () => {});
    return () => {
      live = false;
    };
  }, []);
  return epoch;
}
