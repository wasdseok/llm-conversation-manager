const test = require("node:test");
const assert = require("node:assert/strict");

require("../src/core.js");
const adapterApi = require("../src/adapters.js");

test("detects only the three supported hosts", () => {
  assert.equal(adapterApi.detectPlatform("chatgpt.com"), "chatgpt");
  assert.equal(adapterApi.detectPlatform("claude.ai"), "claude");
  assert.equal(adapterApi.detectPlatform("gemini.google.com"), "gemini");
  assert.equal(adapterApi.detectPlatform("example.com"), null);
});

test("parses ChatGPT and Claude conversation routes", () => {
  assert.equal(
    adapterApi.adapters.chatgpt.idFromUrl("https://chatgpt.com/c/chat-id?x=1"),
    "chat-id"
  );
  assert.equal(
    adapterApi.adapters.chatgpt.idFromUrl("https://chatgpt.com/g/project/c/nested-id"),
    "nested-id"
  );
  assert.equal(
    adapterApi.adapters.claude.idFromUrl("https://claude.ai/chat/claude-id"),
    "claude-id"
  );
  assert.equal(
    adapterApi.adapters.chatgpt.idFromUrl("https://example.com/c/lookalike"),
    null
  );
  assert.equal(
    adapterApi.adapters.claude.idFromUrl("http://claude.ai/chat/insecure"),
    null
  );
  assert.equal(
    adapterApi.adapters.claude.idFromUrl("https://claude.ai.evil.example/chat/lookalike"),
    null
  );
  assert.equal(
    adapterApi.adapters.chatgpt.idFromUrl("https://user:secret@chatgpt.com/c/credentialed"),
    null
  );
});

test("parses Gemini account-prefix, app, and Gem conversation routes", () => {
  const adapter = adapterApi.adapters.gemini;
  assert.equal(adapter.idFromUrl("https://gemini.google.com/app/app-id"), "app-id");
  assert.equal(adapter.idFromUrl("https://gemini.google.com/u/2/app/account-id"), "account-id");
  assert.equal(adapter.idFromUrl("https://gemini.google.com/u/1/gem/gem-id/chat-id"), "chat-id");
  assert.equal(adapter.idFromUrl("https://gemini.google.com/gem/gem-only"), null);
  assert.equal(adapter.idFromUrl("https://evil.example/app/lookalike"), null);
  assert.equal(adapter.idFromUrl("https://gemini.google.com/app/id/extra"), null);
});

test("context keys separate account, project, and Gem scopes", () => {
  assert.equal(
    adapterApi.adapters.chatgpt.contextKey("https://chatgpt.com/c/a"),
    "https://chatgpt.com/"
  );
  assert.equal(
    adapterApi.adapters.chatgpt.contextKey("https://chatgpt.com/g/team/project/c/a"),
    "https://chatgpt.com/g/team/project"
  );
  assert.equal(
    adapterApi.adapters.gemini.contextKey("https://gemini.google.com/u/2/app/a"),
    "https://gemini.google.com/u/2"
  );
  assert.equal(
    adapterApi.adapters.gemini.contextKey("https://gemini.google.com/u/2/gem/research/a"),
    "https://gemini.google.com/u/2/gem/research"
  );
});

test("cleans provider suffixes without changing the conversation title", () => {
  assert.equal(adapterApi.cleanTitle("Quarterly plan — Claude", "claude"), "Quarterly plan");
  assert.equal(adapterApi.cleanTitle("Gemini - Draft ideas", "gemini"), "Draft ideas");
  assert.equal(adapterApi.cleanTitle("ChatGPT research", "chatgpt"), "ChatGPT research");
});

