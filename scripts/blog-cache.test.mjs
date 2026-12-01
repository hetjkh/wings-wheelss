import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { ObjectId } from "mongodb";
import ts from "typescript";

const root = path.resolve(import.meta.dirname, "..");
function loadTs(relative, mocks = {}) {
  const filename = path.join(root, relative);
  const nativeRequire = createRequire(filename);
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const context = { exports: {}, console: { error() {} }, require: id => mocks[id] ?? nativeRequire(id) };
  vm.runInNewContext(code, context, { filename });
  return context.exports;
}
const staticPosts = loadTs("app/components/blog-posts.ts");
const input = { ...staticPosts.blogPosts[0], slug: "test-journey" };

function harness(initial = []) {
  let documents = initial.map(post => ({ ...post, _id: post._id ?? new ObjectId() }));
  let request = new Map();
  const persistent = new Map();
  const calls = { find: 0, findOne: 0, indexes: 0, invalidations: 0 };
  let unavailable = false;
  let indexFailure = false;
  const cache = fn => (...args) => {
    if (!request.has(fn)) request.set(fn, new Map());
    const entries = request.get(fn);
    const key = JSON.stringify(args);
    if (!entries.has(key)) entries.set(key, fn(...args));
    return entries.get(key);
  };
  const matches = (post, query) => Object.entries(query).every(([key, value]) => {
    if (value && typeof value === "object" && "$ne" in value) return String(post[key]) !== String(value.$ne);
    return String(post[key]) === String(value);
  });
  const collection = {
    async createIndex() { calls.indexes++; if (indexFailure) throw new Error("Index setup failed"); },
    countDocuments() { assert.fail("Reads must not count documents for seeding"); },
    insertMany() { assert.fail("Reads must not seed default posts"); },
    find() {
      calls.find++;
      return { sort: () => ({ toArray: async () => documents.map(post => ({ ...post })) }) };
    },
    async findOne(query) { calls.findOne++; return documents.find(post => matches(post, query)) ?? null; },
    async insertOne(post) { const _id = new ObjectId(); documents.push({ ...post, _id }); return { insertedId: _id }; },
    async findOneAndUpdate(query, update) {
      const post = documents.find(post => matches(post, query));
      if (!post) return null;
      Object.assign(post, update.$set);
      return { ...post };
    },
    async deleteOne(query) {
      const before = documents.length;
      documents = documents.filter(post => !matches(post, query));
      return { deletedCount: before - documents.length };
    },
  };
  const nextCache = {
    unstable_cache(fn, keys, options) {
      assert.equal(options.revalidate, 300);
      return async (...args) => {
        const key = JSON.stringify([keys, args]);
        if (!persistent.has(key)) {
          const promise = fn(...args).catch(error => { persistent.delete(key); throw error; });
          persistent.set(key, { promise, tags: options.tags });
        }
        return persistent.get(key).promise;
      };
    },
    revalidateTag(tag, profile) {
      assert.equal(profile.expire, 0, "Edits must expire cached data immediately");
      calls.invalidations++;
      for (const [key, entry] of persistent) if (entry.tags.includes(tag)) persistent.delete(key);
    },
  };
  const react = { cache };
  const api = loadTs("lib/blogs.ts", {
    "react": react,
    "next/cache": nextCache,
    "./mongodb": { getDb: async () => {
      if (unavailable) throw new Error("Database unavailable");
      return { collection: () => collection };
    } },
    "../app/components/blog-posts": staticPosts,
  });
  return { api, calls, react, nextRequest: () => { request = new Map(); },
    setUnavailable: value => { unavailable = value; }, setIndexFailure: value => { indexFailure = value; } };
}

test("public reads reuse cached queries across requests without index or seed checks", async () => {
  const h = harness([input]);
  await Promise.all([h.api.getBlogBySlug(input.slug), h.api.getBlogBySlug(input.slug), h.api.listBlogs()]);
  h.nextRequest();
  assert.equal((await h.api.getBlogBySlug(input.slug)).title, input.title);
  assert.equal((await h.api.listBlogs()).length, 1);
  assert.equal(h.calls.findOne, 1);
  assert.equal(h.calls.find, 1);
  await h.api.listBlogsAdmin();
  assert.equal(h.calls.find, 2, "Admin reads must remain fresh");
  assert.equal(h.calls.indexes, 0);
});

