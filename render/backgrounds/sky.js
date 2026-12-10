// Original procedural background for the sky dimension.
globalThis.FERN_RENDER.backgrounds.sky=function(ctx,w,h,offset,time,day){
 const gradient=ctx.createLinearGradient(0,0,0,h);gradient.addColorStop(0,'#6da9c6');gradient.addColorStop(.58,'#b4d9df');gradient.addColorStop(1,'#eff0d5');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
 const mod=(n,m)=>(n%m+m)%m;
 for(let row=0;row<3;row++)for(let i=-1;i<8;i++){
  let x=mod(i*197+row*61-offset*(.18+row*.08),w+220)-110,y=h*(.28+row*.22)+(i%3)*10,scale=1+row*.35;
  ctx.fillStyle=row===2?'#e9f5ed':'#eaf6f2b8';ctx.fillRect(Math.floor(x),Math.floor(y),Math.floor(82*scale),Math.ceil(9*scale));ctx.fillRect(Math.floor(x+12*scale),Math.floor(y-8*scale),Math.floor(55*scale),Math.ceil(12*scale));ctx.fillRect(Math.floor(x+25*scale),Math.floor(y-15*scale),Math.floor(26*scale),Math.ceil(10*scale));
 }
 ctx.fillStyle='rgba(19,36,61,'+Math.max(0,(1-day)*.32)+')';ctx.fillRect(0,0,w,h);
};
