import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/dashboard/', '/admin/', '/api/', '/goals/', '/beneficiaries/', '/chat/', '/profile/', '/security/'],
    },
    sitemap: 'https://alphacash.vercel.app/sitemap.xml',
  }
}
