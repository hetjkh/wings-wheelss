import type { Metadata } from "next";
import BlogPage from "../components/blog-page";
import { listBlogs } from "../../lib/blogs";
import { blogPosts } from "../components/blog-posts";
import { JsonLd } from "../components/json-ld";
import { breadcrumbJsonLd } from "../../lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Journal",
  description: "Stories, destination notes and planning advice from Wings & Wheels, for journeys across the Middle East, Africa and beyond.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Journal | Wings & Wheels Travel and Tourism",
    description: "Stories, destination notes and planning advice from Wings & Wheels, for journeys across the Middle East, Africa and beyond.",
    url: "/blog",
  },
};

export default async function Blog() {
  let posts = blogPosts;
  try {
    posts = await listBlogs();
  } catch (error) {
    console.error("Failed to load blogs from MongoDB, using static fallback", error);
  }
  return <>
    <JsonLd data={breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Journal", path: "/blog" },
    ])} />
    <BlogPage posts={posts} />
  </>;
}
