import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import ts from "typescript";
import sharp from "sharp";
const root = path.resolve(import.meta.dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "app/components/responsive-images.json"), "utf8"));

function loadTs(relative, globals = {}) {
  const filename = path.join(root, relative);
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const sandbox = { exports: {}, require: createRequire(filename), ...globals };
  vm.runInNewContext(code, sandbox, { filename });
  return sandbox.exports;
}

const loader = loadTs("app/components/responsive-image-loader.ts").default;

test("responsive image URLs provide enough pixels, including high-DPI and native-size fallbacks", () => {
  assert.ok(Object.keys(manifest).length > 0);
  for (const [src, image] of Object.entries(manifest)) {
    for (const width of [96, 320, 480, 640, 960, 1200, 1920, 2560, 3840]) {
      const url = loader({ src, width, quality: 100 });
      if (url === src) continue;
      const variant = image.variants.find(([, candidate]) => candidate === url);
      assert.ok(variant, `Unknown variant for ${src}`);
      assert.ok(variant[0] >= width, `Undersized image for ${src} at ${width}px`);
    }
    assert.equal(loader({ src, width: image.width }), src);
    assert.equal(loader({ src, width: image.width * 2 }), src);
  }
  for (const src of ["/images/world-map.svg", "/uploads/new-photo.jpg", "https://wwtravels.net/uploads/photo.jpg"]) {
    assert.equal(loader({ src, width: 640 }), src);
  }
});

test("generated variants match the originals' content hashes and are smaller downloads", async () => {
  const recipe = "lossless-webp-lanczos3-v1:320,480,640,768,960,1200,1600,1920,2560";
  for (const [src, image] of Object.entries(manifest)) {
    const input = fs.readFileSync(path.join(root, "public", src));
    assert.equal(createHash("sha256").update(recipe).update(input).digest("hex").slice(0, 20), image.hash);
    let previousWidth = 0;
    for (const [width, url] of image.variants) {
      assert.ok(width > previousWidth && width < image.width);
      const file = path.join(root, "public", url);
      assert.ok(fs.statSync(file).size < input.length, `${url} must save bytes`);
      assert.equal((await sharp(file).metadata()).width, width);
      previousWidth = width;
    }
  }
});

test("lossless variants preserve resized pixel values without another lossy encode", async () => {
  for (const src of ["/images/journey/hero.webp", "/images/library/groups-gala.webp", "/logo-transparent.png"]) {
    const [width, url] = manifest[src].variants[0];
    const expected = await sharp(path.join(root, "public", src)).rotate()
      .resize({ width, withoutEnlargement: true, kernel: "lanczos3" })
      .ensureAlpha().raw().toBuffer();
    const actual = await sharp(path.join(root, "public", url)).ensureAlpha().raw().toBuffer();
    // WebP may normalize invisible RGB; compare visible channels and alpha exactly.
    assert.equal(actual.length, expected.length);
    for (let pixel = 0; pixel < expected.length; pixel += 4) {
      assert.equal(actual[pixel + 3], expected[pixel + 3]);
      if (expected[pixel + 3] !== 0) {
        for (let channel = 0; channel < 3; channel++) assert.equal(actual[pixel + channel], expected[pixel + channel]);
      }
    }
  }
});

test("video selection keeps existing desktop/mobile media and never fetches alternate formats", () => {
  const media = loadTs("app/components/video-sources.ts");
  for (const mobile of [true, false]) {
    const sources = media.resolveVideoSources("/hero-v4-continuous.mp4", mobile);
    const base = mobile ? "/hero-v4-continuous.mobile" : "/hero-v4-continuous";
    assert.equal(sources.mp4, `${base}.mp4`);
    assert.equal(sources.webm, `${base}.webm`);
    for (const url of Object.values(sources)) assert.ok(fs.existsSync(path.join(root, "public", url)));
  }
  assert.equal(media.warmVideoCache, undefined);
  for (const relative of ["app/components/motion-video.tsx", "app/components/services-journey.tsx", "app/components/video-sources.ts"]) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, relative), "utf8"), /\b(?:fetch|warmVideoCache)\s*\(/);
  }
});

test("intro decoding reuses mounted responsive images rather than requesting originals", async () => {
  let decoded = 0;
  const image = { loading: "eager", fetchPriority: "high", decode: async () => { decoded++; } };
  const lazy = { loading: "lazy", decode: async () => assert.fail("Offscreen image decoded") };
  const { warmRouteImages } = loadTs("app/components/preloader-warm.ts", {
    document: { querySelectorAll: () => [image, lazy] },
  });
  let progress;
  await warmRouteImages((done, total) => { progress = [done, total]; });
  assert.equal(decoded, 1);
  assert.deepEqual(progress, [1, 1]);
});
