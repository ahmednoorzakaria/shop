import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

function createPNG(size: number): Buffer {
  const { createCanvas } = require("canvas") as { createCanvas: (w: number, h: number) => { getContext: (t: string) => { fillStyle: string; fillRect: (x: number, y: number, w: number, h: number) => void; fillStyle: string; font: string; textAlign: string; textBaseline: string; fillText: (t: string, x: number, y: number) => void }; toBuffer: (t: string) => Buffer } };
  return Buffer.alloc(0);
}

// Simple valid minimal PNG (purple square) without canvas dependency
function minimalPNG(size: number): Buffer {
  // 1x1 purple pixel PNG base64 expanded - we'll write SVG instead and reference in manifest
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${size * 0.2}" fill="#7c3aed"/>
  <text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" fill="white" font-family="Arial,sans-serif" font-size="${size * 0.4}" font-weight="bold">F</text>
</svg>`;
  return Buffer.from(svg);
}

const iconsDir = join(process.cwd(), "public", "icons");
mkdirSync(iconsDir, { recursive: true });

// Write SVG icons (browsers support SVG in manifest on modern platforms)
writeFileSync(join(iconsDir, "icon-192.svg"), minimalPNG(192).toString());
writeFileSync(join(iconsDir, "icon-512.svg"), minimalPNG(512).toString());

// Create placeholder PNG references using SVG (update manifest to use SVG)
console.log("Icons created in public/icons/");
