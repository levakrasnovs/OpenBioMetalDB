/* Local catalogue of measured entities. Counts always use distinct registry IDs. */
const biomolecules = (() => {
  const norm = s => String(s || '').toLowerCase().replace(/α/g,'alpha').replace(/β/g,'beta').replace(/γ/g,'gamma').replace(/[\s‐‑–-]/g,'');
  const name = r => r.Molecular_entity.trim().toLowerCase();
  const gene = r => /^[a-z0-9.-]+$/i.test(r.Gene_symbol || '') ? r.Gene_symbol.toUpperCase() : '';
  const count = rows => new Set(rows.map(r => r.OBMD_ID)).size;
  const binding = r => r.Target_assignment === 'interaction_supported';
  // Non-positive records explicitly testing displacement, MST or cellular engagement.
  // The generic binding_biophysical tag also covers morphology and spectroscopy.
  const tests = new Set(['ME0696','ME1403','ME1716','ME1717','ME1718','ME1719','ME1720','ME2184','ME2194']);
  const filters = {
    all: ['All observations', () => true],
    tested: ['Binding / engagement tested', r => binding(r) || tests.has(r.Record_ID)],
    bound: ['Interaction supported', binding],
    enzyme: ['Enzyme inhibition tested', r => ['biochemical_inhibition_supported','no_inhibition_observed_under_tested_conditions'].includes(r.Target_assignment) || (r.Assay_type || '').split(/;\s*/).includes('purified_enzyme_activity')],
    response: ['Expression / phosphorylation', r => r.Target_assignment === 'expression_or_phosphorylation_response_only']
  };
  const display = r => r.Display_name || r.Molecular_entity;
  const full = r => r.UniProt_name || r.Entity_description || '';
  const tooltip = r => full(r) && [full(r), r.UniProt_ID && ('UniProt · '+r.UniProt_ID),
    r.Protein_species, r.Molecular_entity !== display(r) && r.Molecular_entity].filter(Boolean).join(' · ');
  const hint = text => text ? ` title="${esc(text)}"` : '';
  const label = r => `<span${hint(tooltip(r))}>${esc(display(r))}</span>`;
  const showGene = r => r.Gene_symbol && r.Gene_symbol.toLowerCase() !== display(r).toLowerCase();
  let cache;
  function index(data) {
    if (cache?.data === data) return cache;
    const genes = new Map(), groups = new Map();
    for (const r of data.rows) {
      if (!genes.has(name(r))) genes.set(name(r), new Set());
      if (gene(r)) genes.get(name(r)).add(gene(r));
    }
    const key = r => {
      const known = genes.get(name(r));
      const symbol = gene(r) || (!r.Gene_symbol && known?.size === 1 ? [...known][0] : '');
      return symbol ? 'gene:' + symbol : 'name:' + name(r);
    };
    for (const r of data.rows) {
      const id = key(r);
      if (!groups.has(id)) groups.set(id, {id, rows:[], names:new Map(), terms:new Set()});
      const g = groups.get(id);
      g.rows.push(r);
      g.names.set(display(r), (g.names.get(display(r)) || 0) + 1);
      for (const alias of [r.Molecular_entity, display(r), full(r), r.Gene_symbol, r.Measured_form]) if (alias) g.terms.add(norm(alias));
    }
    for (const g of groups.values()) {
      g.title = [...g.names].sort((a,b) => b[1]-a[1])[0][0];
      g.description = [...new Set(g.rows.map(full).filter(Boolean))].join(' · ');
      g.symbol = g.id.startsWith('gene:') ? g.id.slice(5) : '';
      const aliases = {TXNRD1:['TrxR1'],TXNRD2:['TrxR2'],STING1:['TMEM173'],MB21D1:['CGAS'],H2AX:['H2AFX','γH2AX']};
      for (const alias of aliases[g.symbol] || []) g.terms.add(norm(alias));
      g.size = count(g.rows);
      g.tested = count(g.rows.filter(filters.tested[1]));
      g.bound = count(g.rows.filter(binding));
    }
    const list = [...groups.values()].sort((a,b) => b.size-a.size || a.title.localeCompare(b.title));
    return cache = {data,groups,key,list};
  }
  const link = id => '#/biomolecules?target=' + encodeURIComponent(id);
  const title = g => `<span${hint(g.description)}>${esc(g.title)}</span>` + (g.symbol && norm(g.title)!==norm(g.symbol) ? ' <small>'+esc(g.symbol)+'</small>' : '');
  function matches(list, term) {
    const t = norm(term);
    if (!t) return list;
    const hits = list.filter(g => [...g.terms].some(a => a.includes(t)));
    return hits.sort((a,b) => Number(b.terms.has(t))-Number(a.terms.has(t)));
  }
  function suggestions(data, term) {
    if (!data || !norm(term)) return '';
    return matches(index(data).list, term).slice(0,5).map(g =>
      `<a href="${link(g.id)}"><span>${title(g)}</span><b>${g.size}</b></a>`).join('');
  }
  function matrixLink(r) {
    const id = cache?.key(r);
    if (!id) return label(r);
    const tip = [tooltip(r), `Search across papers · ${cache.groups.get(id)?.size ?? 0} compounds`].filter(Boolean).join(' — ');
    return `<a href="${link(id)}"${hint(tip)}>${esc(display(r))}</a>`;
  }
  function proteinLinks(row) {
    const {UniProt_ID: u, ChEMBL_target_ID: c, Protein_species: species} = row;
    if (!species) return '';
    const anchor = (base, id, label) =>
      `<a href="${base}${id}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
    const links = [];
    if (/^[A-Z0-9]{6,10}(-[0-9]+)?$/.test(u || '')) {
      links.push(anchor('https://www.uniprot.org/uniprotkb/', u + '/entry', 'UniProt ' + u));
    }
    if (/^CHEMBL[0-9]+$/.test(c || '')) {
      const kind = {'PROTEIN FAMILY':'Family', 'PROTEIN COMPLEX':'Complex',
        'PROTEIN COMPLEX GROUP':'Complex group'}[row.ChEMBL_target_type];
      if (kind || links.length) links.push(anchor('https://www.ebi.ac.uk/chembl/explore/target/', c, kind ? kind + ' · ' + c : c));
    }
    if (!links.length) return '';
    return `<small><i>${esc(species)}</i> · ${links.join(' · ')}</small>`;
  }
  function page(data,q) {
    if (!data) {
      app.innerHTML = '<div class="page">Mechanistic evidence is unavailable. <a href="#/compounds">Back to compounds</a></div>';
      return;
    }
    const {list,groups} = index(data);
    const g = groups.get(q.get('target'));
    const term = q.get('q') || '';
    const filter = Object.hasOwn(filters,q.get('type')) ? q.get('type') : 'all';
    app.innerHTML = `<div class="page bm-page">
      <p class="eyebrow"><a href="#/compounds">Compounds</a> / <a href="#/biomolecules">Biomolecules</a></p>
      <h2>${g ? title(g) : 'Search by biomolecule'}</h2>
      ${g ? [...new Set(g.rows.map(proteinLinks).filter(Boolean))].join('<br>') : ''}
      <p class="sub">Mechanistic evidence · Unique OBMD IDs across papers. Formulations count once per compound. A measured response alone does not establish binding.</p>
      <div class="bm-box"><input type="search" aria-label="Biomolecule or gene" placeholder="Biomolecule or gene, e.g. STING, CD274, GPX4" spellcheck="false" value="${esc(term)}"><div class="bm-hits"></div></div>
      <div id="bm-content"></div></div>`;
    const field = $('.bm-box input'), content = $('#bm-content');
    function browse() {
      const hits = matches(list,field.value);
      if (g) {
        $('.bm-hits').innerHTML = field.value.trim() ? suggestions(data,field.value) || '<p>No matching biomolecules</p>' : '';
        return;
      }
      const qs = new URLSearchParams();
      if (field.value) qs.set('q',field.value);
      history.replaceState(null,'','#/biomolecules'+(qs.size?'?'+qs:''));
      content.innerHTML = `<p role="status">${hits.length} biomolecules</p><div class="bm-table"><table>
        <thead><tr><th>Biomolecule</th><th>All compounds</th><th>Binding / engagement tested</th><th>Interaction supported</th></tr></thead>
        <tbody>${hits.map(h => `<tr><th><a href="${link(h.id)}">${title(h)}</a></th><td>${h.size}</td><td><a href="${link(h.id)}&amp;type=tested">${h.tested}</a></td><td><a href="${link(h.id)}&amp;type=bound">${h.bound}</a></td></tr>`).join('')}</tbody></table></div>`;
    }
    field.oninput = browse;
    field.onkeydown = e => {
      if (e.key==='Enter' && field.value.trim()) {
        const first=matches(list,field.value)[0];
        if (first) location.hash=link(first.id);
      }
    };
    browse();
    if (g) {
      const rows = g.rows.filter(filters[filter][1]);
      const byId = new Map();
      for (const row of rows) {
        if (!byId.has(row.OBMD_ID)) byId.set(row.OBMD_ID,[]);
        byId.get(row.OBMD_ID).push(row);
      }
      const metals = new Map();
      for (const id of byId.keys()) {
        const metal = BY[id]?.m || 'Other';
        metals.set(metal,1+(metals.get(metal)||0));
      }
      const papers=new Set(rows.map(r=>r.DOI)).size;
      content.innerHTML = `
        <div class="chips bm-types">${Object.entries(filters).map(([k,[text,test]]) => `<a class="chip${filter===k?' on':''}" href="${link(g.id)}&amp;type=${k}" ${filter===k?'aria-current="true"':''}>${text} · ${count(g.rows.filter(test))}</a>`).join('')}</div>
        <p class="sub">Counts can overlap. Binding tests include negative and inconclusive results. Gene groups can include different measured forms, shown below.</p>
        <h3>${byId.size} compound${byId.size===1?'':'s'} · ${papers} paper${papers===1?'':'s'}</h3>
        <p class="sub">${[...metals].sort((a,b)=>b[1]-a[1]).map(([m,n])=>esc(m)+' '+n).join(' · ') || 'No records for this evidence type.'}</p>
        ${[...byId].map(([id,rr],j)=>`<details class="bm-study" ${byId.size===1?'open':''}>
          <summary><a href="#/c/${encodeURIComponent(id)}">${esc(id)}</a> · ${esc(BY[id]?.m)} · ${esc([...new Set(rr.map(x=>x.Abbreviation_in_the_article))].join(', '))} <small>${rr.length} record${rr.length===1?'':'s'}</small></summary>
          <ul class="mechanistic-observations">${mechanisticCards(rr).map((rs,i)=>mechanisticCard(rs,true,'bm-'+j+'-'+i)).join('')}</ul></details>`).join('')}`;
    }
    scrollTo(0,0);
  }
  return {display, full, label, showGene, index, suggestions, matrixLink, proteinLinks, page};
})();
