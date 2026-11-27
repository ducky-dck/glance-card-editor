import { expect, test } from "vitest";
import { demo, divide, glyphs, layout, validate } from "./model";
const p = demo.profile;
test("демопроект и контрольные строки", () => {
  expect(demo.cards.map((c) => layout(c.text, p).extra)).toEqual([
    0, 0, 2, 0, 1,
  ]);
  expect(layout(demo.cards[2].text, p).lines).toEqual([
    "Проверь",
    "номер ящика",
    "перед",
    "выдачей",
  ]);
  expect(divide(demo.cards[4].text, 14)).toEqual([
    "Закрой ящик и",
    "верни ключ на место",
  ]);
});
test("графемы, пустые абзацы и переносы", () => {
  const emoji = "👩🏽‍💻";
  expect(glyphs("а́" + emoji)).toHaveLength(2);
  expect(divide(emoji + "x", 1)).toEqual([emoji, "x"]);
  expect(layout(emoji.repeat(24), p).lines).toHaveLength(2);
  expect(layout("а\r\n\r\nб\t в", p).lines).toEqual(["а", "", "б в"]);
  expect(layout("\n ", p).empty).toBe(true);
});
test("повреждённые файлы", () => {
  expect(() =>
    validate({ ...demo, cards: [demo.cards[0], demo.cards[0]] }),
  ).toThrow();
  expect(() => validate({ ...demo, version: 2 })).toThrow();
});
