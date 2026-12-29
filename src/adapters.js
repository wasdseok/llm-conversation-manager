(() => {
  "use strict";

  const namespace = globalThis.LLMCM = globalThis.LLMCM || {};
  const core = namespace.core || (typeof require === "function" ? require("./core.js") : null);

  function detectPlatform(hostname = globalThis.location?.hostname || "") {
    if (hostname === "chatgpt.com") return "chatgpt";
    if (hostname === "claude.ai") return "claude";
    if (hostname === "gemini.google.com") return "gemini";
    return null;
  }

  function cleanTitle(value, platform) {
    let title = String(value || "").replace(/\s+/g, " ").trim();
    const suffixes = {
      chatgpt: [/\s*[|–—-]\s*ChatGPT\s*$/i],
      claude: [/\s*[|–—-]\s*Claude\s*$/i],
      gemini: [/\s*[|–—-]\s*(?:Google\s+)?Gemini\s*$/i, /^\s*Gemini\s*[|–—-]\s*/i]
    };
    for (const pattern of suffixes[platform] || []) title = title.replace(pattern, "").trim();
    return title || "Untitled conversation";
  }

  function absoluteConversation(url, platform, id, title) {
    return {
      id: String(id),
      platform,
      title: cleanTitle(title, platform),
      url: new URL(url, globalThis.location?.origin || "https://example.invalid").href,
      metadata: { source: "rendered-page" }
    };
  }

  function strictProviderUrl(url, expectedHost) {
    try {
      const parsed = new URL(url, `https://${expectedHost}`);
      if (
        parsed.protocol !== "https:"
        || parsed.hostname !== expectedHost
        || parsed.port
        || parsed.username
        || parsed.password
      ) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function chatGptIdFromUrl(url) {
    const parsed = strictProviderUrl(url, "chatgpt.com");
    return parsed?.pathname.match(/\/c\/([^/?#]+)\/?$/)?.[1] || null;
  }

  function claudeIdFromUrl(url) {
    const parsed = strictProviderUrl(url, "claude.ai");
    return parsed?.pathname.match(/\/chat\/([^/?#]+)\/?$/)?.[1] || null;
  }

  function geminiIdFromUrl(url) {
    const parsed = strictProviderUrl(url, "gemini.google.com");
    if (!parsed) return null;
    return parsed.pathname.match(/\/app\/([^/?#]+)\/?$/)?.[1]
      || parsed.pathname.match(/\/gem\/[^/?#]+\/([^/?#]+)\/?$/)?.[1]
      || null;
  }

  function historyRoots(documentRef, adapter) {
    const roots = Array.from(documentRef.querySelectorAll(adapter.historyRootSelector))
      .filter(root =>
        elementParticipatesInRenderedSurface(root)
        && !root.closest("#llmcm-root")
        && !root.closest("article, [data-message-author-role], user-query, model-response")
      );
    return roots.filter(root => {
      const parentRoot = roots.find(other => other !== root && other.contains(root));
      if (!parentRoot) return true;
      const rootLinks = Array.from(root.querySelectorAll(adapter.linkSelector))
        .some(link =>
          elementParticipatesInRenderedSurface(link)
          && adapter.idFromUrl(link.href || link.getAttribute("href"))
        );
      return rootLinks;
    });
  }

  function historyLinkElements(documentRef, adapter) {
    const links = new Set();
    for (const root of historyRoots(documentRef, adapter)) {
      for (const link of root.querySelectorAll(adapter.linkSelector)) {
        if (
          link.closest("#llmcm-root")
          || link.closest("article, [data-message-author-role], user-query, model-response, [data-testid='user-message'], [data-testid*='assistant-message' i]")
          || !elementParticipatesInRenderedSurface(link)
        ) continue;
        if (adapter.idFromUrl(link.href || link.getAttribute("href"))) links.add(link);
      }
    }
    return Array.from(links);
  }

  function uniqueLinkConversations(documentRef, adapter) {
    const conversations = new Map();
    for (const link of historyLinkElements(documentRef, adapter)) {
      const id = adapter.idFromUrl(link.href || link.getAttribute("href"));
      if (!id || conversations.has(id)) continue;
      const title = elementText(link)
        || link.getAttribute("title")
        || link.getAttribute("aria-label")
        || `Conversation ${id.slice(0, 8)}`;
      conversations.set(id, absoluteConversation(link.href, adapter.key, id, title));
    }
    return Array.from(conversations.values());
  }

  // Labels, timestamps, and toolbars that a provider renders inside a message
  // element but that are not part of what the user or the assistant wrote.
  const NON_MESSAGE_SELECTOR = [
    "[role='toolbar']",
    "[data-testid='message-actions']",
    "[data-find-omitted]",
    "[data-conversation-role]",
    "[data-markdown-copy='exclude']",
    "[data-hide-from-message-actions]"
  ].join(", ");
  const BLOCK_SELECTOR = "p, div, li, ul, ol, pre, blockquote, table, tr, h1, h2, h3, h4, h5, h6, section, article";

  // innerText on a detached clone is the same as textContent, so line breaks
  // that exist only as block layout have to be written into the clone.
  // Soft marks collapse to one line break and paragraph marks to a blank line.
  function markBlockLineBreaks(clone) {
    clone.querySelectorAll("br").forEach(node => node.replaceWith("\n"));
    clone.querySelectorAll("td, th").forEach(node => node.append("\t"));
    clone.querySelectorAll(BLOCK_SELECTOR).forEach(node => {
      if (node.closest("pre") && !node.matches("pre")) {
        if (node.nextSibling && !String(node.textContent || "").endsWith("\n")) node.append("\n");
        return;
      }
      const mark = node.matches("p, pre, blockquote, table, h1, h2, h3, h4, h5, h6") ? "\u0002" : "\u0001";
      node.before(mark);
      node.after(mark);
    });
  }

  function resolveLineBreakMarks(text) {
    return text.replace(/(?:[ \t\n]*[\u0001\u0002])+/g, run => (run.includes("\u0002") ? "\n\n" : "\n"));
  }

  function elementText(element) {
    if (!element || !elementParticipatesInRenderedSurface(element)) return "";
    const clone = element.cloneNode(true);
    const originalDescendants = Array.from(element.querySelectorAll?.("*") || []);
    const clonedDescendants = Array.from(clone.querySelectorAll?.("*") || []);
    originalDescendants.forEach((original, index) => {
      if (!elementParticipatesInRenderedSurface(original)) {
        clonedDescendants[index]?.remove();
      }
    });
    clone.querySelectorAll(
      "button, svg, style, script, textarea, [hidden], [inert], [aria-hidden='true'], [data-llmcm-ignore], model-thoughts, thoughts-container, [class*='thoughts-container' i]"
    ).forEach(node => node.remove());
    clone.querySelectorAll(NON_MESSAGE_SELECTOR).forEach(node => node.remove());
    markBlockLineBreaks(clone);
    return resolveLineBreakMarks(String(clone.innerText || clone.textContent || ""))
      .replace(/\u200b/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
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

  function elementParticipatesInRenderedSurface(element) {
    if (element?.closest?.("[hidden], [inert], [aria-hidden='true']")) return false;
    const view = element?.ownerDocument?.defaultView;
    if (!view?.getComputedStyle) return true;
    for (let cursor = element; cursor; cursor = cursor.parentElement) {
      const style = view.getComputedStyle(cursor);
      if (
        style.display === "none"
        || style.visibility === "hidden"
        || Number(style.opacity || 1) === 0
      ) return false;
    }
    return true;
  }

  function domMessageCandidates(documentRef, platform, options = {}) {
    const definitions = {
      chatgpt: [
        ["[data-chatgpt-search-unit-key$=':user']", "user"],
        ["[data-chatgpt-search-unit-key$=':assistant']", "assistant"],
        ["[data-message-author-role='user']", "user"],
        ["[data-message-author-role='assistant']", "assistant"],
        ["[data-message-author-role='system']", "system"],
        ["article[data-testid^='conversation-turn-']", null]
      ],
      claude: [
        ["[data-testid='user-message']", "user"],
        ["[data-testid*='assistant-message' i]", "assistant"],
        ["[data-testid='ai-message']", "assistant"],
        [".font-claude-response", "assistant"]
      ],
      gemini: [
        ["user-query", "user"],
        ["model-response", "assistant"],
        ["[data-test-id='user-query']", "user"],
        ["[data-test-id='model-response']", "assistant"]
      ]
    };

    const candidates = new Map();
    for (const [selector, fixedRole] of definitions[platform] || []) {
      for (const element of documentRef.querySelectorAll(selector)) {
        if (element.closest("#llmcm-root")) continue;
        const role = fixedRole
          || element.querySelector("[data-message-author-role]")?.getAttribute("data-message-author-role")
          || element.getAttribute("data-message-author-role");
        if (role && !candidates.has(element)) candidates.set(element, core.normalizeRole(role));
      }
    }

    const scope = options?.scope || null;
    const list = Array.from(candidates, ([element, role]) => ({ element, role }));
    const renderedList = list.filter(candidate => (
      elementParticipatesInRenderedSurface(candidate.element)
      && (!scope || scope === candidate.element || scope.contains?.(candidate.element))
    ));
    return renderedList
      .filter((candidate, index) => !renderedList.some((other, otherIndex) =>
        index !== otherIndex
        && other.role === candidate.role
        && candidate.element.contains(other.element)
      ))
      .sort((left, right) => {
        if (left.element === right.element) return 0;
        const nodeApi = documentRef.defaultView?.Node || globalThis.Node;
        const position = left.element.compareDocumentPosition(right.element);
        return position & nodeApi.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
  }

  function renderedMessageSnapshot(documentRef, platform, options = {}) {
    const sourceCandidates = Array.isArray(options?.candidates)
      ? options.candidates
      : domMessageCandidates(documentRef, platform, options);
    const candidates = [];
    const messages = [];
    for (const candidate of sourceCandidates) {
      const content = elementText(candidate.element);
      if (!content) continue;
      const index = messages.length;
      candidates.push(candidate);
      messages.push({
        id: candidate.element.getAttribute("data-message-id")
          || candidate.element.getAttribute("data-turn-id")
          || candidate.element.getAttribute("data-chatgpt-search-unit-key")
          || `rendered-${index + 1}`,
        role: candidate.role,
        content,
        createdAt: null,
        metadata: { source: "rendered-page" }
      });
    }
    return { candidates, messages };
  }

  function chatGptIndexedTurnEvidence(documentRef, options = {}) {
    const failure = (reason, count = 0) => ({
      verified: false,
      reason,
      messages: [],
      turnElements: [],
      lastIndex: null,
      count
    });
    if (!documentRef?.querySelectorAll) {
      return failure("A document is required for indexed ChatGPT turn verification");
    }

    const streamingSelector = [
      "[data-is-streaming='true']",
      "article[data-testid^='conversation-turn-'][aria-busy='true']",
      "[aria-busy='true'][data-message-author-role]",
      "[data-testid='stop-button']",
      "button[aria-label*='stop generating' i]",
      "button[aria-label*='응답 중지']"
    ].join(", ");
    if (documentRef.querySelector?.(streamingSelector)) {
      return failure("ChatGPT is still streaming a response");
    }

    const turns = Array.from(documentRef.querySelectorAll(
      "article[data-testid^='conversation-turn-']"
    )).filter(elementParticipatesInRenderedSurface);
    if (turns.length === 0) return failure("No indexed ChatGPT turns were found");

    const roleSelector = [
      "[data-message-author-role='user']",
      "[data-message-author-role='assistant']"
    ].join(", ");
    const seenIndexes = new Set();
    const messages = [];
    const includeContent = options?.includeContent !== false;

    for (let position = 0; position < turns.length; position += 1) {
      const article = turns[position];
      const testId = article.getAttribute?.("data-testid") || "";
      const match = testId.match(/^conversation-turn-(0|[1-9]\d*)$/);
      if (!match) {
        return failure(`Invalid indexed ChatGPT turn identifier: ${testId || "missing"}`, turns.length);
      }

      const turnIndex = Number(match[1]);
      if (seenIndexes.has(turnIndex)) {
        return failure(`Duplicate ChatGPT turn index ${turnIndex}`, turns.length);
      }
      seenIndexes.add(turnIndex);
      if (turnIndex !== position) {
        return failure(
          `Expected ChatGPT turn index ${position}, but found ${turnIndex}`,
          turns.length
        );
      }

      const roleCandidates = Array.from(article.querySelectorAll?.(roleSelector) || []);
      const articleRole = article.getAttribute?.("data-message-author-role");
      if (["user", "assistant"].includes(articleRole)) roleCandidates.unshift(article);
      const uniqueRoleCandidates = Array.from(new Set(roleCandidates));
      if (uniqueRoleCandidates.length !== 1) {
        return failure(
          `ChatGPT turn ${turnIndex} must contain exactly one user or assistant role candidate`,
          turns.length
        );
      }

      const roleElement = uniqueRoleCandidates[0];
      const role = roleElement.getAttribute?.("data-message-author-role");
      const content = includeContent ? elementText(roleElement) : "";
      const probeText = includeContent
        ? content
        : String(roleElement.textContent || "").replace(/\u200b/g, "").trim();
      const renderedTextLength = probeText.length;
      if (renderedTextLength === 0) {
        return failure(`ChatGPT turn ${turnIndex} has no message text`, turns.length);
      }
      if (includeContent && !content) {
        return failure(`ChatGPT turn ${turnIndex} has no rendered message text`, turns.length);
      }

      messages.push({
        id: roleElement.getAttribute?.("data-message-id")
          || roleElement.getAttribute?.("data-turn-id")
          || article.getAttribute?.("data-message-id")
          || article.getAttribute?.("data-turn-id")
          || `rendered-${position + 1}`,
        role,
        content,
        createdAt: null,
        metadata: {
          source: "rendered-page",
          turnIndex,
          renderedTextLength,
          renderedTextFingerprint: fastTextFingerprint(probeText)
        }
      });
    }

    return {
      verified: true,
      reason: null,
      messages,
      turnElements: turns,
      lastIndex: turns.length - 1,
      count: turns.length
    };
  }

  function currentConversationTitle(documentRef, platform) {
    const idFromUrl = {
      chatgpt: chatGptIdFromUrl,
      claude: claudeIdFromUrl,
      gemini: geminiIdFromUrl
    }[platform];
    const currentLink = Array.from(documentRef.querySelectorAll(
      "a[aria-current='page'][href], a[aria-current='true'][href], a[data-active='true'][href], a[data-state='active'][href], nav a[href][aria-selected='true'], aside a[href][aria-selected='true'], [data-state='active'] a[href]"
    )).find(link => (
      elementParticipatesInRenderedSurface(link)
      && idFromUrl?.(link.href || link.getAttribute("href"))
    ));
    return cleanTitle(
      elementText(currentLink)
        || currentLink?.getAttribute("title")
        || currentLink?.getAttribute("aria-label")
        || documentRef.title,
      platform
    );
  }

  function normalizeComparableTitle(value, platform) {
    return cleanTitle(value, platform).replace(/\s+/g, " ").trim().toLocaleLowerCase();
  }

  function isGeneratedFallbackTitle(value, id, platform) {
    const normalized = normalizeComparableTitle(value, platform);
    return normalized === normalizeComparableTitle(`Conversation ${String(id || "").slice(0, 8)}`, platform)
      || normalized === normalizeComparableTitle("Untitled conversation", platform);
  }

  function currentConversationEvidence(
    documentRef,
    url,
    platform,
    idFromUrl,
    expectedId,
    expectedTitle,
    scope,
    options = {}
  ) {
    if (idFromUrl(url) !== expectedId) {
      return {
        verified: false,
        conflict: true,
        reason: "The opened conversation route does not match the requested ID"
      };
    }

    const activeLinks = Array.from(documentRef.querySelectorAll(
      "a[aria-current='page'][href], a[aria-current='true'][href], a[data-active='true'][href], a[data-state='active'][href], nav a[href][aria-selected='true'], aside a[href][aria-selected='true'], [data-state='active'] a[href]"
    )).filter(elementParticipatesInRenderedSurface);
    const activeIds = Array.from(new Set(activeLinks
      .map(link => idFromUrl(link.href || link.getAttribute("href")))
      .filter(Boolean)));
    const markerAttributes = ["data-conversation-id", "data-chat-id", "data-thread-id"];
    const markerElements = [];
    for (let cursor = scope; cursor; cursor = cursor.parentElement) markerElements.push(cursor);
    if (scope?.querySelectorAll) {
      markerElements.push(...scope.querySelectorAll(markerAttributes.map(name => `[${name}]`).join(", ")));
    }
    const markerIds = Array.from(new Set(markerElements
      .filter(elementParticipatesInRenderedSurface)
      .flatMap(element => markerAttributes.map(name => element.getAttribute?.(name)).filter(Boolean))));
    if (activeIds.length > 0 && (activeIds.length !== 1 || activeIds[0] !== expectedId)) {
      return {
        verified: false,
        conflict: true,
        reason: "The active conversation link does not match the requested ID"
      };
    }
    if (markerIds.length > 0 && (markerIds.length !== 1 || markerIds[0] !== expectedId)) {
      return {
        verified: false,
        conflict: true,
        reason: "The rendered conversation marker does not uniquely match the requested ID"
      };
    }
    if (activeIds.length === 1 || markerIds.length === 1) {
      return {
        verified: true,
        conflict: false,
        reason: activeIds.length === 1
          ? "The active conversation link matches the requested ID"
          : "The rendered conversation marker matches the requested ID"
      };
    }

    if (!isGeneratedFallbackTitle(expectedTitle, expectedId, platform)) {
      const expected = normalizeComparableTitle(expectedTitle, platform);
      const current = normalizeComparableTitle(currentConversationTitle(documentRef, platform), platform);
      if (expected && current !== expected) {
        return {
          verified: false,
          conflict: false,
          reason: "The freshly opened page title does not match the requested conversation"
        };
      }
      if (expected && current === expected && options.freshNavigation === true) {
        return {
          verified: true,
          conflict: false,
          reason: "The exact fresh route and page title match the requested conversation"
        };
      }
    }

    return {
      verified: false,
      conflict: false,
      reason: "The freshly opened page did not expose an active-link or rendered-surface ID binding for the requested conversation"
    };
  }

  function metadataFromDocument(documentRef, url, platform, idFromUrl) {
    const id = idFromUrl(url);
    if (!id) throw new Error("The opened page is not a conversation");
    return {
      id,
      platform,
      title: currentConversationTitle(documentRef, platform),
      url,
      metadata: { source: "rendered-page" }
    };
  }

  function extractFromDocument(documentRef, url, platform, idFromUrl, options = {}) {
    const base = metadataFromDocument(documentRef, url, platform, idFromUrl);
    const snapshot = options?.snapshot
      || renderedMessageSnapshot(documentRef, platform, options);
    if (snapshot.messages.length === 0) throw new Error("No rendered messages were found");
    return { ...base, messages: snapshot.messages };
  }

  function isVisible(element) {
    if (!element?.isConnected) return false;
    const style = element.ownerDocument.defaultView.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== "none"
      && style.visibility !== "hidden"
      && Number(style.opacity || 1) !== 0
      && rect.width > 0
      && rect.height > 0;
  }

  async function waitFor(find, timeoutMs = 8_000, intervalMs = 120) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const value = find();
      if (value) return value;
      await core.sleep(intervalMs);
    }
    return null;
  }

  const DELETE_TEXT = /^(delete|delete chat|delete conversation|remove chat|삭제|대화 삭제|채팅 삭제|supprimer|löschen|eliminar|elimina|excluir|削除|删除|刪除)$/i;
  const DIALOG_SELECTOR = "[role='dialog'], [role='alertdialog'], dialog";
  const DESTRUCTIVE_TEXT = /(delete|remove|삭제|削除|删除|刪除|supprimer|löschen|eliminar|excluir)/i;

  function isRendered(element) {
    if (!element?.isConnected) return false;
    const style = element.ownerDocument.defaultView.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== "none"
      && style.visibility !== "hidden"
      && rect.width > 0
      && rect.height > 0
      && !element.matches?.(":disabled, [aria-disabled='true']");
  }

  function targetConversationRow(documentRef, conversation, adapter) {
    const links = adapter.historyLinkElements(documentRef);
    const link = links.find(candidate => adapter.idFromUrl(candidate.href) === conversation.id);
    if (!link) return null;

    let cursor = link;
    for (let depth = 0; cursor && depth < 10; depth += 1, cursor = cursor.parentElement) {
      const matchingLinks = Array.from(cursor.querySelectorAll(adapter.linkSelector))
        .filter(candidate => adapter.idFromUrl(candidate.href || candidate.getAttribute("href")));
      const exactButtons = adapter.ui.menuButton
        ? cursor.querySelectorAll(adapter.ui.menuButton).length
        : 0;
      if (matchingLinks.length === 1 && exactButtons === 1) return cursor;
      if (cursor.matches?.("nav, aside, [data-testid*='sidebar' i], [data-testid*='history' i]")) break;
    }

    const row = link.closest(
      "li, [role='listitem'], [data-test-id='conversation'], [data-testid*='conversation' i], .conversation-container"
    );
    if (!row) return null;
    const rowLinks = Array.from(row.querySelectorAll(adapter.linkSelector))
      .filter(candidate => adapter.idFromUrl(candidate.href || candidate.getAttribute("href")));
    return rowLinks.length === 1 ? row : null;
  }

  function findMenuButton(row, adapter) {
    if (!row || !adapter.ui.menuButton) return null;
    const exact = Array.from(row.querySelectorAll(adapter.ui.menuButton)).filter(isRendered);
    return exact.length === 1 ? exact[0] : null;
  }

  function clickableControl(element, boundary) {
    if (!element) return null;
    let control = null;
    if (element.matches("button")) {
      control = element;
    } else if (element.matches("[role='menuitem']")) {
      const nestedButtons = element.querySelectorAll("button");
      control = nestedButtons.length === 1 ? nestedButtons[0] : element;
    } else {
      control = element.closest("button, [role='menuitem']");
    }
    return control && boundary.contains(control) ? control : null;
  }

  function visibleMenuSurfaces(documentRef) {
    const roleMenus = Array.from(documentRef.querySelectorAll("[role='menu']"))
      .filter(element => isVisible(element) && !element.closest("#llmcm-root"));
    const frameworkMenus = Array.from(documentRef.querySelectorAll(
      "[data-radix-menu-content], .mat-mdc-menu-panel, .mat-menu-panel"
    )).filter(element => isVisible(element) && !element.closest("#llmcm-root"));
    return Array.from(new Set([...roleMenus, ...frameworkMenus]));
  }

  function menuForButton(documentRef, menuButton, menusBefore) {
    const controlledId = menuButton.getAttribute("aria-controls") || menuButton.getAttribute("aria-owns");
    if (controlledId) {
      const controlled = documentRef.getElementById(controlledId);
      if (
        controlled
        && !menusBefore.has(controlled)
        && isVisible(controlled)
        && !controlled.closest("#llmcm-root")
      ) return controlled;
    }
    const opened = visibleMenuSurfaces(documentRef).filter(menu => !menusBefore.has(menu));
    if (opened.length !== 1) return null;
    const openedMenu = opened[0];
    const labelledBy = String(openedMenu.getAttribute?.("aria-labelledby") || "")
      .split(/\s+/)
      .filter(Boolean);
    const triggerId = menuButton.id || menuButton.getAttribute?.("id") || "";
    const triggerExpanded = menuButton.getAttribute?.("aria-expanded") === "true";
    return (triggerExpanded || (triggerId && labelledBy.includes(triggerId))) ? openedMenu : null;
  }

  function findDeleteControl(menuSurface, adapter) {
    const exact = new Set();
    if (adapter.ui.deleteControl) {
      const matching = [
        ...(menuSurface.matches(adapter.ui.deleteControl) ? [menuSurface] : []),
        ...menuSurface.querySelectorAll(adapter.ui.deleteControl)
      ];
      for (const element of matching) {
        const control = clickableControl(element, menuSurface);
        if (control && isRendered(control)) exact.add(control);
      }
    }
    if (exact.size === 1) return Array.from(exact)[0];
    if (exact.size > 1) return null;

    const localized = Array.from(menuSurface.querySelectorAll("[role='menuitem'], button"))
      .filter(isRendered)
      .filter(element => {
        const text = String(element.innerText || element.textContent || "").replace(/\s+/g, " ").trim();
        return text.length <= 80 && DELETE_TEXT.test(text);
      });
    return localized.length === 1 ? localized[0] : null;
  }

  function newDeleteDialog(documentRef, adapter, dialogsBefore) {
    const selector = adapter.ui.dialog
      ? `${adapter.ui.dialog}, ${DIALOG_SELECTOR}`
      : DIALOG_SELECTOR;
    const dialogs = Array.from(new Set(Array.from(documentRef.querySelectorAll(selector))))
      .filter(candidate =>
        isVisible(candidate)
        && !dialogsBefore.has(candidate)
        && !candidate.closest("#llmcm-root")
      )
      .filter(candidate =>
        (adapter.ui.dialog && candidate.matches(adapter.ui.dialog))
        || DESTRUCTIVE_TEXT.test(String(candidate.innerText || candidate.textContent || ""))
      );
    return dialogs.length === 1 ? dialogs[0] : null;
  }

  function findConfirmControl(dialog, adapter) {
    const exact = new Set();
    if (adapter.ui.confirmButton) {
      for (const element of dialog.querySelectorAll(adapter.ui.confirmButton)) {
        const control = clickableControl(element, dialog);
        if (control && isRendered(control)) exact.add(control);
      }
    }
    if (exact.size === 1) return Array.from(exact)[0];
    if (exact.size > 1) return null;

    const localized = Array.from(dialog.querySelectorAll("button"))
      .filter(isRendered)
      .filter(button => {
        const text = String(button.innerText || button.textContent || "").replace(/\s+/g, " ").trim();
        return DELETE_TEXT.test(text);
      });
    return localized.length === 1 ? localized[0] : null;
  }

  async function activateControl(element) {
    element.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    element.focus?.({ preventScroll: true });
    const view = element.ownerDocument.defaultView;
    const PointerCtor = view.PointerEvent || view.MouseEvent;
    const common = { bubbles: true, cancelable: true, composed: true, view, button: 0 };
    element.dispatchEvent(new PointerCtor("pointerdown", { ...common, buttons: 1, pointerId: 1, pointerType: "mouse" }));
    element.dispatchEvent(new view.MouseEvent("mousedown", { ...common, buttons: 1 }));
    element.dispatchEvent(new PointerCtor("pointerup", { ...common, buttons: 0, pointerId: 1, pointerType: "mouse" }));
    element.dispatchEvent(new view.MouseEvent("mouseup", { ...common, buttons: 0 }));
    element.click();
    await core.sleep(80);
  }

  function deletionTargetStillMatches(row, conversation, adapter) {
    if (adapter.idFromUrl(globalThis.location?.href || "") !== conversation.id) return false;
    if (!row) return true;
    if (!row.isConnected) return false;
    const rowTargetIds = Array.from(row.querySelectorAll(adapter.linkSelector))
      .map(link => adapter.idFromUrl(link.href || link.getAttribute("href")))
      .filter(Boolean);
    return rowTargetIds.length === 1 && rowTargetIds[0] === conversation.id;
  }

  async function deleteViaUi(documentRef, conversation, adapter) {
    if (adapter.idFromUrl(globalThis.location?.href || "") !== conversation.id) {
      return { ok: false, reason: "Safety check: opened conversation ID does not match" };
    }
    const row = targetConversationRow(documentRef, conversation, adapter);
    const targetWasListed = Boolean(row);
    if (row) {
      row.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      for (const eventName of ["pointerenter", "mouseenter", "mouseover"]) {
        row.dispatchEvent(new MouseEvent(eventName, {
          bubbles: true,
          view: documentRef.defaultView
        }));
      }
    }

    const menuButton = await waitFor(() => {
      const rowButton = row ? findMenuButton(row, adapter) : null;
      if (rowButton) return rowButton;
      if (!adapter.ui.currentMenuButton) return null;
      const currentButtons = Array.from(documentRef.querySelectorAll(adapter.ui.currentMenuButton))
        .filter(element => isRendered(element) && !element.closest("#llmcm-root"));
      return currentButtons.length === 1 ? currentButtons[0] : null;
    }, 3_000);
    if (!menuButton) return { ok: false, reason: "Conversation menu button was not found" };
    if (!deletionTargetStillMatches(row, conversation, adapter)) {
      return { ok: false, reason: "Safety check: conversation target changed before opening its menu" };
    }
    const menusBefore = new Set(visibleMenuSurfaces(documentRef));
    await activateControl(menuButton);

    const menuSurface = await waitFor(() => menuForButton(documentRef, menuButton, menusBefore), 5_000);
    if (!menuSurface) return { ok: false, reason: "A unique menu for the target conversation was not found" };
    const deleteControl = await waitFor(() => findDeleteControl(menuSurface, adapter), 3_000);
    if (!deleteControl) return { ok: false, reason: "Delete menu item was not found" };
    const dialogSelector = adapter.ui.dialog
      ? `${adapter.ui.dialog}, ${DIALOG_SELECTOR}`
      : DIALOG_SELECTOR;
    const dialogsBefore = new Set(Array.from(documentRef.querySelectorAll(dialogSelector)).filter(isVisible));
    if (
      !deletionTargetStillMatches(row, conversation, adapter)
      || !menuSurface.isConnected
      || !isVisible(menuSurface)
      || findDeleteControl(menuSurface, adapter) !== deleteControl
    ) {
      return { ok: false, reason: "Safety check: conversation menu changed before delete" };
    }
    await activateControl(deleteControl);
    const dialog = await waitFor(() => newDeleteDialog(documentRef, adapter, dialogsBefore), 5_000);
    if (!dialog) return { ok: false, reason: "Delete confirmation dialog was not found" };

    const confirmButton = await waitFor(() => findConfirmControl(dialog, adapter), 3_000);
    if (!confirmButton) return { ok: false, reason: "Delete confirmation button was not found" };
    let confirmationDispatched = false;
    try {
      if (
        !deletionTargetStillMatches(row, conversation, adapter)
        || !dialog.isConnected
        || !isVisible(dialog)
        || dialogsBefore.has(dialog)
        || findConfirmControl(dialog, adapter) !== confirmButton
      ) {
        return { ok: false, reason: "Safety check: deletion target changed before confirmation" };
      }
      confirmationDispatched = true;
      await activateControl(confirmButton);

      const optimisticCompletion = await waitFor(() => {
        const targetStillListed = adapter.collectLinks(documentRef).some(item => item.id === conversation.id);
        const currentChanged = adapter.idFromUrl(globalThis.location?.href || "") !== conversation.id;
        const targetRemoved = targetWasListed && !targetStillListed;
        return (!dialog.isConnected || !isVisible(dialog)) && (targetRemoved || currentChanged)
          ? { targetWasListed, targetRemoved, currentChanged }
          : null;
      }, 15_000);
      return optimisticCompletion
        ? {
            ok: true,
            requiresIndependentProbe: true,
            priorEvidence: optimisticCompletion
          }
        : {
            ok: false,
            indeterminateAfterCommit: true,
            reason: "The confirmation was clicked, but the initial deletion state could not be verified"
          };
    } catch (error) {
      return {
        ok: false,
        indeterminateAfterCommit: confirmationDispatched,
        reason: confirmationDispatched
          ? `An error occurred after confirmation: ${error.message || String(error)}`
          : error.message || String(error)
      };
    }
  }

  function createAdapter({ key, label, linkSelector, historyRootSelector, idFromUrl, contextKey, ui }) {
    return {
      key,
      label,
      linkSelector,
      historyRootSelector,
      idFromUrl,
      contextKey,
      ui,
      historyRoots(documentRef) {
        return historyRoots(documentRef, this);
      },
      historyLinkElements(documentRef) {
        return historyLinkElements(documentRef, this);
      },
      collectLinks(documentRef) {
        return uniqueLinkConversations(documentRef, this);
      },
      extractFromDocument(documentRef, url, options = {}) {
        return extractFromDocument(documentRef, url, key, idFromUrl, options);
      },
      metadataFromDocument(documentRef, url) {
        return metadataFromDocument(documentRef, url, key, idFromUrl);
      },
      deleteViaUi(documentRef, conversation) {
        return deleteViaUi(documentRef, conversation, this);
      }
    };
  }

  const adapters = {
    chatgpt: createAdapter({
      key: "chatgpt",
      label: "ChatGPT",
      linkSelector: "a[href*='/c/']",
      historyRootSelector: "nav, aside, [data-testid*='history' i], [data-testid*='sidebar' i]",
      idFromUrl: chatGptIdFromUrl,
      contextKey(url) {
        const parsed = strictProviderUrl(url, "chatgpt.com");
        return parsed ? `${parsed.origin}${parsed.pathname.replace(/\/c\/[^/]+\/?$/, "") || "/"}` : null;
      },
      ui: {
        signedInEvidence: "button[data-testid='create-new-chat-button'], a[href='/'][data-testid*='new-chat' i], nav a[href*='/c/']",
        menuButton: "[data-sidebar-archive-chatgpt-id] button[aria-haspopup='menu'], button[data-testid^='history-item-'][data-testid$='-options'], button[data-testid*='conversation'][data-testid*='option'], button[aria-haspopup='menu'][data-testid*='history' i]",
        deleteControl: "[role='menuitem'][data-testid='delete-chat-menu-item'], [role='menuitem'][data-testid*='delete'][data-testid*='chat']",
        dialog: "[data-testid='modal-delete-conversation-confirmation']",
        confirmButton: "button[data-testid='delete-conversation-confirm-button']"
      }
    }),
    claude: createAdapter({
      key: "claude",
      label: "Claude",
      linkSelector: "a[href*='/chat/']",
      historyRootSelector: "nav, aside, [data-testid*='history' i], [data-testid*='sidebar' i]",
      idFromUrl: claudeIdFromUrl,
      contextKey(url) {
        const parsed = strictProviderUrl(url, "claude.ai");
        return parsed ? `${parsed.origin}${parsed.pathname.replace(/\/chat\/[^/]+\/?$/, "") || "/"}` : null;
      },
      ui: {
        signedInEvidence: "button[data-testid*='new-chat' i], a[href='/new'], nav a[href*='/chat/']",
        menuButton: "li button[data-action='row'][aria-haspopup='menu'], button[data-testid*='chat-menu' i], button[data-testid*='conversation-menu' i], button[aria-haspopup='menu'][aria-label*='chat' i]",
        currentMenuButton: "button[data-testid='chat-title-button'], button[data-testid*='conversation-title' i][aria-haspopup='menu'], button[data-testid*='chat-title' i][aria-haspopup='menu']",
        deleteControl: "[role='menuitem'][data-testid*='delete' i]",
        confirmButton: "button[data-testid*='confirm-delete' i], button[data-testid*='delete-confirm' i]"
      }
    }),
    gemini: createAdapter({
      key: "gemini",
      label: "Gemini",
      linkSelector: "a[href*='/app/'], a[href*='/gem/']",
      historyRootSelector: "side-navigation, nav, aside, [data-test-id='overflow-container'], expandable-section[data-test-id='chats-expandable-section']",
      idFromUrl: geminiIdFromUrl,
      contextKey(url) {
        const parsed = strictProviderUrl(url, "gemini.google.com");
        if (!parsed) return null;
        const pathname = parsed.pathname
          .replace(/\/app\/[^/]+\/?$/, "")
          .replace(/(\/gem\/[^/]+)\/[^/]+\/?$/, "$1");
        return `${parsed.origin}${pathname || "/"}`;
      },
      ui: {
        signedInEvidence: "[data-test-id='new-chat-button'], a[href='/app'], side-navigation a[href*='/app/']",
        menuButton: "button.conversation-actions-menu-button, .conversation-actions-menu-button, [data-test-id='actions-menu-button']",
        deleteControl: "[data-test-id='delete-button'], [role='menuitem']:has(mat-icon[data-mat-icon-name='delete']), button:has(mat-icon[data-mat-icon-name='delete'])",
        confirmButton: "button[data-test-id='confirm-button'], button[data-test-id*='confirm'][data-test-id*='delete'], button[data-test-id='delete-button']"
      }
    })
  };

  const api = {
    adapters,
    chatGptIndexedTurnEvidence,
    cleanTitle,
    currentConversationEvidence,
    detectPlatform,
    domMessageCandidates,
    elementText,
    extractFromDocument,
    renderedMessageSnapshot
  };

  namespace.adapters = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
