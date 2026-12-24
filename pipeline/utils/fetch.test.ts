import { createServer, type RequestListener, type Server } from "http";
import type { AddressInfo } from "net";
import { afterEach, describe, expect, it } from "vitest";
import { fetchWithRetry, withDeadline } from "./fetch.js";

let server: Server | undefined;
let requests = 0;

async function serve(handler: RequestListener): Promise<string> {
  requests = 0;
  server = createServer((req, res) => {
    requests++;
    handler(req, res);
  });
  await new Promise<void>((done) => server!.listen(0, "127.0.0.1", done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

afterEach(() => {
  server?.closeAllConnections();
  server?.close();
});

describe("fetchWithRetry", () => {
  it("doesn't retry when the answer is final", async () => {
    const url = await serve((_, res) => res.writeHead(403).end());
    await expect(fetchWithRetry(url)).rejects.toThrow("HTTP 403");
    expect(requests).toBe(1);
  });

  it("recognizes a bot check that has a success status", async () => {
    const url = await serve((_, res) =>
      res.writeHead(202, { "x-amzn-waf-action": "challenge" }).end()
    );
    await expect(fetchWithRetry(url)).rejects.toThrow("bot protection");
    expect(requests).toBe(1);
  });

  it("times out when a page stalls halfway", async () => {
    const url = await serve((_, res) => res.writeHead(200).write("<html>"));
    await expect(fetchWithRetry(url, { timeout: 100 }, 0)).rejects.toThrow("timed out");
  });

  it("tells callers where a redirect ended up", async () => {
    const url = await serve((req, res) =>
      req.url === "/old" ? res.writeHead(302, { location: "/new" }).end() : res.end("hello")
    );
    const res = await fetchWithRetry(`${url}/old`);
    expect(await res.text()).toBe("hello");
    expect(res.redirected).toBe(true);
    expect(res.url).toBe(`${url}/new`);
  });
});

it("withDeadline stops later requests from the abandoned task", async () => {
  const url = await serve((_, res) => res.end("ok"));
  let late: Promise<unknown> | undefined;
  const task = withDeadline(20, async () => {
    await new Promise((done) => setTimeout(done, 50));
    late = fetchWithRetry(url);
    await late;
  });
  await expect(task).rejects.toThrow("time limit");
  await new Promise((done) => setTimeout(done, 60));
  await expect(late).rejects.toThrow("time limit");
  expect(requests).toBe(0);
});
