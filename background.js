"use strict";

const PLATFORM_HOSTS = {
  chatgpt: "chatgpt.com",
  claude: "claude.ai",
  gemini: "gemini.google.com"
};

const PLATFORM_PATHS = {
  chatgpt: /\/c\/([^/?#]+)\/?$/,
  claude: /\/chat\/([^/?#]+)\/?$/,
  gemini: /\/(?:app\/([^/?#]+)|gem\/[^/?#]+\/([^/?#]+))\/?$/
};

function createSemaphore(limit) {
  let available = limit;
  const waiters = [];

  async function acquire() {
    if (available > 0) {
      available -= 1;
      return;
    }
    await new Promise(resolve => waiters.push(resolve));
  }

  function release() {
    const next = waiters.shift();
    if (next) next();
    else available += 1;
  }

  return async operation => {
    await acquire();
    try {
      return await operation();
    } finally {
      release();
    }
  };
}

const withExportPermit = createSemaphore(2);
const withDeletePermit = createSemaphore(1);

function validateTarget(message) {
  const host = PLATFORM_HOSTS[message.platform];
  const pathPattern = PLATFORM_PATHS[message.platform];
  if (!host || !pathPattern) throw new Error("Unsupported platform");
  const target = new URL(message.url);
  const match = target.pathname.match(pathPattern);
  const routeId = match?.slice(1).find(Boolean) || null;
  if (
    target.protocol !== "https:"
    || target.hostname !== host
    || target.port
    || target.username
    || target.password
    || !routeId
    || routeId !== message.conversation?.id
    || message.conversation?.platform !== message.platform
  ) {
    throw new Error("Blocked an invalid conversation URL");
  }
  return target.href;
}

async function waitForTabComplete(tabId, timeoutMs = 30_000) {
  await new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timeout);
      chrome.tabs.onUpdated.removeListener(listener);
    };
    const finish = error => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const timeout = setTimeout(() => {
      finish(new Error("Conversation tab did not finish loading"));
    }, timeoutMs);

    function listener(updatedTabId, changeInfo) {
      if (updatedTabId !== tabId || changeInfo.status !== "complete") return;
      finish();
    }
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.get(tabId)
      .then(tab => {
        if (tab.status === "complete") finish();
      })
      .catch(finish);
  });
}

function withTimeout(promise, timeoutMs, message) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(message)), timeoutMs);
    promise.then(
      value => {
        clearTimeout(timeout);
        resolve(value);
      },
      error => {
        clearTimeout(timeout);
        reject(error);
      }
    );
  });
}

async function sendWithRetry(tabId, command, timeoutMs = 25_000, responseTimeoutMs = 180_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      return await withTimeout(
        chrome.tabs.sendMessage(tabId, command),
        responseTimeoutMs,
        "The page operation did not respond in time"
      );
    } catch (error) {
      if (/did not respond in time/i.test(error.message || "")) throw error;
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 350));
    }
  }
  throw lastError || new Error("The conversation page did not become ready");
}

