# LLM Conversation Manager

A privacy-first Chrome Manifest V3 extension for selecting, exporting, and safely deleting conversations on ChatGPT, Claude, and Gemini.

## Features

- Scans every relevant scroll container in the currently open conversation list in both directions, including virtualized rows.
- Selects every conversation discovered in that open list, individual conversations, or all title-search results at once.
- Renders the first 600 loaded rows for responsiveness and exposes the rest through an explicit **Show next** control.
- Exports selected conversations into one JSONL, Markdown, or static HTML file, with up to two extractions running in parallel.
- Reuses successful normalized extractions from a 10-minute in-page memory cache when you export the same conversations in another format.
- Deletes selected conversations serially through each website's own menus and confirmation dialog.
- Requires an acknowledgment and the exact phrase `DELETE <count>` before deletion.
- Scopes deletion to the target row, its newly opened menu, and its newly opened confirmation dialog.
- Reloads the exact conversation URL after confirmation and records success only when that independent probe is conclusive.
- Stops the deletion queue if any target, control, or completion state cannot be verified.
- Uses no analytics, ads, developer server, remote code, cookies, session tokens, or private service APIs.
- Includes Korean and English UI text.

## Supported sites

| Site | Conversation discovery | Export | Delete |
|---|---|---|---|
| `chatgpt.com` | Sidebar scan | Contiguous indexed-turn DOM fast path; otherwise one rendered DOM pass | Native conversation menu |
| `claude.ai` | Sidebar scan | One rendered DOM pass | Native conversation menu |
| `gemini.google.com` | Sidebar scan, including `/app/` and Gem conversation routes | One rendered DOM pass | Native conversation menu |

The sites are third-party web applications whose DOM can change without notice. This extension intentionally fails closed: an uncertain destructive action is reported and no later queue item is attempted.

## What “select all” means

The extension scans every relevant scrollable history container from top to bottom and back again, accumulating conversation IDs even when rows are virtualized. It requires two consecutive complete passes with the same ID set before **Select all in current list** is treated as a complete scan of that rendered list.

This is not an account-wide claim. Archived chats, collapsed sections, other accounts/workspaces, ChatGPT Projects, Claude Projects, Gemini Gems, and other history views may be separate. Open each relevant history or project view and scan it separately.

If the site does not expose a verifiable scrollable history, the extension labels the result **Discovered items only**. It never silently combines selections after a detected account, project, or Gem context change: the selection is cleared, management is blocked, and the primary action becomes an explicit **Reload page** button so the new scope starts in a fresh document.

Entering a title search reveals separate **Select all search results** and **Clear search-result selection** actions below the search field. They affect only matches in the currently loaded list, include matches beyond the 600-row display limit, and preserve selected conversations outside the current search.

For browser responsiveness, the list initially renders 600 loaded rows. **Show next** reveals the remaining loaded rows in batches of 600. This display limit does not limit search-result selection, export, or deletion targeting.

## Install for development

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked**.
4. Select this directory (the directory containing `manifest.json`).
5. Open a supported site, expose the relevant conversation sidebar, and select **Manage chats** in the lower-right corner.

Do not test deletion with valuable conversations. Create disposable conversations first.

## Export format

All formats use the same normalized model:

```json
{
  "schemaVersion": 1,
  "id": "conversation-id",
  "platform": "chatgpt",
  "title": "Example",
  "url": "https://…",
  "createdAt": null,
  "updatedAt": null,
  "messages": [
    {
      "id": "rendered-1",
      "role": "user",
      "content": "Hello",
      "createdAt": null,
      "metadata": {
        "source": "rendered-page"
      }
    }
  ],
  "metadata": {
    "source": "rendered-page",
    "extractionMethod": "indexed-dom",
    "completeness": "bounded-indexed",
    "messageCount": 1,
    "reachedTop": true,
    "reachedBottom": true,
    "lastTurnIndex": 0
  }
}
```

- JSONL writes one normalized conversation per line.
- Markdown combines selected conversations into one readable document.
- HTML is a self-contained, script-free document. User content is escaped, not copied as executable HTML.

