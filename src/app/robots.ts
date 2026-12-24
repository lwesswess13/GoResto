import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.AUTH_URL || "https://goresto.dz";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/restaurants", "/restaurant/", "/comment-ca-marche", "/devenir-partenaire"],
        disallow: ["/pro/", "/admin/", "/api/", "/account/", "/dashboard/", "/embed/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
