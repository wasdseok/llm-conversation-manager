import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = require("sharp");
const toolDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(toolDirectory, "..");
const assetsDirectory = path.join(projectDirectory, "store-assets");

await sharp(path.join(assetsDirectory, "promo-small-440x280.svg"))
  .png({ compressionLevel: 9 })
  .toFile(path.join(assetsDirectory, "promo-small-440x280.png"));

await sharp(path.join(assetsDirectory, "marquee-1400x560.svg"))
  .png({ compressionLevel: 9 })
  .toFile(path.join(assetsDirectory, "marquee-1400x560.png"));

console.log("Rendered Chrome Web Store promotional assets.");
