import test from "node:test";
import assert from "node:assert/strict";
import { buildCmsPageSections } from "./cms-page-seeds.js";

const pageIds = [
  "home","server","community","support","about","team","contacts","rules","wipe","leaderboards","clans","wiki-guides","faq","store","store-vip","store-vip-success","store-discord-boosts","news","news-giveaways","news-barge-spawn","tools","tools-raid","tools-craft","tools-recycler","tools-binds","account","link","privacy","cookies","terms","legal-offer","legal-refunds",
];

test("all 64 system CMS pages have bilingual, editable seed sections", () => {
  for (const language of ["ru", "en"]) {
    for (const id of pageIds) {
      const pageId = language === "en" ? "en-" + id : id;
      const sections = buildCmsPageSections({ id: pageId, language });
      assert.ok(sections.length >= 2, pageId + " should have at least two sections");
      assert.ok(sections.every((section) => section.id && section.type && section.title && section.content), pageId + " section structure");
      assert.ok(sections.every((section) => section.content.text || (section.content.items || []).length), pageId + " section content");
      for (const section of sections) {
        for (const item of section.content.items || []) {
          assert.ok(item.title?.trim(), pageId + " item title");
          assert.ok(item.text?.trim(), pageId + " item text");
        }
      }
    }
  }
});

test("homepage seed contains server, wipe and rules content in both languages", () => {
  for (const language of ["ru", "en"]) {
    const id = language === "en" ? "en-home" : "home";
    const sections = buildCmsPageSections({ id, language });
    const cards = sections.find((section) => section.type === "cards");
    assert.ok(cards);
    assert.ok(cards.content.items.some((item) => /vanilla/i.test(item.title + " " + item.text)));
    assert.ok(cards.content.items.some((item) => /wipe|вайп/i.test(item.title + " " + item.text)));
  }
});

test("legal templates are visibly marked as drafts for review", () => {
  for (const id of ["legal-offer", "legal-refunds", "privacy"]) {
    const sections = buildCmsPageSections({ id, language: "ru" });
    assert.ok(sections.some((section) => section.type === "callout" && /проект документа|проект документа для проверки/i.test(section.content.text)));
  }
});
