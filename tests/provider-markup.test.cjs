const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const chrome = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
].find(candidate => candidate && fs.existsSync(candidate));

test("reads the December 2026 markup of all three providers", { skip: chrome ? false : "Chrome is not installed" }, () => {
  const page = pathToFileURL(path.join(__dirname, "provider-markup.html")).href;
  const html = execFileSync(chrome, [
    "--headless=new", "--disable-gpu", "--no-first-run", "--allow-file-access-from-files", "--dump-dom", page
  ], { encoding: "utf8", timeout: 45_000, stdio: ["ignore", "pipe", "ignore"] });
  const result = html.match(/<pre id="result">([\s\S]*?)<\/pre>/)?.[1];
  assert.equal(result, "PASSED");
});
