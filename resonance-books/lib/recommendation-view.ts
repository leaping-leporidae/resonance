export const recommendationViews = ["bookshelf", "grid"] as const;

export type RecommendationView = (typeof recommendationViews)[number];

export function isRecommendationView(value: unknown): value is RecommendationView {
  return typeof value === "string" && recommendationViews.includes(value as RecommendationView);
}

export function defaultRecommendationView(viewportWidth: number): RecommendationView {
  return viewportWidth > 680 ? "bookshelf" : "grid";
}

export function selectedRecommendationId(ids: readonly string[], requestedId: string | null): string | null {
  if (requestedId && ids.includes(requestedId)) return requestedId;
  return ids[0] ?? null;
}
