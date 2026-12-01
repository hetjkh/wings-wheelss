import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const root = path.resolve(import.meta.dirname, "..");
const source = fs.readFileSync(path.join(root, "app/components/preloader-lifecycle.ts"), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;

function documentLoad({ storage = new Map(), pathname = "/", reduced = false, storageBlocked = false, elapsed = 0 } = {}) {
  const classes = new Set();
  const timers = [];
  const window = new EventTarget();
  const context = {
    exports: {}, window, Event,
    location: { pathname },
    document: { documentElement: { classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
    } } },
    sessionStorage: {
      getItem: key => { if (storageBlocked) throw new Error("Storage blocked"); return storage.get(key) ?? null; },
      setItem: (key, value) => { if (storageBlocked) throw new Error("Storage blocked"); storage.set(key, value); },
    },
    matchMedia: () => ({ matches: reduced }),
    performance: { now: () => elapsed },
    setTimeout: (run, time) => { timers.push({ run, time }); },
  };
  vm.createContext(context);
  vm.runInContext(code, context);
  vm.runInContext(context.exports.preloaderBootCode, context);
  return { ...context.exports, classes, timers, window, storage,
    advance: time => timers.filter(timer => timer.time <= time).sort((a, b) => a.time - b.time).forEach(timer => timer.run()) };
}

test("the first intro ends after one second without React or image load events", () => {
  const intro = documentLoad();
  assert.ok(intro.classes.has("wl-preloading"));
  assert.equal(intro.getPreloaderSnapshot(), false);
  intro.advance(799);
  assert.ok(!intro.classes.has("wl-intro-leaving"));
  intro.advance(800);
  assert.ok(intro.classes.has("wl-intro-leaving"));
  intro.advance(1000);
  assert.ok(intro.classes.has("wl-intro-complete"));
  assert.ok(!intro.classes.has("wl-preloading"));
  assert.equal(intro.getPreloaderSnapshot(), true);
});

test("refresh and full document navigation skip the intro within the same session", () => {
  const first = documentLoad();
  for (const pathname of ["/", "/groups-mice", "/africa"]) {
    const repeat = documentLoad({ storage: first.storage, pathname });
    assert.equal(repeat.timers.length, 0);
    assert.equal(repeat.getPreloaderSnapshot(), true);
    assert.ok(repeat.classes.has("wl-intro-complete"));
    assert.ok(!repeat.classes.has("wl-preloading"));
    assert.equal(repeat.getPreloaderServerSnapshot(), false, "Hydration starts with the same snapshot as SSR");
  }
});

test("a late-parsed document uses only the remaining navigation budget", () => {
  const delayed = documentLoad({ elapsed: 600 });
  assert.equal(Math.max(...delayed.timers.map(timer => timer.time)), 400);
  delayed.advance(400);
  assert.equal(delayed.getPreloaderSnapshot(), true);
  const late = documentLoad({ elapsed: 1500 });
  assert.equal(late.timers.length, 0);
  assert.equal(late.getPreloaderSnapshot(), true);
  assert.ok(!late.classes.has("wl-preloading"));
});

test("reduced-motion and admin visits never lock scrolling; admin visits do not consume the intro", () => {
  const reduced = documentLoad({ reduced: true });
  assert.equal(reduced.timers.length, 0);
  assert.equal(reduced.getPreloaderSnapshot(), true);
  const admin = documentLoad({ pathname: "/admin/blogs" });
  assert.equal(admin.timers.length, 0);
  assert.equal(admin.storage.size, 0);
  assert.ok(documentLoad({ storage: admin.storage }).classes.has("wl-preloading"));
});

test("blocked session storage still releases the page and notifies subscribers", () => {
  const intro = documentLoad({ storageBlocked: true });
  let notifications = 0;
  const unsubscribe = intro.subscribePreloader(() => { notifications++; });
  intro.advance(1000);
  assert.equal(notifications, 1);
  assert.equal(intro.getPreloaderSnapshot(), true);
  unsubscribe();
  intro.window.dispatchEvent(new Event(intro.PRELOADER_DONE_EVENT));
  assert.equal(notifications, 1);
});
