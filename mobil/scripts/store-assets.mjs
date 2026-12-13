import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';
const dest = 'build/play';
await mkdir(dest, { recursive: true });
const logo = await readFile('assets/vertales.svg', 'utf8');
const mark = (x,y,w,h)=>logo.replace('<svg ',`<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
const svg=(w,h,inside)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="bg" x2=".95" y2="1"><stop stop-color="#120F21"/><stop offset=".52" stop-color="#2A164D"/><stop offset="1" stop-color="#130D1E"/></linearGradient></defs>
<rect width="100%" height="100%" fill="url(#bg)"/>${inside}</svg>`);
const text=(x,y,t,size,fill='#FAF9FE',anchor='start',space=-2)=>`<text x="${x}" y="${y}" font-family="Segoe UI,Arial,sans-serif" font-weight="bold" font-size="${size}" letter-spacing="${space}" text-anchor="${anchor}" fill="${fill}">${t}</text>`;
await sharp('assets/icon.png').resize(512,512).png().toFile(dest+'/icon.png');
const panels=[];
for(const [i,file] of ['1.jpg','5.jpg','3.webp'].entries()){
  const src=await readFile('assets/'+file),x=422+196*i;
  const mask=Buffer.from(`<svg width="294" height="500" xmlns="http://www.w3.org/2000/svg"><path fill="white" d="M102 0 H292 L190 500 H0 Z"/></svg>`);
  const input=await sharp(src).resize(294,500,{position:'centre'}).ensureAlpha().composite([{input:mask,blend:'dest-in'}]).png().toBuffer();
  panels.push({input,left:x,top:0});
}
await sharp(svg(1024,500,`<path d="M-90 480L270 -50H320L-40 480Z" fill="#fff" opacity=".027"/><path d="M-65 540L295 10H308L-52 540Z" fill="#fff" opacity=".035"/>${mark(61,144,88,72)}${text(60,299,'Vertales',91,'#fff','start',-4)}${text(66,349,'Türkçe webtoon serileri',29,'#CEB9FF','start',0)}`)).composite(panels).removeAlpha().png().toFile(dest+'/feature.png');
const screens=[['home','Yeni bir seriye başla'],['reader2','Kaydırarak oku'],['explore','Tarzına göre keşfet'],['series','Bölümleri indir'],['week','Yayın günlerini takip et']];
for(const [i,[key,title]] of screens.entries()){
  const frame=svg(1080,1920,`
  <path d="M0 690 L1080 255 V450 L0 885Z" fill="#9660FF" opacity=".21"/>
  <path d="M0 907 L1080 472 V481 L0 916Z" fill="#DFB8FF" opacity=".42"/>
  <path d="M0 1738 L1080 1303 V1498 L0 1933Z" fill="#8150E6" opacity=".17"/>
  ${mark(426,52,58,48)}${text(492,90,'Vertales',42,'#E4D8FF')}
  ${text(540,192,title,74,'#fff','middle',-2)}
  <rect x="168" y="249" rx="34" width="744" height="1628" fill="#0D0C12" stroke="#AE8BE8" stroke-width="3"/>`);
  const input=await sharp('build/release-'+key+'.png').resize(720,1600).png().toBuffer();
  await sharp(frame).composite([{input,left:180,top:263}]).removeAlpha().png().toFile(dest+'/0'+(i+1)+'-'+key+'.png');
}

