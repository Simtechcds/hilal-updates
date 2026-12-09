/**
 * Copies official iHilal icons into /public and builds an OG share image
 * from the local Masjid Al Hilal app logo.
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const brandDir = path.join(root, "tmp-brand");
const publicDir = path.join(root, "public");
const bgSrc = path.join(root, "src", "assets", "nu");
const bgDest = path.join(publicDir, "bg");

const copyPairs = [
  ["ihilal_durban_favicon.ico", "favicon.ico"],
  ["ihilal_durban_favicon-16x16.png", "favicon-16x16.png"],
  ["ihilal_durban_favicon-32x32.png", "favicon-32x32.png"],
  ["ihilal_durban_apple-touch-icon.png", "apple-touch-icon.png"],
  ["ihilal_durban_icon-512.png", "icon-512.png"],
];

for (const [from, to] of copyPairs) {
  const src = path.join(brandDir, from);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing brand source: ${from}. Run tmp-download-icons.mjs first.`);
  }
  fs.copyFileSync(src, path.join(publicDir, to));
  console.log("copied", to);
}

const logoPath = path.join(root, "src", "assets", "hilal_app_logo_lg.webp");
const ogPath = path.join(publicDir, "og-image.png");
await sharp(logoPath)
  .resize(1200, 630, {
    fit: "contain",
    background: { r: 255, g: 255, b: 255, alpha: 1 },
  })
  .png({ compressionLevel: 9 })
  .toFile(ogPath);
console.log("wrote og-image.png");

fs.mkdirSync(bgDest, { recursive: true });
for (const name of fs.readdirSync(bgSrc).filter((f) => f.endsWith(".webp"))) {
  fs.copyFileSync(path.join(bgSrc, name), path.join(bgDest, name));
  console.log("bg", name);
}

console.log("brand assets ready");
