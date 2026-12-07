import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { register, uniqueName } from "./fixtures";

// Every selectable site theme must keep every page readable (WCAG 2.1 AA, including colour
// contrast). Runs after night-flow (so there is a finished night).
test.setTimeout(240_000);
// Buttons fade their colours over 150ms. Switching the theme and scanning straight away would catch
// them half-way (old text colour on the new background), a false contrast failure that only showed
// up on slower CI runs. Reduced motion turns the fades off (see globals.css), like a real device setting.
test.use({ reducedMotion: "reduce" });

/** An event page link, found on a player's recent nights (needs one finished night). */
async function aNightHref(page: Page): Promise<string> {
  await page.goto("/leaderboards");
  await page.getByRole("table").getByRole("link").first().click();
  const href = await page.locator('a[href^="/events/"]').first().getAttribute("href");
  expect(href).toBeTruthy();
  return href!;
}

const THEMES = [
  "synthwave",
  "neon",
  "cyberpunk",
  "matrix",
  "vaporwave",
  "ember",
  "ocean",
  "amber",
  "cityscape",
  "tokyo",
  "chrome",
  "bloodmoon",
  "hologram",
  "candy",
];

test("every theme passes accessibility checks on the main pages", async ({ page }) => {
  await register(page, uniqueName("Looks"));
  const finished = await aNightHref(page);
  const paths = ["/", finished, "/leaderboards", "/rules", "/players", "/account"];

  for (const theme of THEMES) {
    for (const path of paths) {
      await page.goto(path);
      // Same effect as the saved preference: data-theme on <html>.
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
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
      expect(summary, `${theme} ${path}`).toEqual([]);
    }
  }
});
