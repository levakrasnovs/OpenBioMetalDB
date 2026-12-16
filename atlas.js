async function atlasPage(params) {
  const hash = location.hash;
  const assignment = localOrcid && ['registry','assignment'].includes(params.get('view'));
  const base = '#/atlas';
  const groups = {
    'Chemical stability': ['stability','speciation','matrix'],
    'Uptake & localization': ['uptake','localization'],
    'Molecular interactions': ['enzyme','protein_binding','DNA','DNA_damage'],
    'Redox & photochemistry': ['redox','photochemistry'],
    'Cellular processes': ['mitochondria','membrane','cycle','pathway','immune_markers'],
    'Cell death & rescue': ['death','rescue'],
    'Phenotype & tissue': ['phenotype','migration','resistance','tissue']
  };
  document.querySelector('nav a[href="#/atlas"]').classList.add('on');
  scrollTo(0,0);
  app.innerHTML = '<p class="empty">Loading mechanistic atlas…</p>';
  let all;
  try {
    const response = await fetch(localOrcid?'atlas_full.json?v=4':'atlas.json?v=61fe94f7f86e');
    if (!response.ok) throw Error(response.status);
    all = await response.json();
    for (const r of all) {
      r.study_metal=r.metal_group||r.study_metal;
      r.category=Object.keys(groups).find(k=>groups[k].includes(r.topic));
      r.evidence=r.assignment?mechanisticAssignment(r.assignment):'No assignment in pilot';
      r.group=assignment?r.evidence:r.category;
      r.metalColumn=r.study_metal.includes('-')?'Mixed':r.study_metal;
    }
  } catch {
    if (hash === location.hash) app.innerHTML = '<p class="empty">Atlas data unavailable. <a href="#/atlas">Open atlas</a></p>';
    return;
  }
  if (hash !== location.hash) return;
  const unique = (rows,k) => [...new Set(rows.map(r=>r[k]).filter(Boolean))];
  const count = (rows,k) => unique(rows,k).length;
  const freq = (rows,k) => {
    const m = new Map();
    for (const r of rows) m.set(r[k],(m.get(r[k])||0)+1);
    return [...m.keys()].sort((a,b)=>m.get(b)-m.get(a));
  };
  const metals = freq(all,'metalColumn').filter(m=>m!=='Mixed');
  if(all.some(r=>r.metalColumn==='Mixed')) metals.push('Mixed');
  const categories = assignment ? freq(all,'group') : Object.keys(groups);
  const options = arr => arr.map(v=>`<option value="${esc(v)}">${esc(v.replaceAll('_',' '))}</option>`).join('');
  const n = x => x.toLocaleString('en-US');
  const stat = (v,l) => `<span><b>${n(v)}</b> ${l}</span>`;
  app.innerHTML = `<div class="page ma">
    <div class="ma-head"><div><p class="eyebrow">OpenBioMetalDB &nbsp; / &nbsp; Evidence explorer</p>
    <h1>Mechanistic <span class="grad">Atlas</span></h1></div>
    <a class="ma-target" href="#/atlas/trxr">Thioredoxin reductase <b>TrxR ↗</b></a></div>
    <div class="ma-nav"><a class="${assignment?'':'active'}" href="#/atlas">By topic</a>
    ${localOrcid? `<a class="${assignment?'active':''}" href="#/atlas?view=assignment">By evidence type</a>`:''}</div>
    <div class="ma-stats">${stat(all.length,'observations')}${stat(count(all,'obmd_id'),'complexes')}${stat(count(all,'doi'),'papers')}${stat(count(all,'study_metal'),'metal groups')}</div>
    <section class="ma-map"><div class="ma-flex"><h2>${assignment?'Evidence by assignment':'Evidence by topic'}</h2><small>Fewer <i></i> More</small></div>
    <div class="ma-swipe">Scroll right for more metals →</div><div class="ma-scroll"><table><thead><tr><th>Study metal</th>${metals.map(m=>`<th>${esc(m)}</th>`).join('')}</tr></thead><tbody>
    ${categories.map((g,j)=>`<tr><th><button data-g="${j}">${esc(g)}</button></th>${metals.map((m,i)=>{
      const v=all.filter(r=>r.group===g && r.metalColumn===m).length;
      return `<td>${v?`<button data-g="${j}" data-m="${i}" aria-label="${esc(m+' · '+g+' · '+v)}" style="--level:${Math.round(13+75*Math.log1p(v)/Math.log1p(localOrcid?1000:70))}%">${v}</button>`:'·'}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>
    <p>Select a cell to inspect records. Dots indicate no entries. ${localOrcid?'Mixed combines multi-metal groups. ':''}Counts include controls. ${assignment?'Assignments describe the reported evidence.':'Topics are navigation labels, not confirmed mechanisms.'}</p></section>
    <section id="ma-list"><div class="ma-flex"><h2>Evidence details <span id="ma-total"></span></h2><button id="ma-reset">Clear filters</button></div>
    <div class="ma-tools"><input id="ma-q" type="search" aria-label="Search evidence" placeholder="Search compound, model, DOI, readout…">
    <select id="ma-metal" aria-label="Metal"><option value="">All metals</option>${options(metals)}</select>
    <select id="ma-group" aria-label="Evidence category"><option value="">All categories</option>${options(categories)}</select>
    <select id="ma-status" aria-label="Status"><option value="">All statuses</option>${options(unique(all,'status'))}</select>
    ${localOrcid?`<select id="ma-origin" aria-label="Source"><option value="">All sources</option><option>Pilot</option><option>Molecular targets</option><option>Both</option></select>`:''}</div>
    <div id="ma-results"></div><button id="ma-more">Show more</button></section></div>`;
  const el=id=>document.getElementById('ma-'+id);
  const controls=['q','metal','group','status','origin'].filter(k=>el(k));
  for (const k of controls) el(k).value=params.get(k)||'';
  const fmt=(v,u)=>v==null?'':v+' '+u;
  const join=a=>a.filter(Boolean).join(' · ');
  function row(r){
    const value=r.value==null?(r.assignment?r.result:r.result.replaceAll('_',' ')):
      join([(r.qualifier==='='?'':r.qualifier)+(r.raw_value||r.value_raw||r.value)+(r.error!=null?' ± '+r.error:'')+(r.unit==='1'?'':' '+r.unit),
      r.reported_effect && !['reported','approximate'].includes(r.reported_effect)?r.reported_effect:'']);
    const conditions=join([r.dose_raw,r.exposure_raw||r.exposure_text||fmt(r.exposure_h,'h'),r.light_raw||(r.light==='on'?join([fmt(r.nm,'nm'),fmt(r.mW_cm2,'mW/cm²'),fmt(r.seconds,'s')]):r.light),r.oxygen,r.modifier]);
    const field=(k,v)=>v?`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`:'';
    return `<details><summary><span><b>${esc(r.study_metal)} · ${esc(r.label)}</b><small>${esc(r.obmd_id||r.role)}</small></span>
      <span>${esc(r.endpoint.replaceAll('_',' '))}<small>${esc(join([r.model,conditions]))}</small></span>
      <span class="ma-val">${esc(value)}</span><span class="ma-badge ${r.status}">${esc(r.origin==='Both'?r.linked.split('/')[0]:r.assignment?r.oid:r.status)}</span></summary>
      <dl>${field('Evidence',join([r.oid,r.batch,r.category,r.topic,r.role,r.kind,r.source_status]))}${field('Method',join([r.context,r.method,r.form]))}
      ${field('Assignment',r.assignment?r.evidence:'')}${field('Gene',r.gene)}${field('Reported',r.value!=null||r.origin==='Both'?r.reported:'')}
      ${field('Treatment',conditions)}${field('Protocol',r.conditions)}${field('Conditions',join([fmt(r.temp_c,'°C'),r.ph!=null?'pH '+r.ph:'',r.recovery_raw?'Recovery '+r.recovery_raw:r.recovery_h!=null?'Recovery '+r.recovery_h+' h':'',r.readout_s?'Readout '+r.readout_s+' s':'']))}
      ${field('Comparator',r.comparator_raw||join([r.ref_label,r.ref_dose]))}${field('Statistics',join([r.error_type,r.n?'n = '+r.n:'',r.p_reported?'p '+r.p_reported:'']))}
      ${field('Independent review',r.review_verdict ? join([({match:'Source matched',descriptive:'Descriptive only',exclude:'Excluded from comparisons',amend:'Amended after review'})[r.review_verdict],r.review_comment]) : '')}
      ${field('Notes',join([r.notes,r.source_note]))}${field('Source',join([r.sources,r.linked]))}</dl>
      <div class="ma-links">${r.obmd_id?`<a href="#/c/${encodeURIComponent(r.obmd_id)}">Compound ↗</a>`:''}
      <a href="#/paper/${encodeURIComponent(r.doi)}">Paper data ↗</a>
      <a href="#/atlas?q=${encodeURIComponent(r.doi)}">All evidence for DOI ↗</a><a href="https://doi.org/${esc(r.doi)}" target="_blank" rel="noopener">${esc(r.doi)} ↗</a></div></details>`;
  }
  let matches,shown;
  function more(){
    el('results').insertAdjacentHTML('beforeend',matches.slice(shown,shown+30).map(row).join(''));
    shown+=30;
    el('more').hidden=shown>=matches.length;
  }
  function render(){
    const p=new URLSearchParams(assignment?'view=assignment':'');
    for(const k of controls) if(el(k).value) p.set(k,el(k).value);
    history.replaceState(null,'',base+(p.toString()?'?'+p:''));
    const term=el('q').value.trim().toLowerCase();
    matches=all.filter(r=>(!p.has('metal')||r.metalColumn===p.get('metal'))&&(!p.has('group')||r.group===p.get('group'))&&(!p.has('status')||r.status===p.get('status'))&&(!p.has('origin')||p.get('origin')===r.origin||r.origin==='Both')&&(!term||Object.values(r).join(' ').toLowerCase().includes(term)));
    const nc=count(matches,'obmd_id'), np=count(matches,'doi');
    el('total').textContent=n(matches.length)+' · '+nc+(nc===1?' complex':' complexes')+' · '+np+(np===1?' paper':' papers');
    el('results').innerHTML=matches.length?'':'<p>No matching evidence. Try fewer filters.</p>';
    shown=0;more();
    app.querySelectorAll('.ma-map button').forEach(b=>b.setAttribute('aria-pressed',String(categories[b.dataset.g]===p.get('group') && (metals[b.dataset.m]||'')===el('metal').value)));
  }
  el('more').onclick=more;
  for(const k of controls) el(k).oninput=render;
  const reset=()=>controls.forEach(k=>el(k).value='');
  el('reset').onclick=()=>{reset();render()};
  app.querySelectorAll('.ma-map button').forEach(b=>b.onclick=()=>{
    reset();el('group').value=categories[b.dataset.g];el('metal').value=metals[b.dataset.m]||'';
    render();el('list').scrollIntoView();
  });
  app.querySelectorAll('.ma-map td button').forEach(b=>b.classList.toggle('strong',parseInt(b.style.getPropertyValue('--level'))>=53));
  render();
  if(controls.some(k=>params.has(k))) el('list').scrollIntoView();
}
