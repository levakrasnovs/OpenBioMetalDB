'use strict';
// Shared by the static catalog and the FastAPI worker. No DOM or network access.
const LD50 = 'LD₅₀';
const KIND = { efficacy: 'TGI', toxicity: `${LD50}/MTD`, pk: 'PK', survival: 'Survival', organs: 'Organs', biodist: 'Biodist', ic50: 'IC50', logp: 'logP', biomarkers: 'Biomarkers', solubility: 'Solubility', stability: 'Stability' };
const cytoCounts = compound => compound.cyto_types ?? { IC50: compound.k.ic50 || 0 };
const isCellular50 = type => /^[a-z]+50$/i.test(type);
const PHOTO_SHORT_LABEL = 'Photo';
const APPROVAL_LABELS = { fda: 'FDA approved', jp: 'Approved in Japan', cn: 'Approved in China' };
const APPROVAL_KINDS = Object.keys(APPROVAL_LABELS);
const CLINICAL_LABELS = { ...APPROVAL_LABELS, trials: 'Clinical trials' };
const IV = ['efficacy', 'survival', 'toxicity', 'pk', 'biodist', 'organs', 'biomarkers'];
const hasIV = c => IV.some(k => c.k[k]);
const label = c => c.name ?? c.id;
const metalsOf = m => [...new Set(String(m ?? '').split(/[-;,|]/).map(s => s.trim()).filter(Boolean))];
const canonicalPaperDoi = (doi, index = IDX) => {
  const key = doi.trim().toLowerCase();
  return index.paper_aliases?.[key] ?? key;
};
function paperDoiForQuery(query, index = IDX) {
  let value = query.trim().replace(/^doi:\s*/i, '');
  const resolver = /^(?:https?:\/\/)?(?:dx\.)?doi\.org\//i;
  if (resolver.test(value)) {
    try { value = decodeURIComponent(value.replace(resolver, '').split(/[?#]/, 1)[0]); }
    catch { return ''; }
  }
  if (!value.startsWith('10.')) return '';
  const key = canonicalPaperDoi(value, index);
  return Object.hasOwn(index.papers, key) ? key : '';
}
const hasDativeBonds = smiles => /->|<-/.test(smiles);
/* ---------- catalog ---------- */
const SCAFFOLDS = [
  { id: 'pt-ii-four-coordinate', metal: 'Pt', ox: '2', name: 'Four-coordinate Pt(II)' },
  { id: 'ru-piano-stool', metal: 'Ru', name: 'Ru piano stool', templateId: 'OBMD001565' },
  { id: 'au-linear', metal: 'Au', ox: '1', name: 'Linear Au(I)', image: 'img/au-linear.svg' },
  { id: 'ir-bis-cn', metal: 'Ir', ox: '3', name: 'Ir(III) bis(C,N)', image: 'img/ir-bis-cn.svg' },
  { id: 'pt-iv-octahedral', metal: 'Pt', ox: '4', name: 'Six-coordinate Pt(IV)', image: 'img/pt-iv-octahedral.svg' },
  { id: 'ru-tris-nn', metal: 'Ru', name: 'Ru tris(N,N)', image: 'img/ru-tris-nn.svg' },
  { id: 'pt-nn-chelate', metal: 'Pt', ox: '2', name: 'Pt(II) N,N chelate', image: 'img/pt-nn-chelate.svg' },
  { id: 'ir-cp', metal: 'Ir', name: 'Ir η⁵-Cp', image: 'img/ir-cp.svg' },
  { id: 'au-nhc', metal: 'Au', ox: '1', name: 'Au(I)–NHC' },
  { id: 'ru-bis-bpy', metal: 'Ru', name: 'Ru bis(bpy)', image: 'img/ru-bis-bpy.svg?v=2' },
  { id: 'au-pr3', metal: 'Au', ox: '1', name: 'Au(I)–PR₃' },
  { id: 'ru-bis-phen', metal: 'Ru', name: 'Ru bis(phen)' },
  { id: 'ru-pph3', metal: 'Ru', name: 'Ru–PPh₃' },
  { id: 'pt-iv-dicarboxylate', metal: 'Pt', ox: '4', name: 'Pt(IV) (NH₃)₂Cl₂(O₂CR)₂' },
  { id: 'os-piano-stool', metal: 'Os', name: 'Os piano stool', image: 'img/os-piano-stool.svg?v=2' },
  { id: 're-tricarbonyl', metal: 'Re', name: 'Re tricarbonyl' },
  { id: 'rh-cp', metal: 'Rh', name: 'Rh η⁵-Cp' },
  { id: 'pt-ii-diamine', metal: 'Pt', ox: '2', name: 'Pt(II) diamine chelate' },
  { id: 'cu-phen', metal: 'Cu', name: 'Cu–phen' },
  { id: 'ru-terpy', metal: 'Ru', ox: '2', name: 'Ru(II)–terpy' },
  { id: 'pt-ii-n2cl2', metal: 'Pt', ox: '2', name: 'Pt(II)–N₂Cl₂' },
  { id: 'pt-ii-oo-chelate', metal: 'Pt', ox: '2', name: 'Pt(II) O,O chelate' },
  { id: 'pt-ii-tridentate', metal: 'Pt', ox: '2', name: 'Pt(II) tridentate chelate' },
  { id: 'pt-ii-pr3', metal: 'Pt', ox: '2', name: 'Pt(II)–PR₃' },
  { id: 'pt-ii-cn-chelate', metal: 'Pt', ox: '2', name: 'Cyclometalated Pt(II) C,N' },
  { id: 'pt-ii-nhc', metal: 'Pt', ox: '2', name: 'Pt(II)–NHC' },
  { id: 'tc-tricarbonyl', metal: 'Tc', ox: '1', name: 'Tc(I) tricarbonyl' },
  { id: 'ru-cp-piano-stool', metal: 'Ru', ox: '2', name: 'Ru(II) η⁵-Cp piano stool' },
];
const STRUCTURE_MODES = [
  ['Complex', [['complex', 'Exact complex match'], ['core', 'Coordination core']]],
  ['Ligand', [['full', 'Exact ligand match'], ['sub', 'Ligand substructure'],
    ['scaffold', 'Ligand scaffold'], ['sim', 'Ligand similarity']]],
];
const isComplexMode = mode => mode === 'complex' || mode === 'core';
const FILTER_KIND = { ...KIND, invivo: 'In vivo', efficacy: 'Antitumor efficacy', organs: 'Organ toxicity', biomarkers: 'Safety biomarkers', biodist: 'Biodistribution', pk: 'Pharmacokinetics', ic50: 'IC₅₀', photo: PHOTO_SHORT_LABEL, mp: 'MP', mechanistic: 'Mechanistic' };
const CLINICAL_FILTERS = { approved: 'Approved', trials: CLINICAL_LABELS.trials };
const NUCLEARITY_OPTIONS = [['1', 'Mononuclear'], ['2', 'Dinuclear'], ['3', 'Trinuclear'], ['4+', '4+ metal centers']];
const METAL_COMPOSITION_OPTIONS = [['homo', 'Homonuclear'], ['hetero', 'Heteronuclear']];
const WEIGHT_RANGES = [
  ['under-300', '<300', 300],
  ['300-500', '300–<500', 500],
  ['500-650', '500–<650', 650],
  ['650-800', '650–<800', 800],
  ['800-1000', '800–<1,000', 1000],
  ['1000-plus', '≥1,000', Infinity],
];
const LOGP_RANGES = [
  ['under-minus-2', '<−2', -2],
  ['minus-2-to-minus-1', '−2–<−1', -1],
  ['minus-1-to-0', '−1–<0', 0],
  ['0-1', '0–<1', 1],
  ['1-2', '1–<2', 2],
  ['2-3', '2–<3', 3],
  ['3-plus', '≥3', Infinity],
];
const MELTING_POINT_RANGES = [
  ['under-100', '<100', 100],
  ['100-150', '100–<150', 150],
  ['150-200', '150–<200', 200],
  ['200-250', '200–<250', 250],
  ['250-300', '250–<300', 300],
  ['300-plus', '≥300', Infinity],
];
const IC50_RANGES = [
  ['under-0.1', '<0.1', 0.1],
  ['0.1-1', '0.1–<1', 1],
  ['1-10', '1–<10', 10],
  ['10-100', '10–<100', 100],
  ['100-plus', '≥100', Infinity],
];
const PUBLICATION_PERIODS = [
  ['before-2000', 'Before 2000', 2000],
  ['2000-2009', '2000–2009', 2010],
  ['2010-2014', '2010–2014', 2015],
  ['2015-2019', '2015–2019', 2020],
  ['2020-2024', '2020–2024', 2025],
  ['2025-plus', '2025+', Infinity],
];
const publicationYear = value => /^[1-9]\d{3}$/.test(String(value)) ? Number(value) : null;
const paperDate = meta => meta?.d || String(publicationYear(meta?.y) ?? '');
const paperDateOrder = meta => Number(paperDate(meta).replaceAll('-', '').padEnd(8, '0'));
const NO_RANGE_DATA = ['no-data', 'No data'];
const rangeOption = (value, ranges) => value === NO_RANGE_DATA[0] ? NO_RANGE_DATA : ranges.find(([id]) => id === value);
const rangeFor = (value, ranges) => Number.isFinite(value) ? ranges.find(([, , upper]) => value < upper)[0] : '';
const meltingRanges = intervals => MELTING_POINT_RANGES.filter(([, , upper], i) => {
  const lower = i ? MELTING_POINT_RANGES[i - 1][2] : -Infinity;
  return intervals.some(([from, to]) => to === null
    ? upper === Infinity && from >= lower
    : from < upper && to >= lower);
}).map(([id]) => id);
function catalogContext(q, index, metadata, mechanistic, prepared) {
  const C = index.compounds, LN = index.lines, ORG = index.organ;
  const requestedMode = q.get('mode');
  const requestedThreshold = Number(q.get('thr'));
  const CS = {
    smi: q.get('smi')?.trim() || '',
    mode: STRUCTURE_MODES.some(([, modes]) => modes.some(([mode]) => mode === requestedMode)) ? requestedMode : 'complex',
    thr: requestedThreshold >= .3 && requestedThreshold <= 1 ? Math.round(requestedThreshold * 20) / 20 : .7,
    res: null,
  };
  if (hasDativeBonds(CS.smi) && !isComplexMode(CS.mode)) CS.mode = 'complex';
  const journalKey = meta => meta?.j?.trim().replace(/\s+/g, ' ').toLowerCase();
  const sources = prepared ?? catalogSources(index, metadata, mechanistic, journalKey);
  const { journalNames } = sources;
  const oxidationStates = new Map();
  const metalCounts = new Map();
  for (const c of C) {
    for (const metal of metalsOf(c.m)) metalCounts.set(metal, (metalCounts.get(metal) || 0) + 1);
    if (!Number.isInteger(c.ox)) continue;
    if (!oxidationStates.has(c.m)) oxidationStates.set(c.m, new Set());
    oxidationStates.get(c.m).add(c.ox);
  }
  const oxOptions = metal => [...(oxidationStates.get(metal) || [])].sort((a, b) => a - b).map(String);
  const requestedData = (q.get('has') || '').split(',').map(k => {
    if (APPROVAL_KINDS.includes(k)) return 'approved';
    return isCellular50(k) ? 'ic50' : k;
  });
  const requestedMetal = q.get('metal');
  const requestedNuclearity = q.get('nuclearity');
  const requestedComposition = q.get('composition');
  const requestedWeight = q.get('mw');
  const requestedLogp = q.get('logp');
  const requestedMelting = q.get('mp');
  const requestedICRange = q.get('ic50');
  const requestedSort = q.get('sort');
  const requestedPaperSort = q.get('paperSort');
  const tissue = q.get('tissue');
  const line = LN.indexOf(q.get('line'));
  const time = Number(q.get('time'));
  const readICLimit = key => {
    const value = q.get(key);
    return value?.trim() && Number.isFinite(Number(value)) ? Number(value) : null;
  };
  const lo = readICLimit('icMin'), hi = readICLimit('icMax');
  const requestedPeriod = q.get('pubYear');
  const requestedJournal = q.get('journal')?.trim().replace(/\s+/g, ' ').toLowerCase();
  const yearFrom = publicationYear(q.get('yearFrom')), yearTo = publicationYear(q.get('yearTo'));
  const metal = metalCounts.has(requestedMetal) ? requestedMetal : 'All';
  const scaffold = SCAFFOLDS.find(item => item.id === q.get('scaffold')
    && (metal === 'All' || metal === item.metal));
  const initialMetal = requestedMetal === 'All' ? 'All' : (scaffold?.metal ?? metal);
  const st = { q: q.get('q') || '', metal: initialMetal, scaffold: scaffold?.id ?? '',
    ox: oxOptions(initialMetal).includes(q.get('ox')) ? q.get('ox') : '',
    nuclearity: NUCLEARITY_OPTIONS.some(([value]) => value === requestedNuclearity) ? requestedNuclearity : '',
    composition: requestedNuclearity !== '1' && METAL_COMPOSITION_OPTIONS.some(([value]) => value === requestedComposition)
      ? requestedComposition : '',
    weight: rangeOption(requestedWeight, WEIGHT_RANGES)?.[0] ?? '',
    logp: rangeOption(requestedLogp, LOGP_RANGES)?.[0] ?? '',
    melting: rangeOption(requestedMelting, MELTING_POINT_RANGES)?.[0] ?? '',
    pubYear: yearFrom === null && yearTo === null && PUBLICATION_PERIODS.some(([id]) => id === requestedPeriod)
      ? requestedPeriod : '',
    yearFrom, yearTo, journal: journalNames.has(requestedJournal) ? requestedJournal : '',
    has: new Set(requestedData.filter(k => k === 'mechanistic' ? Boolean(mechanistic)
      : Object.hasOwn(FILTER_KIND, k) || Object.hasOwn(CLINICAL_FILTERS, k))),
    tissue: Object.values(ORG).includes(tissue) ? tissue : '',
    line: line >= 0 ? String(line) : '',
    time: Number.isFinite(time) && time > 0 ? String(time) : '',
    icRange: lo === null && hi === null && IC50_RANGES.some(([id]) => id === requestedICRange) ? requestedICRange : '',
    lo, hi };
  return { index, metadata, C, LN, ORG, CS, sources, journalNames, journalKey, mechanistic,
    metalCounts, oxOptions, requestedSort, requestedPaperSort, st };
}

const customPublicationPeriod = st => st.yearFrom !== null || st.yearTo !== null;
const manualICRange = st => st.lo != null || st.hi != null;
const hasICFilter = st => st.tissue || st.line !== '' || st.time || st.icRange || manualICRange(st);
const hasData = (c, k, mechanistic) => {
  if (k === 'invivo') return hasIV(c);
  if (k === 'approved') return APPROVAL_KINDS.some(kind => c.clinical?.[kind]);
  if (k === 'ic50') return Object.entries(cytoCounts(c)).some(([type, count]) => count > 0 && isCellular50(type));
  if (k === 'mechanistic') return Boolean(mechanistic?.compounds?.[c.id]?.length);
  return c.k[k] || c.clinical?.[k];
};

// A bound only qualifies if every possible value lies in the requested interval.
function measuredRange(value, sign, ranges) {
  if (!Number.isFinite(value)) return '';
  if (sign === '>' || sign === '≥') return value >= ranges.at(-2)[2] ? ranges.at(-1)[0] : '';
  if (sign === '<' || sign === '≤') {
    return value < ranges[0][2] || (sign === '<' && value === ranges[0][2]) ? ranges[0][0] : '';
  }
  return rangeFor(value, ranges);
}
function icInRange(st, value, sign) {
  if (st.icRange) return st.icRange === measuredRange(value, sign, IC50_RANGES);
  if (st.lo != null && (value < st.lo || sign === '<' || sign === '≤')) return false;
  if (st.hi != null && (value > st.hi || sign === '>' || sign === '≥')) return false;
  return true;
}

// Keep each observation on its own (compound, DOI) pair. Complexes may pool
// pairs after publication filtering. Papers always evaluate one pair at a time.
function catalogSources(index, metadata, mechanistic, journalKey) {
  const bits = { ...index.paper_bits };
  bits.mechanistic = 1 << Object.keys(bits).length;
  bits.invivo = IV.reduce((all, kind) => all | bits[kind], 0);
  const compounds = new Map(index.compounds.map(c => [c.id, new Map()]));
  const papers = new Map(), journalNames = new Map();
  for (const [doi, ids] of Object.entries(index.papers)) {
    const meta = metadata[doi], journal = journalKey(meta);
    if (journal && !journalNames.has(journal)) journalNames.set(journal, meta.j.trim().replace(/\s+/g, ' '));
    const year = publicationYear(paperDate(meta).slice(0, 4));
    const period = rangeFor(year, PUBLICATION_PERIODS);
    const pairs = ids.map((id, i) => {
      const pair = { doi, id, journal, year, period, mask: index.paper_masks[doi][i],
        ics: [], logp: [], melting: [] };
      compounds.get(id).set(doi, pair);
      return pair;
    });
    papers.set(doi, pairs);
  }
  for (const row of mechanistic?.rows ?? []) {
    const pair = compounds.get(row.OBMD_ID)?.get(row.DOI);
    if (pair) pair.mask |= bits.mechanistic;
  }
  for (const c of index.compounds) {
    const sources = compounds.get(c.id);
    for (const assay of c.ics) sources.get(index.ic_sources[assay[3]])?.ics.push(assay);
    for (const [doi, value, sign] of c.lp_sources ?? []) {
      sources.get(doi)?.logp.push(measuredRange(value, sign, LOGP_RANGES));
    }
    for (const [doi, low, high] of c.mp_sources ?? []) {
      sources.get(doi)?.melting.push(...meltingRanges([[low, high]]));
    }
    // A vendor-only melting point has no paper to which it can be attributed.
    if (c.k.mp && !c.mp_sources?.length && c.mp_intervals?.length) {
      sources.set(null, { doi: null, id: c.id, year: null, mask: bits.mp, ics: [], logp: [],
        melting: meltingRanges(c.mp_intervals) });
    }
    compounds.set(c.id, [...sources.values()]);
  }
  return { bits, compounds, papers, journalNames };
}

function catalogCriteria({ index, metadata, st, CS, sources, journalKey, LN, ORG, mechanistic }) {
  const t = st.q.trim().toLowerCase();
  const paperDoi = paperDoiForQuery(t, index);
  const customYears = customPublicationPeriod(st);
  const yearOK = ({ year, period }) => customYears
    ? year !== null && (st.yearFrom === null || year >= st.yearFrom) && (st.yearTo === null || year <= st.yearTo)
    : !st.pubYear || period === st.pubYear;
  const journalOK = source => !st.journal || source.journal === st.journal;
  const matchesPaperQuery = doi => {
    if (paperDoi && doi !== paperDoi) return false;
    const year = publicationYear(paperDate(metadata[doi]).slice(0, 4));
    return journalOK({ journal: journalKey(metadata[doi]) }) && yearOK({year, period: rangeFor(year, PUBLICATION_PERIODS)});
  };
  const assayOK = (line, time, value, sign) => (!st.tissue || ORG[line] === st.tissue)
    && (st.line === '' || LN[st.line] === line) && (!st.time || String(time) === st.time) && icInRange(st, value, sign);
  const matchAssay = ([line, time, value, , sign]) => assayOK(LN[line], time, value, sign);
  const required = [...st.has].filter(k => !Object.hasOwn(CLINICAL_FILTERS, k)).map(k => sources.bits[k]);
  const baseOK = c => (!CS.res || CS.res.ids.has(c.id)) && [...st.has].every(k => hasData(c, k, mechanistic))
    && (!t || (paperDoi ? sources.compounds.get(c.id).some(s => s.doi === paperDoi)
      : label(c).toLowerCase().includes(t) || c.id.toLowerCase().includes(t)
        || c.n.some(name => name.toLowerCase().includes(t))));
  const rangeOK = (selected, values, present) => !selected || (selected === NO_RANGE_DATA[0]
    ? !present : values.includes(selected));
  const F = hasICFilter(st);
  function observations(group) {
    const mask = group.reduce((all, s) => all | s.mask, 0);
    const dataOK = group.length > 0 && required.every(bit => mask & bit);
    const single = group.length === 1;
    const logp = single ? group[0].logp : group.flatMap(s => s.logp);
    const melting = single ? group[0].melting : group.flatMap(s => s.melting);
    const assays = single ? group[0].ics : group.flatMap(s => s.ics);
    const icMatches = F ? assays.filter(matchAssay) : null;
    const logpOK = rangeOK(st.logp, logp, mask & sources.bits.logp),
      meltingOK = rangeOK(st.melting, melting, mask & sources.bits.mp);
    const assayPass = !F || icMatches.length > 0;
    return { mask, dataOK, logp, melting, assays, icMatches, logpOK, meltingOK, assayPass,
      ok: dataOK && logpOK && meltingOK && assayPass };
  }
  function scope(group) {
    return group.filter(s => (!paperDoi || s.doi === paperDoi) && journalOK(s) && yearOK(s));
  }
  function facets(c) {
    const elements = metalsOf(c.m);
    const nuclei = c.nuclearity >= 4 ? '4+' : String(c.nuclearity ?? '');
    const state = c.m === st.metal && Number.isInteger(c.ox) ? String(c.ox) : '';
    const metalOK = st.metal === 'All' || elements.includes(st.metal);
    const scaffoldOK = !st.scaffold || c.scaffolds?.includes(st.scaffold);
    const oxOK = !st.ox || st.ox === state;
    const nucleiOK = !st.nuclearity || st.nuclearity === nuclei;
    const compositionOK = !st.composition || c.heteronuclear === (st.composition === 'hetero');
    const weightRange = rangeFor(c.mw, WEIGHT_RANGES);
    const weightOK = !st.weight || st.weight === (weightRange || NO_RANGE_DATA[0]);
    const otherFacetsOK = metalOK && scaffoldOK && oxOK && nucleiOK && compositionOK;
    return { elements, nuclei, state, metalOK, scaffoldOK, oxOK, nucleiOK, compositionOK, weightRange,
      weightOK, otherFacetsOK };
  }
  return { paperDoi, customYears, yearOK, journalOK, matchesPaperQuery, assayOK, baseOK, facets, scope, observations };
}
const METALS = new Set('Li Na K Be Mg Ca Sr Ba Al Ga In Tl Ge Sn Pb Sb Bi Sc Ti V Cr Mn Fe Co Ni Cu Zn Y Zr Nb Mo Tc Ru Rh Pd Ag Cd Hf Ta W Re Os Ir Pt Au Hg La Ce Pr Nd Sm Eu Gd Tb Dy Ho Er Tm Yb Lu'.split(' '));
const POP = Uint8Array.from({ length: 256 }, (_, i) => { let c = 0; while (i) { c += i & 1; i >>= 1; } return c; });
const packFp = s => Uint8Array.from({ length: s.length / 8 }, (_, k) => parseInt(s.substr(k * 8, 8), 2));
const tanimoto = (a, b) => { let x = 0, u = 0; for (let i = 0; i < a.length; i++) { x += POP[a[i] & b[i]]; u += POP[a[i] | b[i]]; } return u ? x / u : 0; };
const hit = (m, q) => m && m.is_valid() && m.get_substruct_match(q) !== '{}';
const same = (a, b) => hit(a, b) && hit(b, a);
/* Bemis-Murcko scaffold, same rule as RDKit MurckoScaffold: strip side chains, keep =X on ring/linker atoms */
function scaffoldOf(mol, RD) {
  const j = JSON.parse(mol.get_json()), M = j.molecules[0], D = j.defaults?.atom || {};
  const atoms = M.atoms, bonds = M.bonds || [];
  const ext = (M.extensions || []).find(e => e.name === 'rdkitRepresentation') || {};
  const ring = new Set((ext.atomRings || []).flat());
  const alive = new Set(atoms.map((_, i) => i)), adj = atoms.map(() => []);
  bonds.forEach((b, k) => { const [x, y] = b.atoms; adj[x].push([y, b.bo ?? 1, k]); adj[y].push([x, b.bo ?? 1, k]); });
  const nb = a => adj[a].filter(([y]) => alive.has(y));
  const termDouble = a => !ring.has(a) && nb(a).length === 1 && nb(a)[0][1] === 2;
  for (let ch = true; ch;) {
    ch = false;
    for (const a of [...alive]) {
      if (ring.has(a)) continue;
      const n = nb(a);
      if (n.length > 1) continue;
      if (n.length === 1 && n[0][1] === 2 && nb(n[0][0]).filter(([y]) => y !== a && !termDouble(y)).length >= 2) continue;
      alive.delete(a); ch = true;
    }
  }
  if (!alive.size) return null;
  const keep = [...alive], idx = new Map(keep.map((a, i) => [a, i]));
  const na = keep.map(a => {
    const at = { ...atoms[a] }, lost = adj[a].filter(([y]) => !alive.has(y)).reduce((s, [, bo]) => s + bo, 0);
    at.impHs = (at.impHs ?? D.impHs ?? 0) + lost; return at;
  });
  const nbnd = bonds.filter(b => alive.has(b.atoms[0]) && alive.has(b.atoms[1])).map(b => ({ ...b, atoms: [idx.get(b.atoms[0]), idx.get(b.atoms[1])] }));
  const out = { ...j, molecules: [{ ...M, atoms: na, bonds: nbnd, extensions: undefined }] };
  const m = RD.get_mol(JSON.stringify(out));
  return m && m.is_valid() ? m : null;
}
function exactStructure(rdkit, index, smiles) {
  const molecule = rdkit.get_mol(smiles);
  if (!molecule) throw new Error('Invalid complex SMILES');
  let key;
  try { key = molecule.get_smiles(); } finally { molecule.delete(); }
  return { ids: new Set(Object.hasOwn(index, key) ? index[key] : []), score: null, metalWarn: [] };

}
function ligandSearch(RD, LIG, smi, mode, thr) {
  const ligMol = i => LIG.mol[i] || (LIG.mol[i] = RD.get_mol(LIG.s[i]));
  const ligScaf = i => LIG.scm[i] || (LIG.scm[i] = LIG.sc[i] ? RD.get_mol(LIG.sc[i]) : ligMol(i));
  const frags = smi.split('.').map(s => s.trim()).filter(Boolean);
  const qs = frags.map(s => RD.get_mol(s));
  const temporary = [...qs];
  try {
    if (!qs.length || qs.some(q => !q || !q.is_valid())) throw new Error('Invalid SMILES');
    const metalWarn = [...new Set(frags.flatMap(s => (s.match(/[A-Z][a-z]?/g) || []).filter(x => METALS.has(x))))];
    const L = LIG.s.length;
    if (mode === 'sim') {
      const whole = RD.get_mol(smi);
      if (!whole) throw new Error('Invalid SMILES');
      let qfp;
      try { qfp = packFp(whole.get_rdkit_fp(JSON.stringify({ minPath: 1, maxPath: 7, nBits: 2048 }))); }
      finally { whole.delete(); }
      const score = new Map();
      for (let i = 0; i < L; i++) { const t = tanimoto(qfp, LIG.bits[i]); if (t >= thr) LIG.ids[i].forEach(id => score.set(id, Math.max(score.get(id) || 0, t))); }
      return { ids: new Set(score.keys()), score, metalWarn };
    }
    let ids = null;
    for (const q of qs) {
      const got = new Set(), qn = [q.get_num_atoms(), q.get_num_bonds()];
      if (mode === 'full') {
        for (let i = 0; i < L; i++) if (LIG.n[i][0] === qn[0] && LIG.n[i][1] === qn[1] && same(ligMol(i), q)) LIG.ids[i].forEach(x => got.add(x));
      } else if (mode === 'scaffold') {
        const qsc = scaffoldOf(q, RD) || q, sn = [qsc.get_num_atoms(), qsc.get_num_bonds()];
        if (qsc !== q) temporary.push(qsc);
        for (let i = 0; i < L; i++) { const n = LIG.sc[i] ? LIG.sn[i] : LIG.n[i]; if (n[0] === sn[0] && n[1] === sn[1] && same(ligScaf(i), qsc)) LIG.ids[i].forEach(x => got.add(x)); }
      } else {
        for (let i = 0; i < L; i++) if (LIG.n[i][0] >= qn[0] && hit(ligMol(i), q)) LIG.ids[i].forEach(x => got.add(x));
      }
      ids = ids ? new Set([...ids].filter(x => got.has(x))) : got;
    }
    return { ids, score: null, metalWarn };
  } finally { for (const mol of temporary) mol?.delete(); }
}

function searchCatalog(context, {resultView = "complexes", sortMode = "p", activeNotification, newAlertOnly} = {}) {
  const {C, CS, LN, ORG, st, sources, mechanistic, index: IDX, metadata: PM} = context;
  const R = CS.res, F = hasICFilter(st);
  const { paperDoi, customYears, journalOK, yearOK, matchesPaperQuery,
    baseOK, facets, scope, observations } = catalogCriteria(context);
  let countingPaper = null;
  const lastPaper = new WeakMap();
  const addCount = (counts, key) => {
    if (countingPaper) {
      if (!lastPaper.has(counts)) lastPaper.set(counts, new Map());
      const seen = lastPaper.get(counts);
      if (seen.get(key) === countingPaper) return;
      seen.set(key, countingPaper);
    }
    counts.set(key, (counts.get(key) || 0) + 1);
  };
  const addRangeCount = (counts, range) => {
    addCount(counts, '');
    if (range) {
      addCount(counts, 'covered');
      addCount(counts, range);
    } else addCount(counts, NO_RANGE_DATA[0]);
  };
  const countCytotoxicity = (measurements, counts) => {
    const tissues = new Set(), lines = new Set(), times = new Set(), intervals = new Set();
    if (!st.tissue && st.line === '' && !st.time) intervals.add('');
    if (!st.icRange && !manualICRange(st)) {
      // Clearing the last cytotoxicity condition also admits compounds with no IC₅₀ values.
      if (!st.time && (st.tissue || st.line === '')) tissues.add('');
      if (!st.tissue && !st.time) lines.add('');
      if (!st.tissue && st.line === '') times.add('');
    }
    for (const [line, time, value, , sign] of measurements) {
      const tissue = ORG[LN[line]];
      const tissueOK = !st.tissue || tissue === st.tissue;
      const lineOK = st.line === '' || line === +st.line;
      const timeOK = !st.time || String(time) === st.time;
      const sameAssay = tissueOK && lineOK && timeOK;
      const interval = sameAssay ? measuredRange(value, sign, IC50_RANGES) : undefined;
      if (sameAssay) {
        // Selecting an interval replaces any preset or manual limits.
        intervals.add('');
        if (interval) intervals.add(interval);
      }
      if (!icInRange(st, value, sign)) continue;
      if (timeOK) {
        // Changing tissue clears the cell line, while keeping the same tissue preserves it.
        if (tissue && (tissue !== st.tissue || lineOK)) tissues.add(tissue);
        if (st.tissue || lineOK) tissues.add('');
        if (tissueOK) {
          lines.add('');
          lines.add(String(line));
        }
      }
      if (tissueOK && lineOK) {
        times.add('');
        if (Number.isFinite(time)) times.add(String(time));
      }
    }
    for (const tissue of tissues) addCount(counts.tissue, tissue);
    for (const line of lines) addCount(counts.line, line);
    for (const time of times) addCount(counts.time, time);
    for (const interval of intervals) addCount(counts.icRange, interval);
  };
  const scaffoldMetal = SCAFFOLDS.find(item => item.id === st.scaffold)?.metal;
  const metals = new Map(), nuclearity = new Map(), composition = new Map(), oxidation = new Map();
  const weights = new Map(), logpValues = new Map(), meltingPoints = new Map();
  const publicationCounts = new Map(), journalCounts = new Map();
  const scaffolds = new Map();
  const cytotoxicity = { tissue: new Map(), line: new Map(), time: new Map(), icRange: new Map() };
  const bestIC = new Map(), matchedIC = new Map(), rows = [];
  const showPapers = resultView === 'papers';
  const paperCounts = new Map(), dataCounts = new Map(), matchedYears = new Map();
  const eligible = new Map();
  const kinds = [...Object.keys(sources.bits), ...Object.keys(CLINICAL_FILTERS)];
  const countData = (c, mask) => {
    for (const k of kinds) {
      if (sources.bits[k] ? mask & sources.bits[k] : hasData(c, k, mechanistic)) addCount(dataCounts, k);
    }
  };
  const countRanges = (counts, values, present) => {
    addCount(counts, '');
    if (!present) addCount(counts, NO_RANGE_DATA[0]);
    if (values.some(Boolean)) addCount(counts, 'covered');
    for (const id of new Set(values)) if (id) addCount(counts, id);
  };
  // A year or journal option must itself supply all requested observations.
  // Re-pool only within that option, not across unrelated publications.
  const countPublications = (group, current) => {
    if (group.length === 1) {
      const s = group[0];
      if (!current.ok || (paperDoi && paperDoi !== s.doi)) return;
      if (journalOK(s)) {
        addCount(publicationCounts, '');
        if (s.period) addCount(publicationCounts, s.period);
      }
      if (yearOK(s)) {
        addCount(journalCounts, '');
        if (s.journal) addCount(journalCounts, s.journal);
      }
      return;
    }
    const alternatives = (key, accepts, counts) => {
      const groups = new Map([['', []]]);
      for (const s of group) {
        if (!s.doi || (paperDoi && paperDoi !== s.doi) || !accepts(s)) continue;
        groups.get('').push(s);
        if (!s[key]) continue;
        if (!groups.has(s[key])) groups.set(s[key], []);
        groups.get(s[key]).push(s);
      }
      if (!paperDoi && (key === 'period' ? !st.journal : !customYears && !st.pubYear)) groups.set('', group);
      for (const [id, members] of groups) if (observations(members).ok) addCount(counts, id);
    };
    alternatives('period', journalOK, publicationCounts);
    alternatives('journal', yearOK, journalCounts);
  };
  function evaluate(c, structure, group, paper) {
    const { elements, nuclei, state, metalOK, scaffoldOK, oxOK, nucleiOK, compositionOK, weightRange,
      weightOK, otherFacetsOK } = structure;
    const active = paper === showPapers;
    if (!active && (!weightOK || !otherFacetsOK)) return false;
    const scoped = scope(group);
    const result = observations(scoped);
    if (active && otherFacetsOK && weightOK) {
      countPublications(group, group.length === 1 && !scoped.length ? observations(group) : result);
    }
    if (!result.dataOK) return false;
    const { assays, logpOK, meltingOK, assayPass, icMatches } = result;
    if (active && otherFacetsOK) {
      if (weightOK && logpOK && meltingOK) countCytotoxicity(assays, cytotoxicity);
      if (result.ok) addRangeCount(weights, weightRange);
      if (assayPass && weightOK && meltingOK) countRanges(logpValues, result.logp, result.mask & sources.bits.logp);
      if (assayPass && weightOK && logpOK) countRanges(meltingPoints, result.melting, result.mask & sources.bits.mp);
    }
    if (!weightOK || !result.ok) return false;
    if (active) {
      if (nucleiOK && compositionOK) {
        if (scaffoldOK) addCount(metals, 'All');
        for (const element of elements) {
          // Switching metals clears oxidation and any incompatible scaffold.
          if ((element !== st.metal || oxOK) && (element !== scaffoldMetal || scaffoldOK)) addCount(metals, element);
        }
      }
      if (!metalOK) return false;
      // Count alternative scaffolds against the other active filters.
      if (nucleiOK && compositionOK && oxOK && c.scaffolds) {
        for (const id of c.scaffolds) addCount(scaffolds, id);
      }
      if (!scaffoldOK) return false;
      if (oxOK && compositionOK) {
        addCount(nuclearity, '');
        if (nuclei) addCount(nuclearity, nuclei);
      } else if (oxOK && nuclei === '1') {
        // Selecting Mononuclear clears the composition filter.
        addCount(nuclearity, '1');
      }
      if (oxOK && nucleiOK) {
        addCount(composition, '');
        if (typeof c.heteronuclear === 'boolean') addCount(composition, c.heteronuclear ? 'hetero' : 'homo');
      }
      if (nucleiOK && compositionOK) {
        addCount(oxidation, '');
        if (state) addCount(oxidation, state);
      }
    }
    if (!otherFacetsOK) return false;
    if (active) countData(c, result.mask);
    if (!paper) {
      rows.push(c);
      if (sortMode === 'old' || sortMode === 'new') matchedYears.set(c.id, scoped.map(s => s.year).filter(Number.isFinite));
      if (icMatches) {
        matchedIC.set(c.id, icMatches);
        if (sortMode === 'ic') bestIC.set(c.id, icMatches.reduce((min, [, , value]) => Math.min(min, value), Infinity));
      }
    }
    return true;
  }
  for (const c of C) {
    if (newAlertOnly && !activeNotification?.counts[c.id]?.new) continue;
    if (!baseOK(c)) continue;
    const structure = facets(c);
    eligible.set(c.id, { c, structure });
    evaluate(c, structure, sources.compounds.get(c.id), false);
  }
  // Visit one DOI at a time so each paper contributes at most once per option.
  for (const [doi, pairs] of sources.papers) {
    if (paperDoi && doi !== paperDoi) continue;
    countingPaper = showPapers ? doi : null;
    let count = 0;
    for (const pair of pairs) {
      const match = eligible.get(pair.id);
      if (match && evaluate(match.c, match.structure, [pair], true)) count++;
    }
    // Some papers only have study materials without a registered structure.
    // Keep them in bibliographic searches, but never invent a matching complex.
    const materialOnly = !pairs.length && IDX.paper_materials?.[doi]?.length &&
      !st.has.size && !F && !st.logp && !st.melting && !st.weight && !st.scaffold &&
      st.metal === 'All' && !st.nuclearity && !st.composition && !CS.res && !newAlertOnly && (!st.q || paperDoi);
    if (materialOnly && showPapers) {
      const year = publicationYear(paperDate(PM[doi]).slice(0, 4));
      countPublications([{ doi, year, period: rangeFor(year, PUBLICATION_PERIODS),
        journal: context.journalKey(PM[doi]) }], { ok: true });
      if (matchesPaperQuery(doi)) {
        for (const counts of [metals, nuclearity, composition, weights, logpValues, meltingPoints,
          ...Object.values(cytotoxicity)]) addCount(counts, counts === metals ? 'All' : '');
      }
    }
    if (count || (materialOnly && matchesPaperQuery(doi))) paperCounts.set(doi, count);
  }
  countingPaper = null;
  const publicationSortKey = c => {
    const years = matchedYears.get(c.id) ?? [];
    return sortMode === 'old' ? Math.min(...years) : -Math.max(...years);
  };
  const keys = {
    p: c => -c.p,
    sim: c => -(R.score.get(c.id) ?? 0) - c.p / 1e6,
    ic: c => bestIC.get(c.id) ?? Infinity,
  };
  const publicationKeys = keys[sortMode] ? null : new Map(rows.map(c => [c.id, publicationSortKey(c)]));
  const key = keys[sortMode] ?? (c => publicationKeys.get(c.id));
  rows.sort((a, b) => {
    const newFirst = Number(Boolean(activeNotification?.counts[b.id])) - Number(Boolean(activeNotification?.counts[a.id]));
    if (newFirst) return newFirst;
    const x = key(a), y = key(b);
    return x < y ? -1 : x > y ? 1 : 0;
  });
  return { paperDoi, customYears, rows, matchedIC, paperCounts, dataCounts, metals, nuclearity, composition, oxidation, weights, logpValues, meltingPoints, publicationCounts, journalCounts, scaffolds, cytotoxicity, showPapers };
}
function orderedPapers(paperCounts, order, metadata) {
  return [...paperCounts].sort(([a, aCount], [b, bCount]) =>
    (order === 'count' ? bCount - aCount : 0) || paperDateOrder(metadata[b]) - paperDateOrder(metadata[a]) || a.localeCompare(b));
}

if (typeof module !== 'undefined' && module.exports) module.exports = {
  catalogContext, catalogSources, catalogCriteria, searchCatalog, orderedPapers,
  ligandSearch, exactStructure, packFp, icInRange, hasICFilter, SCAFFOLDS,
  FILTER_KIND, CLINICAL_FILTERS, IC50_RANGES, LOGP_RANGES, MELTING_POINT_RANGES,
  WEIGHT_RANGES, PUBLICATION_PERIODS, STRUCTURE_MODES
};
