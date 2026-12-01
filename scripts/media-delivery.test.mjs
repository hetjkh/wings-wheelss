import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import ts from "typescript";
import sharp from "sharp";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getImageProps } from "next/image.js";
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
  const bounds = () => ({ width: 400, height: 300, top: 0, bottom: 300 });
  const image = { src: "/hero.webp", currentSrc: "/hero-640.webp", loading: "eager", fetchPriority: "high", getBoundingClientRect: bounds, decode: async () => { decoded++; } };
  const lazy = { src: "/next.webp", currentSrc: "/next-640.webp", loading: "lazy", getBoundingClientRect: bounds, decode: async () => { decoded++; } };
  const { warmRouteImages } = loadTs("app/components/preloader-warm.ts", {
    document: { querySelectorAll: () => [image, image, lazy], fonts: { ready: Promise.resolve() } },
    window: { innerHeight: 900 },
    requestAnimationFrame: callback => callback(),
  });
  let progress;
  await warmRouteImages((done, total) => { progress = [done, total]; });
  assert.equal(decoded, 2);
  assert.equal(lazy.loading, "eager");
  assert.deepEqual(progress, [2, 2]);
});

test("Services, Africa, Clientele and Corporate Services keep distinct mobile/desktop image sources", () => {
  for (const unoptimized of [true, false]) {
    const propsFor = props => getImageProps({ ...props, quality: 75, loader, unoptimized });
    const image = props => {
      const clean = { ...props };
      delete clean.reveal;
      delete clean.lockSizes;
      return React.createElement("img", propsFor(clean).props);
    };
    const simple = props => React.createElement("span", null, props.children);
    const globals = {
      ...React, getImageProps: propsFor, Image: image, TravelImage: image,
      WarmImg: props => React.createElement("img", props), Arrow: simple, TravelIcon: simple,
      ContactFormLink: simple, EnquiryButton: simple,
    };
    function component(relative, name, declarations) {
      const source = fs.readFileSync(path.join(root, relative), "utf8");
      const parsed = ts.createSourceFile(relative, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const statements = parsed.statements.filter(statement => {
        if (ts.isImportDeclaration(statement)) return false;
        if (!declarations) return true;
        if (ts.isFunctionDeclaration(statement)) return statement.name?.text === name;
        return ts.isVariableStatement(statement) && statement.declarationList.declarations.some(d => declarations.includes(d.name.getText(parsed)));
      });
      const code = ts.transpileModule(statements.map(s => s.getText(parsed)).join("\n") + `\nexports.TestPhoto = ${name};`, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
      }).outputText;
      const sandbox = { exports: {}, require: createRequire(path.join(root, relative)), ...globals };
      vm.runInNewContext(code, sandbox);
      return sandbox.exports.TestPhoto;
    }
    function check(Component, props, desktopSrc, mobileSrc) {
      const html = renderToStaticMarkup(React.createElement(Component, props));
      const picture = html.match(/<picture>([\s\S]*?)<\/picture>/)[1];
      const sources = [...picture.matchAll(/<source\b[^>]*>/g)].map(match => match[0]);
      const fallback = picture.match(/<img\b[^>]*>/)[0];
      const mobileSet = propsFor({ src: mobileSrc, alt: "", fill: true, sizes: "100vw" }).props;
      const desktopSet = propsFor({ src: desktopSrc, alt: "", fill: true, sizes: "100vw" }).props;
      assert.ok(sources.every(source => /srcSet="[^"]+"/i.test(source)), "Every source must have a usable URL");
      assert.ok(sources.some(source => source.includes(mobileSet.srcSet?.split(", ")[0] ?? mobileSet.src)), "Missing mobile crop");
      // A desktop fallback is required even when source sets are disabled.
      assert.ok(fallback.includes(`src="${desktopSet.src}"`), "Fallback must use the desktop image");
    }
    check(component("app/components/services-page.tsx", "PrinciplePhoto", ["principleAlt", "principleDesktop", "principleMobile"]), {},
      "/images/library/services-principle-v4-desktop.webp", "/images/library/services-principle-v4-mobile.webp");
    const desktop = propsFor({ src: "/images/africa-scene/savannah.webp", alt: "", fill: true, sizes: "100vw" }).props;
    const mobile = propsFor({ src: "/images/africa-mobile/header-savannah-mobile-v1.webp", alt: "", fill: true, sizes: "100vw" }).props;
    check(component("app/components/africa-landscape.tsx", "ScenePhoto", []), { desktop, mobile }, desktop.src, mobile.src);
    const africa = renderToStaticMarkup(React.createElement(component("app/components/africa-landscape.tsx", "AfricaLandscape")));
    const criticalLayers = [...africa.matchAll(/<img\b[^>]*data-hero-critical="true"[^>]*>/g)];
    assert.equal(criticalLayers.length, 2, "Background and elephants must be discoverable in the initial HTML");
    assert.ok(criticalLayers.every(([img]) => img.includes('loading="eager"') && img.includes('fetchPriority="high"')));
    assert.match(africa, /class="a-landscape-foreground"[^>]*><\/div>/, "Decorative foreground must wait for critical layers");
    check(component("app/components/home-clientele.tsx", "HomeClientele"), {},
      "/images/library/clientele-global-connections-v1.webp", "/images/library/clientele-global-connections-mobile-v1.webp");
    const corporatePhoto = "/images/library/corporate-executive-view.webp";
    const corporateMobile = "/images/library/services-principle-v4-mobile.webp";
    check(component("app/components/corporate-services.tsx", "CorporateServices"), {
      services: [{ icon: "plane", title: "Flights", photo: corporatePhoto, photoMobile: corporateMobile, alt: "", items: [], service: "Flights" }],
    }, corporatePhoto, corporateMobile);
  }
});
