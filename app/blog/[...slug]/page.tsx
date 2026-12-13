import 'css/prism.css'
import 'katex/dist/katex.css'

import PageTitle from '@/components/PageTitle'
import { components } from '@/components/MDXComponents'
import { MDXLayoutRenderer } from 'pliny/mdx-components'
import { sortPosts, coreContent, allCoreContent } from 'pliny/utils/contentlayer'
import { allBlogs, allAuthors } from 'contentlayer/generated'
import type { Authors, Blog } from 'contentlayer/generated'
import PostSimple from '@/layouts/PostSimple'
import PostLayout from '@/layouts/PostLayout'
import PostBanner from '@/layouts/PostBanner'
import { Metadata } from 'next'
import fs from 'fs'
import path from 'path'
import imageSize from 'image-size'
import siteMetadata from '@/data/siteMetadata'
import { notFound } from 'next/navigation'

const defaultLayout = 'PostLayout'
const layouts = {
  PostSimple,
  PostLayout,
  PostBanner,
}

function toAbsoluteUrl(img: string, baseUrl: string): string {
  if (/^https?:\/\//i.test(img)) {
    return img
  }
  const normalizedPath = img.startsWith('/') ? img : `/${img}`
  return `${baseUrl}${normalizedPath}`
}

function extractFirstImageFromBody(rawBody: string): string | undefined {
  const mdImageMatch = rawBody.match(/!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/)
  if (mdImageMatch?.[1]) {
    return mdImageMatch[1]
  }
  const htmlImageMatch = rawBody.match(/<img[^>]+src=["']([^"']+)["']/i)
  return htmlImageMatch?.[1]
}

function getLocalImageDimensions(img: string): { width: number; height: number } | undefined {
  if (/^https?:\/\//i.test(img)) {
    return undefined
  }
  try {
    const cleanPath = img.split('?')[0].split('#')[0]
    const relativePath = cleanPath.startsWith('/') ? cleanPath.slice(1) : cleanPath
    const fullPath = path.join(process.cwd(), 'public', relativePath)
    if (!fs.existsSync(fullPath)) {
      return undefined
    }
    const { width, height } = imageSize(fullPath)
    if (width && height) {
      return { width, height }
    }
  } catch {
    // Ignore unreadable image dimensions
  }
  return undefined
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string[] }>
}): Promise<Metadata | undefined> {
  const params = await props.params
  const slug = decodeURI(params.slug.join('/'))
  const post = allBlogs.find((p) => p.slug === slug)
  const authorList = post?.authors || ['default']
  const authorDetails = authorList.map((author) => {
    const authorResults = allAuthors.find((p) => p.slug === author)
    return coreContent(authorResults as Authors)
  })
  if (!post) {
    return
  }

  const baseUrl = siteMetadata.siteUrl.replace(/\/$/, '')
  const postUrl = `${baseUrl}/${post.path}`
  const publishedAt = new Date(post.date).toISOString()
  const modifiedAt = new Date(post.lastmod || post.date).toISOString()
  const authors = authorDetails.map((author) => author.name)

  let imageList: string[] = []
  if (typeof post.images === 'string' && post.images.trim()) {
    imageList = [post.images.trim()]
  } else if (Array.isArray(post.images)) {
    imageList = post.images.filter(
      (img): img is string => typeof img === 'string' && img.trim().length > 0
    )
  }

  if (imageList.length === 0 && post.body?.raw) {
    const bodyImage = extractFirstImageFromBody(post.body.raw)
    if (bodyImage) {
      imageList = [bodyImage]
    }
  }

  if (imageList.length === 0) {
    imageList = [siteMetadata.socialBanner]
  }

  const ogImages = imageList.map((img) => {
    const dimensions = getLocalImageDimensions(img)
    return {
      url: toAbsoluteUrl(img, baseUrl),
      alt: post.title,
      ...(dimensions ? { width: dimensions.width, height: dimensions.height } : {}),
    }
  })

  const twitterImages = ogImages.map((img) => img.url)
  const description = post.summary || siteMetadata.description

  return {
    title: post.title,
    description,
    alternates: {
      canonical: post.canonicalUrl || postUrl,
    },
    openGraph: {
      title: post.title,
      description,
      siteName: siteMetadata.title,
      locale: 'ko_KR',
      type: 'article',
      publishedTime: publishedAt,
      modifiedTime: modifiedAt,
      url: postUrl,
      images: ogImages,
      authors: authors.length > 0 ? authors : [siteMetadata.author],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description,
      images: twitterImages,
    },
  }
}

export const generateStaticParams = async () => {
  return allBlogs.map((p) => ({ slug: p.slug.split('/').map((name) => decodeURI(name)) }))
}

export default async function Page(props: { params: Promise<{ slug: string[] }> }) {
  const params = await props.params
  const slug = decodeURI(params.slug.join('/'))
  // Filter out drafts in production
  const sortedCoreContents = allCoreContent(sortPosts(allBlogs))
  const postIndex = sortedCoreContents.findIndex((p) => p.slug === slug)
  if (postIndex === -1) {
    return notFound()
  }

  const prev = sortedCoreContents[postIndex + 1]
  const next = sortedCoreContents[postIndex - 1]
  const post = allBlogs.find((p) => p.slug === slug) as Blog
  const authorList = post?.authors || ['default']
  const authorDetails = authorList.map((author) => {
    const authorResults = allAuthors.find((p) => p.slug === author)
    return coreContent(authorResults as Authors)
  })
  const mainContent = coreContent(post)
  const jsonLd = post.structuredData
  jsonLd['author'] = authorDetails.map((author) => {
    return {
      '@type': 'Person',
      name: author.name,
    }
  })

  const Layout = layouts[post.layout || defaultLayout]

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Layout content={mainContent} authorDetails={authorDetails} next={next} prev={prev}>
        <MDXLayoutRenderer code={post.body.code} components={components} toc={post.toc} />
      </Layout>
    </>
  )
}
