import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const publicRoot = path.join(root, "public");
const outputRoot = path.join(publicRoot, "images", "responsive");
const manifestPath = path.join(root, "app", "components", "responsive-images.json");
const widths = [320, 480, 640, 768, 960, 1200, 1600, 1920, 2560];
// Changing the recipe changes filenames, preserving immutable CDN cache safety.
const recipe = `lossless-webp-lanczos3-v1:${widths.join(",")}`;
const previous = JSON.parse(await fs.readFile(manifestPath, "utf8").catch(() => "{}"));
const images = {};
let generated = 0;
let reused = 0;

async function walk(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (file === outputRoot || entry.name === "images-original") continue;
    if (entry.isDirectory()) files.push(...await walk(file));
    else if (entry.isFile() && /\.(?:webp|png|jpe?g|avif)$/i.test(entry.name)) files.push(file);
  }
  return files.sort();
}

await fs.mkdir(outputRoot, { recursive: true });
// Bound memory/CPU usage, including on smaller build hosts.
sharp.concurrency(1);
const files = await walk(publicRoot);
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < files.length) {
    const file = files[next++];
    const src = `/${path.relative(publicRoot, file).replaceAll(path.sep, "/")}`;
    const input = await fs.readFile(file);
    const hash = createHash("sha256").update(recipe).update(input).digest("hex").slice(0, 20);
    const cached = previous[src];
    if (cached?.hash === hash && (await Promise.all(cached.variants.map(([, url]) =>
      fs.access(path.join(publicRoot, url.slice(1))).then(() => true, () => false)
    ))).every(Boolean)) {
      images[src] = cached;
      reused++;
      continue;
    }
    const metadata = await sharp(input).metadata();
    // Animated assets keep their original behavior; SVGs are already resolution independent.
    if ((metadata.pages ?? 1) > 1) continue;
    const rotated = [5, 6, 7, 8].includes(metadata.orientation);
    const width = rotated ? metadata.height : metadata.width;
    const height = rotated ? metadata.width : metadata.height;
    const variants = [];
    for (const target of widths.filter(candidate => candidate < width)) {
      const buffer = await sharp(input).rotate()
        .resize({ width: target, withoutEnlargement: true, kernel: "lanczos3" })
        .webp({ lossless: true, effort: 4 })
        .toBuffer();
      // Lossless files can exceed a lossy original; never make downloads larger.
      if (buffer.length >= input.length) continue;
      const url = `/images/responsive/${hash}-${target}.webp`;
      await fs.writeFile(path.join(publicRoot, url.slice(1)), buffer);
      variants.push([target, url]);
      generated++;
    }
    images[src] = { hash, width, height, variants };
  }
}));

const sorted = Object.fromEntries(Object.entries(images).sort(([a], [b]) => a.localeCompare(b)));
const json = `${JSON.stringify(sorted, null, 2)}\n`;
if (json !== await fs.readFile(manifestPath, "utf8").catch(() => "")) {
  await fs.writeFile(manifestPath, json);
}
console.log(`Responsive images: ${Object.keys(images).length} originals, ${generated} new lossless variants, ${reused} cached originals. Source files unchanged.`);
