import type { MetadataRoute } from "next";
import { destinationGuides } from "./components/destination-guides";
import { blogPosts } from "./components/blog-posts";
import { listBlogs } from "../lib/blogs";
import { SITE_URL } from "../lib/site";

const staticRoutes = [
  "/",
  "/about",
  "/travel-services",
  "/destinations",
  "/africa",
  "/corporate-travel",
  "/corporate-partnerships",
  "/groups-mice",
  "/franchise",
  "/contact",
  "/blog",
  "/privacy",
  "/terms",
] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = staticRoutes.map(path => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    lastModified: now,
    changeFrequency: path === "/" || path === "/blog" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/contact" || path === "/corporate-travel" ? 0.9 : 0.7,
  }));

  const destinationEntries: MetadataRoute.Sitemap = destinationGuides.map(guide => ({
    url: `${SITE_URL}/destinations/${guide.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  let posts = blogPosts;
  try {
    const live = await listBlogs();
    if (live.length) posts = live;
  } catch {
    // Fall back to static posts when Mongo is unavailable at build time.
  }

  const blogEntries: MetadataRoute.Sitemap = posts.map(post => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: post.dateTime ? new Date(post.dateTime) : now,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticEntries, ...destinationEntries, ...blogEntries];
}
