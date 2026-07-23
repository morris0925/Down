import type { MetadataRoute } from 'next';

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'http://localhost:3000';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Private session pages and API routes should not be indexed.
      disallow: ['/api/', '/join/'],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
