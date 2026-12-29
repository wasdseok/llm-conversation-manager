# Chrome Web Store listing worksheet

Use this worksheet to keep the package, Store listing, Privacy practices tab, and hosted privacy policy consistent.

## Product identity

**Name**

> LLM Conversation Manager

**Manifest short description (132 characters maximum)**

> Select, export, and safely delete conversations on ChatGPT, Claude, and Gemini.

**Category**

> Productivity

**Single purpose**

> A conversation-history management tool that lets users select their own conversations on supported AI websites, export the selected content to a local file, or delete the selected conversations through the websites' native controls.

**Non-affiliation statement**

> LLM Conversation Manager is an independent product and is not affiliated with, endorsed by, or sponsored by OpenAI, Anthropic, or Google.

## Detailed description — English

Manage your AI conversation history from one clear, privacy-first interface.

LLM Conversation Manager works on ChatGPT, Claude, and Gemini. It scans every relevant scroll area in the currently open conversation list in both directions, keeps selections stable while virtualized rows load, and lets you export only what you selected as JSONL, Markdown, or a safe static HTML file. You can select the current list, individual conversations, or all current title-search results with separate, clearly labeled controls. The first 600 loaded rows are shown for responsiveness and an explicit Show next control reveals the rest; this display limit never limits selection. Separate accounts, workspaces, projects, Gems, archived sections, and collapsed history views must be opened and scanned separately. If the active scope changes, the extension clears the prior selection and changes its primary action to an explicit Reload page button before any new management action is allowed.

Export is bounded and local. ChatGPT skips the full sweep only when its rendered indexed turns form one contiguous, non-streaming sequence that covers the rendered conversation boundaries and remains stable during a bottom-boundary probe. Other ChatGPT pages and all Claude and Gemini pages use one top-to-bottom rendered-DOM pass per conversation. The extension rejects an item if the route changes, generation is still streaming, virtualized message windows cannot be joined through a safe overlap, or the final rendered window cannot be confirmed. Up to two export jobs and inactive temporary tabs run concurrently; deletion remains strictly serial. Successful normalized extraction results can be reused from page memory for 10 minutes when changing export format, subject to a 250-conversation and 64 MiB least-recently used cap.

Output metadata reports `bounded-indexed` for the contiguous ChatGPT indexed-turn path or `bounded-rendered` for a bounded DOM extraction. These labels cover the currently rendered branch only. They do not claim an account-wide export or guarantee alternate branches, hidden reasoning, attachment binaries, timestamps, or content the website does not render.

Deletion is deliberately cautious. Before anything is deleted, the extension shows the exact count and a preview of titles, requires an acknowledgment, and asks you to type an exact confirmation phrase. Conversations are processed one at a time through the website's own deletion controls. After confirmation, the exact URL is reloaded for an independent result probe. If a target, confirmation, or final state cannot be verified, the extension stops the deletion queue, leaves the remaining items selected, and reports the failure or indeterminate state.

Privacy by design:

- Conversation content stays on your device.
- No analytics, ads, trackers, or developer-operated server.
- No cookie, password, or authentication-token access.
- No private ChatGPT, Claude, or Gemini APIs.
- No remote executable code.
- Site access is limited to chatgpt.com, claude.ai, and gemini.google.com.
- Successful normalized exports are reusable from page memory for 10 minutes only; they are not written to extension storage or browser sync.

Each uncached conversation is opened once in one inactive tab; export may briefly process at most two such tabs at once. Deletion opens at most one and processes conversations serially through native controls. Tabs are closed when each operation finishes.

Because the supported websites can change, a control that cannot be identified safely is never guessed. Failed items remain selected so you can review them.

## 상세 설명 — 한국어

ChatGPT, Claude, Gemini 대화 기록을 하나의 개인정보 보호 중심 화면에서 관리하세요.

