# Chrome Web Store submission checklist

Checked against official Chrome documentation on July 31, 2026. Policies can change; re-check immediately before submission.

## Blocking publisher-specific items

- [ ] Add the publisher's verified support email or support URL to the Store listing and, if desired, directly to the hosted privacy policy.
- [x] Host the completed privacy policy at a public HTTPS URL: https://wasdseok.github.io/llm-conversation-manager/privacy.html
- [ ] Add that URL to the Chrome Web Store Privacy practices tab.
- [ ] Verify the developer contact email, two-step verification, and trader/non-trader disclosure.
- [ ] Add a support URL or support email to the listing.

## Package

- [ ] `manifest.json` is at the ZIP root, not inside an extra directory.
- [ ] Version is greater than every previously uploaded version.
- [ ] `manifest.json` and `package.json` both declare version `1.2.1`.
- [ ] Manifest name, description, and icons are final.
- [ ] Only packaged, readable code is executed; no CDN, remote import, remote WASM, `eval`, or `new Function`.
- [ ] No `.env`, `.pem`, credentials, cookies, personal conversations, screenshots with personal data, reference repositories, tests, or development files are in the store ZIP.
- [ ] `node tools/validate.mjs` passes.
- [ ] The unpacked production package has been tested on all three supported sites using disposable conversations.

## Permissions

- [ ] Site matches are limited to `https://chatgpt.com/*`, `https://claude.ai/*`, and `https://gemini.google.com/*`.
- [ ] There is no `<all_urls>`, wildcard host, duplicate `host_permissions`, or unused future permission.
- [ ] There is no `cookies`, `history`, `downloads`, `tabs`, `webRequest`, `debugger`, `unlimitedStorage`, or authentication permission.
- [ ] Packaged code contains no private service endpoint, authentication-session endpoint, cookie read, session-token read, or private RPC call.
- [ ] The listing explains why the extension reads and changes data on the three named sites.

## Privacy practices

- [ ] Single purpose matches `STORE_LISTING.md`.
- [ ] Remote code is declared **No**.
- [ ] Website content, personal communications, user-generated content, applicable web browsing activity, and transient opaque account/workspace identifiers are disclosed.
- [ ] Local processing is disclosed; it is not incorrectly reported as “no data handling.”
- [ ] The listing, dashboard, package UI, and hosted privacy policy all say the same thing.
- [ ] The hosted policy discloses the 10-minute, 250-conversation, 64 MiB in-page normalized-export cache, confirms that expired or evicted entries are not reused, and states that page reload/close clears page memory.
- [ ] Limited Use certification is completed.
- [ ] No analytics, crash-report SDK, ads, trackers, data broker, or developer backend has been added.

## Export correctness and performance

- [ ] ChatGPT skips the full sweep only when `conversation-turn-N` evidence is contiguous from `0..N`, has one non-empty user or assistant message per turn, covers both rendered boundaries, is not streaming, and stays stable during the bottom-boundary probe.
- [ ] ChatGPT fallback, Claude, and Gemini perform no more than one top-to-bottom rendered-DOM pass per conversation.
- [ ] The one-pass path rejects route changes, active streaming, a forward virtualized window without a safe overlap anchor, an unsettled end, and a final window not contained in the accumulated result.
- [ ] Export concurrency is globally capped at two temporary tabs and results remain in the original selected order even when jobs finish out of order.
- [ ] Deletion uses its separate one-tab permit and remains serial.
- [ ] Re-exporting a small, non-evicted selection in another format within 10 minutes uses only the in-page cache; the cache is not extension storage, browser sync, cookies, IndexedDB, or a developer database.
- [ ] Output metadata contains only the documented completeness values: `bounded-indexed` or `bounded-rendered`.
- [ ] Listing and UI never interpret either completeness value as an account-wide export, all-branch export, or guarantee of hidden and unrendered content.
- [ ] Live Network inspection confirms no private ChatGPT, Claude, or Gemini API, authentication-session endpoint, developer backend, analytics endpoint, cookie API, or token access is used.

## Destructive-action safety

- [ ] Nothing is deleted at install time, page load, on a timer, or without the user clicking Delete.
- [ ] The confirmation shows the provider, exact count, title preview, irreversibility warning, checkbox, and exact typed phrase.
- [ ] Deletion is serial and can be stopped after the current site action.
- [ ] Selectors fail closed; there is no “last menu item,” “first red button,” or ambiguous-dialog fallback.
- [ ] Failed items stay selected and a partial result is clearly reported.
- [ ] “Select all” is explicitly limited to the current open list and never presented as account-wide.
- [ ] Search-result selection affects every matching loaded ID, including matches beyond the 600-row display limit, while preserving selections outside the search.
- [ ] **Show next** reveals loaded rows beyond the first 600 without changing the selected ID set.
- [ ] Every relevant open history scroller is traversed in both directions and completion is shown only after two stable ID passes.
- [ ] The UI says “Discovered items only” when the list end cannot be verified.
- [ ] Switching account, workspace, project, or Gem context clears the prior discovery scope and selection, blocks management, and exposes the trusted-click **Reload page** recovery action.
- [ ] A delete item is accepted only inside the unique menu opened from the exact target row, and confirmation only inside the unique new dialog.
- [ ] A timeout or disconnected port after confirmation is reported as indeterminate and stops the queue.
- [ ] Success is recorded only after an independent reload of the exact conversation URL gives a conclusive result.

## Listing and assets

- [ ] Product name does not include “Official” and does not imply endorsement.
- [ ] Detailed description states the temporary inactive-tab behavior.
- [ ] Detailed description states the two-tab export maximum, serial deletion, the 10-minute/250-conversation/64 MiB in-page cache bounds, and the limits of both completeness labels.
- [ ] Detailed description clearly states local processing and native site controls.
- [x] At least one 1280×800 or 640×400 screenshot uses fictional data.
- [ ] 440×280 small promotional tile is supplied.
- [ ] 128×128 icon has no transparent margin that makes it illegible.
- [ ] Test instructions use disposable conversations and explain third-party sign-in.
- [ ] Store metadata contains no keyword stuffing, unverifiable ranking claim, anonymous testimonial, or misleading badge.

## Official references

- [Developer Program Policies](https://developer.chrome.com/docs/webstore/program-policies/policies)
- [July 2026 policy update](https://developer.chrome.com/blog/cws-policy-updates-2026)
- [Declare permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)
- [Remote hosted code](https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code)
- [Prepare an extension](https://developer.chrome.com/docs/webstore/prepare)
- [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
- [Image guidelines](https://developer.chrome.com/docs/webstore/images)
- [Review process](https://developer.chrome.com/docs/webstore/review-process)
