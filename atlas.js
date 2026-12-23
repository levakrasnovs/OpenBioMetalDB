async function atlasPage(params) {
  const hash = location.hash;
  const assignment = localOrcid && ['registry','assignment'].includes(params.get('view'));
  const base = '#/atlas';
  const compare = localOrcid && params.get('view')==='compare';
  const support = localOrcid && params.get('view')==='support';
  const groups = {
    'Chemical stability': ['stability','speciation'],
    ...(!localOrcid || support ? {'Medium effects':['matrix']} : {}),
    'Uptake & localization': ['uptake','localization'],
    'Molecular interactions': ['enzyme','protein_binding','DNA','DNA_damage'],
    'Redox & photochemistry': ['redox','photochemistry'],
    'Cellular processes': ['mitochondria','membrane','cycle','pathway','immune_markers'],
    'Cell death & rescue': ['death','rescue'],
    'Phenotype & tissue': ['phenotype','migration','resistance','tissue']
  };
  scrollTo(0,0);
  app.innerHTML = '<p class="empty">Loading mechanistic atlas…</p>';
  let all,pt=[];
  try {
    const response = await fetch(support?'atlas_support.json?v=2':localOrcid?'atlas_full.json?v=6':'atlas.json?v=2c03c533dccd');
    if (!response.ok) throw Error(response.status);
    all = await response.json();
    if (compare) {
      all=all.filter(r=>r.comparison_id);
      const series=await fetch('atlas_pt.json?v=1');
      if(series.ok)pt=await series.json();
    }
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
    <div class="ma-nav"><a class="${assignment||compare||support?'':'active'}" href="#/atlas">By topic</a>
    ${localOrcid? `<a class="${assignment?'active':''}" href="#/atlas?view=assignment">By evidence type</a>
      <a class="${compare?'active':''}" href="#/atlas?view=compare">Matched comparisons</a>
      <a class="${support?'active':''}" href="#/atlas?view=support">Controls &amp; review</a>`:''}</div>
    ${compare?'<p>Within each group, compounds share the reported assay conditions. Concentrations relative to IC₅₀ may differ in molar units. A single assay can contribute several readouts.</p>':''}
    ${support?'<p>A1 and A2 only. Controls, individual plots, summaries and conflicting observations are kept for inspection and excluded from the main counts.</p>':''}
    <div class="ma-stats">${compare?stat(count(all,'comparison_id'),'matched groups'):''}${stat(all.length,'observations')}${stat(count(all,'obmd_id'),'complexes')}${stat(count(all,'doi'),'papers')}${stat(count(all,'study_metal'),'metal groups')}</div>
    ${compare?'<section class="ma-map"><div class="ma-flex"><h2>Compare compounds</h2><select aria-label="Measurement" id="ma-endpoint"></select></div><div class="ma-scroll" id="ma-compare"></div></section>':''}
    ${compare && pt.length ? `<section class="ma-map" id="ma-pt" style="margin-top:16px">
          <div class="ma-flex"><h2>Pt1–Pt3 across modules</h2><select aria-label="MTT exposure" id="ma-hours"><option value="24">24 h</option><option value="48">48 h</option></select></div>
          <div id="ma-pt-data" class="ma-scroll"></div>
          <p>ctDNA binding in Tris-HCl at pH 7.2 · octanol/water logP · 4T1 MTT, dark or 660 nm, 5 min, 5,000 W/m². Three compounds from one paper. The assays measure different properties.</p>
        </section>` : ''}
    <section class="ma-map" ${compare?'hidden':''}><div class="ma-flex"><h2>${assignment?'Evidence by assignment':'Evidence by topic'}</h2><small>Fewer <i></i> More</small></div>
    <div class="ma-swipe">Scroll right for more metals →</div><div class="ma-scroll"><table><thead><tr><th>Study metal</th>${metals.map(m=>`<th>${esc(m)}</th>`).join('')}</tr></thead><tbody>
    ${categories.map((g,j)=>`<tr><th><button data-g="${j}">${esc(g)}</button></th>${metals.map((m,i)=>{
      const v=all.filter(r=>r.group===g && r.metalColumn===m).length;
      return `<td>${v?`<button data-g="${j}" data-m="${i}" aria-label="${esc(m+' · '+g+' · '+v)}" style="--level:${Math.round(13+75*Math.log1p(v)/Math.log1p(localOrcid?1000:70))}%">${v}</button>`:'·'}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>
    <p>Select a cell to inspect records. Dots indicate no entries. ${localOrcid?'Mixed combines multi-metal groups. ':''}${support?'Includes reference arms.':localOrcid?'A1 and A2 exclude controls, disputed results and secondary readouts. Other papers retain their original scope.':'Counts include controls.'} ${assignment?'Assignments describe the reported evidence.':'Topics are navigation labels, not confirmed mechanisms.'}</p></section>
    <section id="ma-list"><div class="ma-flex"><h2>Evidence details <span id="ma-total"></span></h2><button id="ma-reset">Clear filters</button></div>
    <div class="ma-tools"><input id="ma-q" type="search" aria-label="Search evidence" placeholder="Search compound, model, DOI, readout…">
    <select id="ma-metal" aria-label="Metal"><option value="">All metals</option>${options(metals)}</select>
    <select id="ma-group" aria-label="Evidence category"><option value="">All categories</option>${options(categories)}</select>
    <select id="ma-status" aria-label="Status"><option value="">All statuses</option>${options(unique(all,'status'))}</select>
    ${localOrcid?`<select id="ma-origin" aria-label="Source"><option value="">All sources</option><option>Pilot</option><option>Molecular targets</option><option>Both</option></select>`:''}</div>
    <div id="ma-results"></div><button id="ma-more">Show more</button></section></div>`;
  const el=id=>document.getElementById('ma-'+id);
  if(compare){
    if(pt.length){
      const updatePt=()=>{
        const visible=pt.filter(x=>String(x.hours)===el('hours').value);
        el('pt-data').innerHTML='<table><thead><tr><th>Compound</th><th>DNA Kb (M⁻¹)</th><th>logP</th><th>Dark IC₅₀ (µM)</th><th>Light IC₅₀ (µM)</th></tr></thead><tbody>'+visible.map(x=>{
          const link='#/c/'+encodeURIComponent(x.obmd_id);
          return `<tr><th><a href="${link}">${esc(x.label)}</a></th><td><a href="#/atlas?q=${encodeURIComponent(x.atlas_oid)}">${esc(x.Kb_M_inverse)} ± ${esc(x.Kb_error)}</a></td><td><a href="${link}" title="${esc(x.logp_id)}">${esc(String(x.logP))}</a></td><td>${esc(String(x.dark_uM))}</td><td><a href="${link}" title="${esc(x.ic50_id)}">${esc(String(x.light_uM))}</a></td></tr>`;
        }).join('')+'</tbody></table>';
      };
      el('hours').onchange=updatePt;
      updatePt();
    }
    const select=el('endpoint');
    const endpoints=unique(all,'endpoint').sort();
    select.innerHTML=options(endpoints);
    select.value=endpoints.includes(params.get('endpoint'))?params.get('endpoint'):'Kb';
    const showGroups=()=>{
      const subset=all.filter(x=>x.endpoint===select.value);
      const groups=unique(subset,'comparison_id');
      el('compare').innerHTML='<table><thead><tr><th>Conditions</th><th>Compound</th><th>Result</th><th>Source</th></tr></thead><tbody>'+groups.map(id=>{
        const g=subset.filter(r=>r.comparison_id===id);
        return g.map((r,j)=>{
          const conditions=[r.model,r.method,r.dose_raw,r.exposure_raw||(r.exposure_h!=null?r.exposure_h+' h':''),r.temp_c!=null?r.temp_c+' °C':'',r.light_raw,r.modifier,/sequence [12]/.test(r.sources)?r.notes.split('.')[0]:''].filter(Boolean).join(' · ');
          const value=r.value==null?r.result:String(r.value)+(r.error!=null?' ± '+r.error:'')+(r.unit==='1'?'':' '+r.unit);
          return '<tr>'+(j===0?'<th rowspan="'+g.length+'"><a href="#/atlas?q='+id+'">'+esc(conditions)+'</a></th>':'')+'<td><a href="#/c/'+encodeURIComponent(r.obmd_id)+'">'+esc(r.label)+'</a></td><td>'+esc(value)+'</td><td><a href="#/atlas?q='+encodeURIComponent(r.oid)+'">'+esc(r.sources)+'</a></td></tr>';
        }).join('');
      }).join('')+'</tbody></table>';
    };
    select.onchange=()=>{showGroups();render()};
    showGroups();
  }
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
      <dl>${field('Evidence',join([r.oid,r.batch,r.category,r.topic,r.role,r.kind,r.source_status]))}${field('Review layer',join([r.disposition,r.reason]))}
      ${r.comparison_id?'<div><dt>Comparison</dt><dd><a href="#/atlas?q='+r.comparison_id+'">'+esc(r.comparison_id)+'</a></dd></div>':''}
      ${r.control_oid?'<div><dt>Control</dt><dd><a href="#/atlas?view=support&q='+r.control_oid+'">'+esc(r.control_oid)+'</a></dd></div>':''}
      ${field('Method',join([r.context,r.method,r.form]))}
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
    const p=new URLSearchParams(assignment?'view=assignment':compare?'view=compare':support?'view=support':'');
    if(compare)p.set('endpoint',el('endpoint').value);
    for(const k of controls) if(el(k).value) p.set(k,el(k).value);
    history.replaceState(null,'',base+(p.toString()?'?'+p:''));
    const term=el('q').value.trim().toLowerCase();
    matches=all.filter(r=>(!compare||r.endpoint===el('endpoint').value)&&(!p.has('metal')||r.metalColumn===p.get('metal'))&&(!p.has('group')||r.group===p.get('group'))&&(!p.has('status')||r.status===p.get('status'))&&(!p.has('origin')||p.get('origin')===r.origin||r.origin==='Both')&&(!term||Object.values(r).join(' ').toLowerCase().includes(term)));
    const nc=count(matches,'obmd_id'), np=count(matches,'doi');
    el('total').textContent=n(matches.length)+' · '+nc+(nc===1?' complex':' complexes')+' · '+np+(np===1?' paper':' papers');
    el('results').innerHTML=matches.length?'':'<p>No matching evidence. Try fewer filters.</p>';
    shown=0;more();
    app.querySelectorAll('.ma-map button[data-g]').forEach(b=>b.setAttribute('aria-pressed',String(categories[b.dataset.g]===p.get('group') && (metals[b.dataset.m]||'')===el('metal').value)));
  }
  el('more').onclick=more;
  for(const k of controls) el(k).oninput=render;
  const reset=()=>controls.forEach(k=>el(k).value='');
  el('reset').onclick=()=>{reset();render()};
  app.querySelectorAll('.ma-map button[data-g]').forEach(b=>b.onclick=()=>{
    reset();el('group').value=categories[b.dataset.g];el('metal').value=metals[b.dataset.m]||'';
    render();el('list').scrollIntoView();
  });
  app.querySelectorAll('.ma-map td button').forEach(b=>b.classList.toggle('strong',parseInt(b.style.getPropertyValue('--level'))>=53));
  render();
  if(controls.some(k=>params.has(k))) el('list').scrollIntoView();
}
