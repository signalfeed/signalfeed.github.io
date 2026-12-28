(() => {
'use strict'

const {PI,sin,cos,abs,max,min,sqrt,floor,round:h}=Math,TAU=PI*2,W=288,H=192
const sat=(x,a=0,b=1)=>min(b,max(a,x)),ease=x=>{x=sat(x);return x*x*x*(10-15*x+6*x*x)},mix=(a,b,v)=>a+(b-a)*v
let seed=2048,random=(a=0,b=1)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const color=(a,b,v)=>((h(mix(a>>16,b>>16,v))<<16)+(h(mix(a>>8&255,b>>8&255,v))<<8)+h(mix(a&255,b&255,v)))>>>0
const deep=0x16162e,night=0x122744,lemon=0xffcc57,milk=0xfff4c7,cloud=0xfda486,salmon=0xe46a55,pine=0x104451,cyan=0x99edcd,sun=0xffb548
class Screen{
 constructor(w=W,n=H){this.w=w;this.n=n;this.data=new Uint32Array(w*n)}
 put(x,y,c,a=1){x=h(x);y=h(y);if(x<0||x>=this.w||y<0||y>=this.n||a<=0)return
 const p=x+y*this.w;this.data[p]=(0xff000000|((a<1)?color(this.data[p]&0xffffff,c,sat(a)):c))>>>0}
 box(x,y,w,n,c,a=1){x=h(x);y=h(y);w=h(w);n=h(n);let l=max(x,0),r=min(x+w,this.w);if(r<=l)return
 for(let j=max(y,0);j<min(y+n,this.n);j++)if(a==1)this.data.fill(0xff000000|c,l+j*this.w,r+j*this.w);else for(let i=l;i<r;i++)this.put(i,j,c,a)}
 line(x,y,u,z,c,w=1,a=1){let d=max(1,abs(h(u)-h(x)),abs(h(z)-h(y)));for(let i=0;i<=d;i++)this.box(mix(x,u,i/d),mix(y,z,i/d),w,w,c,a)}
 oval(x,y,rx,ry,c,a=1){for(let i=-h(ry);i<=ry;i++){let r=h(rx*sqrt(max(0,1-i*i/(ry*ry))));this.box(x-r,y+i,2*r+1,1,c,a)}}
 poly(p,c,a=1){let ys=p.map(q=>q[1]);for(let y=max(0,Math.ceil(min(...ys)));y<=min(this.n-1,max(...ys));y++){
 let nodes=[];for(let j=0;j<p.length;j++){let [x1,y1]=p[j],[x2,y2]=p[(j+1)%p.length];if(y1<=y&&y2>y||y1>y&&y2<=y)nodes.push(h(mix(x1,x2,(y-y1)/(y2-y1))))}
 nodes.sort((a,b)=>a-b);for(let i=0;i+1<nodes.length;i+=2)this.box(nodes[i],y,nodes[i+1]-nodes[i]+1,1,c,a)}}
 glow(x,y,r,c,alpha){for(let i=max(0,h(y-r));i<min(h(y+r+1),this.n);i++)for(let j=max(0,h(x-r));j<min(h(x+r+1),this.w);j++){
 let z=1-sqrt((i-y)**2+(j-x)**2)/r;if(z>0)this.put(j,i,c,alpha*z*z)}}
 stamp(s,x,y,reverse=false){x=h(x);y=h(y);for(let i=0;i<s.n;i++)for(let j=0;j<s.w;j++){let c=s.data[i*s.w+j];if(c>>>24)this.put(x+(reverse?s.w-1-j:j),y+i,c&0xffffff)}}
}
function glint(b,x,y,r=3,c=milk){b.line(x-r+1,y,x+r-1,y,c);b.line(x,y-r,x,y+r,c);if(r>3)b.box(x-1,y-1,3,3,c)}
function tree(b,x,y,w,n,dark,light){b.line(x,y,x,y-n,dark);for(let i=1;i<=4;i++){let k=w*i*.23,Y=y-n+n*i*.22;b.poly([[x,Y-n*.36],[x-k,Y+1],[x,Y-1],[x+k,Y+1],[x,Y-n*.36]],dark);b.line(x,Y-n*.32,x-k,Y,light);b.line(x,Y-n*.28,x-k*.53,Y-1,light)}}
function atmosphere(b,t){
 seed=125;let shades=[[0,0x111836],[31,0x2a3568],[65,0x625382],[91,0xd07883],[114,0xffc181]]
 for(let i=1;i<shades.length;i++){let [y1,a]=shades[i-1],[y2,d]=shades[i];for(let y=y1;y<y2;y++)b.box(0,y,W,1,color(a,d,(y-y1)/(y2-y1)))}
 for(let i=0;i<173;i++){let x=random(W),y=random(92);let p=.5+.38*sin(1.7*t+i);b.put(x,y,milk,p*(1-y/117));if(i%12==5&&y<66)glint(b,x,y,p>.71?2:1,i%2?0xb2d8ef:lemon)}
 b.glow(50,39,50,0xffdd84,.4)
 for(let y=-19;y<=19;y++)for(let x=-19;x<=19;x++)if(x*x+y*y<=19**2&&(x-7)**2+(y+6)**2>17.6**2)b.put(50+x,39+y,(x+y>11||x-2*y< -38)?0xffd38f:milk)
 glint(b,57,34,4,0xffe8ad);glint(b,67,23,2)
 for(let k=0;k<15;k++){let x=((k*129+t*(.7+.1*k))%395)-54,y=50+(k*31)%49,col=k%4?0xaf647e:0xab6e9b
 for(let a=0;a<7;a++){let u=random(-26,21),v=random(0,4);b.box(x+u,y-v,random(16,42),v+1,col,.4);b.box(x+u,y,random(10,31),1,0xffbc9c,.44)}}
 for(let [k,hi,lo] of [[0,0x645280,0x945d81],[1,0x3e4164,0x675078],[2,0x293959,0x364867]]){
 let ybase=88+k*9;for(let i=-26;i<330;i+=34){
 let peak=ybase+random(-21,7),x=i+random(-4,3);b.poly([[x-55,117],[x-13,peak+10],[x,peak],[x+14,peak+16],[x+34,117]],hi);b.poly([[x-52,117],[x,peak],[x-3,peak+9],[x+1,peak+11],[x-9,peak+19],[x,116]],lo,.75)}
 }
 for(let k=0;k<58;k++){let x=random(294),a=h(random(3,11));tree(b,x,114,2+a*.22,a,0x293858,0x364a64)}
 for(let i=0;i<8;i++){let x=i*13-4,top=h(97+random(-9,7)),w=h(random(7,12));b.box(x,top,w,120-top,0x223552);b.poly([[x-2,top],[x+w*.44,top-6],[x+w+1,top]],0x1c2947);b.line(x-2,top-1,x+w*.44,top-7,salmon);b.box(x+2,top+2,2,3,lemon);b.box(x+w-4,top+2,2,3,i%2?cloud:0x44818c);b.box(x+2,top-6,2,5,0x192845)}
 b.oval(32,114,61,7,0x182b48);b.oval(86,116,33,3,0x182b48)
 for(let j=0;j<3;j++){let x=87+(t*3.5+j*13)%91,y=43+4*sin(t*.68+j*2)+j*5,h1=sin(t*4+j*2.2)*2
 b.line(x-3,y-h1,x,y+1,0xffe4bd);b.line(x,y+1,x+3,y-h1,0xffe4bd)}
 for(let y=114;y<H;y++){let k=(y-114)/78;b.box(0,y,W,1,color(0x407082,night,sqrt(k)));let v=h(8+random(2,14)*sin(11*y-t*1.25));b.box(48-v,y,2*v,1,cloud,.2+sin(y)*.07)}
 for(let i=0;i<490;i++){let y=h(random(114,192)),x=(random(302)+3*sin(i+t*(.74+i%5*.14)))%309-7,r=random(2,12+5*(y>167)),a=.18+.19*cos(i*3.8+t*1.95);b.box(x,y,r,1,i%4==1?0x102c40:0x8ce5da,a);if(abs(x-48)<14&&i%5==1)b.box(x,y,6,1,0xffcb8e,.55)}
 for(let i=0;i<2;i++){let x=i==0?139+1.8*t:170-.55*t,y=(i==0?118:128)+sin(t*1.9+i)*1.1;b.line(x,y,x,y-19,0x252b43);b.poly([[x-1,y-16],[x-1,y-4],[x-9,y-4]],i?0xe3907b:milk);b.poly([[x+2,y-11],[x+2,y-4],[x+7,y-4]],i?0xebae84:0xd69f9c);b.poly([[x-12,y-3],[x+10,y-3],[x+6,y+1],[x-7,y+1]],0x1c3144);b.line(x-9,y+2,x+8,y+2,0x96dcdb,.85,.65)}
}
function rock(b,x,y,w,n,col=0x304762,face=0x506281,shadow=0x172d42){
 let p=[[x-w*.51,y],[x-w*.4,y-n*.6],[x-w*.23,y-n*.9],[x+w*.04,y-n],[x+w*.37,y-n*.65],[x+w*.5,y]];
 b.poly(p,shadow);b.poly([p[0],p[1],p[2],p[3],[x-w*.09,y-n*.35],[x+w*.04,y]],col);b.poly([p[1],p[2],p[3],[x-w*.1,y-n*.71]],face)
}
function platform(b,t){
 seed=54123;
 for(let j=0;j<14;j++){let x=168+12*j;rock(b,x,173+random(0,13),random(22,61),random(24,38))}
 for(let j=0;j<8;j++)tree(b,266+j*6,147,random(6,14),random(24,69),0x123045,0x235364)
 for(let j=0;j<7;j++)rock(b,169+j*23,168,28,27,0x164d53,0x35786b,0x123247)
 b.box(171,143,117,7,0x43745d);b.box(166,146,125,4,0xa47859);b.box(167,146,111,1,0xffc478)
 for(let x=168;x<287;x+=3){b.box(x,150,random(1,5),random(1,6),0x253e45);if(random()>.55)b.box(x,144,random(2,7),1,0x519569)}
 for(let [a,z]of [[-8,90],[131,174]]){
 for(let x=a+5;x<z;x+=24){b.line(x,151,x+19,168,0x221d31,3);b.box(x+1,146,5,27,0x211d35);b.box(x,146,2,25,0x794754);b.line(x-1,164,x+6,164,0x47788b,1,.8);b.box(x,171,5,18,deep,.35)}
 b.box(a,148,z-a+1,6,0x231d34)
 for(let x=a;x<z;x+=10){b.box(x,148,min(z-x,9),3,random()>.3?0xa26341:0x89443c);b.box(x,148,min(9,z-x),1,0xfcb768);b.put(x+3,149,deep)}
 for(let x=a+3;x<z;x+=39){b.box(x,138,5,16,deep);b.box(x+1,137,2,16,0x9a5350);b.box(x-1,137,6,2,0xf2a357);b.box(x,140,5,2,0x503148)}
 }
 for(let j=0;j<22;j++){let x=(j*39+7*sin(t*1.3+j))%285;b.box(x,164+(j*13)%25,6+j%6,1,0x76bfb5,.43)}
 for(let k=0;k<10;k++){let x=4-k*4;rock(b,x,175,32,33,0x104352,0x307264)}
}

const red=0xb63835,fire=0xff7052,til=0x205060,amber=0xffc348,petrol=0x213652,ink=0x191a36,gold=0xfba33a,darkgold=0xb85527,lime=0xf6e599,shade=0x61516a
function beacon(b,x,y,held,t=0){
 if(!held)b.glow(x,y,19,0xffbd52,.56+.14*sin(t*4))
 b.oval(x,y-4,3,4,ink);b.oval(x,y-4,2,2,gold);b.box(x-4,y-3,9,8,deep);b.box(x-5,y-4,11,2,deep);b.box(x-3,y-1,7,5,amber);b.box(x-2,y-1,4,4,milk);b.box(x-4,y-3,9,1,gold);b.box(x-4,y+3,9,1,darkgold);b.box(x-5,y+4,11,2,ink);b.box(x-3,y+4,6,1,lemon)
}
function actor(phase=0,jump=false,lamp=false,idle=false){
 let b=new Screen(40,40),x=17,y=38,j=phase%8,foot=jump?4:idle?0:[4,3,0,-3,-4,-3,0,3][j],up=jump?1:idle?+(j===2||j===3):+(j%4==1||j%4==2),waves=h(1.2*sin(j*TAU/8))
 for(let s of [-1,1]){let a=foot*s+(idle?s*3:0),u=x+a,z=y-(jump?(s>0?4:1):idle?0:+(s>0?j>4:j<4)*2);b.line(x-3+2*s,y-11,u-2,z-5,ink,5);b.box(u-3,z-3,8,4,ink);b.box(u-2,z-3,6,2,s>0?0x67516a:petrol);b.put(u+3,z-3,gold)}
 y-=up
 b.line(x-4,y-17,x-11,y-14,ink,4);b.line(x-4,y-16,x-11,y-13,0xe88b34,2)
 b.poly([[x-1,y-20],[x+5,y-17],[x+7,y-6],[x-9,y-6],[x-6,y-16]],ink)
 b.poly([[x-2,y-19],[x+4,y-16],[x+5,y-8],[x-8,y-8],[x-5,y-16]],0xe57b1e)
 b.poly([[x+2,y-17],[x+4,y-15],[x+5,y-8],[x-2,y-8]],lemon)
 b.box(x-7,y-9,11,1,lemon);b.box(x+2,y-13,1,4,0xfff7a3)
 b.oval(x,y-22,8,7,ink);b.oval(x,y-22,7,6,0x6c3543)
 b.box(x+1,y-25,7,7,0xf39961);b.box(x+2,y-25,5,6,0xffca87);b.box(x+5,y-24,1,3,deep);b.box(x+7,y-22,2,2,0xffcb88);b.box(x+2,y-21,2,1,0xf27a55)
 b.oval(x-1,y-27,8,6,ink);b.oval(x-1,y-27,7,5,gold);b.box(x-3,y-32,5,1,lemon);b.box(x-3,y-31,8,4,lemon);b.box(x,y-31,2,2,milk);b.box(x-8,y-28,15,2,darkgold)
 b.box(x-10,y-27,22,3,ink);b.box(x-9,y-27,20,2,gold);b.box(x-7,y-27,17,1,0xffe680);b.box(x-6,y-25,4,4,gold)
 b.line(x-4,y-18,x-12,y-21+waves,ink,4);b.line(x-9,y-21+waves,x-15,y-20+waves,ink,3)
 b.line(x-4,y-17,x-11,y-20+waves,0xe1454c,2);b.line(x-9,y-20+waves,x-14,y-19+waves,fire,2);b.box(x-5,y-18,12,4,ink);b.box(x-5,y-18,11,3,0xc93840);b.box(x-5,y-18,10,1,fire)
 let reach=lamp?9:idle?-2:-foot*.95,ay=y-(lamp?14:12)+waves
 b.line(x-3,y-16,x-2+reach,ay,ink,5);b.line(x-2,y-15,x-1+reach,ay,lemon,3);b.box(x-1+reach,ay+2,4,2,ink)
 if(lamp)beacon(b,x+12,ay+7,true)
 return b
}
function tower(b,x,lit,t){
 const wall=[0xffe4ac,0xf3c282,0xcc8170,0x8d5460,0x4e3953],brick=[0xff9b60,0xf0523e,0xc53434,0x88293e,0x52243a];let y=146
 b.box(x-25,y-3,51,4,ink);b.box(x-24,y-6,49,4,0x352f4d);b.box(x-24,y-6,46,2,0x83636b);b.box(x-24,y-6,22,1,0xf3bd84)
 for(let i=0;i<75;i++){let w=h(21-i*.096),yy=139-i,cols=(i>=22&&i<37||i>=55&&i<66)?brick:wall
 b.box(x-w-1,yy,2*w+3,1,deep)
 for(let u=-w;u<=w;u++){let a=u/w+.12,c=cols[a<-.64?0:a<-.15?1:a<.36?2:a<.8?3:4];if((i+1)%5===0)c=color(c,deep,.077);if((i*239+u*23+1000)%89==26)c=color(c,milk,.41);b.put(x+u,yy,c)}
 }
 for(let i=0;i<13;i++){let xx=x+(i*83)%26-12,yy=72+(i*29)%62;b.box(xx,yy,3,1,i%2?milk:red,.27)}
 for(let k of [78,102]){b.oval(x-5,k,5,6,deep);b.oval(x-5,k-1,4,5,darkgold);b.oval(x-5,k-1,3,4,lit>.3?lemon:0x295478);b.line(x-5,k-5,x-5,k+3,deep);b.line(x-8,k-1,x-2,k-1,deep);b.put(x-7,k-4,milk);b.box(x-10,k+5,11,2,deep)}
 b.oval(x-6,130,8,10,deep);b.box(x-14,130,17,11,deep)
 b.oval(x-6,130,6,8,0x2a5062);b.box(x-12,130,13,10,0x245060);for(let i=-11;i<=0;i+=3)b.line(x+i,128,x+i,139,petrol)
 b.box(x-11,128,10,1,deep);b.oval(x-6,126,3,3,lit>.1?lemon:0x73afaa);b.box(x-4,134,2,2,amber);b.box(x-17,140,22,3,0x54425a);b.box(x-16,140,19,1,0xffda94)
 b.box(x-17,63,35,4,deep);b.box(x-19,60,39,3,0xa84c43);b.box(x-19,60,25,1,lemon)
 b.box(x-23,57,47,4,deep);b.box(x-23,57,45,2,0x694153);b.box(x-23,57,31,1,0xe68a48)
 b.box(x-14,33,29,24,deep);
 for(let i=-12;i<=12;i++)b.box(x+i,35,1,21,color(0x214064,0xffb73e,lit*.97),1)
 for(let i=-12;i<=12;i+=6)b.box(x+i,36,1,19,0x7993a2,.44)
 b.oval(x,45,8,9,color(0x466279,0xffed99,lit));b.oval(x,45,5,7,color(0x244367,0xfffee1,lit));b.box(x-3,43,5,5,color(0x31475f,0xffffff,lit))
 for(let i of [-13,-6,7,13])b.box(x+i,35,2,22,ink)
 b.box(x-17,32,35,4,ink);b.box(x-16,33,31,1,0xfeac46)
 b.poly([[x-17,32],[x-9,23],[x-2,19],[x,14],[x+3,19],[x+11,24],[x+17,32]],ink)
 b.poly([[x-15,32],[x-8,24],[x,19],[x+10,25],[x+14,32]],0x963444)
 b.poly([[x-14,32],[x-8,24],[x,19],[x+3,30]],0xed573d);b.line(x-6,30,x-2,22,0xffaf50);b.line(x+3,22,x+8,31,0x56243c)
 b.line(x,17,x,7,deep,2);b.box(x,7,1,7,amber);b.oval(x,16,2,2,gold)
 for(let i=0;i<11;i++){let v=h(1.05*sin(i*.48-t*4.5));b.box(x-i-1,7+v,1,6-h(i/2),i<2?0xffb757:0xee644c)}
 for(let i=0;i<9;i++)b.line(x-22+i*5.5,50,x-22+i*5.5,57,ink)
 b.line(x-22,50,x+22,50,ink);b.line(x-22,49,x+22,49,gold)
 if(lit>0){let w=abs(cos((t-6.18)*1.65));let left=Math.cos((t-6.18)*1.65)>=0;
 for(let i=0;i<(left?x:W-x);i++){let depth=i/(left?x:W-x);let dy=h((3+i*.103)*w);b.box(x+i*(left?-1:1),45-dy-h(i*.044),1,2*dy+1,0xffe298,(1-.72*depth)*lit*(.28+.28*w)*ease(1.5-depth-w*.35))}
 b.glow(x,45,47,0xffb541,lit*.92);b.glow(x,45,21,0xfff8aa,lit*.91);glint(b,x+1,45,h(3+4*lit),milk)}
}
function newGame(){return {x:22,y:148,vel:0,speed:0,dir:1,grounded:true,t:0,picked:false,litAt:0,firstPickup:0,moves:0,falls:0}}
function step(g,key){
 g.t+=1/60;let dir=g.litAt?0:(key.right?1:0)-(key.left?1:0)
 if(dir)g.dir=dir;let vx=dir*39
 g.speed+=sat(vx-g.speed,-4,4)
 if(key.jump&&g.grounded&&!g.litAt){g.vel=-133;g.grounded=false}
 let yy=g.y;g.x=sat(g.x+g.speed/60,12,266);g.moves+=abs(g.speed/60);g.y+=g.vel/60;g.vel+=210/60
 let floor=g.x<=91||g.x>=131;g.grounded=false
 if(yy<=148&&g.y>=148&&floor){g.y=148;g.vel=0;g.grounded=true}
 if(g.y>210){let falls=g.falls+1;Object.assign(g,newGame(),{falls})}
 if(!g.picked&&abs(g.x-110)<12&&abs((g.y-17)-98)<17){g.picked=true;g.firstPickup=g.t}
 if(!g.litAt&&g.picked&&g.grounded&&g.x>=212){g.litAt=g.t;g.dir=1}
}

function world(g){
 let b=new Screen(),t=g.t,light=g.litAt?ease((t-g.litAt)/.64):0
 atmosphere(b,t);platform(b,t);tower(b,231,light,t)
 if(!g.picked){let y=97+h(sin(t*3)*2);beacon(b,110,y,false,t);glint(b,100,y-3,h(2.3+sin(t*3)),lemon);glint(b,118,y+5,2,milk)}
 else if(t-g.firstPickup<.7){let v=(t-g.firstPickup)/.7;for(let i=0;i<9;i++){let angle=i*TAU/9;glint(b,110+cos(angle)*v*23,97+sin(angle)*v*25,1+h(2*(1-v)),i%2?lemon:milk)}}
 let run=abs(g.speed)>1,player=actor(run?floor(g.moves/4.1):floor(t*4),!g.grounded,g.picked&&!g.litAt,!run)
 if(g.grounded)b.oval(g.x,148,11,2,ink,.55)
 b.stamp(player,h(g.x)-17-(g.dir<0?5:0),h(g.y)-38,g.dir<0)
 if(g.picked&&!g.litAt)b.glow(g.x+12*g.dir,g.y-7,15,0xffbb43,.52)
 for(let i=0;i<16;i++){let x=i*19-4;rock(b,x,210,38,25+cos(1.68*i)*6,0x142942,0x213954,0x0c1e35)}
 for(let i=0;i<9;i++){let x=16+i*4,y=188-h(8*sin(i*3.6));b.line(x,y,x+6*sin(i+t*.6),y-22+7*sin(i),0x0d2338,2);b.line(x,y,x-6,y-9,0x0d2338,3)}
 for(let i=0;i<5;i++)tree(b,279+i*5,203,15,38+i*7,0x0c1a31,0x12273a)
 return b
}

// Each run has one jump. The two settings differ only in the last allowed input tick.
function trial(grace) {
  return {g:newGame(), grace, frame:0, edge:-1, pressed:null, used:false, result:""};
}
function tick(run,jump){
  if(run.result) return;
  const g=run.g;
  if(!run.used && g.grounded && g.x<=91) run.edge=run.frame;
  if(jump && !run.used) {
    run.pressed=run.frame;
    if(!g.grounded && run.frame-run.edge<=run.grace) g.grounded=true;
    run.used=true;
  } else jump=false;
  step(g,{right:true,jump});
  run.frame++;
  if(g.falls) run.result="fall";
  if(g.litAt && g.t-g.litAt>=1.18) run.result="lit";
  if(!g.picked && g.grounded && g.x>=144) run.result="miss";
}


const choose = document.documentElement?.lang === "fr" ? (en,fr) => fr : (en) => en;
const panel=document.getElementById("play");
if(!panel) return;
const canvas=panel.querySelector("canvas"), ctx=canvas.getContext("2d");
if(!ctx) return;
const pixels=ctx.createImageData(W,H), output= pixels.data;
const go=panel.querySelector("#go"), watch=panel.querySelector("#watch"), msg=panel.querySelector("#jump-status");
const settings=panel.querySelector("fieldset");
const value=()=>Number(settings.querySelector("input:checked").value);
let seq=trial(value()), mode="ready", start=0, last=null, next=null, raf=0;
function paint(g) {
  const src=world(g).data;
  for(let i=0,j=0; i<src.length;i++){
    const c=src[i];
    output[j++]=(c>>16)&255; output[j++]=(c>>8)&255; output[j++]=c&255; output[j++]=255;
  }
  ctx.putImageData(pixels,0,0);
}
function finish(text) {
  cancelAnimationFrame(raf);
  mode="ready";
  settings.disabled=false;
  go.textContent=choose("Run again","Recommencer");
  watch.textContent=last===null?choose("Watch a late jump","Voir un saut tardif"):choose("Replay this jump","Revoir ce saut");
  msg.textContent=text;
  canvas.setAttribute("aria-label",text);
}
function advance(time) {
  const end=Math.min(470,Math.floor((time-start)*60/1000));
  let before=seq.frame;
  while(seq.frame<end && !seq.result) tick(seq,seq.frame===next);
  if(seq.result==="fall") {
    paint(newGame());
    if(seq.pressed===null) finish(choose("Into the water! Jump just before the gap.","Plouf ! Sautez juste avant le bord."));
    else if(seq.pressed<95) finish(choose("A little early. Try jumping closer to the edge.","Un peu tôt. Sautez plus près du bord."));
    else if(seq.pressed<=113) finish(choose("Just past the edge. Try 50 ms of leeway and replay.","Le bord vient de disparaître sous vos pieds. Ajoutez 50 ms et rejouez ce saut."));
    else finish(choose("A little late. Try jumping sooner.","Un peu tard. Essayez de sauter plus tôt."));
    return;
  }
  if(seq.frame!==before) paint(seq.g);
  if(seq.result==="lit"){
    finish(seq.pressed>110?choose("The extra time saved the jump. The lighthouse is lit!","Les 50 ms de plus ont sauvé le saut. Le phare est allumé !"):choose("You caught the lantern and lit the lighthouse!","Vous avez attrapé la lanterne et allumé le phare !"));
  } else if(seq.result==="miss") finish(choose("Across safely, but the lantern is still out there.","Vous avez franchi la brèche, mais la lanterne est restée en l’air."));
  else if(seq.frame>=470) finish(choose("Give it another go.","Encore un essai ?"));
  else if(mode==="manual" && seq.frame>=143 && !seq.used) go.textContent=choose("Reset","Repartir");
}
function loop(time) {
  advance(time);
  if(mode!=="ready") raf=requestAnimationFrame(loop);
}
function begin(replay) {
  seq=trial(value());
  mode=replay?"replay":"manual";
  next=replay?(last??112):null;
  last=next;
  settings.disabled=true;
  go.textContent=replay?choose("Stop","Arrêter"):choose("Jump","Sauter");
  watch.textContent=replay?choose("Restart replay","Revoir du début"):choose("Reset","Repartir");
  const note=replay?(next===112?choose("Jumping two frames past the edge.","Le gardien saute deux images après le bord."):choose("Replaying the same jump.","Voici le même saut.")):choose("Jump as the keeper reaches the edge.","Sautez quand le gardien arrive au bord.");
  msg.textContent=note;
  canvas.setAttribute("aria-label",note);
  paint(seq.g); start=performance.now(); raf=requestAnimationFrame(loop);
}
function reset(){
  finish(choose("Press Run, then press Jump near the edge.","Appuyez sur « Courir », puis sur « Sauter » près du bord.")); paint(newGame());
  go.textContent=choose("Run","Courir");
}
go.addEventListener("click",()=>{
  if(mode==="ready"){begin(false);return;}
  if(mode==="replay"||seq.used||seq.frame>=143){reset();return;}
  advance(performance.now());
  if(mode!=="manual") return;
  next=seq.frame;
  last=next;
  go.textContent=choose("Reset","Repartir");
});
watch.addEventListener("click",()=>{
  if(mode==="manual"){reset();return;}
  cancelAnimationFrame(raf);
  begin(true);
});
settings.addEventListener("change",()=>{
  if(mode!=="ready")return;
  paint(newGame());
  msg.textContent=last===null?choose("Press Run or watch a late jump.","Appuyez sur « Courir » ou regardez un saut tardif."):choose("Replay the same jump with the new rule.","Rejouez le même saut avec la nouvelle règle.");
  canvas.setAttribute("aria-label",choose("The keeper is ready at the start of the pier.","Le gardien est prêt, au début de la jetée."));
});
panel.addEventListener("keydown",e=>{
  if(e.repeat && (e.key==="Enter"||e.key===" "))e.preventDefault();
  if(e.key==="Escape"&&mode!=="ready")reset();
});
document.addEventListener("visibilitychange",()=>{if(document.hidden && mode!=="ready") reset()});
paint(seq.g);
panel.hidden=false;
document.getElementById("jump-link").hidden=false;


})();
