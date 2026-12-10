import sharp from "sharp";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const iconsDir = join(root, "public", "icons");
mkdirSync(iconsDir, { recursive: true });

const svg = readFileSync(join(iconsDir, "icon.svg"));

// Maskable icons need an opaque full-bleed background and safe-zone padding.
const maskableSvg = Buffer.from(
  `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
    <rect width="512" height="512" fill="#0B0F14"/>
    <g transform="translate(256 256) scale(0.72) translate(-256 -256)">
      <path d="M168 128H368V192H240V252H336V312H240V416H168V128Z" fill="#EDF1F7"/>
      <path d="M384 262C388.4 290.2 405.8 307.6 434 312C405.8 316.4 388.4 333.8 384 362C379.6 333.8 362.2 316.4 334 312C362.2 307.6 379.6 290.2 384 262Z" fill="#7C96FF"/>
    </g>
  </svg>`,
);

const outputs = [
  { source: svg, file: "icon-192.png", size: 192 },
  { source: svg, file: "icon-512.png", size: 512 },
  { source: svg, file: "apple-touch-icon.png", size: 180 },
  { source: svg, file: "favicon-32.png", size: 32 },
  { source: maskableSvg, file: "maskable-512.png", size: 512 },
];

for (const output of outputs) {
  await sharp(output.source).resize(output.size, output.size).png().toFile(join(iconsDir, output.file));
  console.log(`generated ${output.file}`);
}
