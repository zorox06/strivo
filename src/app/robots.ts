import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/manage', '/matches', '/onboarding', '/players', '/profile', '/rankings', '/tournaments'] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
