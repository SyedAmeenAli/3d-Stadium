// how long loading, the extra photos and each move take
for (const h of ['', '#night']) { const t=Date.now(); await open(h); const a=Date.now()-t; await g.waitForFunction(()=>__app.pl.plT.value.have.every(Boolean),{timeout:30000,polling:50}); console.log(h||'day','ready',a,'ms, all photos',Date.now()-t,'ms');
 await ev(()=>{window.__long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__long.push(Math.round(e.duration)))).observe({type:'longtask'})});
 for (const id of ['E2','W6']) { const m=[]; for (const f of [(id)=>__app.openBlock(__app.seats.blocks.findIndex(k=>k.b.id===id)),()=>{__app.openSeat(5*28+14)},()=>__app.sit()]) { const q=Date.now(); await ev(f,id); await idle(); m.push(Date.now()-q-600); } console.log(' ',id,'block/seat/sit ms',m.join(' ')); }
 console.log('  main-thread stalls ms',(await ev(()=>__long)).join(' ')||'none'); }
