// Demi-jour. The display clock is measured in fractions of one complete loop.
export const formats = {
  comptoir: { size:[1920,1080], name:'Comptoir', purpose:'Une formule, un prix. Le soleil se lève dans le logo.' },
  vitrine: { size:[1080,1920], name:'Vitrine', purpose:'Une affiche verticale à lire en passant.' },
  carte: { size:[1920,1080], name:'Carte', purpose:'Les prix restent alignés pendant la lecture.' }
};
export const euros = cents => Math.floor(cents/100)+','+String(cents%100).padStart(2,'0')+' €';
export const standard = 750;
export const pastries = [['Croissant',260],['Brioche à l’orange',440]];
export const coffee = [['Expresso',240],['Café crème',360]];
const {PI, sin, cos, max} = Math;
const TAU = PI*2;
const plum = '#511126', honey = '#fca94b', paper = '#fff1d3', orange = '#ea5624', rust = '#aa3518';
const D='DJdisplay', S='DJtext', I='DJitalic';

export function render(g, photo, mode, cents=standard, phase=0){
  const [w,h]=formats[mode].size, p=phase*TAU, shift=(1-cos(p))*.5;
  g.save();
  g.scale(g.canvas.width/w,g.canvas.height/h);
  const box=(x,y,b,d,c)=>{g.fillStyle=c;g.fillRect(x,y,b,d);};
  const path=(ops,c,stroke=0)=>{
    g.beginPath(); ops();
    if(stroke){g.strokeStyle=c;g.lineWidth=stroke;g.stroke();}
    else{g.fillStyle=c;g.fill();}
  };
  const line=(x1,y1,x2,y2,c,n=2)=>path(()=>{g.moveTo(x1,y1);g.lineTo(x2,y2);},c,n);
  const disc=(x,y,r,c)=>path(()=>g.arc(x,y,r,0,TAU),c);
  function label(t,x,y,pt,face=S,c=plum,align='left',maxWidth=w){
    g.save();g.fillStyle=c;g.font=pt+'px '+face;
    g.textAlign=align; g.textBaseline='alphabetic';
    g.fillText(t,x,y,maxWidth);
    g.restore();
  }
  // Each ray is drawn from the circular horizon of the morning sun.
  function sunrise(x,y,r,fill,accent,sky,pass){
    g.save();g.translate(x,y);g.scale(r/100,r/100);
    const day=Math.pow(.5+.5*cos(p),1.4);
    const open=pass ? day : .63;
    const core=24+open*16;
    g.save();g.beginPath();g.rect(-130,-134,260,134);g.clip();
    for(let j=0;j<17;j++){
      const a=PI*(.043+j*.914/16);
      const alive=pass?Math.pow(max(0,cos(p*2-1.6*a)),6):.15;
      const end=66+29*open+12*alive+(j%2===0?4:-9);
      const start=core+9;
      const da=.045+.013*alive;
      path(()=>{g.arc(0,0,end,a-da-PI,a+da-PI);g.arc(0,0,start,a+da-PI,a-da-PI,true);g.closePath();},fill);
    }
    disc(0,6,core,accent);
    for(let i=0;i<3;i++)box(-45,-1-i*8,90,2.5,sky);
    g.restore();box(-101,4,202,4,fill);box(-73,13,146,4,fill);
    g.restore();
  }
  function logo(x,y,size,light=false,move=true){
    const fg=light?paper:plum;
    sunrise(x+size*.91,y-size*.11,size*.85,fg,light?honey:orange,light?plum:paper,move);
    label('Demi-jour',x+size*2.16,y,size,D,fg);
  }
  function glint(x,y,r,c){
    g.save();g.translate(x,y);g.scale(r,r);
    path(()=>{g.moveTo(0,-1);g.bezierCurveTo(.07,-.36,.19,-.11,.76,0);g.bezierCurveTo(.2,.08,.06,.3,0,1);
      g.bezierCurveTo(-.07,.31,-.18,.11,-.76,0);g.bezierCurveTo(-.22,-.08,-.07,-.31,0,-1);},c);
    g.restore();
  }
  // The table, the lettering and the product image stay in place.
  function plate(x,y,side){
    g.drawImage(photo,x,y,side,side);
    if(mode==='carte')return;
    // The counter catches a moving band of morning light.
    g.save();g.translate(x,y);g.scale(side/1080,side/1080);
    g.beginPath();g.rect(0,0,1080,1080);g.clip();
    const dy=140*shift;
    const tint=g.createLinearGradient(0,-220+dy,-420,755+dy);
    for(const [s,c] of [[0,'rgba(33,7,11,.08)'],[.15,'rgba(33,7,11,.22)'],
      [.21,'rgba(33,7,11,.22)'],[.26,'rgba(255,196,102,0)'],[.34,'rgba(255,215,143,.09)'],
      [.47,'rgba(245,162,82,0)'],[.62,'rgba(33,7,11,0)'],[.73,'rgba(33,7,11,.12)'],
      [.85,'rgba(33,7,11,.05)'],[1,'rgba(33,7,11,0)']])tint.addColorStop(s,c);
    box(0,0,1080,1080,tint);
    // Sparse motes in the light above the plate. Each follows a closed path.
    for (let j=0;j<22;j++){
      const a=163*j+1, b=j%2?1:2;
      const alpha=Math.pow(.5+.5*cos(b*p+a),2);
      g.globalAlpha=alpha*.66;
      const xx=65+(j*233%488)+32*sin(p+a);
      const yy=25+(j*113%142)+xx*.19+27*sin(b*p-a);
      disc(xx,yy,1.3+(j%4)*.77,'#ffedbd');
    }
    g.globalAlpha=1;
    for(const [i,j,start] of [[385,331,.17],[567,362,.26],[247,441,.58],[771,153,.76]]){
      const a=max(0,cos(p-start*TAU))**38;
      if(a>.002){g.globalAlpha=.9*a;glint(i,j,4+16*a,paper);}
    }
    g.restore();
  }
  // The orange from the brioche opens into individual segments and closes.
  function orangeSeal(x,y){
    g.save();g.translate(x,y);g.rotate(-.28+.51*shift);
    for(let j=0;j<10;j++){
      const a=j*TAU/10;
      const hop=Math.pow(max(0,cos(p-a)),6)*13.5;
      g.save();g.rotate(a);
      g.translate(5+hop,0);
      path(()=>{g.moveTo(0,0);g.arc(0,0,69,-.295,.295);g.closePath();},orange);
      path(()=>g.arc(0,0,76,-.292,.292),rust,5);
      if(j===2||j===6||j===8) {
        g.save();g.translate(38,0);g.scale(1,.4);disc(0,0,7,paper);g.restore();
      }
      g.restore();
    }
    g.restore();
  }
  const price=euros(cents);
  if(mode==='comptoir'){
    box(0,0,w,h,paper);
    plate(908,0,1080);
    // A fresh orange becomes the seal opposite the price.
    logo(79,131,70);
    line(80,185,824,185,plum);
    label('Le duo',76,400,178,D,plum,'left',735);
    label('du matin',72,574,189,I,plum,'left',756);
    label('Brioche à l’orange',84,734,68,S,plum);
    label('et café crème',84,812,68,S,plum);
    line(80,864,824,864,plum);
    label(price,79,1004,132,S,plum,'left',552);
    orangeSeal(731,964);
    box(898,0,10,h,orange);
    glint(729,308,38+20*cos(2*p),orange);
    glint(792,266,13+8*sin(2*p),rust);
  } else if(mode==='vitrine'){
    box(0,0,w,h,plum);plate(0,398,1080);
    label('Demi-jour',540,308,175,D,paper,'center',940);
    sunrise(540,129,102,honey,honey,plum,true);
    box(0,384,1080,14,honey);box(0,1465,1080,14,honey);
    box(0,1479,1080,441,paper);
    label('Brioche + café crème',540,1610,94,S,plum,'center',944);
    label(price,540,1840,230,S,plum,'center',747);
    for(const side of [-1,1]){
      glint(540+side*415,1767,44+17*cos(2*p),orange);
      glint(540+side*458,1710,15+6*sin(2*p),rust);
    }
  } else {
    box(0,0,w,h,paper);
    box(0,0,797,h,plum);
    logo(88,141,87,true,true);
    plate(0,230,797);
    box(0,217,797,13,honey);box(0,1027,797,53,honey);
    function menu(name,rows,y){
      label(name,871,y,80,I,rust);
      line(866,y+30,1840,y+30,rust,2);
      rows.forEach(([dish,cost],i)=>{
        label(dish,871,y+121+i*101,73,S,plum,'left',679);
        label(euros(cost),1840,y+121+i*101,73,S,plum,'right');
      });
    }
    menu('Du four',pastries,111);
    menu('Dans la tasse',coffee,516);
    box(797,820,1123,260,plum);
    label('Le duo du matin',864,926,73,D,paper,'left',659);
    label('Brioche à l’orange et café crème',870,1009,46,S,paper,'left',680);
    label(price,1841,967,89,S,honey,'right',290);
  }
  g.restore();
}
