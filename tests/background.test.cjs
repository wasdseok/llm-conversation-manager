const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("background limits temporary export tabs to two and deletion tabs to one", async () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "background.js"), "utf8");
  let listener = null;
  let nextTabId = 1;
  const tabsById = new Map();
  const active = { export: 0, delete: 0 };
  const maximum = { export: 0, delete: 0, total: 0 };
  const exportCommands = [];

  const chrome = {
    runtime: {
      id: "fixture-extension",
      onMessage: {
        addListener(value) {
          listener = value;
        }
      }
    },
    tabs: {
      onUpdated: { addListener() {}, removeListener() {} },
      async create(options) {
        const id = nextTabId;
        nextTabId += 1;
        const kind = /\/c\/delete-/.test(options.url) ? "delete" : "export";
        tabsById.set(id, { id, status: "complete", url: options.url, kind });
        active[kind] += 1;
        maximum[kind] = Math.max(maximum[kind], active[kind]);
        maximum.total = Math.max(maximum.total, active.export + active.delete);
        return tabsById.get(id);
      },
      async get(id) {
        return tabsById.get(id);
      },
      async sendMessage(id, message) {
        await new Promise(resolve => setTimeout(resolve, 25));
        if (message.type === "LLMCM_PING") return { ok: true };
        if (message.type === "LLMCM_DELETE_CURRENT") {
          return { ok: true, result: { ok: true } };
        }
        exportCommands.push(message);
        return {
          ok: true,
          conversation: {
            id: message.expectedId,
            platform: "chatgpt",
            title: message.expectedId,
            url: `https://chatgpt.com/c/${message.expectedId}`,
            messages: [{ role: "assistant", content: "fixture" }]
          }
        };
      },
      async remove(id) {
        const tab = tabsById.get(id);
        if (!tab) return;
        active[tab.kind] -= 1;
        tabsById.delete(id);
      },
      async update() {
        throw new Error("The successful delete fixture must not need a reload probe");
      }
    }
  };

  vm.runInNewContext(source, {
    chrome,
    URL,
    Promise,
    Error,
    setTimeout,
    clearTimeout
  }, { filename: "background.js" });
  assert.equal(typeof listener, "function");

  await new Promise((resolve, reject) => {
    const keptOpen = listener({
      type: "LLMCM_EXPORT_DELAY",
      platform: "chatgpt",
      delayMs: 5
    }, {
      id: "fixture-extension",
      url: "https://chatgpt.com/c/delay-fixture"
    }, response => response?.ok ? resolve() : reject(new Error(response?.error || "Delay failed")));
    assert.equal(keptOpen, true);
  });
  let blockedDelay = null;
  const blockedKeptOpen = listener({
    type: "LLMCM_EXPORT_DELAY",
    platform: "chatgpt",
    delayMs: 5
  }, {
    id: "fixture-extension",
    url: "https://example.com/c/not-trusted"
  }, response => {
    blockedDelay = response;
  });
  assert.equal(blockedKeptOpen, false);
  assert.equal(blockedDelay?.ok, false);

  const invoke = (type, id) => new Promise((resolve, reject) => {
    const message = {
      type,
      platform: "chatgpt",
      url: `https://chatgpt.com/c/${id}`,
      conversation: { id, platform: "chatgpt", title: id, url: `https://chatgpt.com/c/${id}` }
    };
    const keptOpen = listener(message, {
      id: "fixture-extension",
      url: "https://chatgpt.com/"
    }, response => {
      if (response?.ok) resolve(response);
      else reject(new Error(response?.error || "Fixture operation failed"));
    });
    assert.equal(keptOpen, true);
  });

  await Promise.all([
    ...Array.from({ length: 6 }, (_, index) => (
      invoke("LLMCM_OPEN_AND_EXTRACT", `export-${index}`)
    )),
    ...Array.from({ length: 3 }, (_, index) => (
      invoke("LLMCM_OPEN_AND_DELETE", `delete-${index}`)
    ))
  ]);

  assert.deepEqual(maximum, { export: 2, delete: 1, total: 3 });
  assert.deepEqual(active, { export: 0, delete: 0 });
  assert.equal(tabsById.size, 0);
  assert.equal(exportCommands.length, 6);
  assert.equal(exportCommands.every(command => (
    command.freshNavigation === true
    && command.expectedNavigationUrl === `https://chatgpt.com/c/${command.expectedId}`
  )), true);
});
