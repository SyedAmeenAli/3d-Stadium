await open(); await ev(()=>document.querySelector('#about').click()); await s(1600); const n=innerN(); await snap('info1-'+n);
await ev(()=>{const p=document.querySelector('.pics'); p.scrollIntoView();}); await s(1500); await snap('info2-'+n);
console.log(n, JSON.stringify(await ev(()=>({broken:[...document.querySelectorAll('#sheet img')].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src), overflow:document.querySelector('#sheet').scrollWidth-innerWidth}))));
function innerN(){return g.viewport().width}