현재 열려 있는 사이드바의 관련 스크롤 영역을 양방향으로 끝까지 확인해 대화를 모으고, 선택한 대화만 JSONL·Markdown·안전한 정적 HTML 파일로 내보낼 수 있습니다. 현재 목록 전체, 개별 대화, 현재 제목 검색 결과 전체를 서로 구분된 버튼으로 선택할 수 있습니다. 반응성을 위해 처음 600개 행을 표시하고 ‘다음 항목 표시’로 나머지를 보여 주지만, 이 표시 한도는 선택 범위를 제한하지 않습니다. 다른 계정·작업공간·프로젝트·Gem·보관함·접힌 기록은 해당 화면을 별도로 열어 스캔해야 합니다. 활성 범위가 바뀌면 이전 선택을 비우고, 새 관리 동작 전에 기본 버튼을 명시적인 ‘페이지 새로고침’ 동작으로 바꿉니다.

내보내기는 제한된 범위에서 로컬로 처리됩니다. ChatGPT는 렌더링된 indexed turn이 빠짐없는 단일 순서를 이루고 대화 화면 경계를 덮으며 스트리밍 중이 아니고 목록 끝 안정화 확인에서도 변하지 않을 때만 전체 순회를 생략하는 고속 경로를 사용합니다. 그 밖의 ChatGPT 페이지와 Claude·Gemini는 대화당 한 번만 위에서 아래로 렌더링된 DOM을 순회합니다. 경로가 바뀌거나, 생성이 계속되거나, 가상화된 메시지 창을 안전한 겹침으로 연결하지 못하거나, 마지막 렌더링 창을 확인하지 못하면 해당 항목을 실패로 처리합니다. 내보내기 작업과 비활성 임시 탭은 최대 2개 병렬이며, 삭제는 계속 한 건씩 직렬 처리됩니다. 성공한 정규화 추출 결과는 형식 변경 재내보내기를 위해 페이지 메모리에서 10분 동안 재사용할 수 있고, 최근 사용 기준 최대 250개·64 MiB를 넘으면 더 일찍 제거됩니다.

출력 metadata의 `bounded-indexed`는 ChatGPT의 연속 indexed-turn 경로를, `bounded-rendered`는 제한된 DOM 추출을 뜻합니다. 두 표시는 현재 렌더링된 분기에만 적용되며 계정 전체 내보내기나 대체 분기·숨겨진 추론·첨부파일 원본·타임스탬프·사이트가 렌더링하지 않은 내용의 완전성을 보장하지 않습니다.

삭제는 의도적으로 신중하게 처리합니다. 삭제 전에 정확한 개수와 제목 일부를 표시하고, 복구 불가 확인 체크와 정확한 확인 문구 입력을 요구합니다. 각 사이트의 기본 삭제 메뉴를 한 건씩 사용한 뒤 정확한 URL을 다시 불러 결과를 독립 확인합니다. 대상·확인 버튼·최종 상태를 안전하게 검증할 수 없으면 추측하지 않고 큐를 중단합니다.

개인정보 보호 설계:

- 대화 내용은 사용자의 기기 안에서만 처리됩니다.
- 분석, 광고, 추적기, 개발자 서버가 없습니다.
- 쿠키, 비밀번호, 인증 토큰을 읽지 않습니다.
- ChatGPT, Claude, Gemini 비공개 API를 사용하지 않습니다.
- 원격 실행 코드가 없습니다.
- 사이트 접근은 chatgpt.com, claude.ai, gemini.google.com으로 제한됩니다.
- 성공한 정규화 내보내기는 페이지 메모리에서 10분 동안만 재사용하며 확장 프로그램 저장소나 브라우저 동기화에 기록하지 않습니다.

캐시에 없는 대화는 비활성 탭 하나에서 한 번만 열며, 내보내기는 이런 탭을 동시에 최대 2개 처리합니다. 삭제는 비활성 탭 하나에서 직렬 처리되며 각 탭은 작업 후 닫힙니다.

## Privacy practices answers

### Remote code

> No. All executable JavaScript and CSS is packaged in the submitted ZIP. The extension does not load or execute remote JavaScript or WebAssembly and does not use `eval`, `new Function`, remote imports, or remote command/configuration interpreters.

