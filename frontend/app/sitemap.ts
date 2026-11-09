/**
 * sitemap.xml com as páginas principais do site (SITE_URL define o endereço público).
 */

import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/env";
import { ROUTES } from "@/lib/routes";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: `${base}${ROUTES.home}`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}${ROUTES.platform}`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}${ROUTES.simulator}`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}${ROUTES.challenges}`, changeFrequency: "daily", priority: 0.7 },
  ];
}
