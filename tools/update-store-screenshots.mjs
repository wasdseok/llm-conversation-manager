import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = require("sharp");
const toolDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(toolDirectory, "..");
const assetsDirectory = path.join(projectDirectory, "store-assets");
const managerPath = path.join(assetsDirectory, "screenshot-01-manager-1280x800.png");
const confirmationPath = path.join(assetsDirectory, "screenshot-02-delete-confirmation-1280x800.png");
const fixtureScreenshotPath = process.argv[2] ? path.resolve(process.argv[2]) : null;

const updatedLabels = Buffer.from(`
  <svg width="1280" height="800" xmlns="http://www.w3.org/2000/svg">
    <style>
      text { font-family: "Malgun Gothic", "Noto Sans CJK KR", Arial, sans-serif; }
    </style>
    <rect x="659" y="202" width="236" height="51" rx="14" fill="#7667ed"/>
    <text x="777" y="228" fill="#ffffff" font-size="16" font-weight="700"
      text-anchor="middle" dominant-baseline="middle">현재 열린 목록 불러오기</text>
    <rect x="905" y="202" width="162" height="51" rx="14" fill="#171923"
      stroke="#363947" stroke-width="1"/>
    <text x="986" y="228" fill="#f5f5f7" font-size="14" font-weight="700"
      text-anchor="middle" dominant-baseline="middle">현재 목록 전체 선택</text>
    <rect x="651" y="717" width="566" height="38" fill="#151720"/>
    <text x="659" y="738" fill="#67d69a" font-size="13" font-weight="500"
      dominant-baseline="middle">현재 목록에서 발견한 30개를 선택했습니다.</text>
  </svg>
`);

const confirmationModal = await sharp(confirmationPath)
  .extract({ left: 640, top: 330, width: 545, height: 470 })
  .png()
  .toBuffer();

const updatedManager = fixtureScreenshotPath
  ? await sharp(fixtureScreenshotPath)
      .extend({
        top: 0,
        right: 0,
        bottom: 80,
        left: 0,
        background: { r: 16, g: 18, b: 24, alpha: 1 }
      })
      .png({ compressionLevel: 9 })
      .toBuffer()
  : await sharp(managerPath)
      .composite([{ input: updatedLabels }])
      .png({ compressionLevel: 9 })
      .toBuffer();

await sharp(updatedManager).toFile(managerPath);

const dimOverlay = Buffer.from(`
  <svg width="1280" height="800" xmlns="http://www.w3.org/2000/svg">
    <rect width="1280" height="800" fill="#05060a" opacity="0.62"/>
  </svg>
`);

const confirmationLabels = Buffer.from(`
  <svg width="1280" height="800" xmlns="http://www.w3.org/2000/svg">
    <style>
      text { font-family: "Malgun Gothic", "Noto Sans CJK KR", Arial, sans-serif; }
    </style>
    <rect x="670" y="397" width="477" height="31" fill="#171923"/>
    <text x="675" y="414" fill="#d7d9e0" font-size="15" dominant-baseline="middle">
      ChatGPT에서 650개 대화를 삭제합니다. 이 작업은 되돌릴 수 없습니다.
    </text>
    <rect x="680" y="571" width="110" height="25" fill="#272a37"/>
    <text x="687" y="585" fill="#f3f4f7" font-size="15" dominant-baseline="middle">• +645</text>
    <rect x="670" y="646" width="477" height="30" fill="#171923"/>
    <text x="675" y="662" fill="#aeb3c0" font-size="13" dominant-baseline="middle">
      계속하려면 DELETE 650 입력
    </text>
  </svg>
`);

await sharp(updatedManager)
  .composite([
    { input: dimOverlay },
    { input: confirmationModal, left: 640, top: 330 },
    { input: confirmationLabels }
  ])
  .png({ compressionLevel: 9 })
  .toFile(confirmationPath);

console.log(fixtureScreenshotPath
  ? "Updated Store screenshots with the 763-item search-selection fixture."
  : "Updated Store screenshots with current-list wording.");
