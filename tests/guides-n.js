const OUT='n';
const N=OUT==='n'; await open(N?'#night':''); await g.addStyleTag({content:'body>*:not(#scene){display:none!important}'}); await idle(); await s(1200);
const cams=JSON.parse(fsx.readFileSync('ref/guide/cams.json','utf8'));
for (const id in cams) {
  const url=await ev((o)=>{const a=__app,c=a.cam.clone(),r=a.renderer,pr=r.getPixelRatio(),pl=a.pl; const w=pl.plP.value.map(q=>q.w),A=pl.plA.value; pl.plP.value.forEach(q=>q.w=0); pl.plA.value=0; pl.plW.value.x=0; c.position.fromArray(o.p); c.up.set(0,1,0); c.lookAt(...o.t); c.fov=o.f;c.aspect=1.5;c.near=o.p[1]>60?4:.3;c.updateProjectionMatrix(); c.updateMatrixWorld(); r.setPixelRatio(1); r.setSize(1536,1024,false); r.render(a.scene,c); const u=r.domElement.toDataURL('image/jpeg',.95); pl.plP.value.forEach((q,i)=>q.w=w[i]); pl.plA.value=A; r.setPixelRatio(pr); r.setSize(innerWidth,innerHeight,false); return u;},cams[id]);
  fsx.writeFileSync('ref/guide-'+OUT+'/'+id+'.jpg',Buffer.from(url.split(',')[1],'base64'));
}
console.log('frames ok');
