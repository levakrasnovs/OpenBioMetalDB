let trxrRequest;
function trxrData() {
  return trxrRequest ??= fetch('trxr.json?v=1d4fb058d63b').then(res => {
    if (!res.ok) throw Error(res.status);
    return res.json();
  }).catch(err => { trxrRequest = null; throw err; });
}
async function addTrxrLink(id, container) {
  if (!container) return;
  const data = await trxrData().catch(() => null);
  if (!container.isConnected || !data) return;
  const view = ['evidence','assays'].find(k => data[k].some(r => r.OBMD_ID === id));
  if (view) container.insertAdjacentHTML('beforeend',
    `<a class="pill on" href="#/atlas/trxr?view=${view}&q=${encodeURIComponent(id)}">TrxR atlas ↗</a>`);
}

async function trxrPage(params) {
  scrollTo(0,0);
  app.innerHTML = '<p class="empty">Loading TrxR atlas…</p>';
  const loader = app.firstChild;
  const data = await trxrData().catch(() => null);
  if (!loader.isConnected) return;
  if (!data) { loader.textContent = 'Could not load TrxR data. Reload to try again.'; return; }
  const { evidence, assays, skipped, pairs } = data;
  const groups = [
    ['biochemical_inhibition_supported','Enzyme inhibition'],
    ['interaction_supported','Interaction'],
    ['cellular_activity_modulation_only','Cellular activity'],
    ['expression_or_phosphorylation_response_only','Expression']
  ];
  const unique = (rows, key) => new Set(rows.map(r => r[key])).size;
  const options = (rows, key) => [...new Set(rows.map(r => r[key]))].sort()
    .map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
  const linked = assays.filter(r => r.OBMD_ID);
  const target = '#/atlas/trxr';
  document.querySelector('nav a[href="#/atlas"]').classList.add('on');
  app.innerHTML = `<div class="page tx">
    <p class="eyebrow"><a href="#/atlas">Mechanistic atlas</a> &nbsp; / &nbsp; Pilot 01</p>
    <h1>Thioredoxin reductase <span class="grad">TrxR</span></h1>
    <p class="sub">Select a count to inspect the experiments. A dash means no record in this view. Counts include unchanged readouts.</p>
    <div class="tx-tabs">
      <button data-view="evidence">Evidence matrix <b>${unique(evidence,'OBMD_ID')}</b> complexes</button>
      <button data-view="assays">Quantitative assays <b>${assays.length}</b> measurements</button>
      <button data-view="pairs">IC₅₀ correlation</button>
    </div>
    <div class="tx-controls">
      <label>Search<input type="search" placeholder="Compound, OBMD ID, DOI…" id="tx-q"></label>
      <label>Metal<select id="tx-metal"><option value="">All metals</option></select></label>
      <label data-for="evidence">Evidence<select id="tx-kind"><option value="">All types</option>
        ${groups.map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
      <label data-for="assays">Target<select id="tx-iso"><option value="">All forms</option>${options(assays,'target')}</select></label>
      <label data-for="assays">Endpoint<select id="tx-end"><option value="">All endpoints</option>${options(assays,'Value_type')}</select></label>
      <label data-for="assays">Organism / source<select id="tx-org"><option value="">All sources</option>${options(assays.filter(r=>r.Organism),'Organism')}<option value="-">Unspecified</option></select></label>
      <label data-for="pairs">Enzyme<select id="tx-enzyme"><option>TrxR1</option><option>TrxR2</option><option value="TrxR">TrxR (unspecified)</option></select></label>
      <label data-for="pairs">Enzyme source<select id="tx-species"><option value="">All sources</option>${options(pairs,'species')}</select></label>
      <label data-for="pairs">Cell line<select id="tx-cell"><option value="">All lines</option>${options(pairs.flatMap(r=>r.cells),'cell')}</select></label>
      <label data-for="pairs">Exposure (h)<select id="tx-hours"><option value="">All times</option>${options(pairs.flatMap(r=>r.cells),'hours')}</select></label>
      <label data-for="pairs">Method<select id="tx-method"><option value="">All methods</option>${options(pairs.flatMap(r=>r.cells),'method')}</select></label>
      <button id="tx-reset">Reset</button>
    </div>
    <div class="tx-info"><span id="tx-count" role="status"></span><details><summary>Data & limitations</summary>
      <p>Evidence comes from Molecular targets. Counts refer to records, including unchanged readouts. A dash means no listed evidence. Enzyme inhibition alone cannot establish binding or explain cell death.</p>
      <p>OpenBioMetalDB - TrxR.csv contributes ${assays.length} measurements from ${unique(assays,'doi')} papers. Excluded rows include GR (${skipped.gr}), GPx (${skipped.gpx}) and missing targets (${skipped.unspecified}). Details show original values and any source corrections. Conditions vary between studies.</p>
      <p>${linked.length} measurements are linked by paper and compound label or via curated structure matches. The two sources may describe the same experiment. Counts are kept separate.</p>
      </details></div>
    <section id="tx-graph" hidden></section>
    <div class="tx-scroll"><table><thead></thead><tbody></tbody></table></div>
    <p id="tx-empty" hidden>No matches in this view. Try clearing filters.</p>
  </div>`;
  const root = $('.tx');
  const get = k => $('#tx-'+k,root);
  const controls = ['q','metal','kind','iso','end','org','enzyme','species','cell','hours','method'];
  let view = ['assays','pairs'].includes(params.get('view')) ? params.get('view') : 'evidence';
  function switchView() {
    const metal = get('metal').value;
    get('metal').innerHTML = '<option value="">All metals</option>'+options(data[view],'metal');
    get('metal').value = metal;
    if (!get('metal').value) get('metal').selectedIndex = 0;
    root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed', b.dataset.view===view));
    root.querySelectorAll('[data-for]').forEach(l=>l.hidden=l.dataset.for!==view);
  }
  switchView();
  for (const k of controls) {
    const field = get(k);
    field.value = params.get(k) || (k==='enzyme'?'TrxR1':'');
    if (field.selectedIndex === -1) field.selectedIndex = 0;
    field.oninput = () => render(true);
  }
  const cross = (r,destination,text) => `<a href="${target}?view=${destination}&q=${encodeURIComponent(r.OBMD_ID)}">${text} →</a>`;
  const compound = r => `<strong>${esc(r.name)}</strong> · ${esc(r.metal)}<br>${r.OBMD_ID ?
    `<a href="#/c/${r.OBMD_ID}">${r.OBMD_ID}</a>` : '<small>Unlinked</small>'}`;
  const paper = r => `<a href="${esc(extUrl(r.doi))}" target="_blank" rel="noopener">${esc(r.doi)} ↗</a>`;
  const field = (name,val) => val ? `<div><b>${esc(name)}</b> ${esc(val)}</div>` : '';
  const obs = r => `<article><b>${r.Record_ID} · ${esc(r.Molecular_entity)}</b> · ${esc(mechanisticAssignment(r.Target_assignment))}
    <p>${esc(r.Observed_effect)}</p>
    ${field('Result',[r.Endpoint,r.Value,r.Error && '± '+r.Error,r.Unit].filter(Boolean).join(' '))}
    ${field('Assay',[r.Assay_type,r.Assay_context,r.Protein_species,r.Cell_line,r.Concentration,r.Exposure_time,r.Formulation].filter(Boolean).join(' · ').replaceAll('_',' '))}
    ${field('Conditions',r.Conditions)}${field('Evidence',r.Evidence)}${field('Notes',r.Notes)}
    ${field('Active species',r.Effect_attributed_to.replaceAll('_',' '))}
    ${field('Limitations',r.Curation_limitations)}
    ${field('Source',r.Source_location)}${paper(r)} · ${esc(r.Curation_status.replaceAll('_',' '))}</article>`;
  function assayValue(r) {
    if (r.Value_type !== 'Inhibition') return esc(r.Value+' '+r.Unit);
    const [percent,dose] = r.Value.split(';');
    return esc(percent+'% · '+(dose ? 'at '+dose+' µM' : 'dose unspecified'));
  }
  const toggle = (label, detail, name) => {
    const i = panels.push(detail)-1;
    return `<button data-panel="${i}" aria-expanded="false" aria-label="${esc(name)}">${esc(label)}</button>`;
  };
  let panels;
  function matrix(rows) {
    const byId = new Map();
    for (const r of rows) {
      if (!byId.has(r.OBMD_ID)) byId.set(r.OBMD_ID, []);
      byId.get(r.OBMD_ID).push(r);
    }
    const breadth = rs => unique(rs,'Target_assignment');
    return [...byId.values()].sort((a,b)=>breadth(b)-breadth(a)||b.length-a.length).map(rs=>{
      const r = rs[0];
      const cells = groups.map(([k,title])=>{
        const matches = rs.filter(x=>x.Target_assignment===k);
        return `<td>${matches.length ? toggle(matches.length,()=>matches.map(obs).join(''),r.name+' · '+title+' · '+matches.length) : '—'}</td>`;
      });
      const linkedId = r.Record_ID==='ME2064' ? 'OBMD007434' : r.OBMD_ID;
      const n = assays.filter(a=>a.OBMD_ID===linkedId).length;
      return `<tr><td>${compound(r)}</td>${cells.join('')}<td>${n ? cross({OBMD_ID:linkedId},'assays',n+' linked') : '—'}</td></tr>`;
    }).join('');
  }
  function measurement(r) {
    const detail = () => `<article><b>OpenBioMetalDB - TrxR.csv · row ${r.line}</b>
      ${field('Original entry',[r.Isoform,r.originalType,r.originalValue,r.originalUnit||r.Unit].join(' · '))}
      ${field('Structure match',r.basis)}${field('Source correction',r.correction)}
      ${field('Comments',r.comments)}${field('ChEMBL ID (as supplied)',r.ChEMBL_target_ID)}
      ${field('Auranofin (as supplied)',r.auranofin)}${field('Cisplatin (as supplied)',r.cisplatin)}
      ${r.OBMD_ID==='OBMD007434' ? cross({OBMD_ID:'OBMD014680'},'evidence','BGC4 · ME2064') : r.OBMD_ID && evidence.some(e=>e.OBMD_ID===r.OBMD_ID) ? cross(r,'evidence','Open evidence matrix') : ''}</article>`;
    return `<tr><td>${compound(r)}</td><td>${esc(r.target)}<br><small>${esc(r.Organism||'Unspecified')}</small></td>
      <td>${esc(r.Value_type)}</td><td><strong>${assayValue(r)}</strong>${r.correction?'<br><small>Source corrected</small>':''}${r.comments ? '<br><small>'+esc(r.comments)+'</small>' : ''}</td>
      <td>${paper(r)}</td><td>${toggle('Details',detail,'Details · row '+r.line)}</td></tr>`;
  }
  function render(update) {
    const values = new URLSearchParams({view});
    for (const k of controls) if (!get(k).parentElement.hidden && get(k).value) values.set(k,get(k).value);
    if (update) history.replaceState(history.state,'',target+'?'+values);
    const query = get('q').value.trim().toLowerCase();
    const isMatrix = view==='evidence';
    const rows = data[view].filter(r=>
      (!query || [r.name,r.doi,r.OBMD_ID,r.Record_ID,r.Cell_line,r.comments,r.ChEMBL_target_ID].some(v=>v?.toLowerCase().includes(query))) &&
      (!values.has('metal') || r.metal===values.get('metal')) &&
      (!values.has('kind') || r.Target_assignment===values.get('kind')) &&
      (!values.has('iso') || r.target===values.get('iso')) &&
      (!values.has('end') || r.Value_type===values.get('end')) &&
      (!values.has('org') || (r.Organism||'-')===values.get('org')));
    const plot = view==='pairs';
    get('graph').hidden=!plot;
    $('.tx-scroll',root).hidden=plot;
    get('empty').hidden=true;
    $('.sub',root).textContent=plot ? 'One point per complex and paper. Select a point to see the cell lines, conditions and original measurements.' :
      isMatrix ? 'Select a count to inspect the experiments. A dash means no record in this view. Counts include unchanged readouts.' :
      'Reported values and limits. Open Details for source rows and corrections.';
    if (plot) {
      const points=txPairs(rows,values);
      get('count').textContent=points.length+' paired records · '+points.reduce((s,p)=>s+p.cells.length,0)+' cellular IC₅₀ measurements';
      txPlot(get('graph'),points);
      return;
    }
    panels = [];
    const quantity = (n, noun) => n+' '+noun+(n===1 ? '' : noun==='complex' ? 'es' : 's');
    get('count').textContent = [quantity(rows.length,isMatrix?'observation':'measurement'),
      quantity(unique(rows,'doi'),'paper'), isMatrix ? quantity(unique(rows,'OBMD_ID'),'complex') :
      rows.filter(r=>!r.OBMD_ID).length+' unlinked'].join(' · ');
    get('empty').hidden = !!rows.length;
    const heads = isMatrix ? ['Complex',...groups.map(g=>g[1]),'Assays'] : ['Complex','Target / source','Endpoint','Reported value','Publication','Source'];
    $('thead',root).innerHTML = '<tr>'+heads.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr>';
    $('tbody',root).innerHTML = isMatrix ? matrix(rows) : rows.map(measurement).join('');
    $('tbody',root).querySelectorAll('td').forEach(cell=>cell.dataset.label=heads[cell.cellIndex]);
    root.classList.toggle('tx-matrix',isMatrix);
  }
  root.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id==='tx-reset') { controls.forEach(k=>get(k).value=k==='enzyme'?'TrxR1':''); render(true); }
    if (b.dataset.view) { view=b.dataset.view; switchView(); render(true); }
    if (b.dataset.panel != null) {
      const wasOpen = b.getAttribute('aria-expanded')==='true';
      $('.tx-detail',root)?.remove();
      $('[data-panel][aria-expanded=true]',root)?.setAttribute('aria-expanded','false');
      if (wasOpen) return;
      b.setAttribute('aria-expanded','true');
      b.closest('tr').insertAdjacentHTML('afterend',`<tr class="tx-detail"><td colspan="6">${panels[b.dataset.panel]()}</td></tr>`);
      $('.tx-scroll',root).scrollLeft=0;
    }
  };
  render(false);
}
