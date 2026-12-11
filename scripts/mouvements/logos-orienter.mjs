// Remet les logos de la tenue dans l'axe du membre ou du torse (2026-12-10).
// Découpe le logo d'origine (alpha par démélange avec le tissu reconstitué), refait le tissu dessous,
// puis recolle ce même logo pivoté : son épaisseur, sa couleur et son relief sont gardés.
// usage : node scripts/mouvements/logos-orienter.mjs entree.webp sortie.webp '[{"x":625,"y":838,"dir":180}]'
//   x, y : centre approximatif du logo d'origine ; r : rayon de recherche (48)
//   dir  : direction voulue de la pointe du V, en degrés à l'écran (0 droite, 90 bas, 180 gauche, -90 haut).
//          Jogging : vers le genou. T-shirt : vers les hanches.
//   a0   : pointe d'origine en degrés depuis « vers le bas » ; sans elle, mesurée du centre des ailes vers le point
//   tpl  : repose le logo de référence (references/logo-gabarit.png) au lieu du logo d'origine, s'il est abîmé
//          env : envergure voulue, ep : épaississement (1), k0 : échelle
//   seuil: seuil de violet (40), sq : écrasement de la largeur, k : échelle, dx/dy : déplacement
// Règles : ne jamais écraser une génération d'origine ; ne pas toucher un logo déjà tourné ou courbé
// avec le tissu (t-shirt qui pend sous les pompes) ; même sens sur toutes les poses d'un mouvement.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const GABARIT = fileURLToPath(new URL('../../mouvements-src/references/logo-gabarit.png', import.meta.url));
const sharp = createRequire(import.meta.url)('sharp');
const [,,inF,outF,jobsJ] = process.argv;
const jobs = JSON.parse(jobsJ);
const {data:src,info} = await sharp(inF).removeAlpha().raw().toBuffer({resolveWithObject:true});
const W=info.width,H=info.height;
const img = Buffer.from(src);
const px=(x,y)=>(y*W+x)*3;
const viol=(i,b=img)=>(b[i+2]-b[i+1])-0.3*Math.abs(b[i]-b[i+1]);
for (const j of jobs){
  const R=j.r||48, S=j.seuil??40;
  const x0=Math.max(0,j.x-R-20),x1=Math.min(W-1,j.x+R+20),y0=Math.max(0,j.y-R-20),y1=Math.min(H-1,j.y+R+20);
  const bw=x1-x0+1;
  const lab=new Int8Array(bw*(y1-y0+1));
  const garde=[];
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const k=(y-y0)*bw+(x-x0); if(lab[k]||viol(px(x,y),src)<S) continue;
    const st=[[x,y]]; lab[k]=1; const pts=[]; let sort=false, vmax=0;
    while(st.length){const [cx,cy]=st.pop(); pts.push([cx,cy]); vmax=Math.max(vmax,viol(px(cx,cy),src)); if(Math.hypot(cx-j.x,cy-j.y)>R) sort=true;
      for(const [ddx,ddy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+ddx,ny=cy+ddy; if(nx<x0||nx>x1||ny<y0||ny>y1)continue;
        const kk=(ny-y0)*bw+(nx-x0); if(lab[kk]||viol(px(nx,ny),src)<S)continue; lab[kk]=1; st.push([nx,ny]);}}
    // une tache de tissu à peine violette n'est pas du logo : il faut un vrai violet quelque part (vmin, 70)
    if(!sort && pts.length>=3 && vmax>=(j.vmin??70)) garde.push(...pts);
  }
  if(!garde.length){console.log('rien près de',j.x,j.y);continue;}
  // mesure de la pointe d'origine : du centre des ailes vers le point
  {const set=new Set(garde.filter(([x,y])=>viol(px(x,y),src)>(j.seuilPoint??85)).map(([x,y])=>y*W+x)),vu=new Set(),cc=[];
   for(const p of set){if(vu.has(p))continue;const st=[p],pts=[];vu.add(p);while(st.length){const q=st.pop();pts.push(q);for(const n of [q+1,q-1,q+W,q-W])if(set.has(n)&&!vu.has(n)){vu.add(n);st.push(n)}}cc.push(pts)}
   cc.sort((a,b)=>a.length-b.length);
   if(j.a0===undefined && cc.length>=2 && cc[0].length<cc[cc.length-1].length*0.35){
     const m=(pts)=>[pts.reduce((s,q)=>s+q%W,0)/pts.length,pts.reduce((s,q)=>s+(q/W|0),0)/pts.length];
     const dot=m(cc[0]),rest=m(cc.slice(1).flat());
     j.a0=Math.atan2(-(dot[0]-rest[0]),dot[1]-rest[1])*180/Math.PI;
     j.mesure=true;
   } else if(j.a0===undefined){j.a0=0;console.log('  point non trouvé, on suppose le logo droit');}}
  if(j.dir!==undefined) j.a=j.dir-90;
  let mx=1e9,Mx=-1,my=1e9,My=-1;for(const [x,y] of garde){mx=Math.min(mx,x);Mx=Math.max(Mx,x);my=Math.min(my,y);My=Math.max(My,y)}
  const cols=garde.map(([x,y])=>{const i=px(x,y);return [src[i],src[i+1],src[i+2],viol(i,src)]}).sort((a,b)=>b[3]-a[3]).slice(0,Math.max(5,garde.length/4|0));
  const lc=[0,1,2].map(c=>cols.reduce((s,v)=>s+v[c],0)/cols.length);
  // masque dilaté (halo d'anticrénelage compris)
  const mask=new Uint8Array(W*H);
  for(const [x,y] of garde)for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const nx=x+dx,ny=y+dy;if(dx*dx+dy*dy<=10)mask[ny*W+nx]=1;}
  // halo : pixels légèrement violets proches du logo (anticrénelage pâle), sinon il reste une trace
  const gset=new Set(garde.map(([x,y])=>y*W+x));
  if(j.halo!==false){const hs=j.halo||18;for(const [x,y] of garde)for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){const nx=x+dx,ny=y+dy;if(nx<1||ny<1||nx>=W-1||ny>=H-1||dx*dx+dy*dy>36)continue;if(mask[ny*W+nx]||viol(px(nx,ny),src)<=hs||viol(px(nx,ny),src)>=S)continue;let pres=false;for(let ey=-3;ey<=3&&!pres;ey++)for(let ex=-3;ex<=3;ex++){const q=(ny+ey)*W+nx+ex;if(!gset.has(q)&&viol(px(nx+ex,ny+ey),src)>=S){pres=true;break}}if(!pres)mask[ny*W+nx]=1;}}
  // ombre du relief : le logo généré projette une petite ombre grise, on l'efface aussi
  if(j.ombre!==false){
    const lum=(q)=>(src[q]+src[q+1]+src[q+2])/3; let sl=0,nl=0;
    for(const [x,y] of garde)for(const [dx,dy] of [[9,0],[-9,0],[0,9],[0,-9],[7,7],[-7,7],[7,-7],[-7,-7]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H||mask[ny*W+nx])continue;const q=px(nx,ny);if(viol(q,src)>15)continue;sl+=lum(q);nl++}
    const Lr=nl?sl/nl:255, so=j.ombre||7;
    for(const [x,y] of garde)for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){const nx=x+dx,ny=y+dy;if(nx<1||ny<1||nx>=W-1||ny>=H-1||dx*dx+dy*dy>25||mask[ny*W+nx])continue;const q=px(nx,ny);if(viol(q,src)<=15&&lum(q)<Lr-so)mask[ny*W+nx]=1;}
  }
  // noyau : seul ce qui touche le logo lui-même est recollé (le halo et l'ombre sont effacés, jamais recollés)
  const coeur=new Uint8Array(W*H);for(const [x,y] of garde)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){if(dx*dx+dy*dy<=5)coeur[(y+dy)*W+x+dx]=1;}
  // la zone retouchée dépasse le masque le plus large (halo de 6 px), sinon son bord garde une trace
  const M=j.tpl?Math.ceil(Math.max(Mx-mx,My-my)*0.4)+8:10;const bx0=Math.max(1,mx-M),bx1=Math.min(W-2,Mx+M),by0=Math.max(1,my-M),by1=Math.min(H-2,My+M);
  // tissu reconstitué par diffusion
  const fab=new Float32Array(W*H*3);
  let bord=[0,0,0],nb=0;
  for(let y=by0;y<=by1;y++)for(let x=bx0;x<=bx1;x++){const i=px(x,y);for(let c=0;c<3;c++)fab[i+c]=src[i+c];if(!mask[y*W+x]){bord[0]+=src[i];bord[1]+=src[i+1];bord[2]+=src[i+2];nb++}}
  bord=bord.map(v=>v/nb);
  for(let y=by0;y<=by1;y++)for(let x=bx0;x<=bx1;x++)if(mask[y*W+x]){const i=px(x,y);for(let c=0;c<3;c++)fab[i+c]=bord[c];}
  for(let it=0;it<700;it++)for(let y=by0+1;y<by1;y++)for(let x=bx0+1;x<bx1;x++)if(mask[y*W+x]){const i=px(x,y);
    for(let c=0;c<3;c++)fab[i+c]=(fab[px(x+1,y)+c]+fab[px(x-1,y)+c]+fab[px(x,y+1)+c]+fab[px(x,y-1)+c])/4;}
  // calque du logo : alpha par projection sur l'axe tissu -> violet, couleur démélangée
  const LW=bx1-bx0+1, LH=by1-by0+1, lay=new Float32Array(LW*LH*4);
  for(let y=by0;y<=by1;y++)for(let x=bx0;x<=bx1;x++){const i=px(x,y),q=((y-by0)*LW+(x-bx0))*4;
    if(!mask[y*W+x]||!coeur[y*W+x]){lay[q+3]=0;continue}
    const f=[fab[i],fab[i+1],fab[i+2]], d=[lc[0]-f[0],lc[1]-f[1],lc[2]-f[2]], dd=d[0]**2+d[1]**2+d[2]**2;
    let a=((src[i]-f[0])*d[0]+(src[i+1]-f[1])*d[1]+(src[i+2]-f[2])*d[2])/dd; a=Math.max(0,Math.min(1,a*1.1));
    if(a<0.12)a=0; lay[q+3]=a; for(let c=0;c<3;c++) lay[q+c]= a>0.35 ? Math.max(0,Math.min(255,(src[i+c]-(1-a)*f[c])/a)) : lc[c];}
  if(j.tpl){
    const G0=await sharp(GABARIT).metadata();
    const ax0=(j.a0||0)*Math.PI/180,uu=[Math.cos(ax0),Math.sin(ax0)],vv=[-uu[1],uu[0]];
    let umin=1e9,umax=-1e9;for(const [x,y] of garde){const u=x*uu[0]+y*uu[1];umin=Math.min(umin,u);umax=Math.max(umax,u)}
    const env=(j.env||(umax-umin+1)), gw=Math.max(8,Math.round(env*(j.k0||1))), gh=Math.round(gw*G0.height/G0.width);
    const SS=4, GH4=await sharp(GABARIT).resize(gw*SS,gh*SS,{kernel:'lanczos3'}).raw().toBuffer();
    const ep=(j.ep??1)*SS, A4=Buffer.alloc(gw*SS*gh*SS*4);
    for(let y=0;y<gh*SS;y++)for(let x=0;x<gw*SS;x++){let m=0;for(let dy=-ep;dy<=ep;dy++)for(let dx=-ep;dx<=ep;dx++){if(dx*dx+dy*dy>ep*ep)continue;const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=gw*SS||yy>=gh*SS)continue;const v=GH4[(yy*gw*SS+xx)*4+3];if(v>m)m=v}
      const q=(y*gw*SS+x)*4;A4[q]=GH4[q];A4[q+1]=GH4[q+1];A4[q+2]=GH4[q+2];A4[q+3]=m;}
    const G=await sharp(A4,{raw:{width:gw*SS,height:gh*SS,channels:4}}).resize(gw,gh,{kernel:'lanczos3'}).raw().toBuffer();
    const A=new Float32Array(gw*gh);for(let p=0;p<gw*gh;p++)A[p]=G[p*4+3]/255;
    for(let q=0;q<LW*LH;q++)lay[q*4+3]=0;
    const ccx=(mx+Mx)/2-bx0, ccy=(my+My)/2-by0;
    for(let y=0;y<LH;y++)for(let x=0;x<LW;x++){const dx=x-ccx,dy=y-ccy;const u=dx*uu[0]+dy*uu[1]+gw/2-0.5,v=dx*vv[0]+dy*vv[1]+gh/2-0.5;
      if(u<0||v<0||u>gw-1.001||v>gh-1.001)continue;const ix=Math.floor(u),iy=Math.floor(v),fx=u-ix,fy=v-iy;const al=A[iy*gw+ix]*(1-fx)*(1-fy)+A[iy*gw+ix+1]*fx*(1-fy)+A[(iy+1)*gw+ix]*(1-fx)*fy+A[(iy+1)*gw+ix+1]*fx*fy;if(al<0.01)continue;
      const q=(y*LW+x)*4;const g=G[(iy*gw+ix)*4]; const rel=G[(iy*gw+ix)*4+3]>40? g/128 : 1;
      lay[q+3]=al;for(let c=0;c<3;c++)lay[q+c]=Math.min(255,lc[c]*Math.max(0.75,Math.min(1.3,rel)));}
  }
  // efface : le tissu reconstitué remplace le masque (avec un grain léger)
  for(let y=by0;y<=by1;y++)for(let x=bx0;x<=bx1;x++)if(mask[y*W+x]){const i=px(x,y);const n=((Math.sin(x*12.9898+y*78.233)*43758.5453)%1)*1.5;
    for(let c=0;c<3;c++)img[i+c]=Math.max(0,Math.min(255,Math.round(fab[i+c]+n)));}
  // recolle le calque pivoté : on fait tourner la pointe de a0 vers a
  const rot=((j.a||0)-(j.a0||0))*Math.PI/180, sq=j.sq||1, k=j.k||1;
  const ax=(j.a0||0)*Math.PI/180; // axe de la largeur du V dans l'image d'origine
  const cx0=(mx+Mx)/2, cy0=(my+My)/2, cx=cx0+(j.dx||0), cy=cy0+(j.dy||0);
  const c=Math.cos(rot), s=Math.sin(rot);
  // vecteurs du logo d'origine : largeur (u0) et pointe (v0) ; écrasement appliqué sur la largeur après rotation
  const u0=[Math.cos(ax),Math.sin(ax)], v0=[-Math.sin(ax),Math.cos(ax)];
  const ext=Math.ceil(Math.hypot(LW,LH)*k/2)+2;
  for(let y=Math.floor(cy-ext);y<=cy+ext;y++)for(let x=Math.floor(cx-ext);x<=cx+ext;x++){
    if(x<0||y<0||x>=W||y>=H)continue;
    // écran -> repère du logo de destination (largeur u, pointe v)
    let dx=x-cx, dy=y-cy;
    const ua=Math.cos(ax+rot), ub=Math.sin(ax+rot); // axe largeur à destination
    let u=dx*ua+dy*ub, v=-dx*ub+dy*ua;
    u/=(sq*k); v/=k;
    // -> repère source
    const sx=cx0+u*u0[0]+v*v0[0]-bx0, sy=cy0+u*u0[1]+v*v0[1]-by0;
    if(sx<0||sy<0||sx>LW-1.001||sy>LH-1.001)continue;
    const ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy;
    const g=(xx,yy,ch)=>lay[((yy)*LW+xx)*4+ch];
    const w00=(1-fx)*(1-fy),w10=fx*(1-fy),w01=(1-fx)*fy,w11=fx*fy;
    const a00=g(ix,iy,3),a10=g(ix+1,iy,3),a01=g(ix,iy+1,3),a11=g(ix+1,iy+1,3);
    const al=a00*w00+a10*w10+a01*w01+a11*w11; if(al<0.01)continue;
    const i=px(x,y);
    for(let ch=0;ch<3;ch++){const col=(g(ix,iy,ch)*a00*w00+g(ix+1,iy,ch)*a10*w10+g(ix,iy+1,ch)*a01*w01+g(ix+1,iy+1,ch)*a11*w11)/al;
      img[i+ch]=Math.round(img[i+ch]*(1-al)+col*al);}
  }
  console.log(`logo ${j.x},${j.y} : ${Mx-mx+1}x${My-my+1}, pointe d'origine ${Math.round(j.a0+90)}° écran (${j.mesure?'mesurée':'supposée'}), voulue ${Math.round(j.a+90)}°`);
}
await sharp(img,{raw:{width:W,height:H,channels:3}})[outF.endsWith('.webp')?'webp':'png'](outF.endsWith('.webp')?{quality:92,effort:6}:{}).toFile(outF);
