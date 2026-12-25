import { test, expect } from "@playwright/test";

test.describe("CAMPUSGIT E2E", () => {
  test("redirects unauthenticated dashboard access to /login with RGMCET branding", async ({
    page,
  }) => {
    await page.goto("/dashboard/student");
    await expect(page).toHaveURL(/\/login/);
    await expect(
      page.getByText("Rajeev Gandhi Memorial College of Engineering and Technology")
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  });
});
