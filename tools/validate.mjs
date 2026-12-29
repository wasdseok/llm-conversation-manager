import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const toolDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(toolDirectory, "..");
const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function read(relativePath) {
  const absolutePath = path.join(projectDirectory, relativePath);
  if (!fs.existsSync(absolutePath)) {
    fail(`Missing required file: ${relativePath}`);
    return "";
  }
  return fs.readFileSync(absolutePath, "utf8");
}

function pngDimensions(relativePath) {
  const absolutePath = path.join(projectDirectory, relativePath);
  if (!fs.existsSync(absolutePath)) {
    fail(`Missing required icon: ${relativePath}`);
    return null;
  }
  const buffer = fs.readFileSync(absolutePath);
  const signature = buffer.subarray(0, 8).toString("hex");
  if (signature !== "89504e470d0a1a0a" || buffer.toString("ascii", 12, 16) !== "IHDR") {
    fail(`${relativePath} is not a valid PNG`);
    return null;
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const manifestText = read("manifest.json");
let manifest = {};
try {
  manifest = JSON.parse(manifestText);
} catch (error) {
  fail(`manifest.json is not valid JSON: ${error.message}`);
}

if (manifest.manifest_version !== 3) fail("manifest_version must be 3");
if (!/^\d+(?:\.\d+){0,3}$/.test(manifest.version || "")) fail("manifest version is invalid");
const packageJsonText = read("package.json");
let packageJson = {};
try {
  packageJson = JSON.parse(packageJsonText);
} catch (error) {
  fail(`package.json is not valid JSON: ${error.message}`);
}
if (packageJson.version !== manifest.version) fail("package.json and manifest.json versions must match");
if (!manifest.name || manifest.name.length > 75) fail("manifest name must be 1–75 characters");
if (!manifest.description || manifest.description.length > 132) fail("manifest description must be 1–132 characters");

const expectedMatches = [
  "https://chatgpt.com/*",
  "https://claude.ai/*",
  "https://gemini.google.com/*"
];
const actualMatches = manifest.content_scripts?.flatMap(item => item.matches || []) || [];
if (JSON.stringify(actualMatches.sort()) !== JSON.stringify(expectedMatches.sort())) {
  fail(`Content-script matches must be exactly: ${expectedMatches.join(", ")}`);
}
if ((manifest.permissions || []).length > 0) fail("This release should not request API permissions");
if ((manifest.host_permissions || []).length > 0) fail("Do not duplicate static content-script access in host_permissions");
if ((manifest.content_scripts || []).some(item => (item.css || []).length > 0)) {
  fail("The management UI stylesheet must stay inside its closed Shadow DOM");
}
read("src/content.css");
const expectedWebResources = [{
  resources: ["src/content.css"],
  matches: expectedMatches
}];
if (JSON.stringify(manifest.web_accessible_resources || []) !== JSON.stringify(expectedWebResources)) {
  fail("Only src/content.css may be web-accessible, and only on the three supported hosts");
}

const requiredFiles = new Set([
  manifest.background?.service_worker,
  manifest.action?.default_popup,
  ...(manifest.content_scripts || []).flatMap(item => [...(item.js || []), ...(item.css || [])]),
  ...Object.values(manifest.icons || {})
].filter(Boolean));
for (const file of requiredFiles) read(file);

const scriptFiles = [
  "background.js",
  "popup.js",
  ...(manifest.content_scripts || []).flatMap(item => item.js || [])
];
const prohibitedPatterns = [
  { pattern: /\beval\s*\(/, label: "eval" },
  { pattern: /\bnew\s+Function\s*\(/, label: "new Function" },
  { pattern: /\bimportScripts\s*\(\s*["']https?:/i, label: "remote importScripts" },
  { pattern: /\bimport\s*\(\s*["']https?:/i, label: "remote dynamic import" },
  { pattern: /\/backend-api\//i, label: "private ChatGPT API" },
  { pattern: /\/api\/auth\/session/i, label: "authentication-token endpoint" },
  { pattern: /batchexecute/i, label: "private Gemini RPC" },
  { pattern: /\bdocument\.cookie\b/, label: "cookie access" },
  { pattern: /\bchrome\.cookies\b/, label: "cookie permission API" },
  { pattern: /\baccessToken\b/, label: "authentication token access" }
];

for (const file of scriptFiles) {
  const source = read(file);
  try {
    new vm.Script(source, { filename: file });
  } catch (error) {
    fail(`${file} has a JavaScript syntax error: ${error.message}`);
  }
  for (const rule of prohibitedPatterns) {
    if (rule.pattern.test(source)) fail(`${file} contains prohibited ${rule.label}`);
  }
}

for (const htmlFile of ["popup.html", "privacy.html"]) {
  const html = read(htmlFile);
  if (/<script\b[^>]*\bsrc\s*=\s*["']https?:/i.test(html)) {
    fail(`${htmlFile} loads a remote script`);
  }
  if (/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(html)) {
    fail(`${htmlFile} contains inline script`);
  }
}

for (const [size, relativePath] of Object.entries(manifest.icons || {})) {
  const dimensions = pngDimensions(relativePath);
  if (dimensions && (dimensions.width !== Number(size) || dimensions.height !== Number(size))) {
    fail(`${relativePath} must be ${size}×${size}, found ${dimensions.width}×${dimensions.height}`);
  }
}

const storeAssetDimensions = {
  "store-assets/promo-small-440x280.png": [440, 280],
  "store-assets/marquee-1400x560.png": [1400, 560],
  "store-assets/screenshot-01-manager-1280x800.png": [1280, 800],
  "store-assets/screenshot-02-delete-confirmation-1280x800.png": [1280, 800]
};
for (const [relativePath, [width, height]] of Object.entries(storeAssetDimensions)) {
  const dimensions = pngDimensions(relativePath);
  if (dimensions && (dimensions.width !== width || dimensions.height !== height)) {
    fail(`${relativePath} must be ${width}×${height}, found ${dimensions.width}×${dimensions.height}`);
  }
}

const privacy = `${read("privacy.html")}\n${read("PRIVACY.md")}`;
if (/REPLACE WITH|TODO|YOUR[_ -](EMAIL|DOMAIN|NAME)/i.test(privacy)) {
  fail("Privacy policy still contains a publisher placeholder");
}
if (!/Limited Use requirements/i.test(privacy)) {
  fail("Privacy policy must contain the Chrome Web Store Limited Use disclosure");
}
if (!/workspace.{0,80}(identifier|identifiers)/i.test(privacy)) {
  fail("Privacy policy must disclose transient workspace identifiers used for safety");
}

const allPackagedText = scriptFiles.map(read).join("\n");
const contentScriptText = read("src/content.js");
if (/https?:\/\/(?:unpkg|cdn\.jsdelivr|cdnjs|esm\.sh|skypack)/i.test(allPackagedText)) {
  fail("A packaged script references a common remote-code CDN");
}
if (/\|\|\s*\(\s*buttons\.length\s*===\s*1/i.test(allPackagedText)) {
  fail("Deletion code contains a generic single-button fallback");
}
for (const requiredSafetyMarker of [
  "indeterminateAfterCommit",
  "menusBefore",
  "contextKey",
  "historyRootSelector",
  "requiresIndependentProbe",
  "deletionTargetStillMatches",
  "LLMCM_PROBE_DELETION",
  "mergeForwardMessageWindow",
  "mergeForwardMessageWindowDetailed",
  "mergeForwardMessageWindowSafely",
  "mapLimitSettledOrdered",
  "chatGptIndexedTurnEvidence",
  "single-pass-dom",
  "EXPORT_CONCURRENCY",
  "EXPORT_CACHE_MAX_BYTES",
  "pinnedCacheHits",
  "LLMCM_EXPORT_DELAY",
  "messageSurfaceHasClippedOverflow",
  "exportSurfaceIsLoading",
  "resolveMessageExtractionScope",
  "exclusiveMessageCandidates",
  "settleIndexedTurnsAtBottom",
  "createRenderedSurfaceTracker",
  "renderedSnapshotSignature",
  "currentConversationEvidence",
  "freshNavigation",
  "expectedNavigationUrl",
  "assertFreshNavigationBinding",
  "renderedSurfaceVisibilityIsAnimating",
  "messageWindowCoversScroller",
  "renderedWindowIdentity",
  "awaitingVirtualWindowChangeSince",
  "scroller.contains(turn)",
  "sameMessageSequence",
  "validateSelectionContext",
  "deletionSnapshotMatches",
  "deletionTargetMatches",
  "targetStillListed",
  "priorEvidence",
  "observedSurfaceChanged",
  "discoveryFrozen",
  "scrollableHistories",
  "scanHistoryBothDirections",
  "assertScanHistoryRoots",
  "sameScanBoundary",
  "SCAN_EDGE_PROBE_LIMIT",
  "sameStringSet",
  "setSelectionForIds",
  "titleMatchesSearch",
  "pendingScopeTransition",
  "location.reload()",
  "data-action=\"select-filtered\"",
  "data-action=\"show-more\"",
  "_renderedElementToken",
  "_renderedElementPosition",
  "attachShadow({ mode: \"closed\" })",
  "event.isTrusted",
  "chrome.runtime.getURL(\"src/content.css\")",
  "chrome.tabs.update(tab.id, { url })"
]) {
  if (!allPackagedText.includes(requiredSafetyMarker)) {
    fail(`Missing destructive-action safety marker: ${requiredSafetyMarker}`);
  }
}
if (/findDeleteControl\s*\(\s*document/i.test(allPackagedText)) {
  fail("Delete controls must be searched inside the newly opened target menu, not the document");
}
if (/lastHistoryMutationAt|round\s*<\s*750/i.test(allPackagedText)) {
  fail("Legacy mutation-quiet or fixed-round scan logic must not return");
}
if (/depth\s*<\s*(?:14|20|24)/i.test(allPackagedText)) {
  fail("Rendered-surface ancestor checks must not stop at a fixed DOM depth");
}
if (/candidate\.element\.id|roleElement\.getAttribute\?\.\(["']id["']\)/.test(allPackagedText)) {
  fail("Generic DOM ids must not be treated as stable logical message ids");
}
if (/extractRenderedConversationCompletely|full rendered conversation in two stable passes/i.test(allPackagedText)) {
  fail("Legacy two-pass conversation export logic must not return");
}
if (!/withExportPermit\s*=\s*createSemaphore\(2\)/.test(allPackagedText)) {
  fail("Temporary export tabs must use the global two-permit semaphore");
}
if (!/withDeletePermit\s*=\s*createSemaphore\(1\)/.test(allPackagedText)) {
  fail("Deletion must remain on its independent serial semaphore");
}
if (!/await\s+settleAtTop\(\s*scroller,\s*expectedId,\s*deadline,\s*scope,\s*surfaceTracker\s*\)/s.test(contentScriptText)) {
  fail("The one-pass top settle must remain bound to the selected message scope");
}
if (!/await\s+settleIndexedTurnsAtBottom\(\s*scroller,\s*expectedId,\s*deadline,\s*scope,\s*surfaceTracker\s*\)/s.test(contentScriptText)) {
  fail("The indexed bottom settle must remain bound to the selected message scope");
}
if (/adapterApi\.elementText\(document\.body\)/.test(contentScriptText)) {
  fail("Deletion probes must not treat arbitrary page text as proof that a conversation was deleted");
}
if (!/stableRounds\s*>=\s*requiredRounds\)\s*return\s*!boundaryLoading/.test(contentScriptText)) {
  fail("A conversation-list boundary must not be accepted while an explicit loading signal remains visible");
}
if (!/const\s+tokenized\s*=\s*tokenizeMessageWindow\(piece,\s*stepSnapshot\.candidates,\s*scroller\)/.test(contentScriptText)) {
  fail("Rendered message tokenization must remain bound to the selected message scope");
}
const exportSweepStart = contentScriptText.indexOf("for (let stepIndex = 0;");
const exportSweepLoadingGuard = contentScriptText.indexOf(
  "if (exportSurfaceIsLoading(scroller))",
  exportSweepStart
);
const exportSweepSnapshot = contentScriptText.indexOf(
  "const stepCandidates = exclusiveMessageCandidates(scope);",
  exportSweepStart
);
if (
  exportSweepStart < 0
  || exportSweepLoadingGuard < exportSweepStart
  || exportSweepSnapshot < exportSweepLoadingGuard
) {
  fail("The one-pass export must pause explicit loading before parsing another message window");
}

if (!fs.existsSync(path.join(projectDirectory, "STORE_LISTING.md"))) {
  warn("STORE_LISTING.md is missing");
}

for (const message of warnings) console.warn(`WARNING: ${message}`);
if (errors.length > 0) {
  for (const message of errors) console.error(`ERROR: ${message}`);
  console.error(`Validation failed with ${errors.length} error(s).`);
  process.exit(1);
}
console.log(`Validation passed for ${manifest.name} ${manifest.version}.`);
