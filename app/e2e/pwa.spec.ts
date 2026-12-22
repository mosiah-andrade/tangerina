import { expect, test } from "@playwright/test";

test.describe("PWA e funcionamento offline", () => {
  test("publica manifesto instalável e fallback offline", async ({ page }) => {
    await page.goto("/");

    const manifestLink = page.locator('link[rel="manifest"]');
    await expect(manifestLink).toHaveAttribute(
      "href",
      "/manifest.webmanifest",
    );

    const manifestResponse = await page.request.get("/manifest.webmanifest");
    expect(manifestResponse.ok()).toBeTruthy();

    const manifest = await manifestResponse.json();
    expect(manifest.name).toBe("Tangerina Financeiro");
    expect(manifest.short_name).toBe("Tangerina");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          src: "/favicon.svg",
          type: "image/svg+xml",
        }),
      ]),
    );

    const serviceWorkerResponse = await page.request.get("/sw.js");
    expect(serviceWorkerResponse.ok()).toBeTruthy();

    const serviceWorkerSource = await serviceWorkerResponse.text();
    expect(serviceWorkerSource).toContain(
      'const CACHE_PREFIX = "tangerina-pwa";',
    );
    expect(serviceWorkerSource).toContain('const CACHE_VERSION = "v1";');
    expect(serviceWorkerSource).toContain("const PAGE_CACHE =");

    const offlineResponse = await page.request.get("/offline.html");
    expect(offlineResponse.ok()).toBeTruthy();
    expect(await offlineResponse.text()).toContain("Você está sem conexão");
  });

  test("mantém a tela inicial disponível após carregamento e perda de conexão", async ({
    page,
    context,
  }) => {
    await page.goto("/");

    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
    });

    await page.reload();
    await page.waitForFunction(() =>
      Boolean(navigator.serviceWorker.controller),
    );

    await context.setOffline(true);
    await page.reload();

    await expect(
      page.getByRole("heading", { name: /suas finanças/i }),
    ).toBeVisible();
  });
});