test("creation expires both list and cached missing-slug results; invalid writes do not invalidate", async () => {
  const h = harness();
  assert.equal(await h.api.getBlogBySlug(input.slug), null);
  assert.equal((await h.api.listBlogs()).length, 0);
  const result = await h.api.createBlog(input);
  assert.equal(result.ok, true);
  assert.equal(h.calls.indexes, 2);
  assert.equal(h.calls.invalidations, 1);
  h.nextRequest();
  assert.equal((await h.api.getBlogBySlug(input.slug)).title, input.title);
  assert.equal((await h.api.listBlogs()).length, 1);
  assert.equal((await h.api.createBlog(input)).ok, false);
  assert.equal((await h.api.createBlog({})).ok, false);
  assert.equal(h.calls.invalidations, 1);
  assert.equal(h.calls.indexes, 2, "Index setup runs once per process");
});

test("renames and deletes invalidate old/new article URLs and lists without resurrecting deleted posts", async () => {
  const _id = new ObjectId();
  const h = harness([{ ...input, _id }]);
  await Promise.all([h.api.getBlogBySlug(input.slug), h.api.getBlogBySlug("renamed-journey"), h.api.listBlogs()]);
  assert.equal((await h.api.updateBlog(String(_id), { ...input, slug: "renamed-journey", title: "Updated journey" })).ok, true);
  h.nextRequest();
  assert.equal(await h.api.getBlogBySlug(input.slug), null);
  assert.equal((await h.api.getBlogBySlug("renamed-journey")).title, "Updated journey");
  assert.equal((await h.api.listBlogs())[0].slug, "renamed-journey");
  assert.equal((await h.api.deleteBlog(String(_id))).ok, true);
  h.nextRequest();
  assert.equal(await h.api.getBlogBySlug("renamed-journey"), null);
  assert.equal((await h.api.listBlogs()).length, 0);
  assert.equal((await h.api.listBlogsAdmin()).length, 0);
  assert.equal(h.calls.invalidations, 2);
  assert.equal((await h.api.deleteBlog(String(_id))).ok, false);
  assert.equal(h.calls.invalidations, 2);
});

test("failed database reads and failed index setup can recover on the next request", async () => {
  const h = harness([input]);
  h.setUnavailable(true);
  await assert.rejects(h.api.getBlogBySlug(input.slug), /unavailable/);
  h.setUnavailable(false);
  h.nextRequest();
  assert.equal((await h.api.getBlogBySlug(input.slug)).title, input.title);
  h.setIndexFailure(true);
  await assert.rejects(h.api.createBlog({ ...input, slug: "another-journey" }), /setup failed/);
  h.setIndexFailure(false);
  assert.equal((await h.api.createBlog({ ...input, slug: "another-journey" })).ok, true);
});

test("metadata and article share one lookup; missing posts 404 and outages use the static fallback", async () => {
  let reads = 0;
  let missing = false;
  let offline = false;
  const h = harness();
  const page = loadTs("app/blog/[slug]/page.tsx", {
    "react": h.react,
    "next/navigation": { notFound: () => { throw new Error("NOT_FOUND"); } },
    "../../components/blog-article": { BlogArticle: () => null },
    "../../components/blog-posts": staticPosts,
    "../../../lib/blogs": {
      getBlogBySlug: async () => { reads++; if (offline) throw new Error("offline"); return missing ? null : input; },
      listBlogs: async () => [input],
    },
  });
  const params = Promise.resolve({ slug: staticPosts.blogPosts[0].slug });
  const [metadata, article] = await Promise.all([page.generateMetadata({ params }), page.default({ params })]);
  assert.equal(reads, 1);
  assert.ok(metadata.title.startsWith(input.title));
  assert.equal(article.props.post.title, input.title);
  h.nextRequest();
  missing = true;
  await assert.rejects(page.generateMetadata({ params }), /NOT_FOUND/);
  await assert.rejects(page.default({ params }), /NOT_FOUND/);
  h.nextRequest();
  offline = true;
  assert.ok((await page.generateMetadata({ params })).title.startsWith(staticPosts.blogPosts[0].title));
});