test("binds export only to the requested active conversation ID", () => {
  function evidenceDocument(activeId) {
    const link = activeId ? {
      href: activeId === "home" ? "https://chatgpt.com/" : `https://chatgpt.com/c/${activeId}`,
      textContent: `Title ${activeId}`,
      closest() { return null; },
      getAttribute(name) {
        if (name === "href") return this.href;
        if (name === "aria-label") return this.textContent;
        return null;
      }
    } : null;
    return {
      title: "Title requested",
      querySelectorAll() { return link ? [link] : []; }
    };
  }
  const scope = {
    parentElement: null,
    closest() { return null; },
    querySelectorAll() { return []; }
  };
  const idFromUrl = adapterApi.adapters.chatgpt.idFromUrl;

  const matching = adapterApi.currentConversationEvidence(
    evidenceDocument("requested"),
    "https://chatgpt.com/c/requested",
    "chatgpt",
    idFromUrl,
    "requested",
    "Title requested",
    scope
  );
  const conflicting = adapterApi.currentConversationEvidence(
    evidenceDocument("other"),
    "https://chatgpt.com/c/requested",
    "chatgpt",
    idFromUrl,
    "requested",
    "Title requested",
    scope
  );
  const titleOnly = adapterApi.currentConversationEvidence(
    evidenceDocument("home"),
    "https://chatgpt.com/c/requested",
    "chatgpt",
    idFromUrl,
    "requested",
    "Title requested",
    scope,
    { freshNavigation: true }
  );

  assert.equal(matching.verified, true);
  assert.equal(conflicting.verified, false);
  assert.equal(conflicting.conflict, true);
  assert.equal(titleOnly.verified, true);
  assert.match(titleOnly.reason, /exact fresh route and page title/i);
});

test("binds export to an exact rendered conversation marker", () => {
  const marker = {
    parentElement: null,
    closest() { return null; },
    getAttribute(name) {
      return name === "data-conversation-id" ? "requested" : null;
    }
  };
  const scope = {
    parentElement: null,
    closest() { return null; },
    querySelectorAll() { return [marker]; }
  };
  const documentRef = {
    title: "Untitled conversation",
    querySelectorAll() { return []; }
  };
  const evidence = adapterApi.currentConversationEvidence(
    documentRef,
    "https://chatgpt.com/c/requested",
    "chatgpt",
    adapterApi.adapters.chatgpt.idFromUrl,
    "requested",
    "Conversation requeste",
    scope
  );
  assert.equal(evidence.verified, true);
});

test("conversation discovery ignores hidden stale history links", () => {
  function linkFixture(id, title, hidden = false) {
    return {
      href: `https://chatgpt.com/c/${id}`,
      textContent: title,
      closest(selector) {
        if (selector === "[hidden], [inert], [aria-hidden='true']") return hidden ? {} : null;
        return null;
      },
      querySelectorAll() { return []; },
      cloneNode() {
        return {
          innerText: title,
          textContent: title,
          querySelectorAll() { return []; }
        };
      },
      getAttribute(name) {
        if (name === "href") return this.href;
        if (name === "aria-label") return title;
        return null;
      }
    };
  }

  const visible = linkFixture("visible-id", "Visible conversation");
  const hidden = linkFixture("hidden-id", "Hidden stale conversation", true);
  const root = {
    closest() { return null; },
    contains() { return false; },
    querySelectorAll() { return [visible, hidden]; }
  };
  const documentRef = {
    querySelectorAll() { return [root]; }
  };

  const collected = adapterApi.adapters.chatgpt.collectLinks(documentRef);
  assert.deepEqual(collected.map(item => item.id), ["visible-id"]);
  assert.equal(collected[0].title, "Visible conversation");
});

test("message text excludes descendants hidden by computed style", () => {
  const documentRef = {
    defaultView: {
      getComputedStyle(element) {
        return {
          display: element.hiddenByStyle ? "none" : "block",
          visibility: "visible",
          opacity: "1"
        };
      }
    }
  };
  const root = { ownerDocument: documentRef, parentElement: null };
  const visibleOriginal = {
    ownerDocument: documentRef,
    parentElement: root,
    closest() { return null; }
  };
  const hiddenOriginal = {
    ownerDocument: documentRef,
    parentElement: root,
    hiddenByStyle: true,
    closest() { return null; }
  };
  const visibleClone = { removed: false, remove() { this.removed = true; } };
  const hiddenClone = { removed: false, remove() { this.removed = true; } };
  const clone = {
    querySelectorAll(selector) {
      return selector === "*" ? [visibleClone, hiddenClone] : [];
    },
    get innerText() {
      return [
        visibleClone.removed ? "" : "Current answer",
        hiddenClone.removed ? "" : "Hidden stale answer"
      ].filter(Boolean).join("\n");
    },
    textContent: ""
  };
  root.querySelectorAll = selector => selector === "*" ? [visibleOriginal, hiddenOriginal] : [];
  root.cloneNode = () => clone;

  assert.equal(adapterApi.elementText(root), "Current answer");
});

