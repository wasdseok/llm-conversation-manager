const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../src/core.js");

test("normalizes roles, timestamps, and nested text", () => {
  const conversation = core.normalizeConversation({
    id: "abc",
    title: "Example",
    created_at: 1_700_000_000,
    messages: [
      { uuid: "m1", sender: "human", content: [{ type: "text", text: "Hello" }] },
      { uuid: "m2", sender: "model", content: { parts: ["Hi", { text: "there" }] } }
    ]
  }, "claude");

  assert.equal(conversation.platform, "claude");
  assert.equal(conversation.createdAt, "2023-11-14T22:13:20.000Z");
  assert.deepEqual(conversation.messages.map(message => message.role), ["user", "assistant"]);
  assert.equal(conversation.messages[1].content, "Hi\nthere");
});

test("JSONL writes one complete conversation per line", () => {
  const first = core.normalizeConversation({ id: "1", title: "One", messages: [] }, "chatgpt");
  const second = core.normalizeConversation({ id: "2", title: "Two", messages: [] }, "gemini");
  const lines = core.serializeJsonl([first, second]).trimEnd().split("\n");

  assert.equal(lines.length, 2);
  assert.equal(JSON.parse(lines[0]).id, "1");
  assert.equal(JSON.parse(lines[1]).platform, "gemini");
});

test("HTML export escapes user-controlled markup and contains no script", () => {
  const conversation = core.normalizeConversation({
    id: "x",
    title: "<img src=x onerror=alert(1)>",
    messages: [{ role: "user", content: "<script>alert('x')</script>" }]
  }, "chatgpt");
  const html = core.serializeHtml([conversation]);

  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script\b/i);
  assert.doesNotMatch(html, /<img src=x/i);
  assert.match(html, /Content-Security-Policy/);
});

test("filename sanitization removes reserved characters", () => {
  const filename = core.buildFilename([{ title: 'A <bad>:"name"/test?' }], "markdown");
  assert.equal(filename, "A-bad-name-test.md");
});

test("unknown export format fails explicitly", () => {
  assert.throws(() => core.serialize([], "pdf"), /Unsupported export format/);
});

test("Markdown export neutralizes raw HTML from conversation content", () => {
  const conversation = core.normalizeConversation({
    id: "x",
    title: "Safe Markdown",
    messages: [{ role: "user", content: "<img src=x onerror=alert(1)>" }]
  }, "chatgpt");
  const markdown = core.serializeMarkdown([conversation]);

  assert.doesNotMatch(markdown, /<img\b/i);
  assert.match(markdown, /&lt;img/);
});

