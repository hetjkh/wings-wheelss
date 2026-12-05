import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { BlogArticle } from "../../components/blog-article";
import { blogPosts, getBlogPost } from "../../components/blog-posts";
import { JsonLd } from "../../components/json-ld";
import { getBlogBySlug, listBlogs } from "../../../lib/blogs";
import { blogPostingJsonLd, breadcrumbJsonLd, DEFAULT_OG_IMAGE } from "../../../lib/site";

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
  const url = `/blog/${post.slug}`;
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt,
      url,
      publishedTime: post.dateTime,
      modifiedTime: post.dateTime,
      section: post.category,
      images: [
        {
          url: post.image || DEFAULT_OG_IMAGE,
          alt: post.alt || post.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      images: [post.image || DEFAULT_OG_IMAGE],
    },
  };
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
  return <>
    <JsonLd data={blogPostingJsonLd(post)} />
    <JsonLd data={breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Journal", path: "/blog" },
      { name: post.title, path: `/blog/${post.slug}` },
    ])} />
    <BlogArticle post={post} posts={posts} />
  </>;
}
