import assert from "node:assert/strict";
import test from "node:test";
import { findBooks } from "@/lib/recommendations";
import { worldCatUrl } from "@/lib/worldcat";

test("uses a direct WorldCat ISBN link only for a valid ISBN-13", () => {
  assert.equal(
    worldCatUrl({ title: "Matilda", author: "Roald Dahl", isbn: "978-0-14-241037-0" }),
    "https://www.worldcat.org/isbn/9780142410370",
  );
  assert.match(
    worldCatUrl({ title: "Matilda", author: "Roald Dahl", isbn: "978-0-14-241037-1" }),
    /\/search\?q=/,
  );
});

test("uses an encoded title-and-author WorldCat search when ISBN is unavailable", () => {
  const url = worldCatUrl({ title: "The Lion, the Witch & the Wardrobe", author: "C. S. Lewis" });
  assert.equal(
    url,
    "https://www.worldcat.org/search?q=The%20Lion%2C%20the%20Witch%20%26%20the%20Wardrobe%20C.%20S.%20Lewis",
  );
});

test("creates public WorldCat searches for several current recommendations", () => {
  const recommendations = findBooks("starting a new school", 6, 3);

  assert.ok(recommendations.length > 0 && recommendations.length <= 3);
  for (const book of recommendations) {
    const url = new URL(worldCatUrl(book));
    assert.equal(url.origin, "https://www.worldcat.org");
    assert.equal(url.pathname, "/search");
    assert.equal(url.searchParams.get("q"), `${book.title.trim()} ${book.author.trim()}`);
  }
});