test("Markdown export neutralizes user-controlled links and images", () => {
  const conversation = core.normalizeConversation({
    id: "x",
    title: "Safe Markdown",
    messages: [{
      role: "assistant",
      content: "[click](javascript:alert(1)) ![pixel](https://tracker.invalid/pixel)"
    }]
  }, "gemini");
  const markdown = core.serializeMarkdown([conversation]);

  assert.doesNotMatch(markdown, /(?<!\\)!\[/);
  assert.doesNotMatch(markdown, /(?<!\\)\]\(/);
  assert.ok(markdown.includes("\\!\\[pixel\\]"));
});

test("forward-window merging uses element identity for repeated single turns", () => {
  const first = [{
    id: "rendered-1",
    role: "user",
    content: "네",
    _renderedElementToken: 11
  }];
  const sameWindow = [{
    id: "rendered-1",
    role: "user",
    content: "네",
    _renderedElementToken: 11
  }];
  const laterRepeat = [{
    id: "rendered-1",
    role: "user",
    content: "네",
    _renderedElementToken: 12
  }];

  assert.equal(core.mergeForwardMessageWindow(first, sameWindow, {
    scrollAdvanced: false
  }).length, 1);
  assert.equal(core.mergeForwardMessageWindow(first, laterRepeat, {
    scrollAdvanced: true
  }).length, 2);
});

test("forward-window merging joins overlapping top-to-bottom windows", () => {
  const first = [
    { id: "rendered-1", role: "user", content: "A", _renderedElementToken: 1 },
    { id: "rendered-2", role: "assistant", content: "B", _renderedElementToken: 2 }
  ];
  const second = [
    { id: "rendered-1", role: "assistant", content: "B", _renderedElementToken: 2 },
    { id: "rendered-2", role: "user", content: "C", _renderedElementToken: 3 }
  ];

  assert.deepEqual(
    core.mergeForwardMessageWindow(first, second, { scrollAdvanced: true })
      .map(message => message.content),
    ["A", "B", "C"]
  );
});

test("detailed forward-window merging reports overlap and appended messages", () => {
  const first = [
    { id: "message-a", role: "user", content: "A" },
    { id: "message-b", role: "assistant", content: "B" }
  ];
  const second = [
    { id: "message-b", role: "assistant", content: "B" },
    { id: "message-c", role: "user", content: "C" }
  ];

  const result = core.mergeForwardMessageWindowDetailed(first, second);

  assert.deepEqual(result.messages.map(message => message.content), ["A", "B", "C"]);
  assert.equal(result.overlap, 1);
  assert.equal(result.appended, 1);
  assert.equal(result.hadStableKeys, true);
});

test("detailed forward-window merging recognizes element tokens as stable keys", () => {
  const stableResult = core.mergeForwardMessageWindowDetailed([], [{
    id: "rendered-1",
    role: "user",
    content: "A",
    _renderedElementToken: 1
  }]);
  const contentOnlyResult = core.mergeForwardMessageWindowDetailed([], [{
    id: "rendered-1",
    role: "user",
    content: "A"
  }]);

  assert.equal(stableResult.hadStableKeys, true);
  assert.equal(contentOnlyResult.hadStableKeys, false);
});

test("safe forward merge rejects recycled element tokens at new content positions", () => {
  const accumulated = [
    {
      id: "rendered-1",
      role: "user",
      content: "계속",
      _renderedElementToken: 1,
      _renderedElementPosition: 100
    },
    {
      id: "rendered-2",
      role: "assistant",
      content: "네",
      _renderedElementToken: 2,
      _renderedElementPosition: 180
    }
  ];
  const recycled = accumulated.map(message => ({
    ...message,
    _renderedElementPosition: message._renderedElementPosition + 400
  }));

  const result = core.mergeForwardMessageWindowSafely(accumulated, recycled, {
    scrollAdvanced: true
  });
  assert.equal(result.overlap, 0);
  assert.equal(result.safe, false);
});

test("safe forward merge rejects an unanchored same-position DOM remount", () => {
  const accumulated = [
    { id: "rendered-1", role: "user", content: "A", _renderedElementToken: 1 },
    { id: "rendered-2", role: "assistant", content: "B", _renderedElementToken: 2 }
  ];
  const remounted = [
    { id: "rendered-1", role: "user", content: "A", _renderedElementToken: 101 },
    { id: "rendered-2", role: "assistant", content: "B", _renderedElementToken: 102 }
  ];

  const result = core.mergeForwardMessageWindowSafely(accumulated, remounted, {
    scrollAdvanced: false
  });

  assert.equal(result.safe, false);
  assert.equal(result.remountedSameWindow, false);
});

test("safe forward merge rejects a non-overlapping changed window", () => {
  const accumulated = [
    { id: "rendered-1", role: "user", content: "A", _renderedElementToken: 1 }
  ];
  const changed = [
    { id: "rendered-1", role: "assistant", content: "Different", _renderedElementToken: 2 }
  ];

  const result = core.mergeForwardMessageWindowSafely(accumulated, changed, {
    scrollAdvanced: false
  });

  assert.equal(result.safe, false);
});

test("forward-window merging preserves a distinct repeated multi-message exchange", () => {
  const first = [
    { id: "rendered-1", role: "user", content: "계속", _renderedElementToken: 1 },
    { id: "rendered-2", role: "assistant", content: "알겠습니다", _renderedElementToken: 2 }
  ];
  const second = [
    { id: "rendered-1", role: "user", content: "계속", _renderedElementToken: 3 },
    { id: "rendered-2", role: "assistant", content: "알겠습니다", _renderedElementToken: 4 },
    { id: "rendered-3", role: "user", content: "다음", _renderedElementToken: 5 }
  ];

  assert.deepEqual(
    core.mergeForwardMessageWindow(first, second, { scrollAdvanced: true })
      .map(message => `${message.role}:${message.content}`),
    [
      "user:계속",
      "assistant:알겠습니다",
      "user:계속",
      "assistant:알겠습니다",
      "user:다음"
    ]
  );
});

test("stable-pass comparison ignores ephemeral rendered element tokens", () => {
  const firstPass = [
    { id: "rendered-1", role: "user", content: "A", _renderedElementToken: 1 },
    { id: "rendered-2", role: "assistant", content: "B", _renderedElementToken: 2 }
  ];
  const secondPass = [
    { id: "rendered-1", role: "user", content: "A", _renderedElementToken: 101 },
    { id: "rendered-2", role: "assistant", content: "B", _renderedElementToken: 102 }
  ];

  assert.equal(core.sameMessageSequence(firstPass, secondPass), true);
});

test("stable-pass comparison notices content changes behind a stable message id", () => {
  const firstPass = [{ id: "message-1", role: "assistant", content: "Draft" }];
  const secondPass = [{ id: "message-1", role: "assistant", content: "Final" }];

  assert.equal(core.sameMessageSequence(firstPass, secondPass), false);
});

test("filtered selection adds target ids without changing selections outside the filter", () => {
  const selected = new Set(["outside", "match-1"]);
  const next = core.setSelectionForIds(selected, ["match-1", "match-2"], true);

  assert.deepEqual(Array.from(next).sort(), ["match-1", "match-2", "outside"]);
  assert.deepEqual(Array.from(selected).sort(), ["match-1", "outside"]);
});

test("filtered selection clearing removes only target ids", () => {
  const selected = new Set(["outside", "match-1", "match-2"]);
  const next = core.setSelectionForIds(selected, ["match-1", "match-2", "not-selected"], false);

  assert.deepEqual(Array.from(next), ["outside"]);
});

test("filtered selection is not limited by the 600 rendered rows", () => {
  const matchingIds = Array.from({ length: 650 }, (_, index) => `match-${index + 1}`);
  const next = core.setSelectionForIds(new Set(["outside-search"]), matchingIds, true);

  assert.equal(next.size, 651);
  assert.equal(next.has("match-650"), true);
  assert.equal(next.has("outside-search"), true);
});

test("title search never matches an internal conversation id", () => {
  assert.equal(core.titleMatchesSearch("Quarterly plan", "plan"), true);
  assert.equal(core.titleMatchesSearch("Quarterly plan", "ABC-123-INTERNAL-ID"), false);
  assert.equal(core.titleMatchesSearch("보안 회귀 테스트", "보안"), true);
});

test("stable scan-pass comparison ignores order but detects missing ids", () => {
  assert.equal(core.sameStringSet(["c", "a", "b", "b"], ["b", "c", "a"]), true);
  assert.equal(core.sameStringSet(["a", "b", "c"], ["a", "b"]), false);
  assert.equal(core.sameStringSet(["a", "b"], ["a", "c"]), false);
});

test("mapLimitSettledOrdered never exceeds the concurrency limit", async () => {
  let active = 0;
  let maxActive = 0;
  const results = await core.mapLimitSettledOrdered([1, 2, 3, 4, 5], 2, async value => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise(resolve => setTimeout(resolve, 10));
    active -= 1;
    return value * 2;
  });

  assert.equal(maxActive, 2);
  assert.deepEqual(results.map(result => result.value), [2, 4, 6, 8, 10]);
});

