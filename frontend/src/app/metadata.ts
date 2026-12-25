import { useEffect } from "react";
import { useLocation } from "react-router";

export interface RouteMetadataSpec {
  path: string;
  title: string;
  description: string;
}

export const DEFAULT_OG_IMAGE_PATH = "/og-preview.png";

export const ROUTE_METADATA: readonly RouteMetadataSpec[] = [
  {
    path: "/",
    title: "VitalLink — When hospitals hold back, shortages can grow.",
    description:
      "Model how strategy and uncertain demand shape blood sharing between hospitals using ABO/Rh logic, min-cost flow clearing, and game-theoretic equilibrium analysis.",
  },
  {
    path: "/overview",
    title: "Workspace Overview · VitalLink",
    description:
      "Academic optimization and game-theory prototype coupling ABO/Rh compatibility logic, min-cost flow clearing, and Nash equilibrium analysis under synthetic demand uncertainty.",
  },
  {
    path: "/logic",
    title: "Logic Explorer · VitalLink",
    description:
      "Inspect the derived 8×8 ABO/Rh compatibility matrix, antigen-set inclusion traces, Hasse partial-order lattice, and theorems T1–T7.",
  },
  {
    path: "/lab",
    title: "Scenario Lab & Network View · VitalLink",
    description:
      "Configure synthetic three-hospital inventories, protected reserves, and sharing commitments under mechanisms M0–M3 to inspect backend min-cost flow transfers.",
  },
  {
    path: "/game",
    title: "Game Explorer · VitalLink",
    description:
      "Analyze all 27 three-hospital strategy profiles, pure-strategy Nash equilibria, backend best-response deviations, 3×3 payoff slices, and Price of Anarchy / Stability.",
  },
  {
    path: "/results",
    title: "Results & Experiments · VitalLink",
    description:
      "Explore verified published synthetic benchmarks comparing M0–M3 mechanisms with 95% confidence intervals, E7 sensitivity heatmaps, and Model 4 Grim Trigger thresholds.",
  },
  {
    path: "/methodology",
    title: "Methodology · VitalLink",
    description:
      "Formal mathematical specification of VitalLink Models 1–5 (ABO/Rh logic, min-cost flow, Nash equilibrium, Grim Trigger repeated play) and clinical boundaries.",
  },
];

const FALLBACK_METADATA: RouteMetadataSpec = {
  path: "/404",
  title: "Page Not Found · VitalLink",
  description:
    "VitalLink: Strategic inter-hospital blood inventory sharing research workspace.",
};

export function resolveMetadataForPath(pathname: string): RouteMetadataSpec {
  const exact = ROUTE_METADATA.find((item) => item.path === pathname);
  if (exact) return exact;
  const prefix = ROUTE_METADATA.find(
    (item) => item.path !== "/" && pathname.startsWith(item.path),
  );
  return prefix ?? FALLBACK_METADATA;
}

function upsertMetaTag(
  attrName: "name" | "property",
  attrValue: string,
  content: string,
): void {
  if (typeof document === "undefined") return;
  let tag = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

export function applyDocumentMetadata(
  pathname: string,
  configuredSiteUrl: string | undefined = import.meta.env.VITE_SITE_URL as string | undefined,
): RouteMetadataSpec {
  const meta = resolveMetadataForPath(pathname);
  if (typeof document === "undefined") return meta;

  document.title = meta.title;
  upsertMetaTag("name", "description", meta.description);
  upsertMetaTag("name", "theme-color", "#791d32");
  upsertMetaTag("property", "og:title", meta.title);
  upsertMetaTag("property", "og:description", meta.description);
  upsertMetaTag("property", "og:type", "website");
  upsertMetaTag("property", "og:image", DEFAULT_OG_IMAGE_PATH);
  upsertMetaTag("name", "twitter:card", "summary_large_image");
  upsertMetaTag("name", "twitter:title", meta.title);
  upsertMetaTag("name", "twitter:description", meta.description);
  upsertMetaTag("name", "twitter:image", DEFAULT_OG_IMAGE_PATH);

  const trimmedSiteUrl = configuredSiteUrl?.trim().replace(/\/+$/, "");
  const existingCanonical = document.head.querySelector('link[rel="canonical"]');
  if (trimmedSiteUrl) {
    const canonicalHref = `${trimmedSiteUrl}${pathname === "/" ? "/" : pathname}`;
    if (existingCanonical) {
      existingCanonical.setAttribute("href", canonicalHref);
    } else {
      const link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      link.setAttribute("href", canonicalHref);
      document.head.appendChild(link);
    }
  } else if (existingCanonical) {
    existingCanonical.remove();
  }

  return meta;
}

export function RouteMetadataSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    applyDocumentMetadata(pathname);
  }, [pathname]);
  return null;
}