On ChatGPT, a conversation can use the indexed-turn fast path only when rendered `conversation-turn-N` elements form one contiguous `0..N` sequence, contain one non-empty user or assistant message each, cover the rendered scroll boundaries, are not streaming, and remain stable during a bottom-boundary probe. This skips the full top-to-bottom sweep. Its conversation metadata is marked `completeness: "bounded-indexed"`. Every other export uses at most one top-to-bottom rendered-DOM pass per conversation and is marked `completeness: "bounded-rendered"`. The one-pass path stops that item if the route changes, generation is still streaming, adjacent virtualized windows cannot be joined through a safe overlap, or the final rendered window cannot be verified.

Each uncached conversation is opened exactly once in one inactive temporary tab. It is no longer read from the current page and then read again in a second tab. Stability uses a small number of rendered-text samples, while the general path performs the full message parse once per changed scroll window.

Short settle delays are driven by the extension's local background timer so inactive-page timer throttling does not multiply the wait. This does not contact a network or developer server.

These labels describe evidence for the **currently rendered conversation branch**, not the entire account or every branch stored by the service. Rendered pages may omit alternate branches, hidden reasoning, attachment binaries, timestamps, or content that the website does not expose. Missing values remain `null`; unsafe or hidden UI is not scraped.

Export extraction is bounded to two concurrent jobs, and at most two inactive temporary tabs are opened at once. Deletion remains strictly serial. A successful normalized extraction is eligible for reuse from page memory for 10 minutes, which makes changing JSONL, Markdown, or HTML format faster without reading the conversation again. The least-recently used cache is capped at 250 conversations and 64 MiB; older entries can be evicted sooner. It is never written to extension storage or browser sync and is cleared when the page is reloaded or closed.

The completion status reports the number of reused cache entries, and cached output metadata adds `cacheReused: true` plus `cacheCapturedAt`. Choose **Load current open list** again or reload the provider page before exporting when you need to force a fresh read after editing a conversation elsewhere.

## Privacy and Chrome Web Store design

- Manifest V3 only.
- Site access is limited to `chatgpt.com`, `claude.ai`, and `gemini.google.com`.
- No optional or required API permissions.
- No `<all_urls>`, `tabs`, `cookies`, `history`, `downloads`, `webRequest`, `debugger`, or `unlimitedStorage`.
- No CDN code, remote imports, `eval`, `new Function`, or remote configuration interpreter.
- Conversation data is held in page memory only. Successful export extractions may be reused for 10 minutes within a 250-conversation, 64 MiB least-recently used cap; exported files are created locally with a Blob.
- At most two temporary inactive export tabs are active concurrently. Deletion uses one temporary tab and remains serial. Tabs are closed after their operation.
- **Stop after current item** prevents later queue items; it cannot undo a native delete confirmation already clicked for the current item.
- The packaged privacy page is one click from the toolbar popup.

Before submission, add the publisher's verified support contact to the Store listing, host the policy at a public HTTPS URL, and enter that URL in the Chrome Web Store dashboard.

## Development

The extension is intentionally dependency-free at runtime.

```powershell
node --test tests/core.test.cjs tests/adapters.test.cjs
node tools/validate.mjs
```

Run `tools/package.ps1` on Windows to validate the source and create a store ZIP whose root contains `manifest.json`.

Before public submission, perform the disposable-account tests in `SUBMISSION_CHECKLIST.md` on all three live sites. The automated tests and fictional fixture do not replace that final native-control check.

## Reference projects

- [TomzxCode/llm-conversations-viewer](https://github.com/TomzxCode/llm-conversations-viewer) — MIT-licensed normalization and selected-export design reference.
- [johnvouros/ChatGPT-bulk-delete-chats](https://github.com/johnvouros/ChatGPT-bulk-delete-chats) — behavioral reference only. Its source-available non-commercial code and assets were not copied.
- [pionxzh/chatgpt-exporter](https://github.com/pionxzh/chatgpt-exporter) — MIT-licensed queue and batch-export ideas reference. Queueing and concurrency were independently implemented; no code or assets were copied.

See `THIRD_PARTY_NOTICES.md`.

## Disclaimer

LLM Conversation Manager is an independent product and is not affiliated with, endorsed by, or sponsored by OpenAI, Anthropic, or Google. ChatGPT, Claude, and Gemini are trademarks of their respective owners.
