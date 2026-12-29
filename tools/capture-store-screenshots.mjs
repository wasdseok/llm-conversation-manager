// Captures the Store screenshots from the real, unmodified extension UI running
// on tests/fixture-store.html. Needs Node 22+ and Chrome; no npm packages.
// Usage: node tools/capture-store-screenshots.mjs [path-to-chrome]
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chromePath = process.argv[2] || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

const server = http.createServer(async (request, response) => {
  const file = path.join(project, new URL(request.url, "http://localhost").pathname);
  try {
    if (!file.startsWith(project + path.sep)) throw new Error("outside project");
    const body = await readFile(file);
    response.writeHead(200, { "content-type": `${types[path.extname(file)] || "application/octet-stream"}; charset=utf-8` });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));

const profile = await mkdtemp(path.join(os.tmpdir(), "llmcm-shots-"));
const browser = spawn(chromePath, [
  "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
  "--no-first-run", "--hide-scrollbars", "about:blank"
], { stdio: "ignore" });

async function until(check, label) {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    const value = await check().catch(() => null);
    if (value) return value;
    await sleep(200);
  }
  throw new Error(`Timed out: ${label}`);
}

async function capture(port, language, directory, query) {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const waiting = new Map();
  let sequence = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    const entry = waiting.get(message.id);
    if (!entry) return;
    waiting.delete(message.id);
    message.error ? entry.reject(new Error(message.error.message)) : entry.resolve(message.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++sequence, { resolve, reject });
    socket.send(JSON.stringify({ id: sequence, method, params }));
  });

  // The UI lives in a closed shadow root, which the DevTools DOM can still see.
  async function find(selector) {
    const { root } = await send("DOM.getDocument", { depth: -1, pierce: true });
    const queue = [root];
    while (queue.length) {
      const node = queue.shift();
      for (const shadow of node.shadowRoots || []) {
        const { nodeIds } = await send("DOM.querySelectorAll", { nodeId: shadow.nodeId, selector });
        if (nodeIds.length) return nodeIds;
      }
      queue.push(...(node.children || []));
    }
    return [];
  }
  async function html(selector) {
    const [nodeId] = await find(selector);
    return nodeId ? (await send("DOM.getOuterHTML", { nodeId })).outerHTML : "";
  }
  async function click(selector, index = 0) {
    const nodeId = (await find(selector))[index];
    if (!nodeId) throw new Error(`Not found: ${selector}`);
    const { model } = await send("DOM.getBoxModel", { nodeId });
    const x = (model.border[0] + model.border[4]) / 2;
    const y = (model.border[1] + model.border[5]) / 2;
    for (const type of ["mousePressed", "mouseReleased"]) {
      await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
    }
    await sleep(250);
  }
  async function shoot(name) {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 5, y: 795 });
    await sleep(400);
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    await writeFile(path.join(directory, name), Buffer.from(data, "base64"));
  }

  await mkdir(directory, { recursive: true });
  await send("Page.enable");
  await send("DOM.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  const { userAgent } = await send("Browser.getVersion");
  await send("Emulation.setUserAgentOverride", { userAgent, acceptLanguage: language });
  await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/tests/fixture-store.html` });

  await until(async () => (await find("[data-action='open']")).length, "launcher");
  await click("[data-action='open']");
  await click("[data-action='scan']");
  await until(async () => /안정화|two stable passes/.test(await html("[data-role='status']")), "scan finished");
  for (const index of [1, 2, 4]) await click("[data-role='list'] input[type='checkbox']", index);
  await shoot("screenshot-01-manager-1280x800.png");

  await click("[data-action='clear']");
  await click("[data-role='search']");
  await send("Input.insertText", { text: query });
  await sleep(300);
  await click("[data-action='select-filtered']");
  await shoot("screenshot-03-search-select-1280x800.png");

  await click("[data-action='delete']");
  await until(async () => (await find("[data-action='confirm-delete']")).length, "confirmation");
  await shoot("screenshot-02-delete-confirmation-1280x800.png");
  socket.close();
}

try {
  const port = await until(
    async () => (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0],
    "Chrome start"
  );
  const assets = path.join(project, "store-assets");
  await capture(port, "ko-KR", assets, "여행");
  await capture(port, "en-US", path.join(assets, "en"), "trip");
  console.log("Captured Store screenshots (Korean and English).");
} finally {
  const exited = new Promise(resolve => browser.once("exit", resolve));
  browser.kill();
  await exited;
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => {});
}
