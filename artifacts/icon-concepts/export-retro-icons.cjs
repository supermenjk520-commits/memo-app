const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const projectRoot = path.resolve(__dirname, '..', '..');
const imageDir = path.join(projectRoot, 'assets', 'images');
const sourceSvg = path.join(__dirname, 'retro.svg');

const foregroundSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="12" dy="18" stdDeviation="0" flood-color="#173f31" flood-opacity=".22"/>
    </filter>
  </defs>
  <path d="M274 220h338l138 138v426H274z" fill="#f5e8c7" stroke="#173f31" stroke-width="18" filter="url(#shadow)"/>
  <path d="M612 220v138h138" fill="#d8c28f" stroke="#173f31" stroke-width="18" stroke-linejoin="round"/>
  <path d="M354 514h316" fill="none" stroke="#173f31" stroke-width="54" stroke-linecap="square"/>
  <rect x="338" y="487" width="72" height="54" fill="#a9473f"/>
  <path d="M354 638h236M354 696h170" fill="none" stroke="#315b48" stroke-width="18" stroke-linecap="square"/>
  <path d="M750 610v174h-52" fill="none" stroke="#a9473f" stroke-width="12"/>
</svg>`;

const backgroundSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <pattern id="grain" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="5" cy="7" r="1.8" fill="#173f31" opacity=".16"/>
      <circle cx="20" cy="18" r="1.3" fill="#9d463c" opacity=".18"/>
    </pattern>
  </defs>
  <rect width="1024" height="1024" fill="#e6d5ae"/>
  <rect width="1024" height="1024" fill="url(#grain)"/>
</svg>`;

const monochromeSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <path d="M274 220h338l138 138v426H274z" fill="none" stroke="#fff" stroke-width="42" stroke-linejoin="round"/>
  <path d="M612 220v138h138" fill="none" stroke="#fff" stroke-width="42" stroke-linejoin="round"/>
  <path d="M354 514h316" fill="none" stroke="#fff" stroke-width="64" stroke-linecap="square"/>
  <path d="M354 638h236M354 696h170" fill="none" stroke="#fff" stroke-width="34" stroke-linecap="square"/>
</svg>`;

const faviconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#e6d5ae"/>
  <path d="M254 188h348l168 168v480H254z" fill="#f5e8c7" stroke="#173f31" stroke-width="36"/>
  <path d="M602 188v168h168" fill="#d8c28f" stroke="#173f31" stroke-width="36" stroke-linejoin="round"/>
  <path d="M340 536h344" fill="none" stroke="#173f31" stroke-width="82" stroke-linecap="square"/>
  <rect x="318" y="495" width="92" height="82" fill="#a9473f"/>
</svg>`;

async function render(input, output, width, height) {
  await sharp(input)
    .resize(width, height, { fit: 'fill' })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(output);
}

async function main() {
  fs.mkdirSync(imageDir, { recursive: true });

  await render(sourceSvg, path.join(imageDir, 'icon.png'), 1024, 1024);
  await render(Buffer.from(backgroundSvg), path.join(imageDir, 'android-icon-background.png'), 1024, 1024);
  await render(Buffer.from(foregroundSvg), path.join(imageDir, 'android-icon-foreground.png'), 1024, 1024);
  await render(Buffer.from(monochromeSvg), path.join(imageDir, 'android-icon-monochrome.png'), 1024, 1024);
  await render(Buffer.from(foregroundSvg), path.join(imageDir, 'splash-icon.png'), 512, 512);
  await render(Buffer.from(faviconSvg), path.join(imageDir, 'favicon.png'), 48, 48);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
