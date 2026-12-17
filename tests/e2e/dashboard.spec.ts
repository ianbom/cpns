import { expect, test } from "@playwright/test";
import stats from "../../data/generated/statistics.json";

test("dashboard shows both quota totals and opens a live dataset", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ringkasan formasi CPNS" })).toBeVisible();
  await expect(page.getByText(stats.quota.toLocaleString("id-ID"), { exact: true }).first()).toBeVisible();
  await expect(page.getByText(stats.official_quota.toLocaleString("id-ID") + " kuota pada ringkasan resmi")).toBeVisible();
  await page.getByRole("link", { name: "Cari formasi", exact: true }).click();
  await expect(page).toHaveURL(/\/formasi$/);
  await expect(page.getByRole("region", { name: "Hasil pencarian" })).toBeVisible({ timeout: 15_000 });
  const combined = new URLSearchParams({ level: "D4", q: "Teknik Informatika", sort: "quota.desc", agency: "Kemenkum" });
  await page.goto("/formasi?" + combined);
  await expect(page.getByRole("region", { name: "Hasil pencarian" }).getByRole("table")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hapus filter Jenjang: D4" })).toBeVisible();
});

test("quality records the remaining BPKP template gap, and public directories load", async ({ page, request }) => {
  await page.goto("/kualitas-data");
  await expect(page.getByText(/Lampiran III yang dirujuk/)).toBeVisible();
  for (const route of ["/instansi", "/pendidikan", "/lokasi", "/jadwal", "/dokumen"]) {
    const response = await request.get(route);
    expect(response.ok(), route).toBe(true);
  }
});

test("BPKP placements expose both appendices and keep the verified quota on the announcement", async ({ page, request }) => {
  const query = new URLSearchParams({ agency: "BPKP", document: "BPKP-1.pdf" });
  const response = await request.get("/api/formasi?" + query);
  expect(response.ok()).toBe(true);
  const result = await response.json();
  expect(result.count).toBe(554);
  await page.goto("/formasi/" + result.rows[0].id);
  const placement = page.getByRole("link", { name: /BPKP-2\.pdf/ }).first();
  await expect(page.getByRole("link", { name: /BPKP-1\.pdf/ }).first()).toBeVisible();
  await placement.click();
  await expect(page.getByRole("heading", { name: "Lampiran II · Rincian Alokasi Penempatan" })).toBeVisible();
  await expect(page.getByRole("link", { name: "BPKP.pdf", exact: true })).toBeVisible();
});

test("Kementan vacancies link to the official web table and new announcements are visible", async ({ page, request }) => {
  const response = await request.get("/api/formasi?agency=Kementan");
  expect(response.ok()).toBe(true);
  const result = await response.json();
  expect(result.count).toBe(1013);
  await page.goto("/formasi/" + result.rows[0].id);
  await expect(page.getByRole("link", { name: "Sumber web resmi" }).first())
    .toHaveAttribute("href", /^https:\/\/casn\.pertanian\.go\.id\/2026\/formasi\?page=/);
  await page.goto("/instansi");
  await expect(page.getByRole("link", { name: "Kementerian Agama", exact: true })).toBeVisible();
});
