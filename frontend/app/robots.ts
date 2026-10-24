/**
 * robots.txt: as páginas do site são públicas; a API e o admin do Django não são para busca.
 */

import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