### Site access justification

> The content script runs only on chatgpt.com, claude.ai, and gemini.google.com so the user-facing manager can discover rendered conversation links, read selected rendered messages through a bounded DOM extraction for a local export, and operate the selected website's own delete controls after explicit confirmation. The extension does not call private service APIs or read cookies or authentication tokens. No broader site access is requested.

### Data types to disclose

Select the dashboard categories that correspond to:

- Personally identifiable information / user identifiers (only opaque account, workspace, or organization IDs exposed by the page and used transiently to prevent cross-context operations)
- Website content
- Personal communications
- User-generated content
- Web browsing activity (conversation URLs and identifiers are read to provide the selection, export, and deletion features)

Do **not** claim that local-only processing is “no data handling.” Chrome Web Store policy treats local processing as handling. The extension does not access passwords, cookies, session tokens, precise location, or unrelated browsing history. Selected conversation text is handled as opaque content and may itself contain sensitive information supplied by the user; follow the dashboard's current definitions rather than claiming that such content can never be present.

Successful normalized conversation extractions are eligible for reuse from in-page memory for 10 minutes so users can change output format without reading the page again. Expired entries are removed and not reused; a 250-conversation and 64 MiB least-recently used cap can evict older entries sooner. Nothing is written to extension storage or browser sync, and reloading or closing the page clears the memory. Disclose this short-lived local cache consistently in the listing and hosted policy.

### Data use

> Data is used only to provide the extension's disclosed single purpose. It is not sold, used for advertising or creditworthiness, transferred to the developer, or made available for human review. No analytics or telemetry is collected.

### Limited Use certification

> The use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements.

### Public privacy policy

Enter this URL in the dashboard: https://wasdseok.github.io/llm-conversation-manager/privacy.html

## Reviewer test instructions

1. Use disposable test conversations only.
2. Sign in to one supported service and make sure its conversation sidebar is visible.
3. Open the page and select **Manage chats** in the lower-right corner.
4. Select **Load current open list** and wait for the verified current-list status.
5. Enter part of a disposable conversation title. Use **Select all search results**, confirm that every match is selected even beyond the 600-row display batch and that non-matching selections are preserved, then try **Clear search-result selection** and **Show next**.
6. Select two disposable conversations.
7. Export them first as JSONL. Confirm that no more than two inactive provider tabs are open simultaneously and that no private service API, cookie API, authentication endpoint, developer server, or analytics request is used.
8. Within 10 minutes, export the same small selection as Markdown and HTML. Confirm that non-evicted in-page cache entries are reported and reused without reopening their temporary tabs.
9. Inspect output metadata: ChatGPT may report `bounded-indexed` only for a contiguous indexed-turn extraction; other results report `bounded-rendered`. Neither label should be presented as account-wide or all-branch completeness.
10. Select one disposable conversation and choose **Delete selected**.
11. Verify that deletion does not begin until the checkbox and exact `DELETE 1` phrase are supplied.
12. Verify that the extension opens one inactive tab, scopes the action to that conversation's newly opened menu and confirmation dialog, reloads the exact URL to probe the result, closes the tab, and reports completion.
13. Repeat on Claude and Gemini. If a service changed its controls, verify that the extension reports failure without clicking an ambiguous control.

No special extension account is required. Reviewers need ordinary test accounts for the third-party services because the extension does not provide or bypass authentication.

## Listing assets

- Package icon: `icons/icon-128.png`
- Screenshots, 1280×800 PNG: `store-assets/screenshot-0*.png` for the Korean listing, `store-assets/en/` for the English listing. Recapture with `node tools/capture-store-screenshots.mjs`.
- Small promotional tile: 440×280 PNG or JPEG
- Optional marquee: 1400×560 PNG or JPEG

Use fictional, disposable conversation text. Do not show account names, email addresses, real conversation titles, or third-party logos in a way that implies endorsement.
