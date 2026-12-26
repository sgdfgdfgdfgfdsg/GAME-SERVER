import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCmsSlug } from "./cms-routing.js";

test("normalizes nested CMS slugs without flattening path segments", () => {
  assert.equal(normalizeCmsSlug("tools/raid-calculator"), "tools/raid-calculator");
  assert.equal(normalizeCmsSlug("legal/offer"), "legal/offer");
  assert.equal(normalizeCmsSlug("en/rules"), "en/rules");
  assert.equal(normalizeCmsSlug("/wiki/guides/"), "wiki/guides");
});
test("normalizes spaces inside a nested segment", () => assert.equal(normalizeCmsSlug("wiki/quick start"), "wiki/quick-start"));
test("rejects empty or overlong paths", () => {
  assert.equal(normalizeCmsSlug(""), "");
  assert.equal(normalizeCmsSlug("tools//raid"), "");
  assert.equal(normalizeCmsSlug("x".repeat(97)), "");
});
test("preserves the home page sentinel", () => assert.equal(normalizeCmsSlug("/"), "/"));