test("document extraction stays inside the selected message surface", () => {
  const documentRef = {
    title: "Scoped conversation",
    defaultView: {
      Node: { DOCUMENT_POSITION_FOLLOWING: 4 },
      getComputedStyle() {
        return { display: "block", visibility: "visible", opacity: "1" };
      }
    },
    querySelectorAll(selector) {
      if (selector === "[data-message-author-role='user']") return [inside];
      if (selector === "[data-message-author-role='assistant']") return [outside];
      return [];
    }
  };
  function candidate(id, role, text, order) {
    return {
      id,
      order,
      ownerDocument: documentRef,
      parentElement: null,
      closest() { return null; },
      contains() { return false; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      compareDocumentPosition(other) {
        return this.order < other.order ? 4 : 2;
      },
      getAttribute(name) {
        if (name === "data-message-author-role") return role;
        if (name === "data-message-id") return id;
        return null;
      },
      cloneNode() {
        return {
          innerText: text,
          textContent: text,
          querySelectorAll() { return []; }
        };
      }
    };
  }
  const inside = candidate("inside-message", "user", "Keep me", 1);
  const outside = candidate("outside-message", "assistant", "Exclude me", 2);
  const scope = { contains(element) { return element === inside; } };

  const conversation = adapterApi.adapters.chatgpt.extractFromDocument(
    documentRef,
    "https://chatgpt.com/c/scoped-id",
    { scope }
  );
  assert.deepEqual(conversation.messages.map(message => message.id), ["inside-message"]);
  assert.equal(conversation.messages[0].content, "Keep me");
});

function roleFixture(role, text, id) {
  const attributes = new Map([
    ["data-message-author-role", role],
    ["data-message-id", id]
  ]);
  return {
    getAttribute(name) {
      return attributes.get(name) || null;
    },
    cloneNode() {
      return {
        innerText: text,
        textContent: text,
        querySelectorAll() {
          return [];
        }
      };
    }
  };
}

function turnFixture(index, candidates) {
  return {
    getAttribute(name) {
      return name === "data-testid" ? `conversation-turn-${index}` : null;
    },
    querySelectorAll() {
      return candidates;
    }
  };
}

function chatGptDocumentFixture(turns, { streaming = false } = {}) {
  return {
    querySelector() {
      return streaming ? {} : null;
    },
    querySelectorAll(selector) {
      assert.equal(selector, "article[data-testid^='conversation-turn-']");
      return turns;
    }
  };
}

test("verifies contiguous indexed ChatGPT turns and returns extract-compatible messages", () => {
  const documentRef = chatGptDocumentFixture([
    turnFixture(0, [roleFixture("user", "Hello", "message-user")]),
    turnFixture(1, [roleFixture("assistant", "Hi there", "message-assistant")])
  ]);

  const evidence = adapterApi.chatGptIndexedTurnEvidence(documentRef);

  assert.equal(evidence.verified, true);
  assert.equal(evidence.reason, null);
  assert.equal(evidence.count, 2);
  assert.equal(evidence.lastIndex, 1);
  assert.deepEqual(evidence.messages.map(message => ({
    id: message.id,
    role: message.role,
    content: message.content,
    createdAt: message.createdAt
  })), [
    { id: "message-user", role: "user", content: "Hello", createdAt: null },
    { id: "message-assistant", role: "assistant", content: "Hi there", createdAt: null }
  ]);
});

test("rejects a gap in indexed ChatGPT turns", () => {
  const documentRef = chatGptDocumentFixture([
    turnFixture(0, [roleFixture("user", "First", "m1")]),
    turnFixture(2, [roleFixture("assistant", "Third", "m3")])
  ]);

  const evidence = adapterApi.chatGptIndexedTurnEvidence(documentRef);

  assert.equal(evidence.verified, false);
  assert.match(evidence.reason, /expected ChatGPT turn index 1.*found 2/i);
  assert.deepEqual(evidence.messages, []);
});

test("rejects duplicate indexed ChatGPT turns", () => {
  const documentRef = chatGptDocumentFixture([
    turnFixture(0, [roleFixture("user", "First", "m1")]),
    turnFixture(0, [roleFixture("assistant", "Duplicate", "m2")])
  ]);

  const evidence = adapterApi.chatGptIndexedTurnEvidence(documentRef);

  assert.equal(evidence.verified, false);
  assert.match(evidence.reason, /duplicate ChatGPT turn index 0/i);
});

test("rejects indexed ChatGPT turns with ambiguous roles or empty text", () => {
  const ambiguous = adapterApi.chatGptIndexedTurnEvidence(chatGptDocumentFixture([
    turnFixture(0, [
      roleFixture("user", "Question", "m1"),
      roleFixture("assistant", "Answer", "m2")
    ])
  ]));
  const empty = adapterApi.chatGptIndexedTurnEvidence(chatGptDocumentFixture([
    turnFixture(0, [roleFixture("assistant", " \u200b ", "m1")])
  ]));

  assert.equal(ambiguous.verified, false);
  assert.match(ambiguous.reason, /exactly one user or assistant role candidate/i);
  assert.equal(empty.verified, false);
  assert.match(empty.reason, /no message text/i);
});

test("rejects an indexed turn whose only role element is CSS-hidden", () => {
  const hiddenRole = roleFixture("assistant", "Hidden stale answer", "m1");
  hiddenRole.closest = () => null;
  hiddenRole.parentElement = null;
  hiddenRole.ownerDocument = {
    defaultView: {
      getComputedStyle() {
        return { display: "none", visibility: "visible", opacity: "1" };
      }
    }
  };
  const evidence = adapterApi.chatGptIndexedTurnEvidence(chatGptDocumentFixture([
    turnFixture(0, [hiddenRole])
  ]));
  assert.equal(evidence.verified, false);
  assert.match(evidence.reason, /no message text|no rendered message text/i);
});

test("rejects indexed ChatGPT evidence while streaming is indicated", () => {
  const documentRef = chatGptDocumentFixture([
    turnFixture(0, [roleFixture("assistant", "Partial", "m1")])
  ], { streaming: true });

  const evidence = adapterApi.chatGptIndexedTurnEvidence(documentRef);

  assert.equal(evidence.verified, false);
  assert.match(evidence.reason, /still streaming/i);
  assert.equal(evidence.count, 0);
});

test("ignores hidden stale ChatGPT turns when evaluating indexed evidence", () => {
  const hiddenTurn = turnFixture(0, [roleFixture("assistant", "Stale", "old-message")]);
  hiddenTurn.closest = () => ({ hidden: true });
  const evidence = adapterApi.chatGptIndexedTurnEvidence(
    chatGptDocumentFixture([hiddenTurn])
  );

  assert.equal(evidence.verified, false);
  assert.match(evidence.reason, /no indexed ChatGPT turns/i);
});

test("ignores stale turns hidden by an ancestor's computed style", () => {
  const hiddenTurn = turnFixture(0, [roleFixture("assistant", "Stale", "old-message")]);
  let cursor = hiddenTurn;
  let hiddenAncestor = null;
  for (let depth = 0; depth < 30; depth += 1) {
    const ancestor = { parentElement: null };
    cursor.parentElement = ancestor;
    cursor = ancestor;
    hiddenAncestor = ancestor;
  }
  hiddenTurn.ownerDocument = {
    defaultView: {
      getComputedStyle(element) {
        return {
          display: element === hiddenAncestor ? "none" : "block",
          visibility: "visible",
          opacity: "1"
        };
      }
    }
  };
  const evidence = adapterApi.chatGptIndexedTurnEvidence(
    chatGptDocumentFixture([hiddenTurn])
  );

  assert.equal(evidence.verified, false);
  assert.match(evidence.reason, /no indexed ChatGPT turns/i);
});
