import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
const mark = await readFile('assets/vertales.svg', 'utf8');
for (const [name, size, padding, mono] of [
  ['icon', 1024, 16],
  ['foreground', 1024, 25],
  ['mark', 1024, 25, true],
  ['push', 96, 4, true],
]) {
  const margin = padding * 0.01 * size;
  const width = size - margin * 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    ${name === 'icon' ? '<rect width="100%" height="100%" fill="#100D1B"/>' : ''}
    ${(mono ? mark.replace(/#[0-9a-f]{6}/gi, '#ffffff') : mark).replace('<svg ', `<svg x="${margin}" y="${margin}" width="${width}" height="${width}" `)}
  </svg>`;
  await sharp(Buffer.from(svg))
    .png()
    .toFile('assets/' + name + '.png');
}
