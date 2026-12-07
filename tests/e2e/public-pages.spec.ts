import { expect, test } from "@playwright/test";
import { PASSWORD, loginOk, register, uniqueName } from "./fixtures";

// Runs after night-flow.spec.ts, which finishes Night 1 of the E2E season.

test("the board ranks players with points and shows the Hall of Fame", async ({ page }) => {
  await page.goto("/leaderboards");
  const board = page.getByRole("table", { name: "Season leaderboard" });
  await expect(board).toBeVisible();
  for (const h of ["#", "Player", "Nights", "Wins", "Pts"]) {
    await expect(board.getByRole("columnheader", { name: h, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("list", { name: "Top 3" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Season progress" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hall of Fame" })).toBeVisible();
});

test("a player's profile shows stats, badges and recent nights", async ({ page }) => {
  await page.goto("/leaderboards");
  const first = page.getByRole("table").getByRole("link").first();
  const name = (await first.textContent())!.trim();
  await first.click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText(/Badges · \d+ of \d+/)).toBeVisible();
  await expect(page.getByText("Record W-L-T")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent nights" })).toBeVisible();
  await expect(page.getByText(/Night 1 ·/).first()).toBeVisible();
});

test("players edit a public bio", async ({ page }) => {
  const name = uniqueName("Bio");
  await register(page, name, PASSWORD);
  await page.getByLabel("Bio (public, optional)").fill("Shaper main. Loves Stimhack.");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.getByRole("link", { name: "View public profile" }).click();
  await expect(page.getByText("Shaper main. Loves Stimhack.")).toBeVisible();
  await expect(page.getByText(/Badges · 0 of/)).toBeVisible();
});

test("unknown profiles are 404", async ({ page }) => {
  const res = await page.goto("/players/No%20Such%20Runner");
  expect(res?.status()).toBe(404);
});

test("the rules page has four cards generated from the engine", async ({ page }) => {
  await page.goto("/rules");
  for (const t of ["How a night works", "Scoring and time", "The season", "Badges"]) {
    await expect(page.getByRole("heading", { name: t })).toBeVisible();
  }
  await expect(page.getByText(/Each game: win 3 · tie 1 · loss 0/)).toBeVisible();
  await expect(page.getByText("Giant killer").first()).toBeVisible();
  await expect(page.getByText(/Casual fan-run league/)).toBeVisible();
  await page.getByRole("link", { name: "Guides" }).click();
  await expect(page).toHaveURL("/guides");
});

test("Me shows the badge grid for a signed-in player", async ({ page }) => {
  await page.goto("/leaderboards");
  const name = (await page.getByRole("table").getByRole("link").first().textContent())!.trim();
  // Registered players from night-flow share PASSWORD.
  await loginOk(page, name);
  await page.goto("/account");
  await expect(page.getByText(/Badges · \d+ of \d+/)).toBeVisible();
});
