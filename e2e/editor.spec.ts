import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("разделение, восстановление, автономная инструкция", async ({
  page,
  browser,
}) => {
  await page.goto("./");
  page.on("dialog", (d) => d.accept());
  await page.getByText("Загрузить демо").press("Enter");
  const publish = page.getByText("Скачать карточки HTML");
  await expect(publish).toBeDisabled();
  await page.getByText("К первой ошибке").click();
  await page.setViewportSize({ width: 1280, height: 1060 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "docs/screenshot.png" });
  const field = page.getByLabel("Исходный текст");
  await field.fill("Сверь номер");
  await page.getByRole("button", { name: /5\. Закрой/ }).click();
  const split = async () => {
    await field.evaluate((e: HTMLTextAreaElement) =>
      e.setSelectionRange(14, 14),
    );
    await page.getByText("Разделить здесь").click();
    await page.getByText("Подтвердить разделение").click();
  };
  await split();
  await expect(publish).toBeEnabled();
  await page.getByText("Отменить разделение").click();
  await expect(publish).toBeDisabled();
  await split();
  await expect(page.getByRole("status")).toContainText("Сохранено");
  await page.reload();
  await expect(publish).toBeEnabled();
  const file = async (label: string) => {
    const done = page.waitForEvent("download");
    await page.getByText(label, { exact: true }).click();
    return readFile((await (await done).path())!, "utf8");
  };
  const json = await file("Сохранить JSON"),
    data = JSON.parse(json);
  expect(data.cards).toHaveLength(6);
  const copy = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await copy.goto(page.url());
  copy.on("dialog", (d) => d.accept());
  await copy.locator("input[type=file]").setInputFiles({
    name: "copy.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  await expect(copy.getByText("Скачать карточки HTML")).toBeEnabled();
  expect(
    await copy.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const html = await file("Скачать карточки HTML");
  await copy.context().setOffline(true);
  await copy.setContent(html);
  for (let i = 0; i < 6; i++) {
    await expect(copy.locator("section:visible p")).toContainText(
      "Шаг " + (i + 1),
    );
    await copy.keyboard.press("ArrowRight");
  }
  await expect(copy.getByText("Дальше")).toBeDisabled();
  await copy.close();
});
