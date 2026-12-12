import { expect, it } from "vitest";
import { suggestSeriesFormat } from "./start";
import { findSeriesFormat } from "./catalog";
it.each([
  ["A stickman conversation", "stickman-skit"],
  ["A counting story for kids", "count-and-find"],
  ["A preschool counting activity", "count-and-find"],
  ["A stickman skit", "stickman-skit"],
  ["A shapes and colours lesson", "shapes-and-colours"],
  ["A kids quiz about colours", "quiz"],
  ["A chat conversation", "chat-story"],
  ["an accounting story", "story-narration"],
  ["a quiet afternoon", "recipe-explainer"],
])("selects an installed format for %s", (topic, id) => {
  expect(suggestSeriesFormat(topic)).toBe(id);
  expect(findSeriesFormat(id)).toBeDefined();
});
