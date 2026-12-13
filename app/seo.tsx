import { Metadata } from 'next'
import siteMetadata from '@/data/siteMetadata'

interface PageSEOProps {
  title: string
  description?: string
  image?: string

  [key: string]: any
}

export function genPageMetadata({ title, description, image, ...rest }: PageSEOProps): Metadata {
  const baseUrl = siteMetadata.siteUrl.replace(/\/$/, '')
  const rawImage = image || siteMetadata.socialBanner
  const imageUrl = /^https?:\/\//i.test(rawImage)
    ? rawImage
    : `${baseUrl}${rawImage.startsWith('/') ? rawImage : `/${rawImage}`}`

  return {
    title,
    description: description || siteMetadata.description,
    openGraph: {
      title: `${title} | ${siteMetadata.title}`,
      description: description || siteMetadata.description,
      url: './',
      siteName: siteMetadata.title,
      images: [imageUrl],
      locale: 'ko_KR',
      type: 'website',
    },
    twitter: {
      title: `${title} | ${siteMetadata.title}`,
      card: 'summary_large_image',
      images: [imageUrl],
    },
    ...rest,
  }
}
