import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const root = path.resolve(import.meta.dirname, "..");
function loadTs(relative, mocks = {}, globals = {}) {
  const filename = path.join(root, relative);
  const nativeRequire = createRequire(filename);
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const context = { exports: {}, URL, require: id => id.endsWith(".css") ? {} : mocks[id] ?? nativeRequire(id), ...globals };
  vm.runInNewContext(code, context, { filename });
  return context.exports;
}
const { documentNavigationUrl } = loadTs("app/components/document-navigation.ts");
const current = "https://wwtravels.net/about";

test("page switches and cross-page fragments perform full document navigation", () => {
  assert.equal(documentNavigationUrl("/travel-services", current, { button: 0 }), "https://wwtravels.net/travel-services");
  assert.equal(documentNavigationUrl("/contact#form", current, { button: 0 }), "https://wwtravels.net/contact#form");
  assert.equal(documentNavigationUrl("?view=all", current, { button: 0 }), "https://wwtravels.net/about?view=all");
});

test("section links, browser shortcuts, external links and admin routes remain untouched", () => {
  for (const href of ["#team", "/about", "https://external.example/", "mailto:hello@example.com", "/admin", "/admin/blogs", "/api/enquiries", "/logo"]) {
    assert.equal(documentNavigationUrl(href, current, { button: 0 }), null);
  }
  for (const click of [{ button: 1 }, { button: 0, ctrlKey: true }, { button: 0, metaKey: true }, { button: 0, shiftKey: true }, { button: 0, altKey: true }, { button: 0, defaultPrevented: true }]) {
    assert.equal(documentNavigationUrl("/africa", current, click), null);
  }
  assert.equal(documentNavigationUrl("/africa", current, { button: 0 }, "_blank"), null);
  assert.equal(documentNavigationUrl("/file.pdf", current, { button: 0 }, "", true), null);
});

async function preloaderHarness() {
  const effects = [], states = [], timers = [];
  const classes = new Set();
  let ready;
  let now = 100;
  const images = new Promise(resolve => { ready = resolve; });
  const window = new EventTarget();
  window.setTimeout = (run, ms) => { const timer = { run, at: now + ms, fired: false }; timers.push(timer); return timers.length; };
  window.clearTimeout = () => {};
  const { SitePreloader } = loadTs("app/components/site-preloader.tsx", {
    "react": {
      useEffect: fn => effects.push(fn),
      useRef: () => ({ current: { complete: true, decode: async () => {} } }),
      useState: initial => {
        const index = states.length;
        states.push(typeof initial === "function" ? initial() : initial);
        return [states[index], value => { states[index] = value; }];
      },
    },
    "next/navigation": { usePathname: () => "/travel-services" },
    "./preloader-warm": { warmRouteImages: () => images },
  }, {
    window, Event,
    performance: { now: () => now },
    matchMedia: () => ({ matches: false }),
    document: { documentElement: { classList: { add: (...names) => names.forEach(n => classes.add(n)), remove: (...names) => names.forEach(n => classes.delete(n)) } } },
  });
  SitePreloader();
  effects[0]();
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  return { states, classes, window, ready,
    advance(ms) { now = 100 + ms; for (const timer of timers) if (!timer.fired && timer.at <= now) { timer.fired = true; timer.run(); } } };
}

test("the loader waits for opening images after the flight animation finishes", async () => {
  const h = await preloaderHarness();
  h.advance(2600);
  assert.equal(h.states[2], false, "Do not begin the exit with images still pending");
  h.ready(); await Promise.resolve(); await Promise.resolve();
  assert.equal(h.states[2], true);
  h.advance(3800);
  assert.equal(h.states[0], true);
  assert.equal(h.window.__wwPreloaderDone, true);
});

test("ready images preserve the original flight duration and stalled requests release after the timeout", async () => {
  const fast = await preloaderHarness();
  fast.ready(); await Promise.resolve(); await Promise.resolve();
  fast.advance(1000);
  assert.equal(fast.states[2], false);
  fast.advance(2600);
  assert.equal(fast.states[2], true);
  const stalled = await preloaderHarness();
  stalled.advance(8100);
  assert.equal(stalled.states[2], true, "A stalled image must not trap the visitor");
  stalled.advance(9300);
  assert.equal(stalled.states[0], true);
});
