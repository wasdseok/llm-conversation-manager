import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = require("sharp");
const toolDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(toolDirectory, "..");
const source = fs.readFileSync(path.join(projectDirectory, "icons", "icon-source.svg"));

for (const size of [16, 32, 48, 128]) {
  await sharp(source)
    .resize(size, size, { fit: "fill" })
    .png({ compressionLevel: 9 })
    .toFile(path.join(projectDirectory, "icons", `icon-${size}.png`));
}

console.log("Rendered extension icons.");
