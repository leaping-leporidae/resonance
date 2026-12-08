import assert from "node:assert/strict";
import test from "node:test";
import { defaultRecommendationView, isRecommendationView, selectedRecommendationId } from "@/lib/recommendation-view";

test("uses Bookshelf by default on desktop and Grid by default on mobile", () => {
  assert.equal(defaultRecommendationView(681), "bookshelf");
  assert.equal(defaultRecommendationView(680), "grid");
});

test("recognizes only supported recommendation views", () => {
  assert.equal(isRecommendationView("bookshelf"), true);
  assert.equal(isRecommendationView("grid"), true);
  assert.equal(isRecommendationView("list"), false);
});

test("selects the first book for a new result set and preserves a current selection when present", () => {
  const one = ["book-1"];
  const eight = Array.from({ length: 8 }, (_, index) => `book-${index + 1}`);

  assert.equal(selectedRecommendationId(one, null), "book-1");
  assert.equal(selectedRecommendationId(eight, "book-6"), "book-6");
  assert.equal(selectedRecommendationId(eight, "book-99"), "book-1");
  assert.equal(selectedRecommendationId([], "book-1"), null);
});
