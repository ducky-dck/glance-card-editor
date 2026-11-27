export interface Card {
  id: string;
  text: string;
}
export interface Project {
  version: 1;
  title: string;
  profile: { columns: number; rows: number };
  cards: Card[];
}
export const empty: Project = {
  version: 1,
  title: "Новая инструкция",
  profile: { columns: 12, rows: 2 },
  cards: [],
};
export const demo: Project = {
  ...empty,
  title: "Склад · выдача ключа",
  cards: [
    "Открой ящик",
    "Возьми бирку",
    "Проверь номер ящика перед выдачей",
    "Сверь код",
    "Закрой ящик и верни ключ на место",
  ].map((text, i) => ({ id: "step-" + i, text })),
};
const segmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("ru", { granularity: "grapheme" })
    : null;
export const supported = !!segmenter;
export function glyphs(s: string) {
  if (!segmenter) throw Error("Нужен браузер с поддержкой Intl.Segmenter");
  return Array.from(segmenter.segment(s), (x) => x.segment);
}
export function layout(text: string, { columns, rows }: Project["profile"]) {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, "\n").split("\n")) {
    const words = paragraph.trim().split(/\s+/u).filter(Boolean);
    let line: string[] = [];
    if (!words.length) {
      lines.push("");
      continue;
    }
    for (const word of words) {
      let chars = glyphs(word);
      if (line.length && line.length + 1 + chars.length <= columns) {
        line.push(" ", ...chars);
        continue;
      }
      if (line.length) lines.push(line.join(""));
      while (chars.length > columns) {
        lines.push(chars.slice(0, columns).join(""));
        chars = chars.slice(columns);
      }
      line = chars;
    }
    if (line.length) lines.push(line.join(""));
  }
  return {
    lines,
    visible: lines.slice(0, rows),
    rest: lines.slice(rows),
    extra: Math.max(0, lines.length - rows),
    empty: !text.trim(),
  };
}
export function divide(text: string, offset: number) {
  let edge = 0;
  for (const ch of glyphs(text)) {
    if (edge >= offset) break;
    edge += ch.length;
  }
  return [text.slice(0, edge).trimEnd(), text.slice(edge).trimStart()];
}
export function validate(v: unknown): Project {
  const p = v as Project;
  if (
    !p ||
    p.version !== 1 ||
    typeof p.title !== "string" ||
    !p.title.trim() ||
    !p.profile ||
    !Array.isArray(p.cards) ||
    p.cards.length > 500
  )
    throw Error("Проверьте версию, название и количество карточек");
  for (const [n, min, max] of [
    [p.profile.columns, 4, 80],
    [p.profile.rows, 1, 12],
  ])
    if (!Number.isInteger(n) || n < min || n > max)
      throw Error("Недопустимый размер экрана");
  const ids = new Set<string>();
  for (const c of p.cards) {
    if (
      !c ||
      typeof c.id !== "string" ||
      !c.id ||
      ids.has(c.id) ||
      typeof c.text !== "string" ||
      glyphs(c.text).length > 4000
    )
      throw Error("Некорректный шаг или повтор id");
    ids.add(c.id);
  }
  return p;
}
