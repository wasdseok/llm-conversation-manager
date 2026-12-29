(() => {
  "use strict";

  const namespace = globalThis.LLMCM = globalThis.LLMCM || {};
  const SCHEMA_VERSION = 1;

  function normalizeRole(role) {
    const value = String(role || "").trim().toLowerCase();
    if (["human", "user", "requester"].includes(value)) return "user";
    if (["assistant", "model", "ai", "bot", "claude", "gemini"].includes(value)) return "assistant";
    if (["system", "developer", "tool"].includes(value)) return value;
    return value || "unknown";
  }

  function textFromValue(value, seen = new WeakSet()) {
    if (value == null) return "";
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "boolean") return String(value);

    if (Array.isArray(value)) {
      return value
        .map(item => textFromValue(item, seen))
        .filter(Boolean)
        .join("\n");
    }

    if (typeof value !== "object") return "";
    if (seen.has(value)) return "";
    seen.add(value);

    const directKeys = ["text", "value", "caption", "transcript"];
    for (const key of directKeys) {
      if (typeof value[key] === "string" && value[key].trim()) return value[key];
    }

    const nestedKeys = ["parts", "content", "children", "items"];
    for (const key of nestedKeys) {
      if (value[key] != null) {
        const nested = textFromValue(value[key], seen);
        if (nested.trim()) return nested;
      }
    }

    if (value.type === "image" || value.type === "image_asset_pointer") return "[Image]";
    if (value.type === "file" || value.type === "file_attachment") return "[File]";
    return "";
  }

  function asIso(value) {
    if (value == null || value === "") return null;
    let date;
    if (typeof value === "number") {
      date = new Date(value < 1e12 ? value * 1000 : value);
    } else {
      date = new Date(value);
    }
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  function normalizeMessage(message, index) {
    const source = message || {};
    return {
      id: String(source.id || source.uuid || `message-${index + 1}`),
      role: normalizeRole(source.role || source.sender || source.author?.role),
      content: textFromValue(source.content ?? source.text ?? source.parts).trim(),
      createdAt: asIso(source.createdAt ?? source.created_at ?? source.timestamp ?? source.create_time),
      metadata: source.metadata && typeof source.metadata === "object" ? source.metadata : {}
    };
  }

  function normalizeConversation(conversation, platform) {
    const source = conversation || {};
    const messages = Array.isArray(source.messages) ? source.messages : [];
    return {
      schemaVersion: SCHEMA_VERSION,
      id: String(source.id || source.uuid || ""),
      platform: String(source.platform || platform || "unknown"),
      title: String(source.title || source.name || "Untitled conversation").trim(),
      url: String(source.url || ""),
      createdAt: asIso(source.createdAt ?? source.created_at ?? source.create_time),
      updatedAt: asIso(source.updatedAt ?? source.updated_at ?? source.update_time),
      messages: messages
        .map(normalizeMessage)
        .filter(message => message.content || message.role !== "unknown"),
      metadata: source.metadata && typeof source.metadata === "object" ? source.metadata : {}
    };
  }

  function renderedMessageKey(message) {
    const contentKey = `${message?.role || "unknown"}\u0000${message?.content || ""}`;
    if (message?.id && !String(message.id).startsWith("rendered-")) {
      return `id:${message.id}\u0000${contentKey}`;
    }
    return `content:${contentKey}`;
  }

  function forwardMessageKey(message) {
    const contentKey = renderedMessageKey(message);
    if (contentKey.startsWith("id:")) return contentKey;
    if (message?._renderedElementToken != null) {
      const position = Number.isFinite(message?._renderedElementPosition)
        ? `\u0000position:${Math.round(message._renderedElementPosition)}`
        : "";
      return `element:${message._renderedElementToken}${position}\u0000${contentKey}`;
    }
    return contentKey;
  }

  function isMessageWindowContained(messages, piece) {
    const accumulatedKeys = (messages || []).map(renderedMessageKey);
    const incomingKeys = (piece || []).map(renderedMessageKey);
    if (incomingKeys.length === 0) return true;
    if (incomingKeys.length > accumulatedKeys.length) return false;
    for (let start = 0; start <= accumulatedKeys.length - incomingKeys.length; start += 1) {
      if (incomingKeys.every((key, index) => accumulatedKeys[start + index] === key)) return true;
    }
    return false;
  }

  function hasStableForwardMessageKey(message) {
    return Boolean(message?.id && !String(message.id).startsWith("rendered-"))
      || message?._renderedElementToken != null;
  }

  function mergeForwardMessageWindowDetailed(messages, piece, options = {}) {
    const accumulated = Array.isArray(messages) ? messages : [];
    const incoming = Array.isArray(piece) ? piece : [];
    const hadStableKeys = accumulated.some(hasStableForwardMessageKey)
      || incoming.some(hasStableForwardMessageKey);
    if (incoming.length === 0) {
      return { messages: accumulated, overlap: 0, appended: 0, hadStableKeys };
    }
    if (accumulated.length === 0) {
      return {
        messages: incoming.slice(),
        overlap: 0,
        appended: incoming.length,
        hadStableKeys
      };
    }
    const accumulatedKeys = accumulated.map(forwardMessageKey);
    const incomingKeys = incoming.map(forwardMessageKey);
    const maximumOverlap = Math.min(accumulatedKeys.length, incomingKeys.length);

    for (let overlap = maximumOverlap; overlap > 0; overlap -= 1) {
      const suffixStart = accumulatedKeys.length - overlap;
      const matches = incomingKeys
        .slice(0, overlap)
        .every((key, index) => accumulatedKeys[suffixStart + index] === key);
      if (!matches) continue;
      return {
        messages: accumulated.concat(incoming.slice(overlap)),
        overlap,
        appended: incoming.length - overlap,
        hadStableKeys
      };
    }
    return {
      messages: accumulated.concat(incoming),
      overlap: 0,
      appended: incoming.length,
      hadStableKeys
    };
  }

  function mergeForwardMessageWindow(messages, piece, options = {}) {
    return mergeForwardMessageWindowDetailed(messages, piece, options).messages;
  }

  function mergeForwardMessageWindowSafely(messages, piece, options = {}) {
    const accumulated = Array.isArray(messages) ? messages : [];
    const incoming = Array.isArray(piece) ? piece : [];
    const detailed = mergeForwardMessageWindowDetailed(accumulated, incoming, options);
    if (accumulated.length === 0 || incoming.length === 0 || detailed.overlap > 0) {
      return { ...detailed, safe: true, remountedSameWindow: false };
    }
    return { ...detailed, safe: false, remountedSameWindow: false };
  }

  function sameMessageSequence(left, right) {
    const leftKeys = (left || []).map(renderedMessageKey);
    const rightKeys = (right || []).map(renderedMessageKey);
    return leftKeys.length === rightKeys.length
      && leftKeys.every((key, index) => key === rightKeys[index]);
  }

  function setSelectionForIds(selectedIds, targetIds, shouldSelect) {
    const next = new Set(selectedIds || []);
    for (const value of targetIds || []) {
      const id = String(value || "");
      if (!id) continue;
      if (shouldSelect) next.add(id);
      else next.delete(id);
    }
    return next;
  }

  function titleMatchesSearch(title, query) {
    const normalizedQuery = String(query || "").trim().toLocaleLowerCase();
    if (!normalizedQuery) return true;
    return String(title || "").toLocaleLowerCase().includes(normalizedQuery);
  }

  function sameStringSet(left, right) {
    const leftValues = Array.from(new Set(left || []), value => String(value)).sort();
    const rightValues = Array.from(new Set(right || []), value => String(value)).sort();
    return leftValues.length === rightValues.length
      && leftValues.every((value, index) => value === rightValues[index]);
  }

  function serializeJsonl(conversations) {
    return conversations.map(item => JSON.stringify(item)).join("\n") + "\n";
  }

  function markdownEscape(value) {
    return String(value || "").replace(/\\/g, "\\\\").replace(/([*_`[\]<>])/g, "\\$1");
  }

  function markdownBody(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\\/g, "\\\\")
      .replace(/([`*_{}\[\]()#+\-.!|])/g, "\\$1");
  }

  function serializeMarkdown(conversations) {
    return conversations.map(conversation => {
      const lines = [
        `# ${markdownEscape(conversation.title)}`,
        "",
        `- Platform: ${markdownEscape(conversation.platform)}`,
        `- Conversation ID: ${markdownEscape(conversation.id)}`,
        `- URL: ${conversation.url || "n/a"}`,
        `- Created: ${conversation.createdAt || "n/a"}`,
        `- Updated: ${conversation.updatedAt || "n/a"}`,
        ""
      ];

      for (const message of conversation.messages) {
        const label = message.role === "user"
          ? "User"
          : message.role === "assistant"
            ? "Assistant"
            : message.role.charAt(0).toUpperCase() + message.role.slice(1);
        lines.push(`## ${label}`, "", markdownBody(message.content), "");
      }

      return lines.join("\n").trimEnd();
    }).join("\n\n---\n\n") + "\n";
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function serializeHtml(conversations) {
    const sections = conversations.map(conversation => {
      const messages = conversation.messages.map(message => `
        <article class="message ${escapeHtml(message.role)}">
          <h2>${escapeHtml(message.role)}</h2>
          <pre>${escapeHtml(message.content)}</pre>
        </article>`).join("");

      return `
      <section class="conversation">
        <h1>${escapeHtml(conversation.title)}</h1>
        <dl>
          <dt>Platform</dt><dd>${escapeHtml(conversation.platform)}</dd>
          <dt>Conversation ID</dt><dd>${escapeHtml(conversation.id)}</dd>
          <dt>URL</dt><dd>${escapeHtml(conversation.url || "n/a")}</dd>
          <dt>Created</dt><dd>${escapeHtml(conversation.createdAt || "n/a")}</dd>
          <dt>Updated</dt><dd>${escapeHtml(conversation.updatedAt || "n/a")}</dd>
        </dl>
        ${messages}
      </section>`;
    }).join("\n");

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
  <title>Exported LLM conversations</title>
  <style>
    :root { color-scheme: light dark; font: 16px/1.55 system-ui, sans-serif; }
    body { max-width: 920px; margin: 0 auto; padding: 32px 20px 80px; }
    .conversation { margin: 0 0 64px; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; opacity: .75; }
    dt { font-weight: 700; }
    dd { margin: 0; overflow-wrap: anywhere; }
    .message { border: 1px solid color-mix(in srgb, currentColor 18%, transparent); border-radius: 14px; padding: 16px; margin: 16px 0; }
    .message.user { background: color-mix(in srgb, #2563eb 8%, transparent); }
    .message h2 { margin: 0 0 10px; font-size: .8rem; text-transform: uppercase; letter-spacing: .08em; opacity: .7; }
    pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; }
  </style>
</head>
<body>${sections}
</body>
</html>`;
  }

  function sanitizeFilename(value) {
    const normalized = String(value || "llm-conversations")
      .normalize("NFKD")
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^[.-]+|[.-]+$/g, "")
      .slice(0, 80);
    return normalized || "llm-conversations";
  }

  function buildFilename(conversations, format, now = new Date()) {
    const extension = format === "markdown" ? "md" : format;
    const stem = conversations.length === 1
      ? sanitizeFilename(conversations[0].title)
      : `llm-conversations-${now.toISOString().replace(/[:.]/g, "-")}`;
    return `${stem}.${extension}`;
  }

  function serialize(conversations, format) {
    if (format === "jsonl") {
      return { body: serializeJsonl(conversations), mime: "application/x-ndjson;charset=utf-8" };
    }
    if (format === "markdown") {
      return { body: serializeMarkdown(conversations), mime: "text/markdown;charset=utf-8" };
    }
    if (format === "html") {
      return { body: serializeHtml(conversations), mime: "text/html;charset=utf-8" };
    }
    throw new Error(`Unsupported export format: ${format}`);
  }

  function triggerDownload(conversations, format) {
    const serialized = serialize(conversations, format);
    const blob = new Blob([serialized.body], { type: serialized.mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = buildFilename(conversations, format);
    anchor.hidden = true;
    document.documentElement.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return anchor.download;
  }

  function sleep(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException("Operation aborted", "AbortError"));
        return;
      }
      const timer = setTimeout(resolve, ms);
      signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(new DOMException("Operation aborted", "AbortError"));
      }, { once: true });
    });
  }

  async function mapLimitSettledOrdered(items, limit, worker, options = {}) {
    const source = Array.from(items || []);
    const concurrency = Number(limit);
    if (!Number.isInteger(concurrency) || concurrency < 1) {
      throw new RangeError("limit must be a positive integer");
    }
    if (typeof worker !== "function") throw new TypeError("worker must be a function");

    const signal = options?.signal;
    const onSettled = options?.onSettled;
    const total = source.length;
    const results = new Array(total);
    let nextIndex = 0;
    let completed = 0;

    function settle(index, result) {
      results[index] = result;
      completed += 1;
      if (typeof onSettled === "function") {
        onSettled(completed, total, index, result);
      }
    }

    function rejectNotStarted() {
      while (nextIndex < total) {
        const index = nextIndex;
        nextIndex += 1;
        settle(index, {
          status: "rejected",
          reason: new DOMException("Operation aborted", "AbortError")
        });
      }
    }

    if (signal?.aborted) {
      rejectNotStarted();
      return results;
    }

    const onAbort = () => rejectNotStarted();
    signal?.addEventListener("abort", onAbort, { once: true });

    async function runWorker() {
      while (nextIndex < total && !signal?.aborted) {
        const index = nextIndex;
        nextIndex += 1;
        let result;
        try {
          result = { status: "fulfilled", value: await worker(source[index], index) };
        } catch (reason) {
          result = { status: "rejected", reason };
        }
        settle(index, result);
      }
    }

    try {
      const workerCount = Math.min(concurrency, total);
      await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
      if (signal?.aborted) rejectNotStarted();
      return results;
    } finally {
      signal?.removeEventListener("abort", onAbort);
    }
  }

  const api = {
    SCHEMA_VERSION,
    asIso,
    buildFilename,
    escapeHtml,
    normalizeConversation,
    normalizeMessage,
    normalizeRole,
    markdownBody,
    isMessageWindowContained,
    mergeForwardMessageWindow,
    mergeForwardMessageWindowDetailed,
    mergeForwardMessageWindowSafely,
    mapLimitSettledOrdered,
    sanitizeFilename,
    serialize,
    serializeHtml,
    serializeJsonl,
    serializeMarkdown,
    setSelectionForIds,
    sameStringSet,
    sameMessageSequence,
    sleep,
    textFromValue,
    titleMatchesSearch,
    triggerDownload
  };

  namespace.core = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
