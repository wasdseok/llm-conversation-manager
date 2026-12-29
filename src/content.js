(() => {
  "use strict";

  if (globalThis.__LLMCM_CONTENT_LOADED__) return;
  globalThis.__LLMCM_CONTENT_LOADED__ = true;

  const core = globalThis.LLMCM?.core;
  const adapterApi = globalThis.LLMCM?.adapters;
  const platform = adapterApi?.detectPlatform();
  const adapter = adapterApi?.adapters?.[platform];
  if (!core || !adapter) return;

  const renderedElementTokens = new WeakMap();
  let nextRenderedElementToken = 1;

  const korean = String(navigator.language || "").toLowerCase().startsWith("ko");
  const copy = korean ? {
    open: "대화 관리",
    title: "LLM 대화 관리자",
    close: "닫기",
    scan: "현재 열린 목록 불러오기",
    reloadPage: "페이지 새로고침",
    selectAll: "현재 목록 전체 선택",
    clear: "전체 선택 해제",
    search: "제목 검색",
    filterActions: "검색 결과 선택",
    selectFiltered: "검색 결과 전체 선택",
    clearFiltered: "검색 결과 선택 해제",
    filteredSummary: (total, selected) => `검색 결과 ${total.toLocaleString()}개 · ${selected.toLocaleString()}개 선택됨`,
    selectedFiltered: count => `검색 결과 ${count.toLocaleString()}개를 모두 선택했습니다.`,
    clearedFiltered: count => `검색 결과에서 ${count.toLocaleString()}개 선택을 해제했습니다.`,
    noSearchResults: "일치하는 대화가 없습니다.",
    empty: "대화를 불러오면 여기에 표시됩니다.",
    selected: count => `${count.toLocaleString()}개 선택`,
    loaded: count => `${count.toLocaleString()}개 대화`,
    export: "선택 내보내기",
    delete: "선택 삭제",
    cancel: "처리 중인 항목 완료 후 중단",
    disclosure: "대화는 이 기기에서만 처리됩니다. 내보내기는 대화당 한 번만 읽고 최대 2개를 병렬 처리하며, 비활성 탭이 잠시 열릴 수 있습니다.",
    loading: "현재 열린 대화 목록을 처음부터 끝까지 확인하는 중…",
    loadedAll: count => `현재 열린 목록을 두 번 안정화 확인해 ${count.toLocaleString()}개 대화를 불러왔습니다.`,
    loadedVisible: count => `목록 끝을 검증하지 못해 현재 발견한 ${count.toLocaleString()}개만 불러왔습니다.`,
    noConversations: "대화 링크를 찾지 못했습니다. 로그인 상태와 사이드바 표시 여부를 확인하세요.",
    selectedAll: count => `현재 목록에서 발견한 ${count.toLocaleString()}개를 선택했습니다.`,
    nothingSelected: "먼저 대화를 선택하세요.",
    exporting: (current, total, cached) => `내보내기 ${current.toLocaleString()} / ${total.toLocaleString()}${cached ? ` · 캐시 ${cached.toLocaleString()}개` : ""}`,
    exported: (success, failed, filename, cached) => `${success.toLocaleString()}개를 ${filename}로 저장했습니다.${cached ? ` 캐시 ${cached.toLocaleString()}개 재사용.` : ""}${failed ? ` ${failed.toLocaleString()}개 실패.` : ""}`,
    deleting: (current, total) => `삭제 ${current.toLocaleString()} / ${total.toLocaleString()}`,
    deleted: (success, failed, skipped) => `${success.toLocaleString()}개 삭제 완료.${failed ? ` ${failed.toLocaleString()}개 실패.` : ""}${skipped ? ` 안전을 위해 ${skipped.toLocaleString()}개는 시도하지 않았습니다.` : ""}`,
    stopped: "작업을 중단했습니다. 삭제 중이었다면 현재 항목은 이미 완료되었을 수 있습니다.",
    cancelRequested: "현재 항목이 끝나면 나머지 작업을 중단합니다…",
    indeterminate: title => `"${title}"의 삭제 확인은 눌렀지만 완료 여부를 검증하지 못했습니다. 나머지는 시도하지 않았습니다.`,
    failed: message => `오류: ${message}`,
    confirmTitle: "선택한 대화를 영구 삭제할까요?",
    confirmBody: count => `${adapter.label}에서 ${count.toLocaleString()}개 대화를 삭제합니다. 이 작업은 되돌릴 수 없습니다.`,
    confirmCheck: "삭제 대상과 개수를 확인했으며 복구할 수 없음을 이해합니다.",
    confirmPhrase: phrase => `계속하려면 ${phrase} 입력`,
    confirmDelete: "영구 삭제",
    confirmCancel: "취소",
    listMore: (shown, total) => `${total.toLocaleString()}개 중 ${shown.toLocaleString()}개를 표시하고 있습니다.`,
    showMore: count => `다음 ${count.toLocaleString()}개 표시`,
    filteredMore: count => `검색 결과 ${count.toLocaleString()}개는 표시 한도를 넘어 숨겨져 있지만 결과 선택에는 모두 포함됩니다.`,
    scanPartial: "현재 발견 항목만",
    ready: `${adapter.label}에서 대화를 선택해 관리하세요.`,
    format: "형식",
    privacy: "분석·광고·외부 서버 전송 없음",
    exportFailure: title => `"${title}" 내보내기 실패`,
    deleteFailure: title => `"${title}" 삭제 실패`,
    scopeChanged: "계정·작업공간·프로젝트 또는 대화 목록이 변경되어 선택을 비웠습니다. 페이지를 새로고친 뒤 현재 목록을 다시 불러오세요."
  } : {
    open: "Manage chats",
    title: "LLM Conversation Manager",
    close: "Close",
    scan: "Load current open list",
    reloadPage: "Reload page",
    selectAll: "Select all in current list",
    clear: "Clear all selection",
    search: "Search titles",
    filterActions: "Search-result selection",
    selectFiltered: "Select all search results",
    clearFiltered: "Clear search-result selection",
    filteredSummary: (total, selected) => `${total.toLocaleString()} search results · ${selected.toLocaleString()} selected`,
    selectedFiltered: count => `Selected all ${count.toLocaleString()} search results.`,
    clearedFiltered: count => `Cleared ${count.toLocaleString()} selected search results.`,
    noSearchResults: "No conversations match this search.",
    empty: "Load conversations to see them here.",
    selected: count => `${count.toLocaleString()} selected`,
    loaded: count => `${count.toLocaleString()} conversations`,
    export: "Export selected",
    delete: "Delete selected",
    cancel: "Stop after active items",
    disclosure: "Conversations stay on this device. Export reads each chat once, processes up to two in parallel, and may briefly open inactive tabs.",
    loading: "Scanning the current open conversation list from beginning to end…",
    loadedAll: count => `Loaded ${count.toLocaleString()} conversations after two stable passes over the current open list.`,
    loadedVisible: count => `Could not verify the end of the list; loaded ${count.toLocaleString()} conversations found so far.`,
    noConversations: "No conversation links were found. Check that you are signed in and the sidebar is open.",
    selectedAll: count => `Selected ${count.toLocaleString()} conversations found in the current list.`,
    nothingSelected: "Select at least one conversation first.",
    exporting: (current, total, cached) => `Exporting ${current.toLocaleString()} / ${total.toLocaleString()}${cached ? ` · ${cached.toLocaleString()} cached` : ""}`,
    exported: (success, failed, filename, cached) => `Saved ${success.toLocaleString()} to ${filename}.${cached ? ` Reused ${cached.toLocaleString()} cached.` : ""}${failed ? ` ${failed.toLocaleString()} failed.` : ""}`,
    deleting: (current, total) => `Deleting ${current.toLocaleString()} / ${total.toLocaleString()}`,
    deleted: (success, failed, skipped) => `Deleted ${success.toLocaleString()}.${failed ? ` ${failed.toLocaleString()} failed.` : ""}${skipped ? ` ${skipped.toLocaleString()} were not attempted for safety.` : ""}`,
    stopped: "Operation stopped. If deletion was in progress, the current item may already have completed.",
    cancelRequested: "Stopping after the current item finishes…",
    indeterminate: title => `Deletion was confirmed for "${title}", but completion could not be verified. No remaining items were attempted.`,
    failed: message => `Error: ${message}`,
    confirmTitle: "Permanently delete the selected conversations?",
    confirmBody: count => `This will delete ${count.toLocaleString()} conversations from ${adapter.label}. This cannot be undone.`,
    confirmCheck: "I checked the targets and understand that they cannot be recovered.",
    confirmPhrase: phrase => `Type ${phrase} to continue`,
    confirmDelete: "Delete permanently",
    confirmCancel: "Cancel",
    listMore: (shown, total) => `Showing ${shown.toLocaleString()} of ${total.toLocaleString()} loaded conversations.`,
    showMore: count => `Show next ${count.toLocaleString()}`,
    filteredMore: count => `${count.toLocaleString()} search results exceed the display limit but are still included in search-result selection.`,
    scanPartial: "Discovered items only",
    ready: `Select and manage your conversations on ${adapter.label}.`,
    format: "Format",
    privacy: "No analytics, ads, or developer-server transfer",
    exportFailure: title => `Failed to export "${title}"`,
    deleteFailure: title => `Failed to delete "${title}"`,
    scopeChanged: "The account, workspace, project, or conversation list changed. Selection was cleared; reload the page before loading the current list again."
  };

  const state = {
    conversations: new Map(),
    selected: new Set(),
    filter: "",
    renderLimit: 600,
    panelOpen: false,
    busy: null,
    abortController: null,
    scanScope: "unknown",
    contextKey: null,
    historyRoot: null,
    historyRoots: [],
    scopeMarker: null,
    pendingScopeTransition: null,
    ignoredObservedIds: new Set(),
    discoveryRevision: 0,
    exportCache: new Map(),
    exportCacheBytes: 0,
    exportCacheTimer: null,
    lastErrors: []
  };

  const MAX_RENDERED_ROWS = 600;
  const SCAN_MAX_PASSES = 6;
  const SCAN_DEADLINE_MS = 240_000;
  const SCAN_SETTLE_DELAY_MS = 180;
  const SCAN_TOP_STABLE_ROUNDS = 18;
  const SCAN_BOTTOM_STABLE_ROUNDS = 28;
  const SCAN_LOADING_STABLE_ROUNDS = 70;
  const SCAN_EDGE_PROBE_GAP_ROUNDS = 7;
  const SCAN_EDGE_PROBE_LIMIT = 2;
  const EXPORT_CONCURRENCY = 2;
  const EXPORT_CACHE_MAX_AGE_MS = 10 * 60_000;
  const EXPORT_CACHE_MAX_ENTRIES = 250;
  const EXPORT_CACHE_MAX_BYTES = 64 * 1024 * 1024;
  const EXPORT_RENDER_DELAY_MS = 180;
  const EXPORT_RENDER_TIMEOUT_MS = 30_000;
  const EXPORT_SINGLE_PASS_TIMEOUT_MS = 60_000;
  const EXPORT_BINDING_TIMEOUT_MS = 5_000;
  const EXPORT_VIRTUAL_WINDOW_TIMEOUT_MS = 2_500;
  const EXPORT_LOADING_TIMEOUT_MS = 8_000;
  const EXPORT_TOP_STABLE_ROUNDS = 2;
  const EXPORT_BOTTOM_STABLE_ROUNDS = 3;
  const EXPORT_INDEXED_STABLE_ROUNDS = 2;
  const EXPORT_STATIC_STABLE_ROUNDS = 2;
  const EXPORT_LOADING_RECOVERY_STABLE_ROUNDS = 12;
  let root;
  let elements;
  let observerTimer = null;
  let confirmationState = null;
  let confirmationResolver = null;

  function template() {
    return `
      <button class="llmcm-launcher" type="button" data-action="open" aria-expanded="false">
        <span aria-hidden="true">✓</span>
        <span>${copy.open}</span>
      </button>
      <aside class="llmcm-panel" hidden aria-label="${copy.title}">
        <header class="llmcm-header">
          <div>
            <strong>${copy.title}</strong>
            <span class="llmcm-service">${adapter.label}</span>
          </div>
          <button class="llmcm-icon-button" type="button" data-action="close" aria-label="${copy.close}">×</button>
        </header>
        <p class="llmcm-disclosure">${copy.disclosure}</p>
        <div class="llmcm-toolbar">
          <button type="button" class="llmcm-button llmcm-button--primary" data-action="scan">${copy.scan}</button>
          <button type="button" class="llmcm-button" data-action="select-all">${copy.selectAll}</button>
          <button type="button" class="llmcm-button" data-action="clear">${copy.clear}</button>
        </div>
        <div class="llmcm-summary">
          <span data-role="loaded-count">${copy.loaded(0)}</span>
          <span data-role="scope" hidden>${copy.scanPartial}</span>
        </div>
        <label class="llmcm-search">
          <span class="llmcm-sr-only">${copy.search}</span>
          <input type="search" data-role="search" placeholder="${copy.search}" autocomplete="off" aria-controls="llmcm-conversation-list llmcm-filter-actions" aria-describedby="llmcm-filter-summary">
        </label>
        <div class="llmcm-filter-actions" id="llmcm-filter-actions" data-role="filter-actions" role="group" aria-label="${copy.filterActions}" hidden>
          <span id="llmcm-filter-summary" data-role="filter-summary" role="status" aria-live="polite" aria-atomic="true"></span>
          <div>
            <button type="button" class="llmcm-button" data-action="select-filtered" aria-controls="llmcm-conversation-list">${copy.selectFiltered}</button>
            <button type="button" class="llmcm-button" data-action="clear-filtered" aria-controls="llmcm-conversation-list">${copy.clearFiltered}</button>
          </div>
        </div>
        <div class="llmcm-list" id="llmcm-conversation-list" data-role="list" role="list"></div>
        <div class="llmcm-list-note" data-role="list-note" hidden>
          <span data-role="list-note-text"></span>
          <button type="button" class="llmcm-button" data-action="show-more"></button>
        </div>
        <footer class="llmcm-footer">
          <div class="llmcm-selection">
            <strong data-role="selected-count">${copy.selected(0)}</strong>
            <span>${copy.privacy}</span>
          </div>
          <div class="llmcm-export-row">
            <label>
              <span>${copy.format}</span>
              <select data-role="format">
                <option value="jsonl">JSONL</option>
                <option value="markdown">Markdown</option>
                <option value="html">HTML</option>
              </select>
            </label>
            <button type="button" class="llmcm-button llmcm-button--primary" data-action="export">${copy.export}</button>
          </div>
          <button type="button" class="llmcm-button llmcm-button--danger llmcm-button--wide" data-action="delete">${copy.delete}</button>
          <button type="button" class="llmcm-button llmcm-button--wide" data-action="cancel" hidden>${copy.cancel}</button>
          <div class="llmcm-progress" data-role="progress" hidden>
            <span data-role="progress-bar"></span>
          </div>
          <p class="llmcm-status" data-role="status" aria-live="polite">${copy.ready}</p>
        </footer>
      </aside>
      <div class="llmcm-modal-backdrop" data-role="modal" hidden>
        <section class="llmcm-modal" role="dialog" aria-modal="true" aria-labelledby="llmcm-confirm-title">
          <h2 id="llmcm-confirm-title">${copy.confirmTitle}</h2>
          <p data-role="confirm-body"></p>
          <ul data-role="confirm-preview"></ul>
          <label class="llmcm-confirm-check">
            <input type="checkbox" data-role="confirm-check">
            <span>${copy.confirmCheck}</span>
          </label>
          <label class="llmcm-confirm-input">
            <span data-role="confirm-label"></span>
            <input type="text" data-role="confirm-input" autocomplete="off" spellcheck="false">
          </label>
          <div class="llmcm-modal-actions">
            <button type="button" class="llmcm-button" data-action="confirm-cancel">${copy.confirmCancel}</button>
            <button type="button" class="llmcm-button llmcm-button--danger" data-action="confirm-delete" disabled>${copy.confirmDelete}</button>
          </div>
        </section>
      </div>`;
  }

  async function mount() {
    if (document.getElementById("llmcm-host")) return;
    const stylesheetResponse = await fetch(chrome.runtime.getURL("src/content.css"));
    if (!stylesheetResponse.ok) throw new Error("Could not load the packaged interface stylesheet");
    const stylesheetText = await stylesheetResponse.text();

    const host = document.createElement("div");
    host.id = "llmcm-host";
    host.style.setProperty("all", "initial", "important");
    host.style.setProperty("position", "fixed", "important");
    host.style.setProperty("inset", "0", "important");
    host.style.setProperty("z-index", "2147483646", "important");
    host.style.setProperty("pointer-events", "none", "important");
    const shadow = host.attachShadow({ mode: "closed" });
    const stylesheet = document.createElement("style");
    stylesheet.textContent = stylesheetText;

    root = document.createElement("div");
    root.id = "llmcm-root";
    root.setAttribute("data-llmcm-ignore", "");
    root.innerHTML = template();
    shadow.append(stylesheet, root);
    (document.body || document.documentElement).appendChild(host);

    elements = {
      launcher: root.querySelector(".llmcm-launcher"),
      panel: root.querySelector(".llmcm-panel"),
      scanButton: root.querySelector("[data-action='scan']"),
      list: root.querySelector("[data-role='list']"),
      listNote: root.querySelector("[data-role='list-note']"),
      listNoteText: root.querySelector("[data-role='list-note-text']"),
      showMore: root.querySelector("[data-action='show-more']"),
      loadedCount: root.querySelector("[data-role='loaded-count']"),
      scope: root.querySelector("[data-role='scope']"),
      selectedCount: root.querySelector("[data-role='selected-count']"),
      search: root.querySelector("[data-role='search']"),
      filterActions: root.querySelector("[data-role='filter-actions']"),
      filterSummary: root.querySelector("[data-role='filter-summary']"),
      selectFiltered: root.querySelector("[data-action='select-filtered']"),
      clearFiltered: root.querySelector("[data-action='clear-filtered']"),
      format: root.querySelector("[data-role='format']"),
      status: root.querySelector("[data-role='status']"),
      progress: root.querySelector("[data-role='progress']"),
      progressBar: root.querySelector("[data-role='progress-bar']"),
      cancelButton: root.querySelector("[data-action='cancel']"),
      modal: root.querySelector("[data-role='modal']"),
      confirmBody: root.querySelector("[data-role='confirm-body']"),
      confirmPreview: root.querySelector("[data-role='confirm-preview']"),
      confirmCheck: root.querySelector("[data-role='confirm-check']"),
      confirmLabel: root.querySelector("[data-role='confirm-label']"),
      confirmInput: root.querySelector("[data-role='confirm-input']"),
      confirmDelete: root.querySelector("[data-action='confirm-delete']")
    };

    root.addEventListener("click", handleClick);
    elements.search.addEventListener("input", () => {
      state.filter = elements.search.value.trim().toLocaleLowerCase();
      state.renderLimit = MAX_RENDERED_ROWS;
      render();
    });
    root.addEventListener("keydown", event => {
      if (!event.isTrusted) return;
      event.stopPropagation();
      if (event.key === "Escape" && !elements.modal.hidden) {
        finishConfirmation(false);
      } else if (event.key === "Escape" && state.panelOpen) {
        setPanel(false);
      }
    });

    render();
    observePage();
  }

  function setPanel(open) {
    state.panelOpen = open;
    elements.panel.hidden = !open;
    elements.launcher.setAttribute("aria-expanded", String(open));
    if (open) {
      if (syncDiscoveryContext()) setStatus(copy.scopeChanged, "warning");
      if (!state.pendingScopeTransition && validateSelectionContext()) {
        mergeObservedSafely(adapter.collectLinks(document));
      }
      render();
      elements.search.focus();
    } else {
      elements.launcher.focus({ preventScroll: true });
    }
  }

  function setStatus(message, kind = "normal") {
    elements.status.textContent = message;
    elements.status.dataset.kind = kind;
  }

  function setProgress(current, total) {
    if (!total) {
      elements.progress.hidden = true;
      return;
    }
    elements.progress.hidden = false;
    elements.progressBar.style.width = `${Math.min(100, (current / total) * 100)}%`;
  }

  function setBusy(kind) {
    state.busy = kind;
    const busy = Boolean(kind);
    root.querySelectorAll("button, select, input").forEach(control => {
      if (control.closest(".llmcm-modal")) return;
      control.disabled = busy;
    });
    elements.cancelButton.hidden = !busy;
    elements.cancelButton.disabled = false;
    elements.launcher.disabled = false;
  }

  function clearBusy() {
    state.busy = null;
    root.querySelectorAll("button, select, input").forEach(control => {
      if (control.closest(".llmcm-modal")) return;
      control.disabled = false;
    });
    elements.cancelButton.hidden = true;
    elements.progress.hidden = true;
    elements.progressBar.style.width = "0%";
  }

  function mergeConversations(conversations) {
    let changed = false;
    for (const conversation of conversations || []) {
      const previous = state.conversations.get(conversation.id);
      if (!previous || previous.title !== conversation.title || previous.url !== conversation.url) {
        if (previous) removeCachedExport(conversation.id);
        state.conversations.set(conversation.id, { ...previous, ...conversation });
        changed = true;
      }
    }
    if (changed) state.discoveryRevision += 1;
    return changed;
  }

  function currentContextKey() {
    return adapter.contextKey?.(location.href) || `${location.origin}${location.pathname}`;
  }

  function resetDiscovery(nextContext = currentContextKey()) {
    if (confirmationResolver) finishConfirmation(false);
    state.conversations = new Map();
    state.selected = new Set();
    state.discoveryRevision += 1;
    clearExportCache();
    state.renderLimit = MAX_RENDERED_ROWS;
    state.scanScope = "unknown";
    state.contextKey = nextContext;
    state.historyRoot = null;
    state.historyRoots = [];
    state.scopeMarker = null;
    state.pendingScopeTransition = null;
  }

  function syncDiscoveryContext() {
    const nextContext = currentContextKey();
    if (state.contextKey === null) {
      state.contextKey = nextContext;
      return false;
    }
    if (state.contextKey !== nextContext) {
      beginScopeTransition();
      return true;
    }
    if (state.historyRoots.some(history => !history.isConnected)) {
      beginScopeTransition();
      return true;
    }
    return false;
  }

  function restoreSelections(previousSelection) {
    state.selected = new Set(
      Array.from(previousSelection || []).filter(id => state.conversations.has(id))
    );
  }

  function currentScopeMarker() {
    const attributes = [
      "data-workspace-id",
      "data-organization-id",
      "data-org-id",
      "data-account-id"
    ];
    const markers = [];
    for (const attribute of attributes) {
      document.querySelectorAll(`[${attribute}]`).forEach(element => {
        const value = element.getAttribute(attribute);
        if (value && markers.length < 20) markers.push(`${attribute}:${value}`);
      });
    }
    return Array.from(new Set(markers)).sort().join("|");
  }

  function sameElementSet(left, right) {
    const leftItems = Array.from(left || []);
    const rightItems = Array.from(right || []);
    return leftItems.length === rightItems.length
      && leftItems.every(item => rightItems.includes(item));
  }

  function beginScopeTransition() {
    const transition = Object.freeze({
      contextKey: currentContextKey(),
      scopeMarker: currentScopeMarker()
    });
    resetDiscovery(transition.contextKey);
    state.pendingScopeTransition = transition;
  }

  function captureDiscoveryScope(histories = scrollableHistories()) {
    const roots = Array.isArray(histories)
      ? histories.filter(history => history?.isConnected)
      : histories?.isConnected
        ? [histories]
        : [];
    state.contextKey = currentContextKey();
    state.historyRoots = roots;
    state.historyRoot = roots[0] || null;
    state.scopeMarker = currentScopeMarker();
  }

  function assertScanContext(expectedContextKey, expectedScopeMarker) {
    if (
      currentContextKey() === expectedContextKey
      && currentScopeMarker() === expectedScopeMarker
    ) return;
    const error = new Error(copy.scopeChanged);
    error.code = "LLMCM_CONTEXT_CHANGED";
    throw error;
  }

  function assertScanHistoryRoots(expectedRoots) {
    const roots = scrollableHistories();
    if (
      expectedRoots.some(root => !root.isConnected)
      || !sameElementSet(expectedRoots, roots)
    ) {
      const error = new Error(copy.scopeChanged);
      error.code = "LLMCM_CONTEXT_CHANGED";
      throw error;
    }
    return roots;
  }

  function validateSelectionContext({ announce = true } = {}) {
    if (state.pendingScopeTransition) {
      if (announce) setStatus(copy.scopeChanged, "warning");
      render();
      return false;
    }
    syncDiscoveryContext();
    if (state.pendingScopeTransition) {
      if (announce) setStatus(copy.scopeChanged, "warning");
      render();
      return false;
    }
    const observed = adapter.collectLinks(document);
    const currentHistories = scrollableHistories();
    const marker = currentScopeMarker();
    const scopeObserved = observed.filter(item => !state.ignoredObservedIds.has(item.id));
    const unknownObserved = scopeObserved.some(item => !state.conversations.has(item.id));
    const scopeBoundaryChanged = (
      state.scopeMarker !== null && marker !== state.scopeMarker
    ) || (
      state.historyRoots.length > 0
      && !sameElementSet(state.historyRoots, currentHistories)
    );
    const observedSurfaceChanged = state.conversations.size > 0 && unknownObserved;

    if (scopeBoundaryChanged || observedSurfaceChanged) {
      beginScopeTransition();
      if (announce) setStatus(copy.scopeChanged, "warning");
      render();
      return false;
    }

    const invalid = (
      state.scopeMarker !== null
      && (
        (state.conversations.size > 0 && observed.length === 0)
        || (state.scanScope === "all" && unknownObserved)
      )
    );

    if (invalid) {
      resetDiscovery();
      mergeConversations(observed);
      captureDiscoveryScope(currentHistories);
      if (announce) setStatus(copy.scopeChanged, "warning");
      render();
      return false;
    }
    if (state.scopeMarker === null) captureDiscoveryScope(currentHistories);
    return true;
  }

  function mergeObservedSafely(observed) {
    const items = observed || [];
    const introducesUnknown = items.some(item => !state.conversations.has(item.id));
    let reset = false;
    if (introducesUnknown && state.scanScope === "all") {
      resetDiscovery();
      reset = true;
    }
    const discoveryFrozen = introducesUnknown
      && state.conversations.size > 0
      && state.scanScope !== "all";
    const mergeable = discoveryFrozen
      ? items.filter(item => state.conversations.has(item.id))
      : items;
    const changed = mergeConversations(mergeable);
    return { changed, reset, discoveryFrozen };
  }

  function filteredConversations() {
    const all = Array.from(state.conversations.values());
    if (!state.filter) return all;
    return all.filter(conversation => core.titleMatchesSearch(conversation.title, state.filter));
  }

  function renderList() {
    const filtered = filteredConversations();
    const shown = filtered.slice(0, state.renderLimit);
    const filteredSelected = filtered.reduce(
      (count, conversation) => count + Number(state.selected.has(conversation.id)),
      0
    );
    const hasFilter = Boolean(state.filter);
    elements.filterActions.hidden = !hasFilter;
    elements.filterSummary.textContent = hasFilter
      ? copy.filteredSummary(filtered.length, filteredSelected)
      : "";
    elements.selectFiltered.disabled = Boolean(state.busy)
      || !hasFilter
      || filtered.length === 0
      || filteredSelected === filtered.length;
    elements.clearFiltered.disabled = Boolean(state.busy) || !hasFilter || filteredSelected === 0;
    elements.list.replaceChildren();

    if (shown.length === 0) {
      const empty = document.createElement("p");
      empty.className = "llmcm-empty";
      empty.textContent = hasFilter ? copy.noSearchResults : copy.empty;
      elements.list.appendChild(empty);
    } else {
      const fragment = document.createDocumentFragment();
      for (const conversation of shown) {
        const label = document.createElement("label");
        label.className = "llmcm-row";
        label.setAttribute("role", "listitem");

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = state.selected.has(conversation.id);
        checkbox.disabled = Boolean(state.busy);
        checkbox.dataset.conversationId = conversation.id;
        checkbox.addEventListener("change", event => {
          if (!event.isTrusted) {
            checkbox.checked = state.selected.has(conversation.id);
            return;
          }
          if (!validateSelectionContext()) {
            checkbox.checked = state.selected.has(conversation.id);
            return;
          }
          if (checkbox.checked) state.selected.add(conversation.id);
          else state.selected.delete(conversation.id);
          render();
          Array.from(elements.list.querySelectorAll("input[data-conversation-id]")).find(
            item => item.dataset.conversationId === conversation.id
          )?.focus({ preventScroll: true });
        });

        const text = document.createElement("span");
        text.className = "llmcm-row-title";
        text.textContent = conversation.title;

        const openLink = document.createElement("a");
        openLink.className = "llmcm-row-open";
        openLink.href = conversation.url;
        openLink.target = "_blank";
        openLink.rel = "noopener";
        openLink.textContent = "↗";
        openLink.setAttribute("aria-label", `${conversation.title} - open`);

        label.append(checkbox, text, openLink);
        fragment.appendChild(label);
      }
      elements.list.appendChild(fragment);
    }

    const hiddenCount = filtered.length - shown.length;
    elements.listNote.hidden = hiddenCount <= 0;
    elements.listNoteText.textContent = hiddenCount > 0
      ? hasFilter
        ? copy.filteredMore(hiddenCount)
        : copy.listMore(shown.length, filtered.length)
      : "";
    elements.showMore.hidden = hiddenCount <= 0;
    elements.showMore.disabled = Boolean(state.busy) || hiddenCount <= 0;
    elements.showMore.textContent = hiddenCount > 0
      ? copy.showMore(Math.min(MAX_RENDERED_ROWS, hiddenCount))
      : "";
  }

  function setFilteredSelection(shouldSelect) {
    if (state.busy || !state.filter) return;
    if (!validateSelectionContext()) return;
    const filtered = filteredConversations();
    if (filtered.length === 0) {
      setStatus(copy.noSearchResults, "warning");
      render();
      return;
    }

    const targetIds = filtered.map(conversation => conversation.id);
    const selectedBefore = targetIds.reduce(
      (count, id) => count + Number(state.selected.has(id)),
      0
    );
    state.selected = core.setSelectionForIds(state.selected, targetIds, shouldSelect);
    const changed = shouldSelect ? targetIds.length - selectedBefore : selectedBefore;
    setStatus(
      shouldSelect ? copy.selectedFiltered(targetIds.length) : copy.clearedFiltered(changed),
      "success"
    );
    render();
  }

  function render() {
    elements.scanButton.textContent = state.pendingScopeTransition ? copy.reloadPage : copy.scan;
    elements.loadedCount.textContent = copy.loaded(state.conversations.size);
    elements.selectedCount.textContent = copy.selected(state.selected.size);
    elements.scope.hidden = state.scanScope === "all" || state.conversations.size === 0;
    renderList();
  }

  function handleClick(event) {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    if (!event.isTrusted) return;
    event.preventDefault();

    if (action === "open") setPanel(!state.panelOpen);
    if (action === "close") setPanel(false);
    if (action === "scan") {
      if (state.pendingScopeTransition) location.reload();
      else void scanAll();
    }
    if (action === "select-all") void selectAll();
    if (action === "select-filtered") setFilteredSelection(true);
    if (action === "clear-filtered") setFilteredSelection(false);
    if (action === "show-more") {
      state.renderLimit += MAX_RENDERED_ROWS;
      render();
    }
    if (action === "clear") {
      state.selected.clear();
      render();
    }
    if (action === "export") void exportSelected();
    if (action === "delete") void deleteSelected();
    if (action === "cancel") {
      state.abortController?.abort();
      setStatus(copy.cancelRequested, "warning");
      elements.cancelButton.disabled = true;
    }
    if (action === "confirm-cancel") {
      finishConfirmation(false);
    }
    if (action === "confirm-delete") {
      const confirmed = confirmationState
        && confirmationState.acknowledged
        && confirmationState.typed.trim() === confirmationState.phrase;
      if (confirmed) finishConfirmation(true);
      else elements.confirmDelete.disabled = true;
    }
  }

  function knownScrollableRoots() {
    return adapter.historyRoots(document);
  }

  function isScrollableElement(element) {
    if (!element || element === document.body || element === document.documentElement) return false;
    const style = getComputedStyle(element);
    return element.scrollHeight > element.clientHeight + 40
      && /(auto|scroll)/.test(style.overflowY);
  }

  function scrollableHistories() {
    const links = adapter.historyLinkElements(document);
    const assignedLinks = new Map();
    for (const link of links) {
      let cursor = link.parentElement;
      for (; cursor; cursor = cursor.parentElement) {
        if (isScrollableElement(cursor)) {
          assignedLinks.set(cursor, (assignedLinks.get(cursor) || 0) + 1);
          break;
        }
      }
    }

    for (const rootCandidate of knownScrollableRoots()) {
      if (!isScrollableElement(rootCandidate) || assignedLinks.has(rootCandidate)) continue;
      const linkCount = links.filter(link => rootCandidate.contains(link)).length;
      if (linkCount > 0) assignedLinks.set(rootCandidate, linkCount);
    }

    const ranked = Array.from(assignedLinks, ([element, linkCount]) => {
      return {
        element,
        score: linkCount * 100_000 + Math.min(element.scrollHeight, 50_000)
      };
    }).sort((left, right) => right.score - left.score);

    return ranked.map(item => item.element);
  }

  function scrollableHistory() {
    return scrollableHistories()[0] || null;
  }

  function elementIsVisible(element) {
    if (!element?.isConnected) return false;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== "none"
      && style.visibility !== "hidden"
      && rect.width > 0
      && rect.height > 0;
  }

  function historyIsLoading(history) {
    const scopes = [history, history.parentElement].filter(Boolean);
    return scopes.some(scope => Array.from(scope.querySelectorAll(
      "[aria-busy='true'], [data-loading='true'], [role='progressbar'], progress, mat-spinner"
    )).some(element => !element.closest("#llmcm-root") && elementIsVisible(element)));
  }

  function historyIdSequence(history) {
    return adapter.historyLinkElements(document)
      .filter(link => history.contains(link))
      .map(link => adapter.idFromUrl(link.href || link.getAttribute("href")))
      .filter(Boolean);
  }

  function scanBoundarySnapshot(history) {
    return {
      height: history.scrollHeight,
      conversationCount: state.conversations.size,
      idSequence: JSON.stringify(historyIdSequence(history))
    };
  }

  function sameScanBoundary(left, right, history) {
    if (!left || !right) return false;
    const heightTolerance = Math.max(64, Math.round(history.clientHeight * 0.12));
    return left.conversationCount === right.conversationCount
      && left.idSequence === right.idSequence
      && Math.abs(left.height - right.height) <= heightTolerance;
  }

  async function scanTowardBoundary(history, direction, signal, deadline, observe) {
    let stableRounds = 0;
    let stableBoundary = null;
    let edgeProbeCount = 0;
    while (Date.now() < deadline) {
      signal.throwIfAborted?.();
      if (!history.isConnected) return false;
      observe();

      const maximumTop = Math.max(0, history.scrollHeight - history.clientHeight);
      const currentTop = Math.max(0, history.scrollTop);
      const edgeTolerance = Math.max(12, Math.min(80, Math.round(history.clientHeight * 0.12)));
      const atBoundary = direction === "down"
        ? currentTop >= maximumTop - edgeTolerance
        : currentTop <= edgeTolerance;

      if (atBoundary) {
        const boundary = scanBoundarySnapshot(history);
        if (sameScanBoundary(stableBoundary, boundary, history)) {
          stableRounds += 1;
        } else {
          stableBoundary = boundary;
          stableRounds = 0;
          edgeProbeCount = 0;
        }
        const boundaryLoading = historyIsLoading(history);
        const requiredRounds = boundaryLoading
          ? SCAN_LOADING_STABLE_ROUNDS
          : direction === "down"
            ? SCAN_BOTTOM_STABLE_ROUNDS
            : SCAN_TOP_STABLE_ROUNDS;
        const nextProbeRound = (edgeProbeCount + 1) * SCAN_EDGE_PROBE_GAP_ROUNDS;
        if (edgeProbeCount < SCAN_EDGE_PROBE_LIMIT && stableRounds >= nextProbeRound) {
          edgeProbeCount += 1;
          const maximumBeforeProbe = Math.max(0, history.scrollHeight - history.clientHeight);
          const nudge = edgeTolerance + 8;
          const awayTop = direction === "down"
            ? Math.max(0, maximumBeforeProbe - nudge)
            : Math.min(maximumBeforeProbe, nudge);
          history.scrollTop = awayTop;
          history.dispatchEvent(new Event("scroll", { bubbles: true }));
          await core.sleep(60, signal);
          history.scrollTop = direction === "down"
            ? Math.max(0, history.scrollHeight - history.clientHeight)
            : 0;
          history.dispatchEvent(new Event("scroll", { bubbles: true }));
          await core.sleep(SCAN_SETTLE_DELAY_MS, signal);
          continue;
        }
        if (stableRounds >= requiredRounds) return !boundaryLoading;

        // Between the bounded edge probes above, stay still. React-style virtual
        // lists often remount rows for every synthetic event, so continuous edge
        // events can otherwise prevent their own pagination from settling.
        await core.sleep(SCAN_SETTLE_DELAY_MS, signal);
        continue;
      }

      stableRounds = 0;
      stableBoundary = null;
      const step = Math.max(220, Math.floor(history.clientHeight * 0.8));
      const nextTop = direction === "down"
        ? Math.min(maximumTop, currentTop + step)
        : Math.max(0, currentTop - step);
      history.scrollTop = nextTop;
      history.dispatchEvent(new Event("scroll", { bubbles: true }));
      await core.sleep(SCAN_SETTLE_DELAY_MS, signal);
    }
    return false;
  }

  async function scanHistoryBothDirections(history, signal, deadline, observe) {
    history.scrollTop = 0;
    history.dispatchEvent(new Event("scroll", { bubbles: true }));
    await core.sleep(350, signal);
    if (!await scanTowardBoundary(history, "up", signal, deadline, observe)) return false;
    if (!await scanTowardBoundary(history, "down", signal, deadline, observe)) return false;
    return scanTowardBoundary(history, "up", signal, deadline, observe);
  }

  async function scanAll(options = {}) {
    if (state.busy) return false;
    syncDiscoveryContext();
    if (state.pendingScopeTransition) {
      setStatus(copy.scopeChanged, "warning");
      render();
      return false;
    }
    const scanContextKey = currentContextKey();
    const scanScopeMarker = currentScopeMarker();
    const scanHistoryRoots = scrollableHistories();
    const previousSelection = new Set(state.selected);
    state.conversations = new Map();
    state.selected = new Set();
    state.abortController = new AbortController();
    const signal = state.abortController.signal;
    setBusy("scan");
    setStatus(copy.loading);
    state.scanScope = "unknown";

    let history = null;
    let reachedEnd = false;
    const originalPositions = new Map();
    const deadline = Date.now() + SCAN_DEADLINE_MS;
    let lastProgressRenderAt = 0;
    let contextChanged = false;
    const observe = (force = false) => {
      assertScanContext(scanContextKey, scanScopeMarker);
      assertScanHistoryRoots(scanHistoryRoots);
      const observed = adapter.collectLinks(document);
      assertScanContext(scanContextKey, scanScopeMarker);
      assertScanHistoryRoots(scanHistoryRoots);
      const changed = mergeConversations(observed);
      const now = Date.now();
      if (force || (changed && now - lastProgressRenderAt >= 900)) {
        setStatus(`${copy.loading} ${copy.loaded(state.conversations.size)}`);
        render();
        lastProgressRenderAt = now;
      }
      return changed;
    };
    try {
      observe(true);
      let histories = assertScanHistoryRoots(scanHistoryRoots);
      history = histories[0] || null;
      if (histories.length === 0) {
        state.scanScope = "visible";
        captureDiscoveryScope([]);
        restoreSelections(previousSelection);
        if (state.conversations.size === 0) setStatus(copy.noConversations, "error");
        else setStatus(copy.loadedVisible(state.conversations.size), "warning");
        if (options.selectAfter) {
          state.conversations.forEach(conversation => state.selected.add(conversation.id));
          if (state.selected.size > 0) setStatus(copy.selectedAll(state.selected.size), "warning");
        }
        render();
        return false;
      }
      state.historyRoot = history;
      state.historyRoots = histories.slice();
      let previousPassIds = null;
      let previousTargetCount = null;
      for (let pass = 0; pass < SCAN_MAX_PASSES && Date.now() < deadline; pass += 1) {
        histories = assertScanHistoryRoots(scanHistoryRoots);
        if (histories.length === 0) break;
        history = histories[0];
        state.historyRoot = history;
        state.historyRoots = histories.slice();
        histories.forEach(target => {
          if (!originalPositions.has(target)) originalPositions.set(target, target.scrollTop);
        });

        let passComplete = true;
        for (const target of histories) {
          if (!await scanHistoryBothDirections(target, signal, deadline, observe)) {
            passComplete = false;
            break;
          }
          assertScanHistoryRoots(scanHistoryRoots);
        }
        observe(true);
        const passIds = Array.from(state.conversations.keys());
        if (
          passComplete
          && previousPassIds
          && previousTargetCount === histories.length
          && core.sameStringSet(previousPassIds, passIds)
        ) {
          reachedEnd = true;
          break;
        }
        previousPassIds = passComplete ? passIds : null;
        previousTargetCount = passComplete ? histories.length : null;
      }

      state.scanScope = reachedEnd ? "all" : "visible";
      assertScanContext(scanContextKey, scanScopeMarker);
      histories = assertScanHistoryRoots(scanHistoryRoots);
      captureDiscoveryScope(histories);
      restoreSelections(previousSelection);
      setStatus(
        reachedEnd ? copy.loadedAll(state.conversations.size) : copy.loadedVisible(state.conversations.size),
        reachedEnd ? "success" : "warning"
      );
      render();
      if (options.selectAfter) {
        state.conversations.forEach(conversation => state.selected.add(conversation.id));
        setStatus(copy.selectedAll(state.selected.size), reachedEnd ? "success" : "warning");
        render();
      }
      return reachedEnd;
    } catch (error) {
      contextChanged = error?.code === "LLMCM_CONTEXT_CHANGED";
      if (contextChanged) {
        beginScopeTransition();
        setStatus(copy.scopeChanged, "warning");
      } else {
        state.scanScope = "visible";
        captureDiscoveryScope(scrollableHistories());
        restoreSelections(previousSelection);
        if (error?.name === "AbortError") setStatus(copy.stopped, "warning");
        else setStatus(copy.failed(error?.message || String(error)), "error");
      }
      return false;
    } finally {
      if (!contextChanged) {
        for (const [target, originalTop] of originalPositions) {
          if (!target.isConnected) continue;
          target.scrollTop = Math.min(originalTop, Math.max(0, target.scrollHeight - target.clientHeight));
          target.dispatchEvent(new Event("scroll", { bubbles: true }));
        }
      }
      clearBusy();
      state.abortController = null;
      render();
    }
  }

  async function selectAll() {
    if (state.busy) return;
    if (!validateSelectionContext()) return;
    if (state.scanScope !== "all") {
      await scanAll({ selectAfter: true });
      return;
    }
    state.conversations.forEach(conversation => state.selected.add(conversation.id));
    setStatus(copy.selectedAll(state.selected.size), "success");
    render();
  }

  function selectedConversations() {
    return Array.from(state.selected)
      .map(id => state.conversations.get(id))
      .filter(Boolean);
  }

  async function runtimeMessage(message) {
    const response = await chrome.runtime.sendMessage(message);
    if (!response?.ok) {
      const error = new Error(response?.error || "Extension background operation failed");
      error.indeterminateAfterCommit = Boolean(response?.indeterminateAfterCommit);
      throw error;
    }
    return response;
  }

  async function exportDelay(delayMs = EXPORT_RENDER_DELAY_MS) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: "LLMCM_EXPORT_DELAY",
        platform,
        delayMs
      });
      if (response?.ok) return;
    } catch {
      // Fall back only when an older/restarting background worker cannot answer.
    }
    await core.sleep(delayMs);
  }

  function exportContextSnapshot() {
    return Object.freeze({
      contextKey: currentContextKey(),
      scopeMarker: currentScopeMarker()
    });
  }

  function exportContextMatches(snapshot) {
    return !state.pendingScopeTransition
      && currentContextKey() === snapshot.contextKey
      && currentScopeMarker() === snapshot.scopeMarker;
  }

  function removeCachedExport(id) {
    const entry = state.exportCache.get(id);
    if (!entry) return false;
    state.exportCache.delete(id);
    state.exportCacheBytes = Math.max(0, state.exportCacheBytes - entry.bytes);
    return true;
  }

  function clearExportCache() {
    if (state.exportCacheTimer !== null) clearTimeout(state.exportCacheTimer);
    state.exportCacheTimer = null;
    state.exportCache = new Map();
    state.exportCacheBytes = 0;
  }

  function scheduleExportCachePrune() {
    if (state.exportCacheTimer !== null) clearTimeout(state.exportCacheTimer);
    state.exportCacheTimer = null;
    let nextExpiry = Infinity;
    for (const entry of state.exportCache.values()) {
      nextExpiry = Math.min(nextExpiry, entry.capturedAt + EXPORT_CACHE_MAX_AGE_MS);
    }
    if (!Number.isFinite(nextExpiry)) return;
    state.exportCacheTimer = setTimeout(() => {
      state.exportCacheTimer = null;
      pruneExportCache();
    }, Math.max(0, nextExpiry - Date.now()) + 25);
  }

  function pruneExportCache(now = Date.now()) {
    for (const [id, entry] of state.exportCache) {
      if (now - entry.capturedAt > EXPORT_CACHE_MAX_AGE_MS) removeCachedExport(id);
    }
    while (
      state.exportCache.size > EXPORT_CACHE_MAX_ENTRIES
      || state.exportCacheBytes > EXPORT_CACHE_MAX_BYTES
    ) {
      const oldestId = state.exportCache.keys().next().value;
      if (oldestId === undefined) break;
      removeCachedExport(oldestId);
    }
    scheduleExportCachePrune();
  }

  function cachedExport(conversation) {
    pruneExportCache();
    const entry = state.exportCache.get(conversation.id);
    if (!entry) return null;
    if (
      entry.conversation.id !== conversation.id
      || entry.conversation.platform !== platform
      || entry.conversation.url !== conversation.url
      || entry.title !== conversation.title
      || entry.discoveryRevision !== state.discoveryRevision
    ) {
      removeCachedExport(conversation.id);
      return null;
    }
    state.exportCache.delete(conversation.id);
    state.exportCache.set(conversation.id, entry);
    return {
      ...entry.conversation,
      metadata: {
        ...(entry.conversation.metadata || {}),
        cacheReused: true,
        cacheCapturedAt: new Date(entry.capturedAt).toISOString()
      }
    };
  }

  function cacheExport(conversation, sourceTitle = conversation.title) {
    removeCachedExport(conversation.id);
    const bytes = JSON.stringify(conversation).length * 2;
    state.exportCache.set(conversation.id, {
      capturedAt: Date.now(),
      title: sourceTitle,
      discoveryRevision: state.discoveryRevision,
      bytes,
      conversation
    });
    state.exportCacheBytes += bytes;
    pruneExportCache();
  }

  async function extractConversation(conversation, options = {}) {
    if (!options.skipCache) {
      const cached = cachedExport(conversation);
      if (cached) return { conversation: cached, cached: true };
    }
    const response = await runtimeMessage({
      type: "LLMCM_OPEN_AND_EXTRACT",
      platform,
      url: conversation.url,
      conversation: {
        id: conversation.id,
        title: conversation.title,
        url: conversation.url,
        platform
      }
    });
    return { conversation: response.conversation, cached: false };
  }

  async function exportSelected() {
    if (state.busy) return;
    if (!validateSelectionContext()) return;
    const selected = selectedConversations();
    if (selected.length === 0) {
      if (selected.length === 0) setStatus(copy.nothingSelected, "warning");
      return;
    }

    state.abortController = new AbortController();
    const signal = state.abortController.signal;
    const exportContext = exportContextSnapshot();
    setBusy("export");
    state.lastErrors = [];
    let cachedCount = 0;
    let completedCount = 0;

    try {
      const pinnedCacheHits = new Map();
      for (const conversation of selected) {
        const cached = cachedExport(conversation);
        if (cached) pinnedCacheHits.set(conversation.id, cached);
      }
      setStatus(copy.exporting(0, selected.length, 0));
      setProgress(0, selected.length);
      const results = await core.mapLimitSettledOrdered(
        selected,
        EXPORT_CONCURRENCY,
        async conversation => {
          if (!exportContextMatches(exportContext)) throw new Error(copy.scopeChanged);
          const pinned = pinnedCacheHits.get(conversation.id);
          const extracted = pinned
            ? { conversation: pinned, cached: true }
            : await extractConversation(conversation, { skipCache: true });
          if (!exportContextMatches(exportContext)) throw new Error(copy.scopeChanged);
          if (extracted.cached) {
            cachedCount += 1;
            return extracted.conversation;
          }
          const raw = extracted.conversation;
          const normalized = core.normalizeConversation({
            ...conversation,
            ...raw,
            title: raw.title || conversation.title
          }, platform);
          if (normalized.messages.length === 0) throw new Error("No messages were found");
          cacheExport(normalized, conversation.title);
          return normalized;
        },
        {
          signal,
          onSettled: () => {
            completedCount += 1;
            setStatus(copy.exporting(completedCount, selected.length, cachedCount));
            setProgress(completedCount, selected.length);
          }
        }
      );

      if (signal.aborted) throw new DOMException("Operation aborted", "AbortError");
      if (!exportContextMatches(exportContext) || !validateSelectionContext({ announce: false })) {
        throw new Error(copy.scopeChanged);
      }

      const exported = [];
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          exported.push(result.value);
          return;
        }
        const conversation = selected[index];
        state.lastErrors.push({
          id: conversation.id,
          title: conversation.title,
          operation: "export",
          error: result.reason?.message || String(result.reason)
        });
      });

      if (exported.length === 0) {
        throw new Error(state.lastErrors[0]?.error || "No conversations could be exported");
      }
      const format = elements.format.value;
      const filename = core.triggerDownload(exported, format);
      setStatus(
        copy.exported(exported.length, state.lastErrors.length, filename, cachedCount),
        state.lastErrors.length ? "warning" : "success"
      );
    } catch (error) {
      if (error?.name === "AbortError") setStatus(copy.stopped, "warning");
      else setStatus(copy.failed(error?.message || String(error)), "error");
    } finally {
      clearBusy();
      state.abortController = null;
      render();
    }
  }

  function finishConfirmation(confirmed) {
    if (!confirmationResolver || !confirmationState) return;
    const resolve = confirmationResolver;
    const { update } = confirmationState;
    elements.confirmCheck.removeEventListener("change", update);
    elements.confirmInput.removeEventListener("input", update);
    elements.modal.hidden = true;
    confirmationState = null;
    confirmationResolver = null;
    resolve(Boolean(confirmed));
  }

  function confirmDeletion(conversations) {
    const phrase = `DELETE ${conversations.length}`;
    if (confirmationResolver) finishConfirmation(false);
    elements.confirmBody.textContent = copy.confirmBody(conversations.length);
    elements.confirmPreview.replaceChildren();
    for (const conversation of conversations.slice(0, 5)) {
      const item = document.createElement("li");
      item.textContent = conversation.title;
      elements.confirmPreview.appendChild(item);
    }
    if (conversations.length > 5) {
      const item = document.createElement("li");
      item.textContent = `+ ${conversations.length - 5}`;
      elements.confirmPreview.appendChild(item);
    }
    elements.confirmLabel.textContent = copy.confirmPhrase(phrase);
    elements.confirmCheck.checked = false;
    elements.confirmInput.value = "";
    elements.confirmDelete.disabled = true;
    elements.modal.hidden = false;

    const update = event => {
      if (!event.isTrusted) {
        elements.confirmCheck.checked = confirmationState?.acknowledged || false;
        elements.confirmInput.value = confirmationState?.typed || "";
        return;
      }
      if (event.currentTarget === elements.confirmCheck) {
        confirmationState.acknowledged = elements.confirmCheck.checked;
      }
      if (event.currentTarget === elements.confirmInput) {
        confirmationState.typed = elements.confirmInput.value;
      }
      elements.confirmDelete.disabled = !confirmationState.acknowledged
        || confirmationState.typed.trim() !== phrase;
    };
    confirmationState = {
      phrase,
      acknowledged: false,
      typed: "",
      update
    };
    elements.confirmCheck.addEventListener("change", update);
    elements.confirmInput.addEventListener("input", update);
    setTimeout(() => elements.confirmCheck.focus(), 0);

    return new Promise(resolve => {
      confirmationResolver = resolve;
    });
  }

  async function deleteConversation(conversation) {
    const response = await runtimeMessage({
      type: "LLMCM_OPEN_AND_DELETE",
      platform,
      url: conversation.url,
      conversation: {
        id: conversation.id,
        title: conversation.title,
        url: conversation.url,
        platform
      }
    });
    if (!response.result?.ok) {
      const error = new Error(response.result?.reason || "The site did not complete deletion");
      error.indeterminateAfterCommit = Boolean(response.result?.indeterminateAfterCommit);
      throw error;
    }
  }

  function deletionSnapshotMatches(snapshot) {
    const current = selectedConversations();
    if (current.length !== snapshot.length) return false;
    const currentById = new Map(current.map(conversation => [conversation.id, conversation]));
    return snapshot.every(conversation => {
      const candidate = currentById.get(conversation.id);
      return candidate
        && candidate.url === conversation.url
        && candidate.platform === conversation.platform;
    });
  }

  function deletionTargetMatches(conversation) {
    const current = state.conversations.get(conversation.id);
    return state.selected.has(conversation.id)
      && current?.url === conversation.url
      && current?.platform === conversation.platform;
  }

  async function deleteSelected() {
    if (state.busy) return;
    if (!validateSelectionContext()) return;
    const selected = selectedConversations();
    if (selected.length === 0) {
      if (selected.length === 0) setStatus(copy.nothingSelected, "warning");
      return;
    }
    if (!await confirmDeletion(selected)) return;
    if (!validateSelectionContext() || !deletionSnapshotMatches(selected)) {
      setStatus(copy.scopeChanged, "warning");
      render();
      return;
    }

    state.abortController = new AbortController();
    const signal = state.abortController.signal;
    setBusy("delete");
    state.lastErrors = [];
    state.ignoredObservedIds = new Set();
    let deleted = 0;
    let indeterminateConversation = null;

    try {
      for (let index = 0; index < selected.length; index += 1) {
        if (signal.aborted) throw new DOMException("Operation aborted", "AbortError");
        if (!validateSelectionContext({ announce: false })) throw new Error(copy.scopeChanged);
        if (!deletionTargetMatches(selected[index])) throw new Error(copy.scopeChanged);
        setStatus(copy.deleting(index + 1, selected.length));
        setProgress(index, selected.length);
        const conversation = selected[index];
        try {
          await deleteConversation(conversation);
          state.ignoredObservedIds.add(conversation.id);
          state.conversations.delete(conversation.id);
          state.selected.delete(conversation.id);
          deleted += 1;
        } catch (error) {
          state.lastErrors.push({
            id: conversation.id,
            title: conversation.title,
            operation: "delete",
            error: error.message || String(error)
          });
          if (error.indeterminateAfterCommit) {
            indeterminateConversation = conversation;
            setStatus(copy.indeterminate(conversation.title), "error");
          } else {
            setStatus(copy.deleteFailure(conversation.title), "warning");
          }
          break;
        }
        setProgress(index + 1, selected.length);
        render();
        if (index + 1 < selected.length) await core.sleep(1_200, signal);
      }
      const skipped = Math.max(0, selected.length - deleted - state.lastErrors.length);
      if (indeterminateConversation) {
        setStatus(copy.indeterminate(indeterminateConversation.title), "error");
      } else {
        setStatus(copy.deleted(deleted, state.lastErrors.length, skipped), state.lastErrors.length ? "warning" : "success");
      }
    } catch (error) {
      if (error?.name === "AbortError") setStatus(copy.stopped, "warning");
      else setStatus(copy.failed(error?.message || String(error)), "error");
    } finally {
      clearBusy();
      state.abortController = null;
      state.ignoredObservedIds = new Set();
      render();
    }
  }

  function conversationIsStreaming() {
    return Array.from(document.querySelectorAll(
      "[data-is-streaming='true'], [data-talvt-turn-state='in_progress'], [data-turn-status='pending'], [data-turn-status='streaming'], model-response[is-streaming], article[data-testid^='conversation-turn-'][aria-busy='true'], [data-testid='stop-button'], button[aria-label*='stop generating' i], button[aria-label*='응답 중지'], [aria-busy='true'][data-message-author-role]"
    )).some(element => !element.closest("#llmcm-root") && elementIsVisible(element));
  }

  function exportSurfaceIsLoading(scroller) {
    const scopes = [scroller].filter(Boolean);
    const selector = "[aria-busy='true'], [data-loading='true'], [data-testid*='loading' i], mat-spinner";
    return scopes.some(scope => [
      ...(scope.matches?.(selector) ? [scope] : []),
      ...scope.querySelectorAll(selector)
    ].some(element => !element.closest("#llmcm-root") && elementIsVisible(element)));
  }

  function renderedSurfaceVisibilityIsAnimating(scope) {
    if (!scope?.getAnimations) return false;
    try {
      return scope.getAnimations({ subtree: true }).some(animation => {
        if (animation.playState !== "running") return false;
        const target = animation.effect?.target;
        if (target && target !== scope && !scope.contains?.(target)) return false;
        const keyframes = animation.effect?.getKeyframes?.() || [];
        return keyframes.some(frame => (
          Object.hasOwn(frame, "display")
          || Object.hasOwn(frame, "visibility")
          || Object.hasOwn(frame, "opacity")
          || Object.hasOwn(frame, "content")
        ));
      });
    } catch {
      return false;
    }
  }

  function fastTextFingerprint(value) {
    const text = String(value || "");
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return `${text.length}:${hash >>> 0}`;
  }

  function createRenderedSurfaceTracker(scope) {
    let revision = 0;
    const relevantNode = node => {
      const element = node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
      return Boolean(
        element
        && (
          element === scope
          || scope.contains?.(element)
          || element.contains?.(scope)
          || element.matches?.("style, link[rel~='stylesheet']")
        )
      );
    };
    const observer = new MutationObserver(records => {
      if (records.some(record => (
        relevantNode(record.target)
        || Array.from(record.addedNodes || []).some(relevantNode)
        || Array.from(record.removedNodes || []).some(relevantNode)
      ))) revision += 1;
    });
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true
    });
    return {
      get revision() {
        return revision;
      },
      disconnect() {
        observer.disconnect();
      }
    };
  }

  function lightweightMessageSignature(messages, revision = 0) {
    return `${revision}\u0002${messages.map(message => {
      const element = message.element;
      const identity = element.getAttribute?.("data-message-id")
        || element.getAttribute?.("data-turn-id") || element.getAttribute?.("data-chatgpt-search-unit-key")
        || element.getAttribute?.("data-testid")
        || "";
      return [
        message.role,
        identity,
        fastTextFingerprint(element.textContent)
      ].join("\u0000");
    }).join("\u0001")}`;
  }

  async function waitForRenderedConversation(expectedId, options = {}) {
    const timeoutMs = options.timeoutMs || EXPORT_RENDER_TIMEOUT_MS;
    const stableRounds = options.stableRounds || 2;
    const delayMs = options.delayMs || EXPORT_RENDER_DELAY_MS;
    const deadline = Date.now() + timeoutMs;
    let stableCount = 0;
    let previousSignature = "";
    while (Date.now() < deadline) {
      const currentId = adapter.idFromUrl(location.href);
      const messages = adapterApi.domMessageCandidates(document, platform);
      if (currentId === expectedId && messages.length > 0) {
        const signature = lightweightMessageSignature(messages);
        if (conversationIsStreaming()) stableCount = 0;
        else if (signature === previousSignature) stableCount += 1;
        else stableCount = 1;
        previousSignature = signature;
        if (stableCount >= stableRounds) return;
      }
      await exportDelay(delayMs);
    }
    throw new Error("Conversation messages did not finish rendering");
  }

  function messageScrollContainer(candidates = adapterApi.domMessageCandidates(document, platform)) {
    const messageElements = candidates.map(candidate => candidate.element);
    const assignedMessages = new Map();
    for (const messageElement of messageElements) {
      for (let cursor = messageElement.parentElement; cursor; cursor = cursor.parentElement) {
        const canScroll = cursor === document.scrollingElement
          ? cursor.scrollHeight > cursor.clientHeight + 60
          : isScrollableElement(cursor);
        if (canScroll && !cursor.closest("#llmcm-root")) {
          assignedMessages.set(cursor, (assignedMessages.get(cursor) || 0) + 1);
          break;
        }
      }
    }

    const ranked = Array.from(assignedMessages, ([element, messageCount]) => {
      return {
        element,
        score: messageCount * 100_000 + Math.min(element.scrollHeight, 100_000)
      };
    }).sort((left, right) => right.score - left.score);
    return ranked[0]?.element || null;
  }

  function messageRenderSurface(candidates = adapterApi.domMessageCandidates(document, platform)) {
    const messageElements = candidates.map(candidate => candidate.element);
    if (messageElements.length === 0) return null;
    let surface = messageElements[0].parentElement;
    while (surface && !messageElements.every(element => surface.contains(element))) {
      surface = surface.parentElement;
    }
    return surface;
  }

  function messageSurfaceHasClippedOverflow(
    candidates = adapterApi.domMessageCandidates(document, platform)
  ) {
    const messageElements = candidates.map(candidate => candidate.element);
    return messageElements.some(messageElement => {
      for (let cursor = messageElement.parentElement; cursor; cursor = cursor.parentElement) {
        if (
          !cursor.closest("#llmcm-root")
          && cursor.clientHeight > 0
          && cursor.scrollHeight > cursor.clientHeight + 60
        ) return true;
      }
      return false;
    });
  }

  function resolveMessageExtractionScope(candidates, scroller) {
    const messageElements = candidates.map(candidate => candidate.element);
    if (messageElements.length === 0) throw new Error("No rendered messages were found");
    const renderSurface = messageRenderSurface(candidates);
    if (!renderSurface) throw new Error("A rendered conversation surface could not be identified");

    const branches = new Map();
    for (const element of messageElements) {
      let branch = element;
      while (branch.parentElement && branch.parentElement !== renderSurface) {
        branch = branch.parentElement;
      }
      if (branch.parentElement !== renderSurface) {
        throw new Error("A rendered message was outside the selected conversation surface");
      }
      branches.set(branch, [...(branches.get(branch) || []), element]);
    }
    const roles = new Map(candidates.map(candidate => [candidate.element, candidate.role]));
    // One sibling per exchange is normal: a user message followed by its replies.
    // Two user messages in one sibling mean separate conversation surfaces.
    const holdsMoreThanOneExchange = elements => elements.length > 1 && (
      roles.get(elements[0]) !== "user"
      || elements.slice(1).some(element => roles.get(element) === "user")
    );
    const broadSurface = renderSurface === scroller
      || renderSurface.matches?.("main, [role='main']");
    if (
      branches.size > 1
      && (broadSurface || Array.from(branches.values()).some(holdsMoreThanOneExchange))
    ) {
      throw new Error("Multiple rendered conversation branches were detected");
    }

    if (scroller && scroller !== document.scrollingElement) {
      if (!messageElements.every(element => scroller.contains(element))) {
        throw new Error("Multiple rendered conversation surfaces were detected");
      }
      return { scope: scroller, renderSurface };
    }

    if (
      renderSurface === document.body
      || renderSurface === document.documentElement
      || renderSurface === document.scrollingElement
    ) {
      throw new Error("A unique rendered conversation surface could not be identified");
    }
    return { scope: renderSurface, renderSurface };
  }

  function exclusiveMessageCandidates(scope) {
    if (!scope?.contains) throw new Error("A rendered conversation scope is required");
    const candidates = adapterApi.domMessageCandidates(document, platform);
    if (candidates.some(candidate => (
      scope !== candidate.element && !scope.contains(candidate.element)
    ))) {
      throw new Error("Another rendered message surface appeared during export");
    }
    return candidates;
  }

  async function waitForCurrentConversationBinding(expectedId, expectedTitle, scope, deadline) {
    let lastReason = "The opened page could not be bound to the requested conversation";
    const bindingDeadline = Math.min(deadline, Date.now() + EXPORT_BINDING_TIMEOUT_MS);
    while (Date.now() < bindingDeadline) {
      assertRenderedConversationId(expectedId);
      const evidence = adapterApi.currentConversationEvidence(
        document,
        location.href,
        platform,
        adapter.idFromUrl,
        expectedId,
        expectedTitle,
        scope,
        { freshNavigation: true }
      );
      if (evidence.verified) return evidence;
      if (evidence.conflict) throw new Error(evidence.reason || lastReason);
      lastReason = evidence.reason || lastReason;
      await exportDelay(EXPORT_RENDER_DELAY_MS);
    }
    throw new Error(lastReason);
  }

  function assertCurrentConversationBinding(expectedId, expectedTitle, scope) {
    assertRenderedConversationId(expectedId);
    const evidence = adapterApi.currentConversationEvidence(
      document,
      location.href,
      platform,
      adapter.idFromUrl,
      expectedId,
      expectedTitle,
      scope,
      { freshNavigation: true }
    );
    if (!evidence.verified) {
      throw new Error(evidence.reason || "The rendered conversation is no longer bound to the requested ID");
    }
  }

  function finalizeRenderedMessageIds(messages) {
    return messages.map((message, index) => {
      if (message.id && !String(message.id).startsWith("rendered-")) return message;
      return { ...message, id: `rendered-${index + 1}` };
    });
  }

  function renderedElementToken(element) {
    if (!renderedElementTokens.has(element)) {
      renderedElementTokens.set(element, nextRenderedElementToken);
      nextRenderedElementToken += 1;
    }
    return renderedElementTokens.get(element);
  }

  function renderedElementPosition(element, scroller, scrollerRect = null) {
    const elementRect = element.getBoundingClientRect();
    return Math.round(scroller === document.scrollingElement
      ? elementRect.top + scroller.scrollTop
      : elementRect.top - scrollerRect.top + scroller.scrollTop);
  }

  function messageWindowCoversScroller(candidates, scroller) {
    if (!scroller || candidates.length === 0) return false;
    if (candidates.some(candidate => !scroller.contains(candidate.element))) return false;
    const scrollerRect = scroller === document.scrollingElement
      ? null
      : scroller.getBoundingClientRect();
    const offsets = candidates.map(candidate => {
      const rect = candidate.element.getBoundingClientRect();
      return scroller === document.scrollingElement
        ? {
            top: rect.top + scroller.scrollTop,
            bottom: rect.bottom + scroller.scrollTop
          }
        : {
            top: rect.top - scrollerRect.top + scroller.scrollTop,
            bottom: rect.bottom - scrollerRect.top + scroller.scrollTop
          };
    });
    offsets.sort((left, right) => left.top - right.top);
    const firstOffset = offsets[0].top;
    let coveredBottom = offsets[0].bottom;
    const tolerance = Math.max(320, Math.round(scroller.clientHeight * 0.45));
    if (firstOffset < -tolerance || firstOffset > tolerance) return false;
    for (const offset of offsets.slice(1)) {
      if (offset.top > coveredBottom + tolerance) return false;
      coveredBottom = Math.max(coveredBottom, offset.bottom);
    }
    return coveredBottom >= scroller.scrollHeight - tolerance
      && coveredBottom <= scroller.scrollHeight + tolerance;
  }

  function renderedWindowIdentity(candidates, snapshot, scroller) {
    const scrollerRect = scroller === document.scrollingElement
      ? null
      : scroller.getBoundingClientRect();
    return JSON.stringify(candidates.map((candidate, index) => [
      candidate.role,
      candidate.element.getAttribute?.("data-message-id")
        || candidate.element.getAttribute?.("data-turn-id") || element.getAttribute?.("data-chatgpt-search-unit-key")
        || "",
      snapshot.messages[index]?.role || candidate.role,
      fastTextFingerprint(snapshot.messages[index]?.content || ""),
      renderedElementToken(candidate.element),
      renderedElementPosition(candidate.element, scroller, scrollerRect)
    ]));
  }

  function renderedWindowFingerprint(
    candidates,
    snapshot,
    scroller,
    currentTop,
    revision = 0,
    identity = renderedWindowIdentity(candidates, snapshot, scroller)
  ) {
    return JSON.stringify([
      revision,
      currentTop,
      identity
    ]);
  }

  function tokenizeMessageWindow(piece, candidates, scroller) {
    const scrollerRect = scroller === document.scrollingElement
      ? null
      : scroller.getBoundingClientRect();
    return piece.messages.map((message, index) => {
      const element = candidates[index]?.element;
      if (!element) return message;
      return {
        ...message,
        _renderedElementToken: renderedElementToken(element),
        _renderedElementPosition: renderedElementPosition(element, scroller, scrollerRect)
      };
    });
  }

  function assertRenderedConversationId(expectedId) {
    if (adapter.idFromUrl(location.href) === expectedId) return;
    throw new Error("Conversation changed while it was being exported");
  }

  function assertFreshNavigationBinding(expectedId, expectedNavigationUrl) {
    const navigation = performance.getEntriesByType?.("navigation")?.[0];
    const navigationUrl = navigation?.name || "";
    let expected;
    let actual;
    try {
      expected = new URL(expectedNavigationUrl);
      actual = new URL(navigationUrl);
    } catch {
      throw new Error("The temporary tab did not expose a verifiable fresh navigation");
    }
    if (
      adapter.idFromUrl(actual.href) !== expectedId
      || adapter.idFromUrl(expected.href) !== expectedId
      || actual.origin !== expected.origin
    ) {
      throw new Error("The fresh document navigation does not match the requested conversation");
    }
  }

  function indexedTurnsCoverScroller(scroller, indexed) {
    if (!scroller) return false;
    const turns = Array.from(indexed?.turnElements || []);
    if (turns.length === 0) return false;
    if (turns.some(turn => !scroller.contains(turn))) return false;
    const firstRect = turns[0].getBoundingClientRect();
    const lastRect = turns[turns.length - 1].getBoundingClientRect();
    const tolerance = Math.max(320, Math.round(scroller.clientHeight * 0.45));
    let firstOffset;
    let lastOffset;
    if (scroller === document.scrollingElement) {
      firstOffset = firstRect.top + scroller.scrollTop;
      lastOffset = lastRect.bottom + scroller.scrollTop;
    } else {
      const scrollerRect = scroller.getBoundingClientRect();
      firstOffset = firstRect.top - scrollerRect.top + scroller.scrollTop;
      lastOffset = lastRect.bottom - scrollerRect.top + scroller.scrollTop;
    }
    return Number.isFinite(firstOffset)
      && Number.isFinite(lastOffset)
      && firstOffset >= -tolerance
      && firstOffset <= tolerance
      && lastOffset >= scroller.scrollHeight - tolerance
      && lastOffset <= scroller.scrollHeight + tolerance;
  }

  function withExtractionMetadata(base, method, completeness, messages, extra = {}) {
    return {
      ...base,
      messages: finalizeRenderedMessageIds(messages),
      metadata: {
        ...(base.metadata || {}),
        source: "rendered-page",
        extractionMethod: method,
        completeness,
        messageCount: messages.length,
        ...extra
      }
    };
  }

  async function settleAtTop(scroller, expectedId, deadline, scope, surfaceTracker) {
    let previousSignature = "";
    let stableRounds = 0;
    let loadingSince = null;
    let sawLoading = false;
    while (Date.now() < deadline) {
      assertRenderedConversationId(expectedId);
      if (!scroller.isConnected) throw new Error("Conversation scroll area changed during export");
      if (scroller.scrollTop > 4) {
        scroller.scrollTop = 0;
        scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
      }
      if (exportSurfaceIsLoading(scroller) || renderedSurfaceVisibilityIsAnimating(scope)) {
        sawLoading = true;
        loadingSince ??= Date.now();
        stableRounds = 0;
        if (Date.now() - loadingSince >= EXPORT_LOADING_TIMEOUT_MS) {
          throw new Error("The conversation was still loading at its beginning");
        }
        await exportDelay(EXPORT_RENDER_DELAY_MS);
        continue;
      }
      loadingSince = null;
      const messages = exclusiveMessageCandidates(scope);
      const snapshot = adapterApi.renderedMessageSnapshot(document, platform, {
        candidates: messages
      });
      const signature = [
        surfaceTracker.revision,
        Math.round(scroller.scrollHeight),
        Math.round(scroller.scrollTop),
        renderedSnapshotSignature(snapshot)
      ].join("\u0002");
      if (!conversationIsStreaming() && signature === previousSignature) stableRounds += 1;
      else stableRounds = 1;
      previousSignature = signature;
      const requiredStableRounds = sawLoading
        ? EXPORT_LOADING_RECOVERY_STABLE_ROUNDS
        : EXPORT_TOP_STABLE_ROUNDS;
      if (stableRounds >= requiredStableRounds && scroller.scrollTop <= 4) {
        return {
          candidates: snapshot.candidates,
          snapshot,
          revision: surfaceTracker.revision,
          scrollTop: Math.round(scroller.scrollTop)
        };
      }
      await exportDelay(EXPORT_RENDER_DELAY_MS);
    }
    throw new Error("The beginning of the conversation did not settle");
  }

  async function settleIndexedTurnsAtBottom(
    scroller,
    expectedId,
    deadline,
    scope,
    surfaceTracker
  ) {
    let previousSignature = "";
    let stableRounds = 0;
    let loadingSince = null;
    let sawLoading = false;
    scroller.scrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    scroller.dispatchEvent(new Event("scroll", { bubbles: true }));

    while (Date.now() < deadline) {
      assertRenderedConversationId(expectedId);
      if (!scroller.isConnected) throw new Error("Conversation scroll area changed during export");
      if (conversationIsStreaming()) {
        stableRounds = 0;
        await exportDelay(EXPORT_RENDER_DELAY_MS);
        continue;
      }
      if (exportSurfaceIsLoading(scroller) || renderedSurfaceVisibilityIsAnimating(scope)) {
        sawLoading = true;
        loadingSince ??= Date.now();
        stableRounds = 0;
        if (Date.now() - loadingSince >= EXPORT_LOADING_TIMEOUT_MS) {
          throw new Error("The indexed conversation was still loading at its end");
        }
        await exportDelay(EXPORT_RENDER_DELAY_MS);
        continue;
      }
      loadingSince = null;
      exclusiveMessageCandidates(scope);

      const maximumTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      if (scroller.scrollTop < maximumTop - 4) {
        stableRounds = 0;
        scroller.scrollTop = maximumTop;
        scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
        await exportDelay(EXPORT_RENDER_DELAY_MS);
        continue;
      }

      const indexed = adapterApi.chatGptIndexedTurnEvidence(document);
      if (!indexed.verified || !indexedTurnsCoverScroller(scroller, indexed)) return null;
      const signature = JSON.stringify([
        surfaceTracker.revision,
        Math.round(scroller.scrollHeight),
        Math.round(scroller.scrollTop),
        indexed.lastIndex,
        indexed.messages.map(message => [
          message.id,
          message.role,
          message.metadata?.renderedTextFingerprint || "0:0"
        ])
      ]);
      if (signature === previousSignature) stableRounds += 1;
      else stableRounds = 1;
      previousSignature = signature;
      const requiredStableRounds = sawLoading
        ? EXPORT_LOADING_RECOVERY_STABLE_ROUNDS
        : EXPORT_INDEXED_STABLE_ROUNDS;
      if (stableRounds >= requiredStableRounds) {
        const revisionBeforeExtraction = surfaceTracker.revision;
        await Promise.resolve();
        if (
          surfaceTracker.revision !== revisionBeforeExtraction
          ||
          !indexed.verified
          || !indexedTurnsCoverScroller(scroller, indexed)
        ) return null;
        return indexed;
      }
      await exportDelay(EXPORT_RENDER_DELAY_MS);
    }
    throw new Error("The indexed conversation did not settle at its end");
  }

  function renderedSnapshotSignature(snapshot) {
    return snapshot.messages.map(message => [
      message.id,
      message.role,
      fastTextFingerprint(message.content)
    ].join("\u0000")).join("\u0001");
  }

  async function settleStaticSurface(scope, expectedId, deadline, surfaceTracker) {
    let stableRounds = 0;
    let previousSignature = "";
    while (Date.now() < deadline) {
      assertRenderedConversationId(expectedId);
      if (
        conversationIsStreaming()
        || exportSurfaceIsLoading(scope)
        || renderedSurfaceVisibilityIsAnimating(scope)
      ) {
        stableRounds = 0;
        previousSignature = "";
        await exportDelay(EXPORT_RENDER_DELAY_MS);
        continue;
      }

      const revision = surfaceTracker.revision;
      const candidates = exclusiveMessageCandidates(scope);
      const candidateKey = JSON.stringify([
        revision,
        candidates.map(candidate => [candidate.role, renderedElementToken(candidate.element)])
      ]);
      const snapshot = adapterApi.renderedMessageSnapshot(document, platform, { candidates });
      await Promise.resolve();
      if (surfaceTracker.revision !== revision) {
        stableRounds = 0;
        previousSignature = "";
        continue;
      }

      const signature = `${candidateKey}\u0002${renderedSnapshotSignature(snapshot)}`;
      if (signature === previousSignature) stableRounds += 1;
      else stableRounds = 1;
      previousSignature = signature;
      if (stableRounds >= EXPORT_STATIC_STABLE_ROUNDS) return snapshot;
      await exportDelay(EXPORT_RENDER_DELAY_MS);
    }
    throw new Error("The rendered conversation surface did not settle");
  }

  async function extractRenderedConversationFast(
    expectedId,
    expectedTitle,
    expectedNavigationUrl
  ) {
    assertFreshNavigationBinding(expectedId, expectedNavigationUrl);
    await waitForRenderedConversation(expectedId);
    assertRenderedConversationId(expectedId);
    const initialCandidates = adapterApi.domMessageCandidates(document, platform);
    const scroller = messageScrollContainer(initialCandidates);
    const { scope, renderSurface } = resolveMessageExtractionScope(initialCandidates, scroller);
    exclusiveMessageCandidates(scope);
    const deadline = Date.now() + EXPORT_SINGLE_PASS_TIMEOUT_MS;
    const surfaceTracker = createRenderedSurfaceTracker(scope);
    try {
      await waitForCurrentConversationBinding(expectedId, expectedTitle, scope, deadline);
      let base = adapter.metadataFromDocument(document, location.href);

      if (platform === "chatgpt") {
      const indexed = adapterApi.chatGptIndexedTurnEvidence(document, { includeContent: false });
      const indexedSurfaceLoading = exportSurfaceIsLoading(scroller || renderSurface);
      if (
        indexed.verified
        && !indexedSurfaceLoading
        && indexedTurnsCoverScroller(scroller, indexed)
      ) {
        const settledIndexed = await settleIndexedTurnsAtBottom(
          scroller,
          expectedId,
          deadline,
          scope,
          surfaceTracker
        );
        if (settledIndexed) {
          assertCurrentConversationBinding(expectedId, expectedTitle, scope);
          assertFreshNavigationBinding(expectedId, expectedNavigationUrl);
          return withExtractionMetadata(
            base,
            "indexed-dom",
            "bounded-indexed",
            settledIndexed.messages,
            {
              reachedTop: true,
              reachedBottom: true,
              lastTurnIndex: settledIndexed.lastIndex
            }
          );
        }
      }
      }

      if (!scroller) {
      if (messageSurfaceHasClippedOverflow(initialCandidates)) {
        throw new Error("A clipped conversation surface could not be safely scrolled");
      }
      if (exportSurfaceIsLoading(renderSurface)) {
        throw new Error("The conversation was still loading without a scroll boundary");
      }
      const staticSnapshot = await settleStaticSurface(
        scope,
        expectedId,
        deadline,
        surfaceTracker
      );
      base = adapter.extractFromDocument(document, location.href, { snapshot: staticSnapshot });
      assertCurrentConversationBinding(expectedId, expectedTitle, scope);
      assertFreshNavigationBinding(expectedId, expectedNavigationUrl);
      return withExtractionMetadata(
        base,
        "static-dom",
        "bounded-rendered",
        base.messages,
        { reachedTop: true, reachedBottom: true }
      );
      }

      const originalTop = scroller.scrollTop;
    let collected = [];
    let lastMergedTop = null;
    let lastWindowFingerprint = "";
    let lastExtractedPiece = null;
    let bottomStableRounds = 0;
    let previousBottomSignature = "";
    let bottomLoadingSince = null;
    let bottomSawLoading = false;
    let reachedBottom = false;

      try {
      scroller.scrollTop = 0;
      scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
      const topWindow = await settleAtTop(
        scroller,
        expectedId,
        deadline,
        scope,
        surfaceTracker
      );
      const topPiece = adapter.extractFromDocument(document, location.href, {
        snapshot: topWindow.snapshot
      });
      base = { ...base, title: topPiece.title || base.title };
      collected = tokenizeMessageWindow(topPiece, topWindow.candidates, scroller);
      lastMergedTop = topWindow.scrollTop;
      const topWindowIdentity = renderedWindowIdentity(
        topWindow.candidates,
        topWindow.snapshot,
        scroller
      );
      lastWindowFingerprint = renderedWindowFingerprint(
        topWindow.candidates,
        topWindow.snapshot,
        scroller,
        topWindow.scrollTop,
        topWindow.revision,
        topWindowIdentity
      );
      lastExtractedPiece = topPiece;
      let cachedWindow = {
        revision: topWindow.revision,
        candidates: topWindow.candidates,
        snapshot: topWindow.snapshot,
        coversScroller: messageWindowCoversScroller(topWindow.candidates, scroller),
        identity: topWindowIdentity
      };
      let awaitingVirtualWindowChangeSince = null;

      for (let stepIndex = 0; stepIndex < 500 && Date.now() < deadline; stepIndex += 1) {
        assertRenderedConversationId(expectedId);
        if (!scroller.isConnected) throw new Error("Conversation scroll area changed during export");
        if (conversationIsStreaming() || renderedSurfaceVisibilityIsAnimating(scope)) {
          bottomStableRounds = 0;
          await exportDelay(EXPORT_RENDER_DELAY_MS);
          continue;
        }

        const currentTop = Math.round(scroller.scrollTop);
        const maximumTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        const atBottom = scroller.scrollTop >= maximumTop - 4;
        if (exportSurfaceIsLoading(scroller)) {
          bottomSawLoading = true;
          bottomLoadingSince ??= Date.now();
          bottomStableRounds = 0;
          if (Date.now() - bottomLoadingSince >= EXPORT_LOADING_TIMEOUT_MS) {
            throw new Error("The conversation was still loading during export");
          }
          await exportDelay(EXPORT_RENDER_DELAY_MS);
          continue;
        }
        bottomLoadingSince = null;
        if (
          awaitingVirtualWindowChangeSince !== null
          && cachedWindow
          && cachedWindow.revision === surfaceTracker.revision
          && !cachedWindow.coversScroller
        ) {
          if (Date.now() - awaitingVirtualWindowChangeSince < EXPORT_VIRTUAL_WINDOW_TIMEOUT_MS) {
            await exportDelay(EXPORT_RENDER_DELAY_MS);
            continue;
          }
          throw new Error("The virtualized conversation did not render a new window after scrolling");
        }
        if (
          !atBottom
          && cachedWindow
          && cachedWindow.revision === surfaceTracker.revision
          && cachedWindow.coversScroller
        ) {
          bottomStableRounds = 0;
          previousBottomSignature = "";
          const nextTop = maximumTop;
          if (nextTop <= scroller.scrollTop + 2) {
            throw new Error("The conversation scroll area stopped before reaching the end");
          }
          scroller.scrollTop = nextTop;
          scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
          await exportDelay(EXPORT_RENDER_DELAY_MS);
          continue;
        }
        const stepCandidates = exclusiveMessageCandidates(scope);
        const stepSnapshot = adapterApi.renderedMessageSnapshot(document, platform, {
          candidates: stepCandidates
        });
        const stepIdentity = renderedWindowIdentity(
          stepSnapshot.candidates,
          stepSnapshot,
          scroller
        );
        const stepCoversScroller = messageWindowCoversScroller(
          stepSnapshot.candidates,
          scroller
        );
        if (
          awaitingVirtualWindowChangeSince !== null
          && cachedWindow
          && !cachedWindow.coversScroller
          && stepIdentity === cachedWindow.identity
        ) {
          cachedWindow = {
            revision: surfaceTracker.revision,
            candidates: stepSnapshot.candidates,
            snapshot: stepSnapshot,
            coversScroller: stepCoversScroller,
            identity: stepIdentity
          };
          if (Date.now() - awaitingVirtualWindowChangeSince >= EXPORT_VIRTUAL_WINDOW_TIMEOUT_MS) {
            throw new Error("The virtualized conversation did not render a new message window");
          }
          await exportDelay(EXPORT_RENDER_DELAY_MS);
          continue;
        }
        cachedWindow = {
          revision: surfaceTracker.revision,
          candidates: stepSnapshot.candidates,
          snapshot: stepSnapshot,
          coversScroller: stepCoversScroller,
          identity: stepIdentity
        };
        awaitingVirtualWindowChangeSince = null;
        const windowFingerprint = renderedWindowFingerprint(
          stepSnapshot.candidates,
          stepSnapshot,
          scroller,
          currentTop,
          surfaceTracker.revision,
          stepIdentity
        );
        const scrollAdvanced = lastMergedTop !== null && currentTop > lastMergedTop + 2;

        if (windowFingerprint !== lastWindowFingerprint) {
          const piece = adapter.extractFromDocument(document, location.href, {
            snapshot: stepSnapshot
          });
          lastExtractedPiece = piece;
          base = { ...base, title: piece.title || base.title };
          const tokenized = tokenizeMessageWindow(piece, stepSnapshot.candidates, scroller);
          const merged = core.mergeForwardMessageWindowSafely(collected, tokenized, {
            scrollAdvanced
          });
          if (!merged.safe) {
            throw new Error("A rendered message window changed without a safe overlap anchor");
          }
          if (lastMergedTop === null || scrollAdvanced || merged.appended > 0) {
            collected = merged.messages;
            lastMergedTop = Math.max(lastMergedTop ?? currentTop, currentTop);
          }
          lastWindowFingerprint = windowFingerprint;
        }

        if (atBottom) {
          if (exportSurfaceIsLoading(scroller)) {
            bottomSawLoading = true;
            bottomLoadingSince ??= Date.now();
            bottomStableRounds = 0;
            if (Date.now() - bottomLoadingSince >= EXPORT_LOADING_TIMEOUT_MS) {
              throw new Error("The conversation was still loading at its end");
            }
            await exportDelay(EXPORT_RENDER_DELAY_MS);
            continue;
          }
          bottomLoadingSince = null;
          const bottomSignature = [
            Math.round(scroller.scrollHeight),
            Math.round(scroller.scrollTop),
            collected.length,
            windowFingerprint
          ].join("\u0002");
          if (bottomSignature === previousBottomSignature) bottomStableRounds += 1;
          else bottomStableRounds = 1;
          previousBottomSignature = bottomSignature;
          const requiredBottomRounds = bottomSawLoading
            ? EXPORT_LOADING_RECOVERY_STABLE_ROUNDS
            : EXPORT_BOTTOM_STABLE_ROUNDS;
          if (bottomStableRounds >= requiredBottomRounds) {
            reachedBottom = true;
            break;
          }
          await exportDelay(EXPORT_RENDER_DELAY_MS);
          continue;
        }

        bottomStableRounds = 0;
        previousBottomSignature = "";
        const nextTop = Math.min(
          maximumTop,
          scroller.scrollTop + Math.max(160, Math.floor(scroller.clientHeight * 0.52))
        );
        if (nextTop <= scroller.scrollTop + 2) {
          throw new Error("The conversation scroll area stopped before reaching the end");
        }
        scroller.scrollTop = nextTop;
        scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
        awaitingVirtualWindowChangeSince = cachedWindow.coversScroller ? null : Date.now();
        await exportDelay(EXPORT_RENDER_DELAY_MS);
      }

      if (!reachedBottom) throw new Error("The end of the conversation did not settle in one pass");
      assertRenderedConversationId(expectedId);
      if (
        conversationIsStreaming()
        || renderedSurfaceVisibilityIsAnimating(scope)
      ) throw new Error("The conversation changed while its rendered text was being verified");
      const finalCandidates = exclusiveMessageCandidates(scope);
      const finalSnapshot = adapterApi.renderedMessageSnapshot(document, platform, {
        candidates: finalCandidates
      });
      const finalFingerprint = renderedWindowFingerprint(
        finalSnapshot.candidates,
        finalSnapshot,
        scroller,
        Math.round(scroller.scrollTop),
        surfaceTracker.revision
      );
      if (!lastExtractedPiece || finalFingerprint !== lastWindowFingerprint) {
        throw new Error("The final rendered message window changed after validation");
      }
      const finalPiece = adapter.extractFromDocument(document, location.href, {
        snapshot: finalSnapshot
      });
      base = { ...base, title: finalPiece.title || base.title };
      if (!core.isMessageWindowContained(collected, finalPiece.messages)) {
        throw new Error("The final rendered messages were not contained in the one-pass result");
      }
      assertCurrentConversationBinding(expectedId, expectedTitle, scope);
      assertFreshNavigationBinding(expectedId, expectedNavigationUrl);
      return withExtractionMetadata(
        base,
        "single-pass-dom",
        "bounded-rendered",
        collected,
        { reachedTop: true, reachedBottom: true }
      );
      } finally {
      if (scroller.isConnected) {
        scroller.scrollTop = Math.min(
          originalTop,
          Math.max(0, scroller.scrollHeight - scroller.clientHeight)
        );
        scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
      }
      }
    } finally {
      surfaceTracker.disconnect();
    }
  }

  async function revealConversation(conversation, timeoutMs = 25_000) {
    const deadline = Date.now() + timeoutMs;
    let history = scrollableHistory();
    if (history) {
      history.scrollTop = 0;
      history.dispatchEvent(new Event("scroll", { bubbles: true }));
      await core.sleep(300);
    }
    let stableBottomRounds = 0;
    let previousSignature = "";
    while (Date.now() < deadline) {
      if (adapter.collectLinks(document).some(item => item.id === conversation.id)) return true;
      history = history?.isConnected ? history : scrollableHistory();
      if (!history) {
        await core.sleep(300);
        continue;
      }
      const atBottom = history.scrollTop + history.clientHeight >= history.scrollHeight - 4;
      const signature = `${Math.round(history.scrollHeight)}:${Math.round(history.scrollTop)}`;
      if (atBottom && !historyIsLoading(history) && signature === previousSignature) {
        stableBottomRounds += 1;
      } else {
        stableBottomRounds = 0;
      }
      if (stableBottomRounds >= 8) return false;
      previousSignature = signature;
      history.scrollTop = Math.min(
        history.scrollHeight - history.clientHeight,
        history.scrollTop + Math.max(220, Math.floor(history.clientHeight * 0.85))
      );
      history.dispatchEvent(new Event("scroll", { bubbles: true }));
      await core.sleep(300);
    }
    return false;
  }

  async function probeDeletedConversation(expectedId, priorEvidence, timeoutMs = 30_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const currentId = adapter.idFromUrl(location.href);
      const messages = adapterApi.domMessageCandidates(document, platform);
      const discoveredLinks = adapter.collectLinks(document);
      const targetStillListed = discoveredLinks.some(item => item.id === expectedId);
      if (targetStillListed) {
        return {
          deleted: false,
          definitive: true,
          reason: "The exact conversation is still present in the independently reloaded list"
        };
      }
      if (currentId === expectedId && messages.length > 0) {
        return {
          deleted: false,
          definitive: true,
          reason: "The conversation still renders after an independent reload"
        };
      }

      if (currentId === expectedId && messages.length === 0) {
        const errorSelector = [
          "main [role='alert']",
          "[role='main'] [role='alert']",
          "main [data-testid*='error' i]",
          "main [data-test-id*='error' i]",
          "[role='main'] [data-testid*='error' i]",
          "[role='main'] [data-test-id*='error' i]"
        ].join(", ");
        const explicitMissing = Array.from(document.querySelectorAll(errorSelector))
          .filter(element => !element.closest("nav, aside, #llmcm-root") && elementIsVisible(element))
          .some(element => {
            const errorText = adapterApi.elementText(element).slice(0, 4_000);
            return /(conversation|chat).{0,80}(not found|does not exist|doesn't exist|deleted|unavailable)|대화.{0,40}(찾을 수 없|존재하지 않|삭제되)|채팅.{0,40}(찾을 수 없|존재하지 않|삭제되)|conversation.{0,80}(introuvable|supprimée)|unterhaltung.{0,80}(nicht gefunden|gelöscht)/i.test(errorText);
          });
        if (explicitMissing) {
          return { deleted: true, definitive: true, reason: "The reloaded page reports that the conversation is unavailable" };
        }
      }

      const signedInEvidence = discoveredLinks.length > 0
        || Boolean(
          adapter.ui.signedInEvidence
          && document.querySelector(adapter.ui.signedInEvidence)
          && !document.querySelector("input[type='password']")
        );
      if (
        currentId !== expectedId
        && signedInEvidence
        && priorEvidence?.targetWasListed === true
        && priorEvidence?.targetRemoved === true
      ) {
        return {
          deleted: true,
          definitive: true,
          reason: "The exact row disappeared before an independent authenticated reload redirected away"
        };
      }

      await core.sleep(500);
    }
    return {
      deleted: null,
      definitive: false,
      reason: "The independently reloaded page did not provide a conclusive deletion state"
    };
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return false;
    if (message?.type === "LLMCM_PING") {
      sendResponse({ ok: message.platform === platform });
      return false;
    }
    if (message?.type === "LLMCM_EXTRACT_CURRENT") {
      (async () => {
        try {
          if (message.platform !== platform) throw new Error("Platform mismatch");
          if (message.freshNavigation !== true) throw new Error("A fresh temporary-tab navigation is required");
          const conversation = await extractRenderedConversationFast(
            message.expectedId,
            message.expectedTitle,
            message.expectedNavigationUrl
          );
          if (conversation.id !== message.expectedId) throw new Error("Conversation ID mismatch");
          sendResponse({ ok: true, conversation });
        } catch (error) {
          sendResponse({ ok: false, error: error.message || String(error) });
        }
      })();
      return true;
    }

    if (message?.type === "LLMCM_PROBE_DELETION") {
      (async () => {
        try {
          if (message.platform !== platform) throw new Error("Platform mismatch");
          const probe = await probeDeletedConversation(
            message.expectedId,
            message.priorEvidence || null
          );
          sendResponse({ ok: true, probe });
        } catch (error) {
          sendResponse({ ok: false, error: error.message || String(error) });
        }
      })();
      return true;
    }

    if (message?.type === "LLMCM_DELETE_CURRENT") {
      (async () => {
        try {
          if (message.platform !== platform) throw new Error("Platform mismatch");
          if (adapter.idFromUrl(location.href) !== message.conversation?.id) {
            throw new Error("Conversation ID mismatch");
          }
          await revealConversation(message.conversation);
          const result = await adapter.deleteViaUi(document, message.conversation);
          sendResponse({ ok: true, result });
        } catch (error) {
          sendResponse({ ok: false, error: error.message || String(error) });
        }
      })();
      return true;
    }
    return false;
  });

  function observePage() {
    const observer = new MutationObserver(() => {
      const currentConversationId = adapter.idFromUrl(location.href);
      if (!state.busy && currentConversationId) removeCachedExport(currentConversationId);
      if (!state.panelOpen || state.busy) return;
      clearTimeout(observerTimer);
      observerTimer = setTimeout(() => {
        if (state.pendingScopeTransition) {
          setStatus(copy.scopeChanged, "warning");
          render();
          return;
        }
        syncDiscoveryContext();
        if (state.pendingScopeTransition) {
          setStatus(copy.scopeChanged, "warning");
          render();
          return;
        }
        const currentRoots = scrollableHistories();
        const markerChanged = state.scopeMarker !== null
          && currentScopeMarker() !== state.scopeMarker;
        const rootsChanged = state.historyRoots.length > 0
          && !sameElementSet(currentRoots, state.historyRoots);
        if (markerChanged || rootsChanged) {
          beginScopeTransition();
          setStatus(copy.scopeChanged, "warning");
          render();
          return;
        }
        const merged = mergeObservedSafely(adapter.collectLinks(document));
        if (merged.reset) {
          setStatus(copy.scopeChanged, "warning");
        } else if (merged.changed && state.scanScope === "visible") {
          setStatus(copy.loadedVisible(state.conversations.size), "warning");
        }
        if (merged.changed || merged.reset) render();
      }, 500);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  function startMount() {
    void mount().catch(error => {
      console.warn("LLM Conversation Manager could not mount its interface.", error);
    });
  }

  if (document.body) startMount();
  else document.addEventListener("DOMContentLoaded", startMount, { once: true });
})();
