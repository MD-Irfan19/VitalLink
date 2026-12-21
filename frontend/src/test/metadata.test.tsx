import { describe, expect, it } from "vitest";

import {
  DEFAULT_OG_IMAGE_PATH,
  ROUTE_METADATA,
  applyDocumentMetadata,
} from "@/app/metadata";

describe("Phase 8F SEO Metadata & Canonical Policy", () => {
  it("sets unique titles, descriptions, OG tags, and Twitter card metadata across all 6 routes without inventing a canonical URL", () => {
    const seenTitles = new Set<string>();
    const seenDescriptions = new Set<string>();

    for (const route of ROUTE_METADATA) {
      const applied = applyDocumentMetadata(route.path, "");
      expect(document.title).toBe(applied.title);
      seenTitles.add(applied.title);
      seenDescriptions.add(applied.description);

      expect(
        document.head.querySelector('meta[name="description"]')?.getAttribute("content"),
      ).toBe(applied.description);
      expect(
        document.head.querySelector('meta[property="og:title"]')?.getAttribute("content"),
      ).toBe(applied.title);
      expect(
        document.head.querySelector('meta[property="og:image"]')?.getAttribute("content"),
      ).toBe(DEFAULT_OG_IMAGE_PATH);
      expect(
        document.head.querySelector('meta[name="twitter:card"]')?.getAttribute("content"),
      ).toBe("summary_large_image");
      expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    }

    expect(seenTitles.size).toBe(ROUTE_METADATA.length);
    expect(seenDescriptions.size).toBe(ROUTE_METADATA.length);
  });

  it("emits canonical URL only when an explicit site URL is configured", () => {
    applyDocumentMetadata("/methodology", "https://vitallink.example.edu/");
    expect(
      document.head.querySelector('link[rel="canonical"]')?.getAttribute("href"),
    ).toBe("https://vitallink.example.edu/methodology");
    applyDocumentMetadata("/", undefined);
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });
});