test("mapLimitSettledOrdered preserves input order after out-of-order completion", async () => {
  const settledIndexes = [];
  const results = await core.mapLimitSettledOrdered([30, 5, 15], 3, async delay => {
    await new Promise(resolve => setTimeout(resolve, delay));
    return `delay-${delay}`;
  }, {
    onSettled(completed, total, index, result) {
      assert.equal(completed, settledIndexes.length + 1);
      assert.equal(total, 3);
      assert.equal(result.status, "fulfilled");
      settledIndexes.push(index);
    }
  });

  assert.deepEqual(settledIndexes, [1, 2, 0]);
  assert.deepEqual(results, [
    { status: "fulfilled", value: "delay-30" },
    { status: "fulfilled", value: "delay-5" },
    { status: "fulfilled", value: "delay-15" }
  ]);
});

test("mapLimitSettledOrdered isolates individual worker errors", async () => {
  const failure = new Error("worker failed");
  const results = await core.mapLimitSettledOrdered([1, 2, 3], 2, async value => {
    if (value === 2) throw failure;
    return value * 10;
  });

  assert.deepEqual(results[0], { status: "fulfilled", value: 10 });
  assert.equal(results[1].status, "rejected");
  assert.equal(results[1].reason, failure);
  assert.deepEqual(results[2], { status: "fulfilled", value: 30 });
});

test("mapLimitSettledOrdered does not launch queued work after abort", async () => {
  const controller = new AbortController();
  const launched = [];
  let releaseWorkers;
  const workerGate = new Promise(resolve => {
    releaseWorkers = resolve;
  });

  const pending = core.mapLimitSettledOrdered([0, 1, 2, 3, 4], 2, async value => {
    launched.push(value);
    await workerGate;
    return value;
  }, { signal: controller.signal });

  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  releaseWorkers();
  const results = await pending;

  assert.deepEqual(launched, [0, 1]);
  assert.deepEqual(results.slice(0, 2).map(result => result.status), ["fulfilled", "fulfilled"]);
  for (const result of results.slice(2)) {
    assert.equal(result.status, "rejected");
    assert.equal(result.reason.name, "AbortError");
  }
});
