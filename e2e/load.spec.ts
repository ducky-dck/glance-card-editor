import { test, expect } from "@playwright/test";
test("500 карточек и восстановление при конфликте вкладок", async ({
  page,
  context,
}) => {
  await page.goto("./");
  page.on("dialog", (d) => d.accept());
  await page.getByText("Открыть JSON").waitFor();
  const cards = Array.from({ length: 500 }, (_, i) => ({
    id: "c" + i,
    text: "слово".repeat(100),
  }));
  await page.locator("input[type=file]").setInputFiles({
    name: "large.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        title: "Замер",
        profile: { columns: 12, rows: 2 },
        cards,
      }),
    ),
  });
  await expect(page.getByRole("status")).toContainText("Сохранено");
  const another = await context.newPage();
  await another.goto(page.url());
  await expect(another.getByLabel("Исходный текст")).toHaveValue(cards[0].text);
  let start = Date.now();
  await page.getByLabel("Исходный текст").fill("Новый текст");
  await expect(page.getByRole("status")).toContainText("Сохранено");
  console.log("500 × 500, правка и запись, мс", Date.now() - start);
  start = Date.now();
  await page.getByLabel("Знакомест в строке").fill("20");
  await expect(page.getByRole("status")).toContainText("Сохранено");
  console.log("500 × 500, профиль и запись, мс", Date.now() - start);
  await another.getByLabel("Исходный текст").fill("Моя копия");
  await expect(another.getByRole("status")).toContainText("другой вкладке");
  await expect(another.getByText("Сохранить JSON")).toBeEnabled();
  await another.getByText("Открыть свежую версию").click();
  await expect(another.getByLabel("Исходный текст")).toHaveValue("Новый текст");
});
test("недоступное хранилище допускает резервную копию", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new DOMException("Storage denied", "SecurityError");
      },
    }),
  );
  await page.goto("./");
  await expect(page.getByRole("status")).toContainText("Хранилище недоступно");
  page.on("dialog", (d) => d.accept());
  await page.getByText("Загрузить демо").click();
  const done = page.waitForEvent("download");
  await page.getByText("Сохранить JSON").click();
  expect((await done).suggestedFilename()).toBe("project.json");
});
