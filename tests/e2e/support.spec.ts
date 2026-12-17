import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("keeps bookmark edits, comparison, and profile on the browser", async ({ page }) => {
  await page.goto("/formasi");
  await page.locator('main a[href^="/formasi/"]').first().click();
  await expect(page).toHaveURL(/\/formasi\/[^/?]+$/);
  const detailUrl = page.url();
  const title = await page.getByRole("heading", { level: 1 }).innerText();

  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(page.getByRole("button", { name: "Tersimpan", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Bandingkan", exact: true }).click();

  await page.goto("/bandingkan");
  const comparison = page.getByRole("table");
  await expect(comparison.getByRole("link", { name: title })).toHaveAttribute("href", new URL(detailUrl).pathname);
  await expect(comparison.getByRole("rowheader", { name: "Masa kerja / mutasi" })).toBeVisible();

  await page.goto("/tersimpan");
  const saved = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: title, exact: true }) });
  await saved.getByLabel("Kategori pribadi").fill("Pertimbangan");
  await saved.getByLabel("Prioritas").selectOption("tinggi");
  await saved.getByLabel("Catatan").fill("Periksa persyaratan pada PDF.");
  await page.reload();
  await expect(saved.getByLabel("Kategori pribadi")).toHaveValue("Pertimbangan");
  await expect(saved.getByLabel("Prioritas")).toHaveValue("tinggi");
  await expect(saved.getByLabel("Catatan")).toHaveValue("Periksa persyaratan pada PDF.");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "JSON", exact: true }).click(),
  ]);
  const exported = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(exported).toHaveLength(1);
  expect(exported[0]).toMatchObject({
    position: title,
    bookmark: { group: "Pertimbangan", priority: "tinggi", notes: "Periksa persyaratan pada PDF." },
  });

  const outbound: string[] = [];
  page.on("request", (request) => outbound.push([decodeURIComponent(request.url()), request.postData()].join(" ")));
  await page.goto("/profil");
  await page.getByLabel("Usia saat melamar").fill("27");
  await page.getByLabel("IPK", { exact: true }).fill("3.77");
  const level = await page.getByLabel("Jenjang pendidikan").selectOption({ index: 1 });
  const programField = page.getByRole("combobox", { name: /^Program studi/ });
  const program = await programField.selectOption({ index: 1 });
  const agency = await page.getByLabel("Instansi pilihan").selectOption({ index: 1 });
  await page.getByLabel("Penghasilan minimum (Rp)").fill("6543210");
  await expect(page.getByRole("heading", { name: /^Hasil pencocokan \(/ })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Usia saat melamar")).toHaveValue("27");
  await expect(page.getByLabel("IPK", { exact: true })).toHaveValue("3.77");
  await expect(page.getByLabel("Jenjang pendidikan")).toHaveValue(level[0]);
  await expect(programField).toHaveValue(program[0]);
  await expect(page.getByLabel("Instansi pilihan")).toHaveValue(agency[0]);
  await expect(page.getByLabel("Penghasilan minimum (Rp)")).toHaveValue("6543210");
  await expect(page).toHaveURL(/\/profil$/);
  expect(outbound.filter((request) => request.includes("3.77") || request.includes("6543210"))).toEqual([]);
});

test("keeps the profile page and its public index within deployment limits", async ({ request }) => {
  const page = await request.get("/profil");
  expect(page.ok()).toBe(true);
  expect((await page.body()).byteLength).toBeLessThan(200_000);
  let url = "/api/profil";
  const ids = new Set<string>();
  while (url) {
    const response = await request.get(url);
    expect(response.ok()).toBe(true);
    expect((await response.body()).byteLength).toBeLessThan(4_500_000);
    const { qualifications, rows, next } = await response.json();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every(({ education }: { education: number }) => Array.isArray(qualifications[education]))).toBe(true);
    for (const row of rows) ids.add(row.id);
    url = next;
  }
  expect(ids.size).toBe(28683);
  expect((await request.get("/api/profil?offset=-1")).status()).toBe(400);
});

test("opens the referenced PDF page with a direct PDF fallback", async ({ page, request }) => {
  await page.goto("/formasi?agency=BPK");
  await page.locator('main a[href^="/formasi/"]').first().click();
  await expect(page).toHaveURL(/\/formasi\/[^/?]+$/);
  const reference = page.locator('main a[href^="/dokumen/"][href*="?page="]').first();
  const href = await reference.getAttribute("href");
  const pageNumber = new URL(href!, "http://localhost").searchParams.get("page");
  expect(Number(pageNumber)).toBeGreaterThan(0);
  await reference.click();
  await expect(page.getByRole("heading", { name: "Pratinjau PDF" })).toBeVisible();
  const direct = await page.getByRole("link", { name: "Buka PDF asli", exact: true }).getAttribute("href");
  expect(direct).toMatch(new RegExp(`#page=${pageNumber}$`));
  const response = await request.get(direct!.split("#")[0]);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/pdf");
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await expect(page.getByRole("img", { name: `Pratinjau halaman ${pageNumber}` })).toBeVisible({ timeout: 30_000 });
});
