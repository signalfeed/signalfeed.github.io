// Render from the approved outlines. Run node og_cards.mjs with sharp available.
// No website visits, account access, tracking requests or live data are needed.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const sharp = require('sharp');
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const write = (file,data) => fs.writeFileSync(file,data);
const xml = t => String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function word(x,y,w,inverse=false){
  const svg=fs.readFileSync('assets/brand/signalfeed'+(inverse?'-dark':'')+'.svg','utf8');
  return `<g transform="translate(${x} ${y}) scale(${w/1980})" aria-label="SignalFeed.dev">${svg.slice(svg.indexOf('<g '),svg.lastIndexOf('</svg>'))}</g>`;
}
const paper='#fff9ed',gold='#ffb638',blush='#ffb191',red='#8b1836',wine='#520820',plum='#2d0b19',ink='#112339';
const series=(length,fn)=>Array.from({length},(_,i)=>fn(i)).join('');
const line=(d,c,w=1,attrs='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${attrs}/>`;
const dot=(x,y,r,c,attrs='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${attrs}/>`;
const rect=(x,y,w,h,r,c,attrs='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${attrs}/>`;
const text=(x,y,s,size,c=ink,attrs='',face='Helvetica Neue,Arial,sans-serif')=>`<text x="${x}" y="${y}" font-family="${face}" fill="${c}" font-size="${size}" ${attrs}>${xml(s)}</text>`;
const stroke=(x,y,r,c,w,dash='')=>dot(x,y,r,'none',`stroke="${c}" stroke-width="${w}" ${dash}`);
const wrap=(group,inside)=>`<g transform="${group}">${inside}</g>`;
const star=(x,y,n,c)=>`<path transform="translate(${x} ${y}) scale(${n/10})" d="M0-11Q1-1 10 0Q1 1 0 11Q-1 1-10 0Q-1-1 0-11Z" fill="${c}"/>`;
function moon(){
 const ring=(r,v,color)=>stroke(0,0,r,color,12,`stroke-dasharray="${2*Math.PI*r*v} 1500" transform="rotate(-90)"`);
 return stroke(0,0,200,'#714151',12)+stroke(0,0,170,'#714151',12)+
 series(72,i=>wrap(`rotate(${i*5})`,line('M0 -222v'+(i%3?5:11),'#925969',2)))+
 ring(200,.521,gold)+ring(170,.248,'#ffecd2')+
 dot(0,0,122,'url(#planet)')+
 '<path d="M-69 -101A122 122 0 1 0 98 73A132 132 0 0 1 -69 -101Z" fill="#7a0926" opacity=".26"/>'+
 dot(-35,-44,31,'#ce552c','opacity=".30"')+dot(44,-70,15,'#d26125','opacity=".32"')+dot(48,17,40,'#a43a25','opacity=".28"')+dot(8,66,13,'#9f2e21','opacity=".34"')+
 stroke(-16,-6,144,'#ffda83',1,'opacity=".33"')+star(-123,-89,12,paper)+star(127,80,7,paper);
}
function documents(){
 const sheet=(c)=>`<path d="M-118-149H54L118-85V149H-118Z" fill="${c}"/>`;
 return wrap('rotate(-17) translate(-23 4)',sheet('#c84c46'))+wrap('rotate(11) translate(19 6)',sheet(gold))+
 sheet(paper)+'<path d="M54-149V-85H118Z" fill="#e8b1a2"/>'+rect(-79,-99,88,12,2,wine)+
 series(5,i=>rect(-79,-50+29*i,[164,138,163,150,85][i],7,2,'#a07878'))+dot(93,114,59,gold)+line('M65 114l21 21 37-45',plum,10,'stroke-linejoin="round" stroke-linecap="round"');
}
function table(){
 return wrap('translate(-22 10) rotate(-11)',rect(-148,-111,296,222,11,'#cc5352'))+
 wrap('translate(11 -11) rotate(6)',rect(-149,-115,298,230,10,paper)+rect(-124,-88,244,26,3,red)+
 series(4,i=>rect(-123,-45+i*35,69,22,2,'#e6cbbf')+rect(-44,-45+i*35,[91,124,63,155][i],22,2,i===3?gold:'#ad2c43')))+dot(109,97,63,gold)+line('M81 98h55m-27-28v55',plum,10,'stroke-linecap="round"');
}
function price(){
 const tag=c=>'<path d="M-125 -71L-48 -148H126V149H-125Z" fill="'+c+'"/>';
 return wrap('translate(-16 -12) rotate(19)',tag('#df6651'))+wrap('rotate(-13)',tag(paper)+dot(-64,-76,18,plum)+
 line('M-64 -75 C-168 -115 -166 -202 -78 -205 C-10 -208 0 -165 -19 -148',gold,7)+series(16,i=>rect(-88+i*11,72,(i%3+1)*2,41,0,ink))+text(3,35,'1¢',117,red,'font-weight="700" text-anchor="middle" letter-spacing="-6"'));
}
function book(){
 return '<path d="M-174-90Q-86-105 0-57Q86-105 174-90V133Q74 112 0 162Q-74 112-174 133Z" fill="'+gold+'"/>'+
 series(2,i=>wrap('scale('+(i?1:-1)+' 1)','<path d="M0-82 Q48-137 151-129V113 Q49 108 0 146Z" fill="'+(i?paper:'#f4d9bf')+'"/>'+
 series(6,j=>line(`M25 ${-68+j*28}q37-33 102-30`,j?'#b28d81':red,j?5:10))))+line('M0 -82V146',plum,3);
}
const defs=`<defs>
<radialGradient id="planet" cx="65%" cy="22%" r="86%"><stop stop-color="#fff2c5"/><stop offset=".53" stop-color="#ffba43"/><stop offset="1" stop-color="#df5128"/></radialGradient>
<linearGradient id="field" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#3c081d"/><stop offset="1" stop-color="#71132b"/></linearGradient>
</defs>`;
const art={moon:moon(),documents:documents(),price:price(),table:table(),book:book()};
function plate(type,x,y,size){
 return wrap(`translate(${x} ${y}) scale(${size})`,
  series(44,i=>dot((i*131+93)%560-280,(i*43+11)%560-280,i%5===0?1.9:1,'#fcd3a2','opacity=".55"'))+
  (type==='moon'?'':stroke(0,0,211,'#ae6671',1)+stroke(0,0,236,'#9e4d5d',1,'stroke-dasharray="2 8"'))+art[type]+star(-188,-182,13,gold)+star(178,152,9,blush));
}
for(const type of ['moon','price','documents']){
 const artwork=`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="280" viewBox="0 0 720 280">${defs}${rect(0,0,720,280,0,'url(#field)')}${series(18,i=>line(`M-15 ${30+i*10}Q195 ${-120+i*17} 375 ${144+i*3}T750 ${15+i*12}`,'#ffbda8',1.3,'opacity=".18"'))}${plate(type,360,140,type==='moon'?.505:.495)}${star(620,68,7,gold)}${star(123,173,9,paper)}</svg>\n`;
 write('assets/brand/'+type+'.svg',artwork);
}
function card(kicker,lines,sub,type='documents',feature=false){
 const size=lines.some(l=>l.length>19)?54:lines.some(l=>l.length>=17)?61:69;
 const yt=lines.length===3?242:282;
 const title=lines.map((l,i)=>text(65,yt+i*(size+14),l,size,i===lines.length-1?red:plum,'letter-spacing="-2.3"'+(feature&&i?' font-style="italic"':''),'Georgia,serif')).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${xml(lines.join(' '))}">${defs}
${rect(0,0,1200,630,0,paper)}${rect(692,0,508,630,0,'url(#field)')}${plate(type,946,315,.965)}
${word(67,56,252)}${line('M68 136H620','#d8c4bc',2)}
${dot(77,185,7,gold)}${text(97,192,kicker,19,wine,'font-weight="700" letter-spacing="2"')}
${title}${line('M68 464H620','#d8c4bc',2)}
${sub.map((l,i)=>text(68,519+i*36,l,26,ink,'font-weight="500"')).join('')}
</svg>\n`;
}
const rows=JSON.parse(fs.readFileSync('og_pages.json','utf8'));
for(const row of rows){
 const [k,ls,sub,kind,main]=[row.section,row.lines,row.caption,row.art,row.feature];
 const svg=card(k,ls,sub,kind,main), jpg=await sharp(Buffer.from(svg)).jpeg({quality:92,chromaSubsampling:'4:4:4',mozjpeg:true}).toBuffer();
 for(const name of row.files){
  if(fs.existsSync('assets/og/'+name+'.svg')) write('assets/og/'+name+'.svg',svg);
  write('assets/og/'+name+'.jpg',jpg)
 }
}
console.log('Built', rows.length,'distinct covers and',rows.reduce((n,r)=>n+r.files.length,0),'share paths.');