async function runInTemporaryTab(message, sender, url) {
  const tab = await chrome.tabs.create({
    url,
    active: false,
    openerTabId: sender.tab?.id
  });

  try {
    await waitForTabComplete(tab.id);
    let result;
    if (message.type === "LLMCM_OPEN_AND_EXTRACT") {
      result = await sendWithRetry(tab.id, {
          type: "LLMCM_EXTRACT_CURRENT",
          platform: message.platform,
          expectedId: message.conversation.id,
          expectedTitle: message.conversation.title,
          expectedNavigationUrl: url,
          freshNavigation: true
        });
    } else {
      const ready = await sendWithRetry(
        tab.id,
        { type: "LLMCM_PING", platform: message.platform },
        25_000,
        5_000
      );
      if (!ready?.ok) throw new Error("The delete page did not pass its platform check");
      try {
        result = await withTimeout(
          chrome.tabs.sendMessage(tab.id, {
          type: "LLMCM_DELETE_CURRENT",
          platform: message.platform,
          conversation: message.conversation
          }),
          90_000,
          "The delete operation did not respond in time"
        );
        if (!result?.ok) throw new Error(result?.error || "The site delete operation failed");
        if (result.result?.ok && result.result.requiresIndependentProbe) {
          await new Promise(resolve => setTimeout(resolve, 2_500));
          await chrome.tabs.update(tab.id, { url });
          await waitForTabComplete(tab.id, 45_000);
          const probeReady = await sendWithRetry(
            tab.id,
            { type: "LLMCM_PING", platform: message.platform },
            25_000,
            5_000
          );
          if (!probeReady?.ok) throw new Error("The reloaded page did not pass its platform check");
          const probeResponse = await sendWithRetry(tab.id, {
            type: "LLMCM_PROBE_DELETION",
            platform: message.platform,
            expectedId: message.conversation.id,
            priorEvidence: result.result.priorEvidence || null
          }, 25_000, 45_000);
          if (!probeResponse?.ok) throw new Error(probeResponse?.error || "Deletion probe failed");
          if (probeResponse.probe?.deleted === true && probeResponse.probe?.definitive) {
            result = { ok: true, result: { ok: true } };
          } else if (probeResponse.probe?.deleted === false && probeResponse.probe?.definitive) {
            result = {
              ok: true,
              result: {
                ok: false,
                reason: probeResponse.probe.reason || "The conversation still exists after reload"
              }
            };
          } else {
            result = {
              ok: true,
              result: {
                ok: false,
                indeterminateAfterCommit: true,
                reason: probeResponse.probe?.reason || "Deletion could not be confirmed after reload"
              }
            };
          }
        }
      } catch (error) {
        return {
          ok: false,
          indeterminateAfterCommit: true,
          error: `The delete command was dispatched, but its result is uncertain: ${error.message || String(error)}`
        };
      }
    }
    if (!result?.ok) throw new Error(result?.error || "The site operation failed");
    return result;
  } finally {
    try {
      await chrome.tabs.remove(tab.id);
    } catch {
      // The user may have closed the temporary tab first.
    }
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "LLMCM_EXPORT_DELAY") {
    if (sender.id !== chrome.runtime.id) {
      sendResponse({ ok: false, error: "Untrusted delay sender" });
      return false;
    }
    try {
      const senderUrl = new URL(sender.url || sender.tab?.url || "");
      if (
        senderUrl.protocol !== "https:"
        || senderUrl.hostname !== PLATFORM_HOSTS[message.platform]
      ) throw new Error("Delay sender platform mismatch");
      const delayMs = Math.max(0, Math.min(500, Number(message.delayMs) || 0));
      setTimeout(() => sendResponse({ ok: true }), delayMs);
      return true;
    } catch (error) {
      sendResponse({ ok: false, error: error.message || String(error) });
      return false;
    }
  }

  if (!message || ![
    "LLMCM_OPEN_AND_EXTRACT",
    "LLMCM_OPEN_AND_DELETE"
  ].includes(message.type)) return false;

  if (sender.id !== chrome.runtime.id) {
    sendResponse({ ok: false, error: "Untrusted message sender" });
    return false;
  }
  try {
    const senderUrl = new URL(sender.url || sender.tab?.url || "");
    if (senderUrl.hostname !== PLATFORM_HOSTS[message.platform] || senderUrl.protocol !== "https:") {
      sendResponse({ ok: false, error: "Message platform does not match the sender tab" });
      return false;
    }
  } catch {
    sendResponse({ ok: false, error: "Missing trusted sender tab" });
    return false;
  }

  let url;
  try {
    url = validateTarget(message);
  } catch (error) {
    sendResponse({ ok: false, error: error.message || String(error) });
    return false;
  }

  const withPermit = message.type === "LLMCM_OPEN_AND_EXTRACT"
    ? withExportPermit
    : withDeletePermit;

  withPermit(() => runInTemporaryTab(message, sender, url))
    .then(sendResponse)
    .catch(error => sendResponse({
      ok: false,
      error: error.message || String(error),
      indeterminateAfterCommit: Boolean(error.indeterminateAfterCommit)
    }));
  return true;
});
