import { expect, it, vi } from "vitest";
import { collectDnReviews } from "./dn.js";

const { fetchWithRetry } = vi.hoisted(() => ({ fetchWithRetry: vi.fn() }));
vi.mock("../utils/fetch.js", () => ({ fetchWithRetry, sleep: async () => {} }));
vi.spyOn(console, "log").mockImplementation(() => {});

it("stores new DN articles without any of DN's text", async () => {
  fetchWithRetry.mockImplementation(async (url: string) =>
    url.includes("/rss/")
      ? new Response(`<rss><channel><item>
          <title>Testkrogen: En rubrik</title>
          <link>https://www.dn.se/kultur/testkrogen/</link>
          <pubDate>Fri, 13 Mar 2026 15:15:17 +0100</pubDate>
          <description>Hemlig ingress</description>
        </item></channel></rss>`)
      : new Response(
          `<meta property="og:title" content="Testkrogen: En rubrik">
           <meta property="og:description" content="Hemlig ingress">`
        )
  );

  const { articles, warnings } = await collectDnReviews({
    previous: [],
    force: false,
  });
  expect(articles).toHaveLength(1);
  expect(articles[0]).toMatchObject({
    venueName: "Testkrogen",
    publishedAt: "2026-03-13T14:15:17.000Z",
    bodyText: "",
  });
  expect(JSON.stringify(articles)).not.toContain("Hemlig");
  expect(warnings?.[0]).toContain("1 articles have no score yet");
});
