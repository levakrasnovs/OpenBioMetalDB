/* One observation per publication and compound within a single TrxR target. */
function txPairs(rows, filters) {
  const match = (key,v) => !filters.get(key) || String(v) === filters.get(key);
  return rows.flatMap(r => {
    if (!match('enzyme',r.target) || !match('species',r.species)) return [];
    const cells = r.cells.filter(c => match('cell',c.cell) && match('hours',c.hours) && match('method',c.method));
    if (!cells.length) return [];
    const ys = cells.map(c=>c.y).sort((a,b)=>a-b);
    const y = (ys[Math.floor((ys.length-1)/2)]+ys[Math.floor(ys.length/2)])/2;
    return [{...r,cells,y}];
  });
}
function txRanks(arr) {
  const sorted = arr.slice().sort((a,b)=>a-b);
  return arr.map(v=>(sorted.indexOf(v)+sorted.lastIndexOf(v))/2);
}
function txCorrelation(x,y) {
  if (x.length < 3) return null;
  const center = a => {
    const m = a.reduce((s,v)=>s+v,0)/a.length;
    return a.map(v=>v-m);
  };
  const dot = (a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const a=center(x), b=center(y), denom=Math.sqrt(dot(a,a)*dot(b,b));
  return denom>1e-14 ? dot(a,b)/denom : null;
}
function txPlot(root,points) {
  const x = points.map(p=>Math.log10(p.x)), y = points.map(p=>Math.log10(p.y));
  const count = new Set(points.map(p=>p.doi)).size;
  const ids = new Set(points.map(p=>p.OBMD_ID)).size;
  const fmt = n => n==null ? '—' : n.toFixed(3);
  const within = a => {
    const means = new Map();
    points.forEach((p,i)=>{
      const m = means.get(p.doi) || [0,0];
      means.set(p.doi,[m[0]+a[i],m[1]+1]);
    });
    return a.map((v,i)=>{const [s,n]=means.get(points[i].doi);return v-s/n;});
  };
  const r = txCorrelation(x,y);
  const rho = txCorrelation(txRanks(x),txRanks(y));
  const wr = points.length-count>=3 ? txCorrelation(within(x),within(y)) : null;
  root.innerHTML = `<div class="tx-stats">
    <div>Complexes <b>${ids}</b></div><div>Papers <b>${count}</b></div>
    <div>Spearman ρ <b>${fmt(rho)}</b></div><div>Pearson r · log₁₀ <b>${fmt(r)}</b></div>
    <div>Within-paper r · log₁₀ <b>${fmt(wr)}</b></div></div>
    <div class="tx-figure"><div class="tx-plot"></div><aside></aside></div>
    <details class="tx-notes"><summary>How to read the plot</summary>
      <p>All matched pairs in this release are gold complexes. Each point represents one compound in one publication. The x-axis shows TrxR IC₅₀. The y-axis shows the median of exact dark cellular IC₅₀ values in µM after filtering, including non-tumor lines. Lower values indicate higher potency. Select a point to check its individual measurements.</p>
      <p>Pairs require the same DOI and OBMD ID. We exclude bounds, missing or nonpositive values, other endpoints and TrxR entries explicitly labeled as light or cellular enzyme. Source annotations can be incomplete. Data from the mechanistic matrix are not added a second time.</p>
      <p>Spearman uses average ranks for ties. Pearson and the dashed fit use log₁₀ concentrations. Within-paper r subtracts each paper’s mean log concentration on each axis before pooling. Single-compound studies carry no within-paper information. A dash indicates too little variation or too few data. Results describe the selected subset and do not establish a cellular mechanism.</p></details>`;
  if (!points.length) {
    $('.tx-figure',root).textContent='No paired IC₅₀ values for these filters. Try Reset.';
    return;
  }
  const compact = innerWidth<640;
  const w=compact?380:750, h=compact?340:410, left=67, right=w-28, top=24, bottom=h-58;
  const svg=el('svg',{viewBox:`0 0 ${w} ${h}`,role:'group','aria-label':'TrxR versus cellular IC50, log scales'},$('.tx-plot',root));
  function axis(a,start,end,horizontal) {
    const lo=Math.floor(Math.min(...a)-.07), hi=Math.ceil(Math.max(...a)+.07);
    const scale=v=>start+(v-lo)*(end-start)/(hi-lo);
    for(let i=lo;i<=hi;i++) {
      const t=scale(i);
      el('line',{x1:horizontal?t:left,x2:horizontal?t:right,y1:horizontal?top:t,y2:horizontal?bottom:t,stroke:'var(--line)'},svg);
      el('text',{x:horizontal?t:left-9,y:horizontal?bottom+20:t+4,'text-anchor':horizontal?'middle':'end'},svg).textContent=String(10**i<1?Number((10**i).toPrecision(1)):10**i);
    }
    return scale;
  }
  const sx=axis(x,left,right,true),sy=axis(y,bottom,top,false);
  el('text',{x:(left+right)/2,y:h-10,'text-anchor':'middle'},svg).textContent='TrxR IC₅₀ (µM)';
  el('text',{transform:`translate(14 ${(top+bottom)/2}) rotate(-90)`,'text-anchor':'middle'},svg).textContent='Cellular IC₅₀ (µM)';
  if(r!==null) {
    const mean=a=>a.reduce((s,v)=>s+v,0)/a.length, mx=mean(x), my=mean(y);
    const slope=mean(x.map((v,i)=>(v-mx)*(y[i]-my)))/mean(x.map(v=>(v-mx)**2));
    const a=Math.min(...x),b=Math.max(...x);
    el('line',{x1:sx(a),x2:sx(b),y1:sy(my+slope*(a-mx)),y2:sy(my+slope*(b-mx)),stroke:'var(--text)','stroke-dasharray':'6 5','stroke-width':1.5},svg);
  }
  const aside=$('aside',root);
  function select(i) {
    const p=points[i];
    svg.querySelectorAll('circle').forEach(c=>c.classList.toggle('picked',i===Number(c.dataset.point)));

    aside.innerHTML=`<small>${i+1} / ${points.length} · ${esc(p.metal)} · ${esc(p.target)}</small>
      <h3>${esc(p.name)}</h3><a href="#/c/${p.OBMD_ID}">${p.OBMD_ID} ↗</a>
      <p>${esc(p.species)}<br>Enzyme <b>${p.x} µM</b><br>Cell median <b>${+p.y.toPrecision(6)} µM</b></p>
      <div class="tx-values">${p.cells.map(c=>`<div title="${esc(c.measurement)}">${esc(c.cell)} · ${c.hours||'?'} h · ${esc(c.method)}<br><b>${esc(c.raw)} µM</b></div>`).join('')}</div>
      <a href="${esc(extUrl(p.doi))}" target="_blank" rel="noopener">${esc(p.doi)} ↗</a>
      <div class="tx-arrows"><button type="button" aria-label="Previous point">←</button><button type="button" aria-label="Next point">→</button></div>`;
    aside.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>select((i+(j?1:-1)+points.length)%points.length));
  }
  points.forEach((p,i)=>{
    const label=`${p.name} · ${p.OBMD_ID} · ${p.x} / ${+p.y.toPrecision(6)} µM`;
    const dot=el('circle',{cx:sx(x[i]),cy:sy(y[i]),r:5,'data-point':i,tabindex:0,role:'button','aria-label':label},svg);
    el('title',{},dot).textContent=label;
    dot.onclick=dot.onfocus=()=>select(i);
    dot.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();select(i);}};
  });
  select(0);
}
