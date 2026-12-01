import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { BlogArticle } from "../../components/blog-article";
import { blogPosts, getBlogPost } from "../../components/blog-posts";
import { getBlogBySlug, listBlogs } from "../../../lib/blogs";

export const dynamic = "force-dynamic";

const getArticle = cache(async (slug: string) => {
  try {
    // A successful null is a real deletion/missing post, not a database outage.
    return await getBlogBySlug(slug);
  } catch (error) {
    console.error("Failed to load blog from MongoDB, using static fallback", error);
    return getBlogPost(slug) ?? null;
  }
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getArticle(slug);
  if (!post) notFound();
  return { title: `${post.title} | Wings & Wheels`, description: post.excerpt };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [post, posts] = await Promise.all([
    getArticle(slug),
    listBlogs().catch(error => {
      console.error("Failed to load related blogs from MongoDB, using static fallback", error);
      return blogPosts;
    }),
  ]);

  if (!post) notFound();
  return <BlogArticle post={post} posts={posts} />;
}
