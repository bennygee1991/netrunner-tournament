import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { E2E_ADMIN, loginOk } from "./fixtures";

// Runs after event-flow/public-pages (which create players, a season and a finished event) and
// after night-flow.spec.ts, so pages have real content.
test.setTimeout(180_000);

async function audit(page: Page, path: string) {
  await page.goto(path);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (v) =>
      `${v.id}: ${v.help} (${v.nodes
        .map((n) => n.target.join(" "))
        .slice(0, 3)
        .join(" | ")})`,
  );
  expect(summary, `${path} accessibility violations`).toEqual([]);
}

for (const scheme of ["dark", "light"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test("public pages have no accessibility violations", async ({ page }) => {
      for (const path of ["/", "/register", "/login", "/leaderboards", "/rules"]) {
        await audit(page, path);
      }
      // A finished night and a profile, reached from the board.
      await page.goto("/leaderboards");
      const profiles = page.locator('a[href^="/players/"]');
      expect(await profiles.count()).toBeGreaterThan(0);
      const profileHref = (await profiles.first().getAttribute("href"))!;
      await page.goto(profileHref);
      const nights = await page
        .locator('a[href^="/events/"]')
        .evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
      expect(nights.length).toBeGreaterThan(0);
      await audit(page, profileHref);
      await audit(page, nights[0]!);
    });

    test("admin pages have no accessibility violations", async ({ page }) => {
      await loginOk(page, E2E_ADMIN.runnerName, E2E_ADMIN.password);
      for (const path of [
        "/account",
        "/account/password",
        "/admin",
        "/admin/players",
        "/admin/audit",
        "/admin/danger",
      ]) {
        await audit(page, path);
      }
    });
  });
}
