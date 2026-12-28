import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/seo";
import { ACADEMIC_PROGRAMS } from "@/config/programs";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    "",
    "/about",
    "/programs",
    "/faculty",
    "/online-learning",
    "/tuition",
    "/admissions",
    "/contact",
    "/login",
    "/register",
  ];

  const programRoutes = ACADEMIC_PROGRAMS.map((p) => `/programs/${p.slug}`);

  const allRoutes = [...staticRoutes, ...programRoutes];

  return allRoutes.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1.0 : route.startsWith("/programs") ? 0.9 : 0.8,
  }));
}
