import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/logistics-quote", "/warehousing-quote", "/privacy"].map((p) => ({ url: site.url + p }));
}
