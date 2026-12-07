import { expect, test, type Page } from "@playwright/test";
import { E2E_ADMIN, loginOk, register, uniqueName } from "./fixtures";

/** Records a winner (the first name) at every table that has no result yet. */
async function reportOpenTables(page: Page) {
  const open = page.locator(
    'li:has(button[name="result"]):not(:has(button[name="result"][aria-pressed="true"]))',
  );
  for (let i = 0; i < 12; i++) {
    const n = await open.count();
    if (n === 0) return;
    await open.first().locator('button[name="result"]').first().click();
    // Wait for the save to land so the same table is never tapped twice (a second tap clears it).
    await expect(open).toHaveCount(n - 1);
  }
}

test("a full night on a phone: check-in, rounds, knockout, board", async ({ browser, page }) => {
  const p1 = uniqueName("Alpha");
  const p2 = uniqueName("Beta");
  const guest = uniqueName("Guest");

  // Two players sign up from their own phones once the organizer opens check-in.
  await loginOk(page, E2E_ADMIN.runnerName, E2E_ADMIN.password);
  await page.goto("/");
  await page.getByRole("button", { name: "Open check-in" }).click();
  await expect(page.getByRole("heading", { name: "Check-in", exact: true })).toBeVisible();

  const players: { name: string; page: Page }[] = [];
  for (const name of [p1, p2]) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const pg = await ctx.newPage();
    await register(pg, name);
    await pg.goto("/");
    await pg.getByRole("button", { name: "I'm in" }).click();
    await expect(pg.getByRole("button", { name: /You're in/ })).toBeVisible();
    players.push({ name, page: pg });
  }

  // Organizer: online sign-ups appear as chips, tick them and add a walk-in guest.
  await page.reload();
  for (const name of [p1, p2]) {
    const chip = page.getByRole("button", { name: new RegExp(name) });
    await expect(chip).toBeVisible();
    // Players who tapped "I'm in" start ticked.
    await expect(chip).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByLabel("New player name").fill(guest);
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("button", { name: new RegExp(guest) })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Start the night" }).click();

  // Swiss rounds, then the final, then finish.
  for (let step = 0; step < 12; step++) {
    await expect(page.getByRole("heading", { name: "Next" })).toBeVisible();
    await reportOpenTables(page);
    const finish = page.getByRole("button", { name: "Finish night" });
    const pair = page.getByRole("button", { name: /^Pair round/ });
    const knockout = page.getByRole("button", { name: /^Play (the final|top)/ });
    if (await finish.isVisible()) {
      await finish.click();
      break;
    }
    for (const btn of [knockout, pair]) {
      if (await btn.isVisible()) {
        await btn.click();
        await expect(btn).toBeHidden();
        break;
      }
    }
  }
  await expect(page.getByText(/wins the night/).first()).toBeVisible();

  // A player sees their own results; the board has points.
  const mine = players[0].page;
  await mine.goto("/");
  await expect(mine.getByText(/wins the night/).first()).toBeVisible();
  await page.goto("/leaderboards");
  await expect(page.getByRole("columnheader", { name: "Pts" })).toBeVisible();
  await expect(page.getByRole("table").getByRole("link", { name: p1 })).toBeVisible();
  await expect(page.getByRole("list", { name: "Season progress" })).toBeVisible();
  for (const { page: pg } of players) await pg.context().close();
});

test("a player sees Your match while a round is live", async ({ browser, page }) => {
  // Fresh night: previous test finished night 1, so open night 2.
  const a = uniqueName("Cora");
  const b = uniqueName("Dane");
  await loginOk(page, E2E_ADMIN.runnerName, E2E_ADMIN.password);
  await page.goto("/");
  await page.getByRole("button", { name: "Open check-in" }).click();
  await expect(page.getByRole("heading", { name: "Check-in", exact: true })).toBeVisible();

  const ctxs = [];
  let mine: Page | null = null;
  for (const name of [a, b]) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    ctxs.push(ctx);
    const pg = await ctx.newPage();
    await register(pg, name);
    await pg.goto("/");
    await pg.getByRole("button", { name: "I'm in" }).click();
    await expect(pg.getByRole("button", { name: /You're in/ })).toBeVisible();
    mine ??= pg;
  }
  await page.reload();
  for (const name of [a, b]) {
    await expect(page.getByRole("button", { name: new RegExp(name) })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await expect(page.getByRole("button", { name: "Start the night" })).toBeEnabled();
  await page.getByRole("button", { name: "Start the night" }).click();
  await expect(page.getByRole("heading", { name: "Next" })).toBeVisible();

  await mine!.goto("/");
  await expect(mine!.getByLabel("Your match").first()).toBeVisible();
  await expect(mine!.getByText(/CORP|RUNNER/i).first()).toBeVisible();

  // Leave the league tidy for the other specs: cancel the night (two taps).
  await page.goto("/");
  for (const c of ctxs) await c.close();
});
