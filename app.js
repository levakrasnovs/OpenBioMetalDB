/* OpenBioMetalDB demo: home, catalog, compound page, paper page, data. Hash routing, data from index.json + c/<ID>.json */
const $ = (s, r = document) => r.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const fmt = (v, d = 1) => v == null || v === '' || isNaN(+v) ? (v ?? '–') : (+v).toFixed(d).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const formatCounterion = (salt, coefficient) => {
  if (!salt || !coefficient || coefficient === 1) return salt;
  const ratio = coefficient === 1 / 3 ? '1/3' : coefficient === 2 / 3 ? '2/3' : coefficient;
  return `${ratio} × (${salt})`;
};
const doi = d => `<a href="#/paper/${encodeURIComponent(d)}">${esc(d)}</a>`;
const extUrl = d => {
  const sourceUrl = PM[d]?.url;
  if (typeof sourceUrl === 'string' && sourceUrl.startsWith('https://')) return sourceUrl;
  if (d.startsWith('pmid_')) return 'https://pubmed.ncbi.nlm.nih.gov/' + d.slice(5) + '/';
  if (d.startsWith('urn:nbn:')) return 'https://nbn-resolving.org/' + d;
  return 'https://doi.org/' + d;
};
const doiExt = d => `<a href="${esc(extUrl(d))}" target="_blank" rel="noopener">${esc(extUrl(d))}</a>`;
const ccdcLink = code => `<a class="saltchip" href="https://www.ccdc.cam.ac.uk/structures/Search?Ccdcid=${encodeURIComponent(code)}&amp;DatabaseToSearch=Published" target="_blank" rel="noopener">${esc(code)}</a>`;
const tip = $('#tip');
const showTip = (e, html) => { tip.innerHTML = html; tip.style.opacity = 1; tip.style.left = Math.min(e.clientX + 14, innerWidth - 290) + 'px'; tip.style.top = e.clientY + 14 + 'px'; };
const hideTip = () => tip.style.opacity = 0;
function showMeasurementTip(event, html) {
  showTip(event, html);
  if (tip.getBoundingClientRect().bottom > innerHeight - 8) {
    tip.style.top = Math.max(8, event.clientY - tip.offsetHeight - 8) + 'px';
  }
}
function measurementDetails({ result, conditions, method, counterion, doi, year }) {
  const paper = PM[doi];
  const source = [paper?.j, year ?? paper?.y, doi].filter(Boolean).join(' · ');
  return [result, conditions, method, counterion && `Counterion: ${counterion}`, source].filter(Boolean);
}
function measurementTip(details) {
  const [result, ...rest] = details;
  return `<b>${esc(result)}</b>${rest.map(line => `<div>${esc(line)}</div>`).join('')}`;
}
const app = $('#app');
let IDX = null, BY = {}, PM = {};
const pAu = (m, n) => !m.a?.length ? '' : (n && m.a.length > n ? m.a.slice(0, n).join(', ') + ' et al.' : m.a.join(', '));
const tHtml = t => esc(String(t).replace(/\s+/g, ' ').replace(/\s*(<(?:sub|sup)>)\s*/g, '$1').replace(/\s*(<\/(?:sub|sup)>)/g, '$1').replace(/<\/sub>\s+(?=[(\[])/g, '</sub>')).replace(/&lt;(\/?)(i|b|sub|sup|em|strong)&gt;/gi, '<$1$2>').replace(/&lt;\/?[a-z:]+[^&]*?&gt;/gi, '');
const pRef = (d, n) => {
  const m = PM[d];
  if (!m) return `<b>${esc(d)}</b>`;
  const authors = pAu(m, n);
  const separator = authors ? (authors.endsWith('.') ? ' ' : '. ') : '';
  const date = formatPaperDate(m);
  return `<b>${tHtml(m.t || d)}</b><br>${esc(authors)}${separator}<i>${esc(m.j)}</i>${date ? ', ' + esc(date) : ''}`;
};
const cache = {};
async function loadCompound(id) {
  if (cache[id]) return cache[id];
  const response = await fetch(`c/${id}.json?v=98`);
  if (!response.ok) throw new Error(`Could not load ${id}`);
  return cache[id] = await response.json();
}

let mechanisticEvidenceLoading;
function loadMechanisticData() {
  if (!localOrcid) return null;
  mechanisticEvidenceLoading ??= fetch('mechanistic_evidence.json?v=20').then(response => {
    if (!response.ok) throw new Error('Could not load mechanistic evidence');
    return response.json();
  }).catch(() => {
    mechanisticEvidenceLoading = undefined;
    return null;
  });
  return mechanisticEvidenceLoading;
}

async function loadMechanisticEvidence(scope, key) {
  const data = await loadMechanisticData();
  if (data) biomolecules.index(data);
  return { rows: (data?.[scope][key] ?? []).map(i => data.rows[i]) };
}

/* theme */
const themeButton = $('#theme');
const updateThemeLabel = () => {
  const label = document.documentElement.dataset.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
  themeButton.setAttribute('aria-label', label);
  themeButton.title = label;
  themeButton.querySelector('.theme-label').textContent = label;
};
updateThemeLabel();
themeButton.onclick = () => {
  const cur = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = cur; try { localStorage.setItem('obmd-theme', cur); } catch (e) { }
  updateThemeLabel();
};

const menuToggle = $('#menu-toggle'), headerMenu = $('#header-menu');
const menuIsOpen = () => menuToggle.getAttribute('aria-expanded') === 'true';
const datasets = $('#datasets');
const closeMenu = () => {
  datasets.open = false;
  menuToggle.setAttribute('aria-expanded', 'false');
};
datasets.addEventListener('focusout', event => {
  if (event.relatedTarget && !datasets.contains(event.relatedTarget)) datasets.open = false;
});
menuToggle.onclick = () => menuToggle.setAttribute('aria-expanded', String(!menuIsOpen()));
document.addEventListener('click', event => {
  if (!event.target.closest('#datasets') || event.target.closest('#datasets a')) datasets.open = false;
  if (menuIsOpen() && (!event.target.closest('#header-menu, #menu-toggle') || event.target.closest('#header-menu a'))) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (datasets.open) {
    datasets.open = false;
    datasets.querySelector('summary').focus();
    return;
  }
  if (!menuIsOpen()) return;
  closeMenu();
  menuToggle.focus();
});
addEventListener('hashchange', closeMenu);
matchMedia('(max-width: 900px)').addEventListener('change', closeMenu);

const localOrcid = !document.documentElement.hasAttribute('data-public-build')
  && ['127.0.0.1', 'localhost'].includes(location.hostname);
const loginButton = $('#login');
const account = $('#account');
let orcidProfile = localOrcid ? undefined : null;

function renderOrcidProfile(profile) {
  orcidProfile = profile;
  account.hidden = !profile;
  loginButton.hidden = !localOrcid || Boolean(profile);
  if (profile) $('#account-label').textContent = profile.name || 'My account';
  if (location.hash === '#/account') accountPage();
  showSearchAlertAccount(profile);
}

function accountPage() {
  scrollTo(0, 0);
  if (!orcidProfile) {
    app.innerHTML = `<section class="page account-page"><h1>My account</h1>
      ${orcidProfile === undefined ? '<p role="status">Loading…</p>'
        : localOrcid ? '<button class="btn" type="button" id="account-login">Login with ORCID</button>'
        : '<p>ORCID sign-in is available on the local catalog.</p>'}
    </section>`;
    if ($('#account-login')) $('#account-login').onclick = loginWithOrcid;
    return;
  }
  app.replaceChildren($('#account-page-template').content.cloneNode(true));
  $('#account-name').textContent = orcidProfile.name || 'ORCID account';
  const orcidLink = $('#account-orcid');
  orcidLink.querySelector('span').textContent = orcidProfile.orcid;
  orcidLink.href = `https://sandbox.orcid.org/${encodeURIComponent(orcidProfile.orcid)}`;
  $('#account-logout').onclick = logoutOrcid;
  setupDisplayName();

  const form = $('#account-affiliation');
  const edit = $('#account-edit-affiliation');
  const controls = $('#account-affiliation-controls');
  const query = $('#account-ror-query');
  const results = $('#account-ror-results');
  const status = $('#account-ror-status');
  const name = $('#account-ror-name');
  const link = $('#account-ror-link');
  const source = $('#account-ror-source');
  const reset = $('#account-ror-remove');

  function showAffiliationEditor(open) {
    form.hidden = !open;
    edit.setAttribute('aria-expanded', String(open));
    edit.textContent = open ? 'Cancel' : 'Edit affiliation';
    if (open) query.focus();
    else edit.focus();
  }

  edit.onclick = () => {
    status.textContent = '';
    showAffiliationEditor(form.hidden);
  };

  function renderAffiliation(affiliation) {
    name.hidden = Boolean(affiliation?.id);
    name.textContent = affiliation?.name || 'No affiliation added';
    link.hidden = !affiliation?.id;
    link.textContent = affiliation?.name || '';
    if (affiliation?.id) link.href = `https://ror.org/${encodeURIComponent(affiliation.id)}`;
    else link.removeAttribute('href');
    source.textContent = affiliation
      ? [affiliation.location, affiliation.source === 'orcid' ? 'From ORCID' : 'Selected from ROR'].filter(Boolean).join(' · ')
      : '';
    reset.hidden = affiliation?.source !== 'ror' || affiliation.has_orcid_affiliation;
  }

  async function affiliationRequest(url, options, apply) {
    controls.disabled = true;
    try {
      const response = await fetch(url, options);
      if (response.status === 401) {
        renderOrcidProfile(null);
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load the affiliation.');
      apply(data);
    } catch (error) {
      status.textContent = error.message || 'Could not load the affiliation.';
    } finally {
      controls.disabled = false;
    }
  }

  function saveAffiliation(id) {
    status.textContent = '';
    return affiliationRequest('/api/orcid/affiliation', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ror: id })
    }, ({ affiliation }) => {
      if (orcidProfile) orcidProfile.affiliation = affiliation;
      renderAffiliation(affiliation);
      results.replaceChildren();
      results.hidden = true;
      query.value = '';
      if (!form.hidden) showAffiliationEditor(false);
      status.textContent = id ? 'Affiliation saved.' : affiliation ? 'ORCID affiliation restored.' : 'Affiliation removed.';
    });
  }

  reset.onclick = () => saveAffiliation(null);
  form.onsubmit = event => {
    event.preventDefault();
    results.replaceChildren();
    results.hidden = true;
    status.textContent = 'Searching ROR…';
    affiliationRequest('/api/orcid/ror?' + new URLSearchParams({ q: query.value.trim() }), {}, ({ organizations }) => {
      for (const organization of organizations) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn ghost';
        button.textContent = organization.name;
        if (organization.location) {
          const locationLabel = document.createElement('small');
          locationLabel.textContent = organization.location;
          button.append(locationLabel);
        }
        button.onclick = () => saveAffiliation(organization.id);
        item.append(button);
        results.append(item);
      }
      results.hidden = !organizations.length;
      status.textContent = organizations.length ? 'Select an organization.' : 'No organizations found.';
    });
  };
  renderAffiliation(orcidProfile.affiliation);
  setupDownloadHistory();
  renderSavedSearches();
}

function setupDisplayName() {
  const form = $('#account-name-form');
  const edit = $('#account-edit-name');
  const input = $('#account-display-name');
  const save = $('#account-save-name');
  const cancel = $('#account-cancel-name');
  const status = $('#account-name-status');

  function showEditor(open) {
    form.hidden = !open;
    edit.setAttribute('aria-expanded', String(open));
    if (open) {
      input.value = orcidProfile.name || '';
      input.focus();
    } else edit.focus();
  }

  async function saveName(value) {
    save.disabled = cancel.disabled = edit.disabled = input.disabled = true;
    status.textContent = '';
    try {
      const response = await fetch('/api/orcid/display-name', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: value })
      });
      if (!form.isConnected) return;
      if (response.status === 401) {
        renderOrcidProfile(null);
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save your name.');
      Object.assign(orcidProfile, data);
      $('#account-name').textContent = data.name || 'ORCID account';
      $('#account-label').textContent = data.name || 'My account';
      status.textContent = 'Display name saved.';
      edit.disabled = false;
      showEditor(false);
    } catch (error) {
      status.textContent = error.message || 'Could not save your name.';
    } finally {
      save.disabled = cancel.disabled = edit.disabled = input.disabled = false;
    }
  }

  edit.onclick = () => {
    status.textContent = '';
    showEditor(form.hidden);
  };
  cancel.onclick = () => {
    status.textContent = '';
    showEditor(false);
  };
  form.onsubmit = event => {
    event.preventDefault();
    saveName(input.value);
  };
}

function setupDownloadHistory() {
  const list = $('#account-downloads');
  const status = $('#account-download-status');
  const more = $('#account-download-more');
  const dateFormat = new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  });
  let page = 0;
  let before = '';

  async function load() {
    more.disabled = true;
    status.textContent = 'Loading downloads…';
    try {
      const params = new URLSearchParams({ page, before });
      const response = await fetch('/api/orcid/downloads?' + params, { cache: 'no-store' });
      if (!list.isConnected) return;
      if (response.status === 401) {
        renderOrcidProfile(null);
        return;
      }
      if (!response.ok) throw new Error('Could not load downloads.');
      const data = await response.json();
      const entries = document.createDocumentFragment();
      for (const download of data.downloads) {
        const row = document.createElement('li');
        const filename = document.createElement('span');
        filename.textContent = download.filename;
        const time = document.createElement('time');
        time.dateTime = download.exported_at;
        time.textContent = dateFormat.format(new Date(download.exported_at));
        row.append(filename, time);
        entries.append(row);
      }
      list.append(entries);
      before = data.before;
      page = data.next_page;
      list.hidden = !list.childElementCount;
      status.textContent = list.hidden ? 'No CSV downloads yet.' : '';
      more.textContent = 'Load more';
      more.hidden = page === null;
    } catch {
      status.textContent = 'Could not load downloads.';
      more.textContent = 'Retry';
      more.hidden = false;
    } finally {
      more.disabled = false;
    }
  }

  more.onclick = load;
  load();
}

async function getOrcidStatus() {
  const response = await fetch('/api/orcid/status', { cache: 'no-store' });
  if (!response.ok) throw new Error('ORCID unavailable');
  return response.json();
}

if (localOrcid) {
  const refreshProfile = () => getOrcidStatus()
    .then(({ profile }) => renderOrcidProfile(profile)).catch(() => renderOrcidProfile(null));
  refreshProfile();
  addEventListener('pageshow', event => { if (event.persisted) refreshProfile(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshSearchAlerts(); });
  setInterval(() => { if (!document.hidden) refreshSearchAlerts(); }, 60000);
}

loginButton.onclick = loginWithOrcid;

async function loginWithOrcid(event) {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    if (!(await getOrcidStatus()).enabled) throw new Error('ORCID unavailable');
    startOrcidLogin();
  } catch {
    window.alert('ORCID Sandbox is not configured on this local server.');
  } finally {
    button.disabled = false;
  }
}

async function logoutOrcid(event) {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const response = await fetch('/auth/orcid/logout', { method: 'POST' });
    if (!response.ok || (await response.json()).profile) throw new Error('Logout failed');
    renderOrcidProfile(null);
    ($('#account-login') || loginButton).focus();
  } catch {
    window.alert('Could not log out. Please try again.');
  } finally {
    button.disabled = false;
  }
}

function startOrcidLogin() {
  location.assign('/auth/orcid/login?' + new URLSearchParams({ route: location.hash || '#/' }));
}

const LD50 = 'LD₅₀';
const KIND = { efficacy: 'TGI', toxicity: `${LD50}/MTD`, pk: 'PK', survival: 'Survival', organs: 'Organs', biodist: 'Biodist', ic50: 'IC50', logp: 'logP', biomarkers: 'Biomarkers', solubility: 'Solubility', stability: 'Stability' };
const DATA_SECTIONS = { efficacy: '#bEff', toxicity: '#bTox', pk: '#bPK', survival: '#bSurv', organs: '#bOrg', biodist: '#bBio', ic50: '#ic', logp: '#lp', biomarkers: '#bSafety', solubility: '#solubility', stability: '#stability' };
const COMPOUND_DATA_ORDER = ['ic50', 'photo', 'logp', 'efficacy', 'toxicity', 'pk', 'survival', 'organs', 'biodist', 'biomarkers', 'solubility'];
const IC50_DARK = 'IC50_Dark(M*10^-6)';
const IC50_LIGHT = 'IC50_Light(M*10^-6)';
const cytoType = row => row.Type || 'IC50';
const cytoLabel = type => type.replace(/50$/, '₅₀');
const cytoCounts = compound => compound.cyto_types ?? { IC50: compound.k.ic50 || 0 };
const isCellular50 = type => /^[a-z]+50$/i.test(type);
const controlHref = comparison => `#/c/${encodeURIComponent(comparison.compound_id)}`;
const PHOTO_LABEL = 'Photocytotoxicity';
const PHOTO_SHORT_LABEL = 'Photo';
const DATA_ICONS = {
  efficacy: '🐁', photo: '🌞', logp: '💧', ic50: '🧫', mp: '🌡️', solubility: '💦', stability: '⚗️',
  toxicity: '⚠️', pk: '⏱️', survival: '❤️', organs: '🫀', biodist: '📍', biomarkers: '🔬', mechanistic: '🎯',
  fda: '💊', approved: '💊', jp: '🇯🇵', cn: '🇨🇳', trials: '🧪',
};
const APPROVAL_LABELS = { fda: 'FDA approved', jp: 'Approved in Japan', cn: 'Approved in China' };
const APPROVAL_KINDS = Object.keys(APPROVAL_LABELS);
const CLINICAL_LABELS = { ...APPROVAL_LABELS, trials: 'Clinical trials' };
const clinicalPhaseLabel = phase => phase ? `Max phase ${esc(phase)}` : CLINICAL_LABELS.trials;
const dataIcon = kind => DATA_ICONS[kind] ? `<span aria-hidden="true">${DATA_ICONS[kind]}</span> ` : '';
const SECTION_DATA_KIND = { ic: 'ic50', photo: 'photo', iv: 'efficacy', lp: 'logp', mp: 'mp', solubility: 'solubility', stability: 'stability', mechanistic: 'mechanistic' };
const sectionIcon = id => dataIcon(SECTION_DATA_KIND[id]);
const IV = ['efficacy', 'survival', 'toxicity', 'pk', 'biodist', 'organs', 'biomarkers'];
const hasIV = c => IV.some(k => c.k[k]);
const label = c => c.name ?? c.id;
const gzipStructures = document.documentElement.dataset.structureEncoding === 'gzip';
const structureUrl = id => `s/${encodeURIComponent(id)}.svg${gzipStructures ? '.gz' : ''}?v=20261221-ring-repairs-4`;

if (gzipStructures) {
  const visibleStructures = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      visibleStructures.unobserve(target);
      target.load();
    }
  }, { rootMargin: '200px' });

  customElements.define('obmd-structure', class extends HTMLElement {
    connectedCallback() {
      if (this.hasAttribute('data-lazy')) visibleStructures.observe(this);
      else this.load();
    }

    disconnectedCallback() {
      visibleStructures.unobserve(this);
      this.request?.abort();
      this.request = undefined;
      if (this.imageUrl) URL.revokeObjectURL(this.imageUrl);
      this.imageUrl = undefined;
    }

    async load() {
      const request = new AbortController();
      this.request = request;
      try {
        const response = await fetch(structureUrl(this.dataset.id), { signal: request.signal });
        if (!response.ok) throw new Error('Structure unavailable');
        const bytes = new Uint8Array(await response.arrayBuffer());
        // A server may already have decoded the gzip under Content-Encoding.
        let body = new Blob([bytes], { type: 'image/svg+xml' });
        if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
          const stream = body.stream().pipeThrough(new DecompressionStream('gzip'));
          body = await new Response(stream, { headers: { 'Content-Type': 'image/svg+xml' } }).blob();
        }
        if (request.signal.aborted) return;
        const image = new Image();
        image.alt = this.dataset.alt;
        image.onerror = () => this.showMissing();
        this.imageUrl = URL.createObjectURL(body);
        image.src = this.imageUrl;
        this.replaceChildren(image);
      } catch {
        if (!request.signal.aborted) this.showMissing();
      }
    }

    showMissing() {
      const message = document.createElement('span');
      message.textContent = 'No structure';
      this.replaceChildren(message);
    }
  });
}

function structureImage(id, alt = '', lazy = true) {
  return gzipStructures
    ? `<obmd-structure class="struct" data-id="${esc(id)}" data-alt="${esc(alt)}"${lazy ? ' data-lazy' : ''}></obmd-structure>`
    : `<div class="struct"><img${lazy ? ' loading="lazy"' : ''} src="${structureUrl(id)}" alt="${esc(alt)}" onerror="this.outerHTML='<span>No structure</span>'"></div>`;
}
const metalsOf = m => [...new Set(String(m ?? '').split(/[-;,|]/).map(s => s.trim()).filter(Boolean))];

const STABILITY_STATUS_LABELS = {
  stable: 'Stable',
  unstable: 'Unstable',
  precipitation: 'Precipitation / aggregation',
  intended_activation: 'Intended activation',
  mixed: 'Mixed',
};
const STABILITY_STAGE_LABELS = {
  stock_solvent: 'Stock solvent',
  aqueous_or_bio_medium: 'Aqueous / biological medium',
  chemical_challenge: 'Chemical challenge',
  photo_challenge: 'Photo challenge',
  cell_extract: 'Cell extract',
};
const STABILITY_EVIDENCE_LABELS = {
  structural_direct: 'Direct structural evidence',
  chromatographic: 'Chromatographic evidence',
  spectroscopic_or_bulk: 'Spectroscopic / bulk evidence',
};
const stabilityLabel = (labels, value) => labels[value] ?? String(value ?? '').replaceAll('_', ' ');
const stabilityStatus = status => Object.hasOwn(STABILITY_STATUS_LABELS, status) ? status : '';

function card(c, o = {}) {
  const s = [];
  for (const [kind, name] of Object.entries(CLINICAL_LABELS)) {
    if (c.clinical?.[kind]) {
      const badge = kind === 'trials' ? clinicalPhaseLabel(c.clinical.max_phase) : name;
      s.push(`<span class="ms clinical-${kind}">${dataIcon(kind)}${badge}</span>`);
    }
  }
  if (o.sim != null) s.push(`<span class="ms sim">sim ${o.sim.toFixed(2)}</span>`);
  if (!o.icMatch) {
    const counts = cytoCounts(c);
    const count = counts.IC50 || 0;
    if (count) {
      const lineCount = c.cell_line_count;
      const lines = lineCount ? ` · ${lineCount.toLocaleString('en')} cell line${lineCount === 1 ? '' : 's'}` : '';
      s.push(`<span class="ms ic">${dataIcon('ic50')}${count.toLocaleString('en')} IC₅₀ value${count === 1 ? '' : 's'}${lines}</span>`);
    } else if (Object.values(counts).some(n => n > 0)) {
      s.push(`<span class="ms ic">${dataIcon('ic50')}Cytotoxicity</span>`);
    }
  }
  if (c.k.photo) s.push(`<span class="ms ic">${dataIcon('photo')}${PHOTO_SHORT_LABEL}</span>`);
  if (c.k.efficacy) s.push(`<span class="ms iv">${dataIcon('efficacy')}in vivo</span>`);
  if (c.k.pk) s.push(`<span class="ms iv">${dataIcon('pk')}PK</span>`);
  if (c.ld50_mtd) s.push(`<span class="ms iv">${dataIcon('toxicity')}${KIND.toxicity}</span>`);
  if (c.k.logp) s.push(`<span class="ms lp">${dataIcon('logp')}logP</span>`);
  if (c.k.solubility) s.push(`<span class="ms">${dataIcon('solubility')}Solubility</span>`);
  if (c.k.mp) s.push(`<span class="ms" title="Melting Point">${dataIcon('mp')}MP</span>`);
  return `<a class="card" href="#/c/${c.id}">${structureImage(c.id, label(c))}<div class="meta">
    <div class="oid">${c.id} · ${esc(c.m)}</div>
    ${c.name || c.f ? `<div class="nm" title="${esc(c.name || c.f)}">${c.name ? esc(c.name) : ionFormula(c.f)}</div>` : ''}
    ${o.alert ? `<div class="catalog-new-data"><strong>${alertQuantity(measurementCount(o.alert), 'new measurement')}</strong>
      <small>${Object.entries(o.alert.kinds).map(([kind, count]) => `${count} ${kind === 'ic50' ? 'cytotoxicity' : esc(FILTER_KIND[kind] || kind)}`).join(' · ')}${o.alert.new ? ' · New complex' : ''}</small>
      ${(o.alert.cytotoxicity || []).map(([type, sign, value, line, hours]) =>
        `<small>${esc(cytoLabel(type))} ${esc(sign)}${icMatchNumber.format(value)} µM · ${esc(line)}${hours == null ? '' : ` · ${esc(hours)} h`}</small>`).join('')}</div>` : ''}
    ${o.icMatch ?? ''}
    <div class="mini-stats">${s.join('')}<span class="ms">${c.p}${o.icMatch ? ' total' : ''} paper${c.p === 1 ? '' : 's'}</span></div></div></a>`;
}

/* ---------- routing ---------- */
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
const followsLink = event => !event.defaultPrevented && event.button === 0 &&
  !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
let stopSectionTracking;
async function route() {
  stopSectionTracking?.();
  stopSectionTracking = null;
  hideTip();
  if (location.hash === '#/account') return accountPage();
  if (!IDX) { IDX = await fetch('index.json?v=103').then(r => r.json()); IDX.compounds.forEach(c => BY[c.id] = c); PM = await fetch('paper_meta.json?v=10').then(r => r.json()).catch(() => ({})); }
  const h = location.hash.slice(1) || '/';
  const [encodedPath, qs] = h.split('?'); const path = decodeURIComponent(encodedPath); const q = new URLSearchParams(qs || '');
  highlightNavigation(path, q);
  if (path.startsWith('/c/')) {
    const source = path.slice(3);
    const canonical = IDX.compound_aliases?.[source] ?? source;
    if (canonical !== source) history.replaceState(history.state, '', `#/c/${encodeURIComponent(canonical)}${qs ? '?' + qs : ''}`);
    return compoundPage(canonical);
  }
  if (path.startsWith('/paper/')) {
    const source = path.slice(7);
    const canonical = canonicalPaperDoi(source);
    if (canonical !== source) history.replaceState(null, '', `#/paper/${encodeURIComponent(canonical)}${qs ? '?' + qs : ''}`);
    return paperPage(canonical);
  }
  if (path === '/biomolecules' && localOrcid) {
    const hash = location.hash;
    const data = await loadMechanisticData();
    if (hash === location.hash) biomolecules.page(data, q);
    return;
  }
  if (path === '/compounds') {
    const hash = location.hash;
    const mechanistic = await loadMechanisticData();
    if (location.hash === hash) return catalog(q, mechanistic);
    return;
  }
  if (path === '/atlas') return atlasPage(q);
  if (path === '/atlas/trxr') return trxrPage(q);
  if (path === '/data') return dataPage();
  if (path === '/account') return accountPage();
  if (path === '/related-research') return relatedResearchPage();
  const hash = location.hash;
  const evidence = await loadMechanisticData();
  if (location.hash === hash) { scrollTo(0, 0); home(evidence); }
}
addEventListener('hashchange', route);
route();

const counter = (b, target) => { const t0 = performance.now(); const step = t => { const p = Math.min(1, (t - t0) / 1500); b.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString('en'); if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };

const datasetInfo = {
  ic50: ['Cytotoxicity', 'Cellular IC₅₀ values by cell line and exposure time.'],
  photo: ['Photocytotoxicity', 'Activity under irradiation and in the dark.'],
  invivo: ['In vivo studies', 'Efficacy, safety and drug distribution in animal models.'],
  mechanistic: ['Mechanistic evidence', 'Biomolecular interactions and cellular responses.'],
  logp: ['Lipophilicity', 'Experimental logP and logD values.'],
  solubility: ['Solubility', 'Solubility measurements in different media.'],
  stability: ['Chemical stability', 'Changes in solution over time.'],
  mp: ['Melting points', 'Melting points reported without a decomposition qualifier.'],
  efficacy: ['Antitumor efficacy'], survival: ['Survival'], toxicity: ['Acute toxicity'],
  pk: ['Pharmacokinetics'], biodist: ['Biodistribution'], organs: ['Organ toxicity'], biomarkers: ['Safety biomarkers'],
};
const datasetURL = key => '#/compounds?has=' + key;
const datasetIcon = key => dataIcon(key === 'invivo' ? 'efficacy' : key);
const visibleDataset = key => key !== 'mechanistic' || localOrcid;
const propertyKeys = ['logp', 'solubility', 'stability', 'mp'];
$('#dataset-links').innerHTML = [
  ['Biological activity', ['ic50', 'photo', 'mechanistic']],
  ['Physicochemical properties', propertyKeys],
  ['In vivo studies', ['invivo', ...IV]],
].map(([group, keys]) => `<div><strong>${group}</strong>${keys.filter(visibleDataset).map(key =>
  `<a href="${datasetURL(key)}">${datasetIcon(key)}${key === 'invivo' ? 'All in vivo data' : datasetInfo[key][0]}</a>`).join('')}</div>`).join('');

function highlightNavigation(path, q) {
  const papers = q.get('view') === 'papers';
  const filtered = path === '/compounds' && !papers && q.has('has');
  const current = path === '/compounds' ? papers ? '#/compounds?view=papers' :
    filtered ? datasetURL(q.get('has')) : '#/compounds' : '#' + path;
  datasets.querySelector('summary').classList.toggle('on', filtered);
  headerMenu.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === current));
}

/* ---------- home ---------- */
function home(evidence) {
  const S = IDX.stats, C = IDX.compounds;
  const datasetCards = keys => keys.filter(visibleDataset)
    .filter(key => key !== 'mechanistic' || evidence).map(key => {
      const [name, description] = datasetInfo[key];
      const count = C.filter(c => hasData(c, key, evidence)).length;
      return `<a class="dset" href="${datasetURL(key)}"><h4>${datasetIcon(key)}${name}</h4>
        <p>${description}</p><div><b>${count.toLocaleString('en')}</b><small>compounds</small></div></a>`;
    }).join('');
  const recentPapers = Object.keys(IDX.papers).filter(doi => paperDate(PM[doi]))
    .sort(comparePaperDates).slice(0, 5);
  app.innerHTML = `
  <section class="hero">
    <div class="hero-text">
      <h1>Explore<br><span class="grad">metal complexes</span></h1>
      <p class="lede">Chemical structures, physicochemical properties, <i>in vitro</i> activity and <i>in vivo</i> efficacy curated from primary research articles.</p>
      <form class="bigsearch" id="bs"><input type="search" id="bsq" placeholder="Name, OBMD ID, DOI…"><button>Search</button></form>
      <p class="hint">Try <a data-q="cisplatin">cisplatin</a> · <a data-q="NAMI-A">NAMI-A</a> · <a data-q="OBMD000028">OBMD000028</a> · <a data-q="Ir">Ir</a></p>
      <div class="home-actions"><a class="btn ghost" href="#/compounds?draw=1">✎ Draw structure</a><a href="#/compounds">Browse compounds →</a></div>
    </div>
    <div class="hero-mouse">
      <div class="orbit">${['Pt', 'Ru', 'Ir', 'Au', 'Cu', 'Os'].map((m, i) => `<span class="el" style="--a:${i * 60}deg">${m}</span>`).join('')}</div>
      <svg viewBox="0 0 600 340" class="mouse breathe"><use href="#mouse"/><circle cx="232" cy="122" r="26" fill="url(#tumorGrad)" class="hero-tumor"/></svg>
    </div>
  </section>
  <section class="panel home-stats" aria-label="Dataset statistics">
    <div class="counters c5">
      <a href="#/compounds"><b data-n="${S.compounds}">0</b><span>unique complexes</span></a>
      <a href="#/compounds?has=ic50"><b data-n="${S.ic50}">0</b><span>IC₅₀ values</span></a>
      <a href="#/compounds?has=logp"><b data-n="${S.logp}">0</b><span>logP / logD values</span></a>
      <a href="#/compounds?has=efficacy"><b data-n="${S.efficacy}">0</b><span>in vivo efficacy records</span></a>
      <a href="#/compounds?view=papers"><b data-n="${S.papers}">0</b><span>papers</span></a>
    </div>
  </section>
  <section class="panel home-datasets">
    <div class="sec-head"><h2>Explore datasets</h2></div>
    <section class="dataset-group home-activity" aria-labelledby="activity-title">
      <h3 id="activity-title">Biological Activity</h3>
      <div class="dsets">${datasetCards(['ic50', 'photo', 'invivo', 'mechanistic'])}</div>
    </section>
    <section class="dataset-group home-properties" aria-labelledby="properties-title">
      <h3 id="properties-title">Physicochemical Properties</h3>
      <div class="dsets">${datasetCards(propertyKeys)}</div>
    </section>
  </section>
  <section class="panel home-featured">
    <div class="sec-head"><h2>Most-studied complexes</h2>
      <p>Ranked by publication count among complexes with cytotoxicity, lipophilicity and in vivo data.</p></div>
    <div class="grid" id="feat"></div>
  </section>
  ${recentPapers.length ? `<section class="panel home-papers" aria-labelledby="latest-papers">
    <div class="home-papers-heading">
      <h2 id="latest-papers">Latest papers</h2>
      <a class="btn ghost" href="#/compounds?view=papers">View all papers</a>
    </div>
    <div class="catalog-paper-results">${recentPapers.map(doi => paperResultRow(doi, IDX.papers[doi].length)).join('')}</div>
  </section>` : ''}`;
  app.querySelectorAll('[data-n]').forEach(b => counter(b, +b.dataset.n));
  $('#bs').onsubmit = e => { e.preventDefault(); go($('#bsq').value); };
  app.querySelectorAll('.hint a').forEach(a => a.onclick = () => go(a.dataset.q));
  const score = c => (hasIV(c) ? 1 : 0) + (c.k.ic50 ? 1 : 0) + (c.k.logp ? 1 : 0);
  $('#feat').innerHTML = C.filter(c => score(c) === 3).sort((a, b) => b.p - a.p).slice(0, 5).map(card).join('');
}
function go(q) {
  q = (q || '').trim(); if (!q) return;
  const id = q.toUpperCase();
  if (BY[id]) location.hash = '/c/' + id;
  else location.hash = '/compounds?q=' + encodeURIComponent(q);
}

/* ---------- chemistry in the browser (RDKit.js), loaded on first structure search ---------- */
const RDV = 'https://unpkg.com/@rdkit/rdkit@2025.3.4-1.0.0/dist/';
let RD = null, LIG = null, rdkitLoading = null;
const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
async function loadRDKit() {
  if (RD) return RD;
  rdkitLoading ??= loadScript(RDV + 'RDKit_minimal.js')
    .then(() => initRDKitModule({ locateFile: () => RDV + 'RDKit_minimal.wasm' }))
    .catch(error => { rdkitLoading = null; throw error; });
  return RD = await rdkitLoading;
}
async function chem() {
  await loadRDKit();
  if (!LIG) {
    LIG = await fetch('ligands.json?v=32').then(r => r.json());
    LIG.bits = LIG.fp.map(b => Uint8Array.from(atob(b), ch => ch.charCodeAt(0)));
    LIG.mol = []; LIG.scm = [];
  }
}
const hasDativeBonds = smiles => /->|<-/.test(smiles);
async function loadEditorLayout(smiles) {
  try {
    const response = await fetch('api/layout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ smiles }),
      signal: AbortSignal.timeout(15000),
    });
    if (response.ok) return (await response.json()).molfile;
  } catch {
    // The catalog can also be hosted as static files.
  }
  return null;
}
let complexIndexLoading;
function loadComplexIndex() {
  complexIndexLoading ??= fetch('complexes.json?v=18').then(response => {
    if (!response.ok) throw new Error('The complex search index could not load.');
    return response.json();
  }).catch(error => { complexIndexLoading = null; throw error; });
  return complexIndexLoading;
}
let scaffoldLayoutsLoading;
function loadScaffoldLayouts() {
  scaffoldLayoutsLoading ??= fetch('scaffold_layouts.json?v=22f3dcfe3955').then(response => {
    if (!response.ok) throw new Error('Could not load scaffold layouts.');
    return response.json();
  }).catch(error => { scaffoldLayoutsLoading = null; throw error; });
  return scaffoldLayoutsLoading;
}
async function exactComplexSearch(smiles) {
  const rdkit = await loadRDKit();
  const molecule = rdkit.get_mol(smiles);
  if (!molecule) throw new Error('Invalid complex SMILES');
  let key;
  try { key = molecule.get_smiles(); } finally { molecule.delete(); }
  const index = await loadComplexIndex();
  return { ids: new Set(Object.hasOwn(index, key) ? index[key] : []), score: null, metalWarn: [] };
}
async function coreSearch(smiles) {
  const response = await fetch('api/coordination-core', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ smiles }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(data?.ids)) {
    throw new Error(data?.error ?? 'Coordination core search is unavailable on this server.');
  }
  return { ids: new Set(data.ids), score: null, metalWarn: [] };
}
const POP = Uint8Array.from({ length: 256 }, (_, i) => { let c = 0; while (i) { c += i & 1; i >>= 1; } return c; });
const packFp = s => Uint8Array.from({ length: s.length / 8 }, (_, k) => parseInt(s.substr(k * 8, 8), 2));
const tanimoto = (a, b) => { let x = 0, u = 0; for (let i = 0; i < a.length; i++) { x += POP[a[i] & b[i]]; u += POP[a[i] | b[i]]; } return u ? x / u : 0; };
const ligMol = i => LIG.mol[i] || (LIG.mol[i] = RD.get_mol(LIG.s[i]));
const ligScaf = i => LIG.scm[i] || (LIG.scm[i] = LIG.sc[i] ? RD.get_mol(LIG.sc[i]) : ligMol(i));
const hit = (m, q) => m && m.is_valid() && m.get_substruct_match(q) !== '{}';
const same = (a, b) => hit(a, b) && hit(b, a);
const METALS = new Set('Li Na K Be Mg Ca Sr Ba Al Ga In Tl Ge Sn Pb Sb Bi Sc Ti V Cr Mn Fe Co Ni Cu Zn Y Zr Nb Mo Tc Ru Rh Pd Ag Cd Hf Ta W Re Os Ir Pt Au Hg La Ce Pr Nd Sm Eu Gd Tb Dy Ho Er Tm Yb Lu'.split(' '));
function editorMolfile(rdkit, molecule, molfile) {
  const canonical = molecule.get_smiles();
  const preservesStructure = block => {
    const restored = rdkit.get_mol(block);
    try { return restored?.get_smiles() === canonical; } finally { restored?.delete(); }
  };
  // Ketcher may turn the explicit valence on a metal into implicit hydrogens.
  const withoutMetalValence = molfile.replace(/^M  V30 \d+ ([A-Z][a-z]?) .+$/gm, (line, element) =>
    METALS.has(element) ? line.replace(/ VAL=\d+\b/, '') : line);
  if (withoutMetalValence !== molfile && preservesStructure(withoutMetalValence)) {
    return { molfile: withoutMetalValence, preserved: true };
  }
  return { molfile, preserved: preservesStructure(molfile) };
}
/* Bemis-Murcko scaffold, same rule as RDKit MurckoScaffold: strip side chains, keep =X on ring/linker atoms */
function scaffoldOf(mol) {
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
/* returns {ids:Set, score:Map|null} in the Streamlit sense: every query ligand must be present */
async function structureSearch(smi, mode, thr) {
  if (mode === 'complex') return exactComplexSearch(smi);
  if (mode === 'core') return coreSearch(smi);
  await chem();
  const frags = smi.split('.').map(s => s.trim()).filter(Boolean);
  const qs = frags.map(s => RD.get_mol(s));
  if (!qs.length || qs.some(q => !q || !q.is_valid())) throw new Error('Invalid SMILES');
  const metalWarn = [...new Set(frags.flatMap(s => (s.match(/[A-Z][a-z]?/g) || []).filter(x => METALS.has(x))))];
  const L = LIG.s.length;
  if (mode === 'sim') {
    const whole = RD.get_mol(smi), qfp = packFp(whole.get_rdkit_fp(JSON.stringify({ minPath: 1, maxPath: 7, nBits: 2048 })));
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
      const qsc = scaffoldOf(q) || q, sn = [qsc.get_num_atoms(), qsc.get_num_bonds()];
      for (let i = 0; i < L; i++) { const n = LIG.sc[i] ? LIG.sn[i] : LIG.n[i]; if (n[0] === sn[0] && n[1] === sn[1] && same(ligScaf(i), qsc)) LIG.ids[i].forEach(x => got.add(x)); }
    } else {
      for (let i = 0; i < L; i++) if (LIG.n[i][0] >= qn[0] && hit(ligMol(i), q)) LIG.ids[i].forEach(x => got.add(x));
    }
    ids = ids ? new Set([...ids].filter(x => got.has(x))) : got;
  }
  return { ids, score: null, metalWarn };
}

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
const VISIBLE_SCAFFOLDS = 3;
const FILTER_KIND = { ...KIND, invivo: 'In vivo', efficacy: 'Antitumor efficacy', organs: 'Organ toxicity', biomarkers: 'Safety biomarkers', biodist: 'Biodistribution', pk: 'Pharmacokinetics', ic50: 'IC₅₀', photo: PHOTO_SHORT_LABEL, mp: 'MP', mechanistic: 'Mechanistic' };
const FILTER_DATA_ORDER = [...COMPOUND_DATA_ORDER, 'stability', 'mp'];
const FILTER_TITLES = { ic50: 'Includes all cellular endpoints with a 50 index', mp: 'Melting points without a decomposition qualifier', stability: 'Experimental stability observations' };
function paperDataBadges(doi, kinds = IDX.paper_data?.[doi]) {
  if (!kinds?.length) return '';
  return `<span class="mini-stats">${[...FILTER_DATA_ORDER, 'mechanistic'].filter(kind => kinds.includes(kind)).map(kind => {
    const color = kind === 'ic50' || kind === 'photo' ? ' ic' : kind === 'logp' ? ' lp' : IV.includes(kind) ? ' iv' : '';
    const title = kind === 'ic50' ? 'Cytotoxicity' : FILTER_KIND[kind];
    return `<span class="ms${color}">${dataIcon(kind)}${title}</span>`;
  }).join('')}</span>`;
}
const CLINICAL_FILTERS = { approved: 'Approved', trials: CLINICAL_LABELS.trials };
let cachedStructureSearch;
const OXIDATION_ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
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
const comparePaperDates = (a, b) => paperDateOrder(PM[b]) - paperDateOrder(PM[a]) || a.localeCompare(b);
const fullPaperDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});
const monthPaperDate = new Intl.DateTimeFormat('en-GB', {
  month: 'short', year: 'numeric', timeZone: 'UTC',
});
function formatPaperDate(meta) {
  const date = paperDate(meta);
  if (date.length <= 4) return date;
  const formatter = date.length === 7 ? monthPaperDate : fullPaperDate;
  return formatter.format(new Date(date));
}
function paperResultRow(doi, count, matching = false) {
  const meta = PM[doi];
  const citation = [meta && pAu(meta, 3), meta?.j, formatPaperDate(meta)].filter(Boolean).join(' · ');
  const compounds = matching ? 'matching complex' : 'compound';
  return `<a class="catalog-paper-row" href="#/paper/${encodeURIComponent(doi)}">
    <strong>${tHtml(meta?.t || doi)}</strong>
    ${citation ? `<small>${esc(citation)}</small>` : ''}
    <div class="catalog-paper-summary">
      <span class="catalog-paper-count">${!count && IDX.paper_materials?.[doi]?.length
        ? 'Study data' : `${formatCount.format(count)} ${compounds}${count === 1 ? '' : 's'}`}</span>
      ${paperDataBadges(doi)}
    </div>
  </a>`;
}
const NO_RANGE_DATA = ['no-data', 'No data'];
const rangeOption = (value, ranges) => value === NO_RANGE_DATA[0] ? NO_RANGE_DATA : ranges.find(([id]) => id === value);
const rangeFor = (value, ranges) => Number.isFinite(value) ? ranges.find(([, , upper]) => value < upper)[0] : '';
const meltingRanges = intervals => MELTING_POINT_RANGES.filter(([, , upper], i) => {
  const lower = i ? MELTING_POINT_RANGES[i - 1][2] : -Infinity;
  return intervals.some(([from, to]) => to === null
    ? upper === Infinity && from >= lower
    : from < upper && to >= lower);
}).map(([id]) => id);
const formatCount = new Intl.NumberFormat('en');
const icMatchNumber = new Intl.NumberFormat('en', { maximumSignificantDigits: 4 });
function catalogICMatch(measurements, lineNames) {
  const lines = new Set(), times = new Set(), papers = new Set(), qualified = new Set();
  let low = Infinity, high = -Infinity;
  for (const [line, time, value, paper, sign] of measurements) {
    if (lineNames[line] && lineNames[line] !== '?') lines.add(lineNames[line]);
    if (Number.isFinite(time)) times.add(time);
    if (paper != null) papers.add(paper);
    if (sign) qualified.add(sign + icMatchNumber.format(value));
    else {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  const quantity = (n, label) => `${formatCount.format(n)} ${label}${n === 1 ? '' : 's'}`;
  const exact = low === Infinity ? '' : low === high ? icMatchNumber.format(low)
    : `${icMatchNumber.format(low)}–${icMatchNumber.format(high)}`;
  const terms = [exact, ...[...qualified].slice(0, exact ? 1 : 2)].filter(Boolean);
  const extra = terms.length < qualified.size + Number(!!exact) ? '…' : '';
  const context = [
    lines.size === 1 ? [...lines][0] : lines.size > 1 ? quantity(lines.size, 'cell line') : '',
    times.size === 1 ? `${[...times][0]} h` : times.size > 1 ? quantity(times.size, 'exposure time') : '',
  ].filter(Boolean);
  const counts = [quantity(measurements.length, 'matching measurement')];
  if (papers.size) counts.push(quantity(papers.size, 'paper'));
  return `<div class="card-ic-match"><strong>${dataIcon('ic50')}IC₅₀ ${esc(terms.join(', '))}${extra} µM</strong>
    ${context.length ? `<span>${esc(context.join(' · '))}</span>` : ''}
    <small>${counts.join(' · ')}</small></div>`;
}
function catalogContext(q, index, metadata, mechanistic) {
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
  const publicationsByCompound = new Map();
  const journalNames = new Map();
  const paperEntries = Object.entries(index.papers);
  const journalKey = meta => meta?.j?.trim().replace(/\s+/g, ' ').toLowerCase();
  for (const [doi, ids] of paperEntries) {
    const meta = metadata[doi];
    const year = publicationYear(paperDate(meta).slice(0, 4));
    const name = meta?.j?.trim().replace(/\s+/g, ' ');
    if (year === null && !name) continue;
    const journal = journalKey(meta);
    if (journal && !journalNames.has(journal)) journalNames.set(journal, name);
    const period = year === null ? '' : rangeFor(year, PUBLICATION_PERIODS);
    for (const id of ids) {
      if (!publicationsByCompound.has(id)) {
        publicationsByCompound.set(id, { years: new Set(), periods: new Set(), journals: new Map() });
      }
      const publication = publicationsByCompound.get(id);
      if (year !== null) {
        publication.years.add(year);
        publication.periods.add(period);
      }
      if (journal) {
        if (!publication.journals.has(journal)) {
          publication.journals.set(journal, { years: new Set(), periods: new Set() });
        }
        const journalPublication = publication.journals.get(journal);
        if (year !== null) {
          journalPublication.years.add(year);
          journalPublication.periods.add(period);
        }
      }
    }
  }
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
    has: new Set(requestedData.filter(k => k === 'mechanistic' ? localOrcid
      : Object.hasOwn(FILTER_KIND, k) || Object.hasOwn(CLINICAL_FILTERS, k))),
    tissue: Object.values(ORG).includes(tissue) ? tissue : '',
    line: line >= 0 ? String(line) : '',
    time: Number.isFinite(time) && time > 0 ? String(time) : '',
    icRange: lo === null && hi === null && IC50_RANGES.some(([id]) => id === requestedICRange) ? requestedICRange : '',
    lo, hi };
  return { index, metadata, C, LN, ORG, CS, publicationsByCompound, journalNames, paperEntries, journalKey, mechanistic,
    metalCounts, oxOptions, requestedSort, requestedPaperSort, st };
}

const customPublicationPeriod = st => st.yearFrom !== null || st.yearTo !== null;
const manualICRange = st => st.lo != null || st.hi != null;
const hasICFilter = st => st.tissue || st.line !== '' || st.time || st.icRange || manualICRange(st);
const icInRange = (st, value, range) => st.icRange
  ? st.icRange === (range ?? rangeFor(value, IC50_RANGES))
  : (st.lo == null || value >= st.lo) && (st.hi == null || value <= st.hi);
const hasData = (c, k, mechanistic) => {
  if (k === 'invivo') return hasIV(c);
  if (k === 'approved') return APPROVAL_KINDS.some(kind => c.clinical?.[kind]);
  if (k === 'ic50') return Object.entries(cytoCounts(c)).some(([type, count]) => count > 0 && isCellular50(type));
  if (k === 'mechanistic') return Boolean(mechanistic?.compounds?.[c.id]?.length);
  return c.k[k] || c.clinical?.[k];
};

function catalogCriteria({ index, metadata, st, CS, publicationsByCompound, journalKey, LN, ORG, mechanistic }) {
  const t = st.q.trim().toLowerCase();
  const paperDoi = paperDoiForQuery(t, index);
  const paperIds = paperDoi ? new Set(index.papers[paperDoi]) : null;
  const customYears = customPublicationPeriod(st);
  const matchesCustomYear = year => (st.yearFrom === null || year >= st.yearFrom) && (st.yearTo === null || year <= st.yearTo);
  const matchesPublicationYear = publication => customYears
    ? publication && [...publication.years].some(matchesCustomYear)
    : !st.pubYear || publication?.periods.has(st.pubYear);
  const matchesPaperQuery = doi => {
    if (paperDoi && doi !== paperDoi) return false;
    const meta = metadata[doi];
    if (st.journal && journalKey(meta) !== st.journal) return false;
    if (!customYears && !st.pubYear) return true;
    const year = publicationYear(paperDate(meta).slice(0, 4));
    return year !== null && (customYears ? matchesCustomYear(year) : rangeFor(year, PUBLICATION_PERIODS) === st.pubYear);
  };
  const assayOK = (line, time, value) => (!st.tissue || ORG[line] === st.tissue)
    && (st.line === '' || LN[st.line] === line) && (!st.time || String(time) === st.time) && icInRange(st, value);
  const required = [...st.has];
  const baseOK = c => (!CS.res || CS.res.ids.has(c.id)) && required.every(k => hasData(c, k, mechanistic))
    && (!t || label(c).toLowerCase().includes(t) || c.id.toLowerCase().includes(t)
      || c.n.some(name => name.toLowerCase().includes(t)) || paperIds?.has(c.id));

  const facets = c => {
    const elements = metalsOf(c.m);
    const nuclei = c.nuclearity >= 4 ? '4+' : String(c.nuclearity ?? '');
    const state = c.m === st.metal && Number.isInteger(c.ox) ? String(c.ox) : '';
    const metalOK = st.metal === 'All' || elements.includes(st.metal);
    const scaffoldOK = !st.scaffold || c.scaffolds?.includes(st.scaffold);
    const oxOK = !st.ox || st.ox === state;
    const nucleiOK = !st.nuclearity || st.nuclearity === nuclei;
    const compositionOK = !st.composition || c.heteronuclear === (st.composition === 'hetero');
    const weightRange = rangeFor(c.mw, WEIGHT_RANGES);
    const logpRange = rangeFor(c.lp, LOGP_RANGES);
    const meltingRangeIds = c.mp_intervals ? meltingRanges(c.mp_intervals) : [];
    const weightOK = !st.weight || st.weight === (weightRange || NO_RANGE_DATA[0]);
    const logpOK = !st.logp || st.logp === (logpRange || NO_RANGE_DATA[0]);
    const meltingOK = !st.melting || (st.melting === NO_RANGE_DATA[0]
      ? !meltingRangeIds.length : meltingRangeIds.includes(st.melting));
    const publication = publicationsByCompound.get(c.id);
    const selectedPublication = st.journal ? publication?.journals.get(st.journal) : publication;
    const journalOK = !st.journal || !!selectedPublication;
    const publicationOK = journalOK && matchesPublicationYear(selectedPublication);
    const otherFacetsOK = metalOK && scaffoldOK && oxOK && nucleiOK && compositionOK;
    return { elements, nuclei, state, metalOK, scaffoldOK, oxOK, nucleiOK, compositionOK, weightRange,
      logpRange, meltingRangeIds, weightOK, logpOK, meltingOK, publication, selectedPublication, journalOK,
      publicationOK, otherFacetsOK };
  };
  return { paperDoi, customYears, matchesCustomYear, matchesPublicationYear, matchesPaperQuery, assayOK, baseOK, facets };
}

function catalog(q, mechanistic) {
  const drawOnLoad = q.get('draw') === '1';
  if (drawOnLoad) {
    q.delete('draw');
    history.replaceState(history.state, '', '#/compounds' + (q.size ? '?' + q : ''));
  }
  const context = catalogContext(q, IDX, PM, mechanistic);
  const { C, LN, ORG, CS, publicationsByCompound, journalNames, paperEntries, metalCounts, oxOptions,
    requestedSort, requestedPaperSort, st } = context;
  const dataChip = (k, name = FILTER_KIND[k]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${st.has.has(k)}"${FILTER_TITLES[k] ? ` title="${FILTER_TITLES[k]}"` : ''}><span class="facet-label">${dataIcon(k)}${esc(name)}</span> <span class="facet-count"></span></button>`;
  const ivSelected = () => st.has.has('invivo') || IV.some(k => st.has.has(k));
  if (IV.some(k => st.has.has(k))) st.has.delete('invivo');
  if (cachedStructureSearch?.smi === CS.smi && cachedStructureSearch.mode === CS.mode && cachedStructureSearch.thr === CS.thr) {
    CS.res = cachedStructureSearch.res;
  }
  const visibleMetalCount = 10;
  const metalNames = ['All', ...[...metalCounts.keys()].sort((a, b) =>
    metalCounts.get(b) - metalCounts.get(a) || a.localeCompare(b, 'en'))];
  const countedFilter = (id, label, search = '') => `<div class="counted-filter" id="${id}">
    <p class="flab" id="${id}-label">${label}</p>
    <details name="catalog-counted-filters">
      <summary aria-labelledby="${id}-label ${id}-current"><span id="${id}-current" class="counted-option"></span></summary>
      ${search}
      <div class="counted-options" role="group" aria-labelledby="${id}-label"></div>
    </details>
  </div>`;
  app.innerHTML = `<div class="page"><div class="sec-head catalog-heading"><p class="eyebrow">Compounds</p>
    <div class="catalog-title-row">
      <h2>Search the registry</h2>
      <span class="catalog-count" id="cnt" role="status"></span>
    </div>
    <div class="catalog-alert-summary" id="catalog-alert-summary" hidden>
      <span></span> <a href="#/compounds">Clear highlights</a>
    </div>
  </div>
  <button type="button" class="btn catalog-filter-toggle" id="catalog-filter-toggle" aria-expanded="false" aria-controls="catalog-structure catalog-picker">
    Filters <span class="filter-count" id="filter-count" hidden></span>
  </button>
  <div class="sbox" id="catalog-structure">
    <div class="srow">
      <input id="smi" aria-label="Ligand or complex SMILES" placeholder="Ligand or complex SMILES" value="${esc(CS.smi)}" spellcheck="false">
      <button class="btn ghost" id="sclr" title="Clear">✕</button><button class="btn ghost" id="sdraw">✏ Draw</button>
      <button type="button" class="btn disclosure-btn" id="scaffold-library-toggle" aria-controls="scaffold-library" aria-expanded="false">Scaffolds</button>
      <select class="search-mode" id="smode" aria-label="Structure search mode">${STRUCTURE_MODES.map(([group, modes]) =>
        `<optgroup label="${group}">${modes.map(([key, label]) =>
          `<option value="${key}"${key === CS.mode ? ' selected' : ''}>${label}</option>`).join('')}</optgroup>`).join('')}</select>
      <button class="btn" id="sgo">Search</button>
    </div>
    <div class="sprev" id="sprev"></div>
    <div class="scaffold-library" id="scaffold-library" role="group" aria-label="Complex scaffolds" hidden>
      <div class="scaffold-list" id="scaffold-list">${SCAFFOLDS.map(item => `
        <button type="button" class="scaffold-option" data-scaffold="${item.id}" aria-pressed="false" hidden>
          <img src="${item.image || `img/${item.id}.svg`}" width="120" height="78" alt="">
          <span><strong>${item.name}</strong><small></small></span>
        </button>`).join('')}
        <button type="button" class="btn disclosure-btn" id="scaffold-toggle" aria-controls="scaffold-list" aria-expanded="false" hidden>Show all</button>
      </div>
      <p class="smsg" id="scaffold-empty" hidden>No scaffolds match the current filters.</p>
    </div>
    <label class="thr" id="thrBox"${CS.mode === 'sim' ? '' : ' hidden'}>Tanimoto ≥ <b id="thrV">${CS.thr.toFixed(2)}</b><input type="range" id="thr" min="0.3" max="1" step="0.05" value="${CS.thr}"></label>
    <p class="smsg" id="smsg" role="status"></p>
  </div>
  <div class="cat">
    <div class="catalog-toolbar" id="catalog-toolbar" hidden>
      <div class="active-filters" id="active-filters" role="group" aria-label="Active filters"></div>
      <button type="button" class="btn ghost" id="freset">Reset filters</button>
    </div>
    <aside class="picker" id="catalog-picker">
      <input id="cq" type="search" placeholder="${mechanistic ? 'Name, ID, DOI, gene…' : 'Name, OBMD ID, DOI…'}" value="${esc(st.q)}">
      ${mechanistic ? '<div id="bm-suggestions" class="bm-hits" aria-label="Matching biomolecules"></div>' : ''}
      <p class="flab">Metal</p>
      <div class="chips" id="mchips">${metalNames.map((m, i) => `
        <button type="button" class="chip${i >= visibleMetalCount ? ' metal-extra' : ''}${m === st.metal ? ' on' : ''}" data-m="${esc(m)}" aria-pressed="${m === st.metal}">${esc(m)} <span class="facet-count"></span></button>`).join('')}</div>
      ${metalNames.length > visibleMetalCount ? '<button type="button" class="btn disclosure-btn metal-toggle" id="metal-toggle" aria-controls="mchips" aria-expanded="false">More metals</button>' : ''}
      ${countedFilter('fox', 'Oxidation state')}
      ${countedFilter('fnuclearity', 'Nuclearity')}
      ${countedFilter('fcomposition', 'Metal composition')}
      <p class="flab">Has data</p>
      <div class="chips has" id="hchips">
        ${['ic50', 'photo', 'logp'].map(k => dataChip(k)).join('')}
        <button type="button" class="chip" id="iv-toggle" aria-expanded="${ivSelected()}" aria-controls="iv-options">
          <span class="facet-label">${dataIcon('efficacy')}In vivo</span><span class="facet-count"></span>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>
        </button>
        <div id="iv-options" role="group" aria-label="In vivo data">
          ${dataChip('invivo', 'Any in vivo data')}
          ${IV.map(k => dataChip(k)).join('')}
        </div>
        ${['solubility', 'stability', 'mp'].map(k => dataChip(k)).join('')}
        ${localOrcid ? dataChip('mechanistic') : ''}
      </div>
      ${localOrcid && !mechanistic ? '<p class="smsg" role="status">Mechanistic evidence could not be loaded.</p>' : ''}
      <p class="flab" id="clinicalFilterLabel">Clinical status</p>
      <div class="chips has" id="clinicalFilters" role="group" aria-labelledby="clinicalFilterLabel">${Object.entries(CLINICAL_FILTERS).map(([k, name]) => `<button type="button" class="chip ${st.has.has(k) ? 'on' : ''}" data-k="${k}" aria-pressed="${st.has.has(k)}"${k === 'approved' ? ' title="Approved in any country"' : ''}><span class="facet-label">${dataIcon(k)}${name}</span> <span class="facet-count"></span></button>`).join('')}</div>
      <p class="flab">Cytotoxicity</p>
      ${countedFilter('ftis', 'Tissue')}
      ${countedFilter('fline', 'Cell line', '<input type="search" id="cell-line-search" placeholder="Search cell lines" aria-label="Search cell lines" autocomplete="off" spellcheck="false">')}
      ${countedFilter('ftime', 'Exposure time')}
      ${countedFilter('ficrange', 'IC₅₀ range (µM)')}
      <div class="two"><input id="flo" type="number" min="0" step="any" placeholder="IC₅₀ min, µM" aria-label="Minimum IC₅₀ (µM)" value="${st.lo ?? ''}"><input id="fhi" type="number" min="0" step="any" placeholder="IC₅₀ max, µM" aria-label="Maximum IC₅₀ (µM)" value="${st.hi ?? ''}"></div>
      <div class="physicochemical-filters" role="group" aria-labelledby="physicochemical-label">
        <h3 class="flab" id="physicochemical-label">Physicochemical properties</h3>
        ${countedFilter('fweight', 'Molecular weight (g/mol)')}
        ${countedFilter('flogp', 'logP')}
        ${countedFilter('fmelting', 'Melting point (°C)')}
      </div>
      ${countedFilter('fpubyear', 'Publication year')}
      <div class="two">
        <input id="fyearfrom" type="number" min="1000" max="9999" step="1" placeholder="From year" aria-label="Publication year from" value="${st.yearFrom ?? ''}">
        <input id="fyearto" type="number" min="1000" max="9999" step="1" placeholder="To year" aria-label="Publication year to" value="${st.yearTo ?? ''}">
      </div>
      <p class="smsg warn" id="pubyear-error" role="status"></p>
      ${countedFilter('fjournal', 'Journal', '<input type="search" id="journal-search" placeholder="Search journals" aria-label="Search journals" autocomplete="off" spellcheck="false">')}
      <button type="button" class="btn catalog-show-results" id="catalog-show-results">Show results</button>
    </aside>
    <section id="catalog-results" aria-label="Search results">
      <div class="catalog-result-controls">
        <div class="catalog-result-tabs" role="group" aria-label="Result type">
          <button type="button" class="btn ghost" data-view="complexes" aria-controls="grid">Complexes <span class="facet-count"></span></button>
          <button type="button" class="btn ghost" data-view="papers" aria-controls="paper-results">Papers <span class="facet-count"></span></button>
        </div>
        <div class="catalog-result-actions">
          <div class="catalog-sort" id="catalog-sort">
            <label for="sort">Sort</label>
            <select class="search-mode" id="sort"><option value="p">Most papers</option><option value="new">Latest publication</option><option value="old">First publication</option></select>
          </div>
          <div class="catalog-sort" id="catalog-paper-sort" hidden>
            <label for="paper-sort">Sort</label>
            <select class="search-mode" id="paper-sort"><option value="new">Newest first</option><option value="count">Most matching complexes</option></select>
          </div>
          <div class="catalog-result-buttons">
            <button class="btn ghost save-search-button" type="button" id="catalog-save-search"${localOrcid ? '' : ' hidden'}><span aria-hidden="true">🔖</span> Save search</button>
          </div>
        </div>
      </div>
      <p class="smsg" id="save-search-confirmation" role="status"></p>
      <p class="smsg warn" id="catalog-export-error" role="status"></p>
      <a class="catalog-paper-match" id="paper-match" hidden></a>
      <div class="grid" id="grid"></div>
      <div class="catalog-paper-results" id="paper-results" hidden></div>
      <button class="btn ghost more" id="more">Show more</button>
    </section>
  </div></div>
  <div class="modal" id="dmodal" hidden><div class="mbox kbox"><div class="mhead"><div class="drawing-tools"><b>Draw a structure</b>
    <select class="search-mode" id="drawing-scaffold" aria-label="Load scaffold"><option value="">Load scaffold</option>${
      SCAFFOLDS.map(item => `<option value="${item.id}">${esc(item.name)}</option>`).join('')
    }</select></div><button class="btn ghost" id="dclose">✕</button></div>
    <p class="smsg" id="ketcher-status" role="status"></p><iframe id="kframe" title="Ketcher"></iframe><p class="muted" style="font-size:12px;margin:8px 0">Paste a coordination SMILES into the editor to load it. <b>Apply</b> searches using the edited structure.</p></div></div>`;
  const sort = $('#sort');
  const paperSort = $('#paper-sort');
  paperSort.value = requestedPaperSort === 'count' ? 'count' : 'new';
  const similaritySort = new Option('Most similar', 'sim');
  const lowestICSort = new Option('Lowest IC₅₀', 'ic');
  let requestedOrder = ['p', 'new', 'old', 'sim', 'ic'].includes(requestedSort) ? requestedSort : '';
  const savedPosition = history.state?.catalogPosition;
  let returnPosition = savedPosition?.hash === location.hash ? savedPosition : null;
  let shown = returnPosition?.shown ?? 60;
  let resultView = q.get('view') === 'papers' ? 'papers' : 'complexes';
  let searchVersion = 0;
  const searchButton = $('#sgo');
  const filtersToggle = $('#catalog-filter-toggle');
  const grid = $('#grid');
  const results = $('#catalog-results');
  const catalogDownload = csvButton($('.catalog-result-buttons', results));
  const catalogExportError = $('#catalog-export-error');
  const paperResults = $('#paper-results');
  const resultTabs = [...results.querySelectorAll('[data-view]')];
  const paperMatch = $('#paper-match');
  if (returnPosition?.filtersOpen) filtersToggle.setAttribute('aria-expanded', 'true');
  results.addEventListener('click', event => {
    const cardLink = event.target.closest('a.card, a.catalog-paper-row, #paper-match');
    if (!cardLink || !followsLink(event)) return;
    event.preventDefault();
    const catalogHash = location.hash;
    const cardHref = cardLink.getAttribute('href');
    history.replaceState({
      ...history.state,
      catalogPosition: {
        hash: catalogHash,
        shown,
        scrollY: window.scrollY,
        cardHref,
        cardTop: cardLink.getBoundingClientRect().top,
        filtersOpen: filtersToggle.getAttribute('aria-expanded') === 'true',
        scaffoldsOpen: !scaffoldLibrary.hidden,
        allScaffoldsOpen: scaffoldList.classList.contains('expanded'),
      },
    }, '');
    history.pushState({ catalogReturn: catalogHash }, '', cardHref);
    route();
  });
  for (const tab of resultTabs) tab.onclick = () => {
    if (resultView === tab.dataset.view) return;
    resultView = tab.dataset.view;
    shown = 60;
    updateCatalogUrl();
    render();
  };
  const filterCount = $('#filter-count');
  const activeFilters = $('#active-filters');
  const filterToolbar = $('#catalog-toolbar');
  const renderActiveFilters = () => {
    const activeWeight = rangeOption(st.weight, WEIGHT_RANGES);
    const activeLogp = rangeOption(st.logp, LOGP_RANGES);
    const activeMelting = rangeOption(st.melting, MELTING_POINT_RANGES);
    const activeICRange = IC50_RANGES.find(([id]) => id === st.icRange);
    const activePublicationPeriod = PUBLICATION_PERIODS.find(([id]) => id === st.pubYear);
    const customYears = st.yearFrom === null ? `≤${st.yearTo}`
      : st.yearTo === null ? `≥${st.yearFrom}` : `${st.yearFrom}–${st.yearTo}`;
    const chips = [
      ['q', st.q.trim() && `Search: ${st.q.trim()}`],
      ['structure', (CS.res || searchButton.disabled) && CS.smi && `Structure: ${CS.smi}`],
      ['metal', st.metal !== 'All' && st.metal],
      ['scaffold', SCAFFOLDS.find(item => item.id === st.scaffold)?.name],
      ['ox', st.ox && `${st.metal}(${OXIDATION_ROMAN[st.ox] ?? st.ox})`],
      ['nuclearity', NUCLEARITY_OPTIONS.find(([value]) => value === st.nuclearity)?.[1]],
      ['composition', METAL_COMPOSITION_OPTIONS.find(([value]) => value === st.composition)?.[1]],
      ['weight', activeWeight && (activeWeight === NO_RANGE_DATA ? 'MW: No data' : `MW ${activeWeight[1]} g/mol`)],
      ['logp', activeLogp && `logP ${activeLogp[1]}`],
      ['melting', activeMelting && (activeMelting === NO_RANGE_DATA ? 'MP: No data' : `MP ${activeMelting[1]} °C`)],
      ['pubYear', activePublicationPeriod && `Published: ${activePublicationPeriod[1]}`],
      ['customYears', customPublicationPeriod(st) && `Published: ${customYears}`],
      ['journal', journalNames.get(st.journal)],
      ...[...st.has].map(kind => [`data:${kind}`, CLINICAL_FILTERS[kind] ?? FILTER_KIND[kind], kind]),
      ['tissue', st.tissue],
      ['line', st.line !== '' && String(LN[st.line])],
      ['time', st.time && `${st.time} h`],
      ['icRange', activeICRange && `IC₅₀ ${activeICRange[1]} µM`],
      ['lo', st.lo != null && `IC₅₀ ≥ ${st.lo} µM`],
      ['hi', st.hi != null && `IC₅₀ ≤ ${st.hi} µM`],
    ].filter(([, label]) => label);
    activeFilters.innerHTML = chips.map(([key, label, kind]) => `<button type="button" class="chip on active-filter-chip" data-remove-filter="${esc(key)}" aria-label="Remove filter: ${esc(label)}" title="${esc(label)}"><span>${kind ? dataIcon(kind) : ''}${esc(label)}</span><span aria-hidden="true">×</span></button>`).join('');
    filterToolbar.hidden = !chips.length;
    filterCount.textContent = chips.length ? `${chips.length} active` : '';
    filterCount.hidden = !chips.length;
  };
  filtersToggle.onclick = () => {
    filtersToggle.setAttribute('aria-expanded', filtersToggle.getAttribute('aria-expanded') === 'false');
  };
  $('#catalog-show-results').onclick = () => {
    filtersToggle.setAttribute('aria-expanded', 'false');
    filtersToggle.focus();
  };
  const metalChips = $('#mchips');
  const metalButtons = [...metalChips.querySelectorAll('[data-m]')];
  const ivToggle = $('#iv-toggle');
  ivToggle.onclick = () => ivToggle.setAttribute('aria-expanded', ivToggle.getAttribute('aria-expanded') !== 'true');
  const dataButtons = $('#catalog-picker').querySelectorAll('[data-k]');
  const scaffoldLibrary = $('#scaffold-library');
  const scaffoldLibraryToggle = $('#scaffold-library-toggle');
  const scaffoldList = $('#scaffold-list');
  const scaffoldButtons = [...scaffoldList.querySelectorAll('[data-scaffold]')];
  const scaffoldToggle = $('#scaffold-toggle');
  const setScaffoldLibrary = open => {
    scaffoldLibrary.hidden = !open;
    scaffoldLibraryToggle.setAttribute('aria-expanded', open);
  };
  const setAllScaffolds = open => {
    scaffoldList.classList.toggle('expanded', open);
    scaffoldToggle.setAttribute('aria-expanded', open);
    scaffoldToggle.textContent = open ? 'Show less' : 'Show all';
  };
  if (returnPosition?.scaffoldsOpen) setScaffoldLibrary(true);
  if (returnPosition?.allScaffoldsOpen) setAllScaffolds(true);
  scaffoldLibraryToggle.onclick = () => setScaffoldLibrary(scaffoldLibrary.hidden);
  const addCount = (counts, key) => counts.set(key, (counts.get(key) || 0) + 1);
  const addRangeCount = (counts, range) => {
    addCount(counts, '');
    if (range) {
      addCount(counts, 'covered');
      addCount(counts, range);
    }
  };
  const setOptions = (filter, options, counts, selected, visible = options, summaryBadge) => {
    const optionContent = (value, label, badge = formatCount.format(counts.get(value) || 0)) =>
      `<span>${esc(label)}</span><span class="facet-count">${esc(badge)}</span>`;
    const [value, label] = options.find(([value]) => value === selected) ?? options[0];
    filter.querySelector('summary .counted-option').innerHTML = optionContent(value, label, summaryBadge);
    filter.querySelector('.counted-options').innerHTML = visible.map(([value, label]) =>
      `<button type="button" class="counted-option" data-value="${esc(value)}" aria-pressed="${value === selected}">${optionContent(value, label)}</button>`).join('')
      || '<p class="counted-empty" role="status">No matching options</p>';
  };
  const setRangeOptions = (filter, ranges, counts, selected) => {
    const covered = counts.get('covered') || 0;
    const summaryBadge = selected ? undefined : `${formatCount.format(covered)} in ranges`;
    counts.set(NO_RANGE_DATA[0], (counts.get('') || 0) - covered);
    setOptions(filter, [['', 'No filter'], ...ranges, NO_RANGE_DATA], counts, selected, undefined, summaryBadge);
  };
  const setChipCount = (button, count) => {
    button.querySelector('.facet-count').textContent = formatCount.format(count);
    button.classList.toggle('facet-empty', count === 0);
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
    for (const [line, time, value] of measurements) {
      const tissue = ORG[LN[line]];
      const tissueOK = !st.tissue || tissue === st.tissue;
      const lineOK = st.line === '' || line === +st.line;
      const timeOK = !st.time || String(time) === st.time;
      const sameAssay = tissueOK && lineOK && timeOK;
      const interval = sameAssay || st.icRange ? rangeFor(value, IC50_RANGES) : undefined;
      if (sameAssay) {
        // Selecting an interval replaces any preset or manual limits.
        intervals.add('');
        if (interval) intervals.add(interval);
      }
      if (!icInRange(st, value, interval)) continue;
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
  const lineFilter = $('#fline');
  const lineSearch = $('#cell-line-search');
  const compactLineName = name => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const renderCytotoxicity = ({tissue, line, time, icRange}, resultCount) => {
    const values = (counts, selected) => [...new Set([...counts.keys(), selected])].filter(Boolean);
    const byCount = (counts, a, b) => (counts.get(b) || 0) - (counts.get(a) || 0);
    const tissues = values(tissue, st.tissue).sort((a, b) => byCount(tissue, a, b) || a.localeCompare(b, 'en'))
      .map(value => [value, value]);
    const lines = values(line, st.line).sort((a, b) => byCount(line, a, b));
    const visibleLines = lines.slice(0, st.tissue ? 500 : 60);
    if (st.line && !visibleLines.includes(st.line)) visibleLines.push(st.line);
    const allLines = ['', 'All cell lines'];
    const defaultLines = [allLines, ...visibleLines.map(value => [value, LN[value]])];
    lineSearch.oninput = () => {
      const term = lineSearch.value.trim().toLowerCase();
      const compact = compactLineName(term);
      const matching = term ? lines.filter(value => {
        const name = String(LN[value] ?? '').toLowerCase();
        return name.includes(term) || (compact && compactLineName(name).includes(compact));
      })
        .map(value => [value, LN[value]]) : defaultLines;
      setOptions(lineFilter, defaultLines, line, st.line, matching);
      lineFilter.querySelector('.counted-options').scrollTop = 0;
    };
    lineSearch.oninput();
    const times = values(time, st.time).sort((a, b) => byCount(time, a, b) || Number(a) - Number(b))
      .map(value => [value, `${value} h`]);
    setOptions($('#ftis'), [['', 'All tissues'], ...tissues], tissue, st.tissue);
    setOptions($('#ftime'), [['', 'All exposure times'], ...times], time, st.time);
    const intervalOptions = [['', 'No IC₅₀ range'], ...IC50_RANGES];
    if (manualICRange(st)) {
      icRange.set('custom', resultCount);
      setOptions($('#ficrange'), [['custom', 'Custom range'], ...intervalOptions], icRange, 'custom', intervalOptions);
    } else {
      setOptions($('#ficrange'), intervalOptions, icRange, st.icRange);
    }
  };
  const renderScaffolds = counts => {
    const countFor = button => counts.get(button.dataset.scaffold) || 0;
    const ranked = [];
    for (const button of scaffoldButtons) {
      const count = countFor(button), selected = button.dataset.scaffold === st.scaffold;
      button.hidden = !count && !selected;
      button.setAttribute('aria-pressed', selected);
      if (!button.hidden) {
        button.querySelector('small').textContent = `${formatCount.format(count)} ${count === 1 ? 'complex' : 'complexes'}`;
        ranked.push(button);
      }
    }
    ranked.sort((a, b) => countFor(b) - countFor(a));
    ranked.forEach((button, i) => button.classList.toggle('scaffold-extra', i >= VISIBLE_SCAFFOLDS));
    $('#scaffold-empty').hidden = !!ranked.length;
    scaffoldToggle.hidden = ranked.filter(countFor).length <= VISIBLE_SCAFFOLDS;
    if (!scaffoldToggle.hidden) ranked.splice(VISIBLE_SCAFFOLDS, 0, scaffoldToggle);

    const focused = document.activeElement;
    let next = scaffoldList.firstElementChild;
    for (const button of ranked) {
      if (button !== next) scaffoldList.insertBefore(button, next);
      next = button.nextElementSibling;
    }
    if (ranked.includes(focused) && document.activeElement !== focused) focused.focus({preventScroll: true});
  };
  let activeNotification = null;
  $('#catalog-save-search').onclick = event => {
    const summary = [...activeFilters.querySelectorAll('button > span:first-child')].map(element => element.textContent).join(' · ');
    openSaveSearch(event, summary);
  };
  const alertSummary = $('#catalog-alert-summary');
  const newAlertOnly = localOrcid && q.has('alert') && q.get('alertNew') === '1';
  if (localOrcid && q.has('alert')) {
    alertSummary.querySelector('a').href = savedCatalogRoute(location.hash);
    if (newAlertOnly) {
      alertSummary.querySelector('span').textContent = 'Loading new complexes…';
      alertSummary.querySelector('a').textContent = 'View full search';
      alertSummary.hidden = false;
    }
    openSearchNotification(q.get('alert')).then(notification => {
      if (!alertSummary.isConnected) return;
      if (!notification) {
        if (newAlertOnly) alertSummary.querySelector('span').textContent = 'This search alert is unavailable.';
        return;
      }
      activeNotification = notification;
      alertSummary.querySelector('span').textContent = newAlertOnly
        ? alertQuantity(newAlertCompounds(notification), 'new complex in this update', 'new complexes in this update')
        : notificationSummary(notification);
      alertSummary.hidden = false;
      render();
    }).catch(() => {
      if (!alertSummary.isConnected) return;
      alertSummary.querySelector('span').textContent = 'Could not load this search alert.';
      alertSummary.hidden = false;
    });
  }
  const render = () => {
    const R = CS.res, F = hasICFilter(st);
    if (mechanistic) $('#bm-suggestions').innerHTML = biomolecules.suggestions(mechanistic, st.q);
    const { paperDoi, customYears, matchesCustomYear, matchesPublicationYear, matchesPaperQuery,
      assayOK, baseOK, facets } = catalogCriteria(context);
    const canSortByIC = st.line !== '' || !!st.time;
    if (R?.score && !similaritySort.parentNode) sort.append(similaritySort);
    if (!R?.score) similaritySort.remove();
    if (canSortByIC && !lowestICSort.parentNode) sort.append(lowestICSort);
    if (!canSortByIC) lowestICSort.remove();
    const missingSimilarity = requestedOrder === 'sim' && !R?.score;
    if ((missingSimilarity && !searchButton.disabled) || (requestedOrder === 'ic' && !canSortByIC)) {
      requestedOrder = 'p';
      updateCatalogUrl();
    }
    const sortMode = missingSimilarity ? 'p' : requestedOrder || (R?.score ? 'sim' : 'p');
    sort.value = sortMode;
    const scaffoldMetal = SCAFFOLDS.find(item => item.id === st.scaffold)?.metal;
    const metals = new Map(), nuclearity = new Map(), composition = new Map(), oxidation = new Map();
    const weights = new Map(), logpValues = new Map(), meltingPoints = new Map();
    const publicationCounts = new Map(), journalCounts = new Map();
    const scaffolds = new Map();
    const cytotoxicity = { tissue: new Map(), line: new Map(), time: new Map(), icRange: new Map() };
    const bestIC = new Map(), matchedIC = new Map(), rows = [];
    for (const c of C) {
      if (newAlertOnly && !activeNotification?.counts[c.id]?.new) continue;
      if (!baseOK(c)) continue;
      const { elements, nuclei, state, metalOK, scaffoldOK, oxOK, nucleiOK, compositionOK, weightRange,
        logpRange, meltingRangeIds, weightOK, logpOK, meltingOK, publication, selectedPublication, journalOK,
        publicationOK, otherFacetsOK } = facets(c);
      if (otherFacetsOK && weightOK && logpOK && meltingOK && publicationOK) countCytotoxicity(c.ics, cytotoxicity);
      const icMatches = F ? c.ics.filter(([line, time, value]) => assayOK(LN[line], time, value)) : null;
      if (F && !icMatches.length) continue;
      if (otherFacetsOK) {
        if (logpOK && meltingOK && publicationOK) addRangeCount(weights, weightRange);
        if (weightOK && meltingOK && publicationOK) addRangeCount(logpValues, logpRange);
        if (weightOK && logpOK && publicationOK) {
          addCount(meltingPoints, '');
          if (meltingRangeIds.length) addCount(meltingPoints, 'covered');
          for (const id of meltingRangeIds) addCount(meltingPoints, id);
        }
        if (weightOK && logpOK && meltingOK) {
          if (journalOK) {
            addCount(publicationCounts, '');
            if (selectedPublication) {
              for (const period of selectedPublication.periods) addCount(publicationCounts, period);
            }
          }
          if (matchesPublicationYear(publication)) addCount(journalCounts, '');
          if (publication) for (const [journal, journalPublication] of publication.journals) {
            if (matchesPublicationYear(journalPublication)) addCount(journalCounts, journal);
          }
        }
      }
      if (!weightOK || !logpOK || !meltingOK || !publicationOK) continue;
      if (nucleiOK && compositionOK) {
        if (scaffoldOK) addCount(metals, 'All');
        for (const element of elements) {
          // Switching metals clears oxidation and any incompatible scaffold.
          if ((element !== st.metal || oxOK) && (element !== scaffoldMetal || scaffoldOK)) addCount(metals, element);
        }
      }
      if (!metalOK) continue;
      // Count alternative scaffolds against the other active filters.
      if (nucleiOK && compositionOK && oxOK && c.scaffolds) {
        for (const id of c.scaffolds) addCount(scaffolds, id);
      }
      if (!scaffoldOK) continue;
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
        if (oxOK) {
          rows.push(c);
          if (icMatches) {
            matchedIC.set(c.id, icMatches);
            if (sortMode === 'ic') bestIC.set(c.id, icMatches.reduce((min, [, , value]) => Math.min(min, value), Infinity));
          }
        }
      }
    }
    for (const button of metalButtons) {
      const selected = button.dataset.m === st.metal;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', selected);
      setChipCount(button, metals.get(button.dataset.m) || 0);
    }
    const rankedMetals = [...metalButtons].sort((a, b) => {
      const first = a.dataset.m, second = b.dataset.m;
      if (first === 'All') return -1;
      if (second === 'All') return 1;
      return (metals.get(second) || 0) - (metals.get(first) || 0) || first.localeCompare(second, 'en');
    });
    const focusedMetal = document.activeElement;
    let nextMetal = metalChips.firstElementChild;
    rankedMetals.forEach((button, i) => {
      button.classList.toggle('metal-extra', i >= visibleMetalCount);
      if (button !== nextMetal) metalChips.insertBefore(button, nextMetal);
      nextMetal = button.nextElementSibling;
    });
    if (rankedMetals.includes(focusedMetal) && document.activeElement !== focusedMetal) {
      focusedMetal.focus({preventScroll: true});
    }
    setOptions($('#fnuclearity'), [['', 'All nuclearities'], ...NUCLEARITY_OPTIONS], nuclearity, st.nuclearity);
    const compositionSelect = $('#fcomposition');
    compositionSelect.hidden = st.nuclearity === '1';
    setOptions(compositionSelect, [['', 'All compositions'], ...METAL_COMPOSITION_OPTIONS], composition, st.composition);
    setRangeOptions($('#fweight'), WEIGHT_RANGES, weights, st.weight);
    setRangeOptions($('#flogp'), LOGP_RANGES, logpValues, st.logp);
    setRangeOptions($('#fmelting'), MELTING_POINT_RANGES, meltingPoints, st.melting);
    const publicationOptions = [['', 'No year filter'], ...PUBLICATION_PERIODS];
    if (customYears) {
      publicationCounts.set('custom', rows.length);
      setOptions($('#fpubyear'), [['custom', 'Custom period'], ...publicationOptions], publicationCounts, 'custom', publicationOptions);
    } else {
      setOptions($('#fpubyear'), publicationOptions, publicationCounts, st.pubYear);
    }
    const reversedYears = st.yearFrom !== null && st.yearTo !== null && st.yearFrom > st.yearTo;
    $('#pubyear-error').textContent = reversedYears ? 'Start year must be before or equal to the end year.' : '';
    for (const id of ['fyearfrom', 'fyearto']) $(`#${id}`).setAttribute('aria-invalid', reversedYears);
    const journals = [...new Set([...journalCounts.keys(), st.journal])].filter(Boolean)
      .sort((a, b) => (journalCounts.get(b) || 0) - (journalCounts.get(a) || 0) ||
        journalNames.get(a).localeCompare(journalNames.get(b)));
    const journalOptions = [['', 'All journals'], ...journals.map(journal => [journal, journalNames.get(journal)])];
    const journalSearch = $('#journal-search');
    journalSearch.oninput = () => {
      const term = journalSearch.value.trim().toLowerCase();
      const visibleJournals = term ? journalOptions.filter(([value]) => value.includes(term)) : journalOptions;
      const filter = $('#fjournal');
      setOptions(filter, journalOptions, journalCounts, st.journal, visibleJournals);
      filter.querySelector('.counted-options').scrollTop = 0;
    };
    journalSearch.oninput();
    renderScaffolds(scaffolds);
    renderCytotoxicity(cytotoxicity, rows.length);
    const options = oxOptions(st.metal);
    const oxSelect = $('#fox');
    oxSelect.hidden = !options.length;
    if (options.length) {
      setOptions(oxSelect, [['', 'All states'], ...options.map(value =>
        [value, `${st.metal}(${OXIDATION_ROMAN[value] ?? value})`])], oxidation, st.ox);
    }
    ivToggle.classList.toggle('on', ivSelected());
    setChipCount(ivToggle, ivSelected() ? rows.length : rows.filter(hasIV).length);
    for (const button of dataButtons) {
      const kind = button.dataset.k;
      const selected = st.has.has(kind);
      const count = selected ? rows.length : rows.filter(c => hasData(c, kind, mechanistic)).length;
      setChipCount(button, count);
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', selected);
      button.disabled = !count && !selected;
    }
    const publicationSortKey = c => {
      const years = [...(publicationsByCompound.get(c.id)?.years ?? [])];
      if (sortMode === 'old') return Math.min(...years);
      const matching = customYears ? years.filter(matchesCustomYear)
        : st.pubYear ? years.filter(year => rangeFor(year, PUBLICATION_PERIODS) === st.pubYear) : years;
      return -Math.max(...matching);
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
    const paperCounts = new Map();
    if (F) {
      for (const matches of matchedIC.values()) {
        const sources = new Set(matches.map(([, , , source]) => IDX.ic_sources?.[source]).filter(Boolean));
        for (const doi of sources) if (matchesPaperQuery(doi)) addCount(paperCounts, doi);
      }
    } else {
      const resultIds = new Set(rows.map(c => c.id));
      for (const [doi, ids] of paperEntries) {
        if (!matchesPaperQuery(doi)) continue;
        const count = ids.reduce((n, id) => n + Number(resultIds.has(id)), 0);
        const includesStudyMaterials = IDX.paper_materials?.[doi]?.length
          && (doi === paperDoi || (!st.q && rows.length === C.length));
        if (count || includesStudyMaterials) paperCounts.set(doi, count);
      }
    }

    const showPapers = resultView === 'papers';
    for (const tab of resultTabs) {
      const isPapers = tab.dataset.view === 'papers';
      tab.setAttribute('aria-pressed', String(showPapers === isPapers));
      tab.querySelector('.facet-count').textContent = formatCount.format(isPapers ? paperCounts.size : rows.length);
    }
    $('#catalog-sort').hidden = showPapers;
    $('#catalog-paper-sort').hidden = !showPapers;
    const resultCount = showPapers ? paperCounts.size : rows.length;
    catalogDownload.disabled = !resultCount || searchButton.disabled;
    catalogExportError.textContent = '';
    const count = $('#cnt');
    const total = `${formatCount.format(resultCount)} ${resultCount === 1 ? 'result' : 'results'}`;
    if (count.textContent !== total) count.textContent = total;
    renderActiveFilters();
    paperMatch.hidden = showPapers || !paperDoi;
    if (paperDoi && paperMatch.dataset.doi !== paperDoi) {
      paperMatch.dataset.doi = paperDoi;
      paperMatch.href = `#/paper/${encodeURIComponent(paperDoi)}`;
      paperMatch.innerHTML = `<span><strong>${tHtml(PM[paperDoi]?.t || paperDoi)}</strong>
        ${PM[paperDoi]?.t ? `<small>${esc(paperDoi)}</small>` : ''}${paperDataBadges(paperDoi)}</span>
        <span class="catalog-paper-action">View paper <span aria-hidden="true">→</span></span>`;
    }
    grid.hidden = showPapers;
    grid.innerHTML = showPapers ? '' : rows.slice(0, shown).map(c => card(c, {
      sim: R?.score?.get(c.id), icMatch: F ? catalogICMatch(matchedIC.get(c.id), LN) : '',
      alert: activeNotification?.counts[c.id],
    })).join('');
    paperResults.hidden = !showPapers;
    if (showPapers) {
      const order = paperSort.value;
      const papers = [...paperCounts].sort(([a, aCount], [b, bCount]) =>
        (order === 'count' ? bCount - aCount : 0) || comparePaperDates(a, b));
      catalogDownload.onclick = () => downloadCSV('OBMD-papers.csv',
        [...PAPER_CSV_FIELDS, 'Matching_complexes'], papers.map(([doi, n]) => [...paperCSVRow(doi), n]));
      paperResults.innerHTML = papers.slice(0, shown).map(([doi, n]) => paperResultRow(doi, n, true)).join('')
        || '<p class="catalog-paper-empty">No papers match the current filters.</p>';
    } else {
      const exportComplexes = async () => {
        catalogExportError.textContent = '';
        catalogDownload.disabled = true;
        try {
          const index = await loadComplexIndex();
          const smiles = new Map(Object.entries(index).flatMap(([smi, ids]) => ids.map(id => [id, smi])));
          downloadCSV('OBMD-complexes.csv',
            ['OBMD_ID', 'Name', 'Metal', 'Formula', 'SMILES', 'Oxidation_state', 'Nuclearity', 'Molecular_weight_g_mol',
              'Papers', ...(F ? ['Matching_IC50_measurements'] : [])],
            rows.map(c => [c.id, c.name, c.m, c.f, smiles.get(c.id), c.ox, c.nuclearity, c.mw, c.p,
              ...(F ? [matchedIC.get(c.id).length] : [])]));
        } catch {
          if (catalogDownload.onclick === exportComplexes) {
            catalogExportError.textContent = 'Could not load structures for the CSV. Try again.';
          }
        } finally {
          if (catalogDownload.onclick === exportComplexes) catalogDownload.disabled = searchButton.disabled;
        }
      };
      catalogDownload.onclick = exportComplexes;
    }
    $('#more').style.display = resultCount > shown ? '' : 'none';
    if (returnPosition && !searchButton.disabled && (!newAlertOnly || activeNotification)) {
      const position = returnPosition;
      returnPosition = null;
      requestAnimationFrame(() => {
        if (!results.isConnected) return;
        const cardLink = [...results.querySelectorAll(`a[href="${CSS.escape(position.cardHref)}"]`)]
          .find(link => link.getClientRects().length);
        const top = cardLink
          ? window.scrollY + cardLink.getBoundingClientRect().top - position.cardTop
          : position.scrollY;
        scrollTo({ top, behavior: 'instant' });
      });
    }
  };
  const preview = () => {
    const s = $('#smi').value.trim();
    const container = $('#sprev');
    if (!s || !RD || isComplexMode(CS.mode) || hasDativeBonds(s)) {
      container.replaceChildren();
      return;
    }
    const m = RD.get_mol(s);
    try {
      container.innerHTML = m?.is_valid() ? `<div class="pimg">${m.get_svg(140, 100)}</div><code>${esc(s)}</code>`
        : '<span class="warn">Invalid SMILES</span>';
    } finally { m?.delete(); }
  };
  const run = async () => {
    const search = ++searchVersion;
    const smi = CS.smi = $('#smi').value.trim();
    if (hasDativeBonds(smi) && !isComplexMode(CS.mode)) {
      $('#smode').value = CS.mode = 'complex';
      $('#thrBox').hidden = true;
    }
    if (isComplexMode(CS.mode)) preview();
    const { mode, thr } = CS;
    const current = () => searchButton.isConnected && search === searchVersion;
    if (!smi) {
      CS.res = null; searchButton.disabled = false; $('#smsg').textContent = ''; $('#sprev').innerHTML = '';
      updateCatalogUrl();
      shown = 60; render(); return;
    }
    $('#smsg').innerHTML = '<span class="spin"></span> ' + (RD || mode === 'core' ? 'Searching…' : 'Loading the chemistry engine…'); searchButton.disabled = true;
    catalogDownload.disabled = true;
    renderActiveFilters();
    await new Promise(r => setTimeout(r, 30));
    if (!current()) return;
    try {
      const result = await structureSearch(smi, mode, thr);
      if (!current()) return;
      CS.res = result; preview();
      cachedStructureSearch = { smi, mode, thr, res: result };
      $('#smsg').innerHTML = result.metalWarn.length ? `<span class="warn">The query contains ${result.metalWarn.join(', ')}. Select Exact complex match to search for the full structure.</span>` : '';
    } catch (e) {
      if (!current()) return;
      CS.res = null; $('#smsg').innerHTML = `<span class="warn">${esc(e.message || 'The chemistry engine could not load.')}</span>`;
    }
    updateCatalogUrl();
    searchButton.disabled = false; shown = 60; render();
  };
  $('#sgo').onclick = run;
  $('#smi').onkeydown = event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      run();
    }
  };
  $('#smi').oninput = () => { if (RD) preview(); };
  const clearStructure = () => { $('#smi').value = ''; run(); };
  $('#sclr').onclick = clearStructure;
  $('#smode').onchange = e => {
    CS.mode = e.target.value;
    $('#thrBox').hidden = CS.mode !== 'sim';
    preview();
    if (CS.smi) run();
  };
  $('#thr').oninput = e => { CS.thr = +e.target.value; $('#thrV').textContent = CS.thr.toFixed(2); };
  $('#thr').onchange = () => CS.smi && run();
  $('#cq').oninput = e => { st.q = e.target.value; updateCatalogUrl(); shown = 60; render(); };
  const updateCatalogUrl = () => {
    const params = new URLSearchParams(location.hash.split('?')[1] || '');
    if (st.metal === 'All' && !st.scaffold) params.delete('metal'); else params.set('metal', st.metal);
    if (st.q) params.set('q', st.q); else params.delete('q');
    if (st.has.size) params.set('has', [...st.has].join(',')); else params.delete('has');
    if (st.ox) params.set('ox', st.ox); else params.delete('ox');
    if (st.nuclearity) params.set('nuclearity', st.nuclearity); else params.delete('nuclearity');
    if (st.composition) params.set('composition', st.composition); else params.delete('composition');
    if (st.weight) params.set('mw', st.weight); else params.delete('mw');
    if (st.logp) params.set('logp', st.logp); else params.delete('logp');
    if (st.melting) params.set('mp', st.melting); else params.delete('mp');
    if (st.icRange) params.set('ic50', st.icRange); else params.delete('ic50');
    for (const [key, value] of [
      ['sort', requestedOrder], ['tissue', st.tissue], ['line', LN[st.line]], ['time', st.time],
      ['icMin', st.lo], ['icMax', st.hi], ['smi', CS.smi], ['mode', CS.smi && CS.mode],
      ['thr', CS.smi && CS.mode === 'sim' ? CS.thr : null],
    ]) {
      if (value != null && value !== '') params.set(key, value); else params.delete(key);
    }
    for (const key of ['pubYear', 'yearFrom', 'yearTo', 'journal']) {
      if (st[key]) params.set(key, st[key]); else params.delete(key);
    }
    if (st.scaffold) params.set('scaffold', st.scaffold); else params.delete('scaffold');
    if (resultView === 'papers') params.set('view', 'papers'); else params.delete('view');
    if (paperSort.value !== 'new') params.set('paperSort', paperSort.value); else params.delete('paperSort');
    highlightNavigation('/compounds', params);
    const query = params.toString();
    history.replaceState(history.state, '', `#/compounds${query ? '?' + query : ''}`);
  };
  const selectMetal = metal => {
    if (st.metal === metal) return;
    st.metal = metal;
    st.ox = '';
    if (metal !== 'All' && !SCAFFOLDS.some(item => item.id === st.scaffold && item.metal === metal)) {
      st.scaffold = '';
    }
    updateCatalogUrl();
    shown = 60;
    render();
  };
  scaffoldToggle.onclick = () => setAllScaffolds(!scaffoldList.classList.contains('expanded'));
  scaffoldList.onclick = e => {
    const button = e.target.closest('[data-scaffold]');
    const item = SCAFFOLDS.find(item => item.id === button?.dataset.scaffold);
    if (!item) return;
    st.scaffold = st.scaffold === item.id ? '' : item.id;
    if (st.scaffold && st.metal !== item.metal) return selectMetal(item.metal);
    if (st.scaffold && item.ox && st.ox !== item.ox) st.ox = '';
    updateCatalogUrl();
    shown = 60;
    render();
    if (!st.scaffold && (button.hidden ||
      (button.classList.contains('scaffold-extra') && !scaffoldList.classList.contains('expanded')))) {
      (scaffoldToggle.hidden ? $('#smi') : scaffoldToggle).focus();
    }
  };
  metalChips.onclick = e => {
    const b = e.target.closest('[data-m]');
    if (b) selectMetal(b.dataset.m);
  };
  const metalToggle = $('#metal-toggle');
  if (metalToggle) metalToggle.onclick = () => {
    const expanded = metalChips.classList.toggle('expanded');
    metalToggle.setAttribute('aria-expanded', expanded);
    metalToggle.textContent = expanded ? 'Fewer metals' : 'More metals';
  };
  const catalogPage = app.querySelector('.page');
  for (const [id, key] of [
    ['fox', 'ox'], ['fnuclearity', 'nuclearity'], ['fcomposition', 'composition'],
    ['fweight', 'weight'], ['flogp', 'logp'], ['fmelting', 'melting'],
    ['ftis', 'tissue'], ['fline', 'line'], ['ftime', 'time'], ['ficrange', 'icRange'], ['fpubyear', 'pubYear'], ['fjournal', 'journal'],
  ]) {
    const dropdown = $(`#${id} details`);
    const summary = dropdown.querySelector('summary');
    dropdown.querySelector('.counted-options').onclick = event => {
      const option = event.target.closest('button[data-value]');
      if (!option) return;
      const value = option.dataset.value;
      if (key === 'tissue' && value !== st.tissue) st.line = '';
      if (key === 'icRange') {
        st.lo = st.hi = null;
        $('#flo').value = $('#fhi').value = '';
      }
      if (key === 'pubYear') {
        st.yearFrom = st.yearTo = null;
        $('#fyearfrom').value = $('#fyearto').value = '';
      }
      st[key] = value;
      if (st.nuclearity === '1') st.composition = '';
      summary.focus();
      dropdown.open = false;
      updateCatalogUrl();
      shown = 60;
      render();
    };
    catalogPage.addEventListener('click', event => {
      if (dropdown.open && !dropdown.contains(event.target)) dropdown.open = false;
    });
    dropdown.onfocusout = event => {
      if (event.relatedTarget && !dropdown.contains(event.relatedTarget)) dropdown.open = false;
    };
    if (id === 'fline') dropdown.ontoggle = () => {
      if (dropdown.open || !lineSearch.value) return;
      lineSearch.value = '';
      lineSearch.oninput();
    };
    dropdown.onkeydown = event => {
      if (event.key === 'Escape' && dropdown.open) {
        event.preventDefault();
        summary.focus();
        dropdown.open = false;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      dropdown.open = true;
      const options = [...dropdown.querySelectorAll('button')];
      const index = options.indexOf(event.target);
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (event.target === lineSearch) {
        options.at(direction === 1 ? 0 : -1)?.focus();
        return;
      }
      if (id === 'fline' && index === 0 && direction === -1) {
        lineSearch.focus();
        return;
      }
      const next = index < 0 ? options.find(option => option.getAttribute('aria-pressed') === 'true') ?? options[0]
        : options[(index + direction + options.length) % options.length];
      next?.focus();
    };
  }
  $('#hchips').onclick = $('#clinicalFilters').onclick = e => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    const k = b.dataset.k;
    if (k === 'invivo') IV.forEach(kind => st.has.delete(kind));
    if (IV.includes(k)) st.has.delete('invivo');
    if (st.has.has(k)) st.has.delete(k);
    else st.has.add(k);
    updateCatalogUrl();
    shown = 60;
    render();
  };
  for (const [id, key] of [['flo', 'lo'], ['fhi', 'hi']]) {
    $(`#${id}`).oninput = e => {
      st[key] = e.target.value === '' ? null : +e.target.value;
      st.icRange = '';
      updateCatalogUrl();
      shown = 60;
      render();
    };
  }
  for (const [id, key] of [['fyearfrom', 'yearFrom'], ['fyearto', 'yearTo']]) {
    $(`#${id}`).oninput = e => {
      st[key] = publicationYear(e.target.value);
      st.pubYear = '';
      updateCatalogUrl();
      shown = 60;
      render();
    };
  }
  activeFilters.onclick = event => {
    const button = event.target.closest('[data-remove-filter]');
    if (!button) return;
    const position = [...activeFilters.children].indexOf(button);
    const key = button.dataset.removeFilter;
    if (key === 'metal') {
      selectMetal('All');
    } else if (key === 'structure') {
      clearStructure();
    } else {
      if (key.startsWith('data:')) {
        st.has.delete(key.slice(5));
      } else if (key === 'customYears') {
        st.yearFrom = st.yearTo = null;
        $('#fyearfrom').value = $('#fyearto').value = '';
      } else {
        st[key] = key === 'lo' || key === 'hi' ? null : '';
        const input = { q: '#cq', lo: '#flo', hi: '#fhi' }[key];
        if (input) $(input).value = '';
      }
      updateCatalogUrl();
      shown = 60;
      render();
    }
    (activeFilters.children[position] ?? activeFilters.lastElementChild ?? resultTabs.find(tab => tab.dataset.view === resultView))
      .focus({ preventScroll: true });
  };
  $('#freset').onclick = () => {
    searchVersion++;
    CS.smi = '';
    CS.res = null;
    location.hash = '/compounds?r=' + Date.now() + (resultView === 'papers' ? '&view=papers' : '');
  };
  sort.onchange = () => { requestedOrder = sort.value; updateCatalogUrl(); shown = 60; render(); };
  paperSort.onchange = () => { updateCatalogUrl(); shown = 60; render(); };
  $('#more').onclick = () => { shown += 60; render(); };
  /* drawing: Ketcher (the build shipped with streamlit-ketcher), driven through the Streamlit component protocol */
  const kf = $('#kframe');
  const drawingModal = $('#dmodal');
  const drawingStatus = $('#ketcher-status');
  const drawingScaffold = $('#drawing-scaffold');
  let drawingInput, drawingReadOnly = false, drawingBusy = false, drawingUpdate = 0;
  const scaffoldBlocks = new Map();
  const drawingFormat = (input = drawingInput) => hasDativeBonds(input) ? 'MOLFILE' : 'SMILES';
  const kRender = async (input = drawingInput, replace = false) => {
    const format = drawingFormat(input);
    const update = ++drawingUpdate, frameDocument = kf.contentDocument;
    const current = () => update === drawingUpdate && kf.isConnected && kf.contentDocument === frameDocument;
    drawingBusy = replace;
    let molecule = input, height = 520, disabled = false, message = '';
    if (format === 'MOLFILE') {
      drawingStatus.textContent = 'Loading coordination bonds…';
      try {
        const rdkit = await loadRDKit();
        const mol = rdkit.get_mol(input);
        if (!mol) throw new Error('Invalid coordination SMILES.');
        try {
          const canonical = mol.get_smiles();
          const layout = scaffoldBlocks.get(input) ?? await loadEditorLayout(canonical);
          if (!layout) message = 'metal2d layout unavailable. Showing the RDKit layout.';
          const prepared = editorMolfile(rdkit, mol, layout ?? mol.get_v3Kmolblock());
          molecule = prepared.molfile;
          if (layout) height = Math.max(height, Math.min(640, innerHeight - 190));
          disabled = !prepared.preserved;
          if (disabled) message = 'Preview only. The editor format cannot preserve all structural details in this SMILES.';
        } finally {
          mol.delete();
        }
      } catch {
        molecule = '';
        disabled = true;
        message = 'Could not load the coordination SMILES. Check the input and reopen the editor.';
      }
    }
    if (!current()) return;
    if (replace) {
      try {
        if (molecule) {
          await kf.contentWindow.ketcher.setMolecule(molecule);
          if (!current()) return;
          drawingInput = input;
        }
      } catch {
        if (!current()) return;
        message = 'Could not load the structure in the editor.';
        molecule = '';
      } finally {
        if (current()) drawingBusy = false;
      }
      if (!molecule) {
        drawingStatus.textContent = message;
        return;
      }
    }
    drawingReadOnly = disabled;
    drawingStatus.textContent = message;
    kf.contentWindow.postMessage({ isStreamlitMessage: true, type: 'streamlit:render',
      args: { molecule, height, molecule_format: format }, dfs: [], disabled,
      theme: { base: 'light', primaryColor: '#5b4ae6', backgroundColor: '#ffffff',
        secondaryBackgroundColor: '#f0f2f6', textColor: '#15172a', font: 'Inter, sans-serif' } }, '*');
  };
  onmessage = async e => {
    const d = e.data; if (!d || e.source !== kf.contentWindow) return;
    if (d.type === 'streamlit:componentReady') kRender();
    if (d.type === 'streamlit:setFrameHeight') kf.style.height = Math.max(d.height, 520) + 'px';
    if (d.type === 'streamlit:setComponentValue' && typeof d.value === 'string' && !drawingReadOnly && !drawingBusy && !drawingScaffold.disabled) {
      let value = d.value;
      if (drawingFormat() === 'MOLFILE') {
        const update = drawingUpdate;
        const editor = kf.contentWindow.ketcher;
        let mol;
        try {
          // Ketcher's local export preserves the donor and bond assignments on the canvas.
          mol = RD.get_mol(await editor.getMolfile('v2000'));
          mol ??= RD.get_mol(value);
          mol ??= RD.get_mol(await editor.getMolfile('v3000'));
        } catch {
          // The automatic export may still be readable when an explicit format is unavailable.
          mol ??= RD.get_mol(value);
        }
        if (update !== drawingUpdate || drawingModal.hidden || !kf.isConnected) {
          mol?.delete();
          return;
        }
        if (!mol) {
          drawingStatus.textContent = 'Could not read the edited structure as SMILES.';
          return;
        }
        try { value = mol.get_smiles(); } finally { mol.delete(); }
      }
      $('#smi').value = value;
      $('#dmodal').hidden = true;
      run();
    }
  };
  const openDrawing = input => {
    drawingUpdate++;
    drawingInput = input;
    drawingBusy = false;
    drawingStatus.textContent = '';
    kf.src = 'vendor/ketcher/index.html?v=3';
  };
  drawingScaffold.onchange = async () => {
    const tag = drawingScaffold.value;
    if (!tag) return;
    const update = drawingUpdate;
    const current = () => kf.isConnected && !drawingModal.hidden && update === drawingUpdate;
    drawingScaffold.disabled = true;
    try {
      const template = (await loadScaffoldLayouts())[tag];
      if (!current()) return;
      if (!template?.smiles || !template.molfile?.includes('V3000')) {
        throw new Error('No editable example is available for this scaffold.');
      }
      const { smiles, molfile } = template;
      scaffoldBlocks.set(smiles, molfile);
      if (kf.contentWindow.ketcher) await kRender(smiles, true);
      else openDrawing(smiles);
    } catch (error) {
      if (current()) drawingStatus.textContent = error.message;
    } finally {
      drawingScaffold.value = '';
      drawingScaffold.disabled = false;
    }
  };
  const pasteDrawing = event => {
    const input = event.clipboardData?.getData('text/plain').trim() || '';
    if (drawingModal.hidden || !hasDativeBonds(input) || /[\r\n]/.test(input)) return;
    event.preventDefault();
    event.stopPropagation();
    kRender(input, true);
  };
  kf.onload = () => kf.contentDocument?.addEventListener('paste', pasteDrawing, true);
  drawingModal.addEventListener('paste', pasteDrawing, true);
  $('#sdraw').onclick = () => {
    drawingModal.hidden = false;
    const input = $('#smi').value.trim();
    if (input !== drawingInput) openDrawing(input);
  };
  $('#dclose').onclick = () => drawingModal.hidden = true;
  if (CS.smi && RD) preview();
  if (CS.smi && !CS.res) run(); else render();
  if (drawOnLoad) $('#sdraw').click();
}

/* ---------- paper ---------- */
async function paperPage(d) {
  if (IDX.excluded_papers?.includes(d)) {
    app.innerHTML = '<p class="empty">Paper not found in the catalog.</p>';
    scrollTo(0, 0);
    return;
  }
  const ids = IDX.papers[d] || [];
  const materials = IDX.paper_materials?.[d] ?? [];
  const hasStudyData = ids.length || materials.length;
  const meta = PM[d];
  const date = formatPaperDate(meta);
  app.innerHTML = `<div class="page"><p class="crumbs"><a href="#/">Home</a> / Paper</p>
    <div class="sec-head phead"><p class="eyebrow">Paper</p><h2>${tHtml(meta?.t || d)}</h2>${meta ? `<p>${esc(pAu(meta))}</p><p><i>${esc(meta.j)}</i>${date ? ', ' + esc(date) : ''}</p>` : ''}<p>Original article: ${doiExt(d)}</p></div>
    ${ids.length ? `<section aria-labelledby="paperCompounds">
      <h3 id="paperCompounds">${ids.length} compound${ids.length === 1 ? '' : 's'}</h3>
      <div class="grid">${ids.map(i => card(BY[i])).join('')}</div>
    </section>` : ''}
    <div id="paperData">${hasStudyData ? '<p class="muted" role="status">Loading study data…</p>' : ''}</div></div>`;
  scrollTo(0, 0);
  if (!hasStudyData) return;
  const data = $('#paperData');
  const [results, mechanistic] = await Promise.all([Promise.allSettled(ids.map(loadCompound)), loadMechanisticEvidence('papers', d)]);
  if (!data.isConnected) return;
  const compounds = results.filter(result => result.status === 'fulfilled').map(result => result.value);
  showPaperData(data, compounds, materials, d, compounds.length !== ids.length, mechanistic);
}

function studyName(row) {
  return row.Abbreviation_in_the_article ?? row.abbreviation_in_the_article ?? row.paperCompound?.name ?? '–';
}

function studyNameCell(row) {
  const name = esc(studyName(row));
  if (row.paperCompound?.materialType) return `${name}<small class="study-compound-id">${esc(row.paperCompound.materialType)}</small>`;
  const id = row.paperCompound?.id;
  return id ? `<a href="#/c/${id}">${name}</a><small class="study-compound-id">${id}</small>` : name;
}

const matchesPaper = (row, source) => canonicalPaperDoi(String(row.DOI ?? row.doi ?? '')) === source;

function showPaperData(container, compounds, materials, source, incomplete, { rows: mechanistic }) {
  const doiKey = source.toLowerCase();
  const byId = new Map(compounds.map(c => {
    const rows = Object.fromEntries(Object.keys(KIND).map(kind => [kind, (c[kind] ?? [])
      .filter(r => matchesPaper(r, doiKey))
      .map(r => ({ ...r, paperCompound: { id: c.id, name: label(c) } }))]));
    const name = Object.values(rows).flat().find(r => r.Abbreviation_in_the_article || r.abbreviation_in_the_article);
    const meltingPoints = distinctMeltingPoints(c.melting_points ?? [])
      .filter(row => row.source && canonicalPaperDoi(row.source.trim().toLowerCase()) === doiKey)
      .map(row => ({ ...row, paperCompound: { id: c.id, name: label(c) } }));
    const evidence = mechanistic.filter(row => row.OBMD_ID === c.id)
      .map(row => ({ ...row, paperCompound: { id: c.id, name: label(c), approved: APPROVAL_KINDS.some(kind => c.clinical?.[kind]) } }));
    return [c.id, { rows, meltingPoints, evidence, name: name ? studyName(name) : label(c) }];
  }));
  for (const [id, c] of byId) {
    if (!c.meltingPoints.length && !c.evidence.length && !Object.values(c.rows).some(rows => rows.length)) byId.delete(id);
  }
  for (const { id, name, material_type: materialType, rows: sourceRows } of materials) {
    const paperCompound = { id, name, materialType };
    const rows = Object.fromEntries(Object.keys(KIND).map(kind => [kind,
      (sourceRows[kind] ?? []).map(row => ({ ...row, paperCompound }))]));
    byId.set(id, { rows, meltingPoints: [], evidence: [], name, materialType });
  }
  const state = incomplete ? '<p role="status">Some compound data could not be loaded.</p>' : '';
  container.innerHTML = state + (byId.size ? `<h3 class="paper-data-heading">Study data</h3>
    ${byId.size > 1 ? `<div class="record-controls"><label>${materials.length ? 'Treatment' : 'Compound'} <select id="paperStudyCompound"><option value="">${materials.length ? 'All treatments' : 'All compounds'}</option>
      ${[...byId].map(([id, c]) => `<option value="${id}">${esc(c.name)} · ${esc(c.materialType ?? id)}</option>`).join('')}
    </select></label></div>` : ''}
    <div id="paperStudySections"></div>` : '<p class="muted">No study records for this article.</p>');
  if (!byId.size) return;
  const picker = $('#paperStudyCompound', container);
  const target = $('#paperStudySections', container);
  const mechanisticFilters = {
    query: '', type: '', cellLine: '', lines: mechanisticCellLines(mechanistic),
  };
  const render = () => {
    hideTip();
    const selection = picker?.value ? [byId.get(picker.value)] : [...byId.values()];
    const rows = Object.fromEntries(Object.keys(KIND).map(k => [k, selection.flatMap(c => c.rows[k])]));
    const data = studyData(rows, selection.flatMap(c => c.evidence));
    const sections = data.sections.flatMap(section => section[0] === 'iv'
      ? IV.filter(kind => rows[kind].length).map(kind => [DATA_SECTIONS[kind].slice(1), FILTER_KIND[kind], kind])
      : [section]);
    const meltingPoints = selection.flatMap(c => c.meltingPoints);
    if (meltingPoints.length) sections.push(['mp', 'Melting Point']);
    stopSectionTracking?.();
    target.innerHTML = studyNavigation(sections) + studySectionMarkup(data)
      + (meltingPoints.length ? meltingPointSection(meltingPoints, true) : '');
    bindSectionNavigation(target);
    fillStudySections(data, source, meltingPoints, mechanisticFilters);
    stopSectionTracking = trackStudySections(target);
  };
  if (picker) picker.onchange = render;
  render();
}

/* ---------- download and cite ---------- */
const AU_CT = 'Krasnov, L.; Malikov, D.; Kiseleva, M. A.; Nykhrikova, E. V.; Tatarin, S. V.; Bezzubov, S. I.';
const AU_LP = 'Krasnov, L.; Malikov, D.; Kiseleva, M. A.; Lvov, A.; Tatarin, S. V.; Bezzubov, S. I.';
const PAPERS = [
  { logo: 'img/medchem.svg', journal: 'J. Med. Chem.', db: 'MetalCytoToxDB', doi: '10.1021/acs.jmedchem.5c02755',
    title: 'Machine Learning Approach to Anticancer Activity Prediction of Transition-Metal Complexes Based on a Large-Scale Experimental Database',
    cite: `${AU_CT} Machine Learning Approach to Anticancer Activity Prediction of Transition-Metal Complexes Based on a Large-Scale Experimental Database. <i>J. Med. Chem.</i> <b>2026</b>, <i>69</i> (8), 8838–8851.`,
    bib: `@article{Krasnov2026CytoTox,\n  title = {Machine Learning Approach to Anticancer Activity Prediction of Transition-Metal Complexes Based on a Large-Scale Experimental Database},\n  author = {Krasnov, Lev and Malikov, Dmitry and Kiseleva, Marina A. and Nykhrikova, Ekaterina V. and Tatarin, Sergei V. and Bezzubov, Stanislav I.},\n  journal = {Journal of Medicinal Chemistry},\n  volume = {69}, number = {8}, pages = {8838--8851}, year = {2026},\n  doi = {10.1021/acs.jmedchem.5c02755}\n}` },
  { logo: 'img/jcim.png', journal: 'J. Chem. Inf. Model.', db: 'MetalLipoDB', doi: '10.1021/acs.jcim.6c03597',
    title: 'Beyond Organic Molecules: MetalLipoDB, a Lipophilicity Data Set for Metal Complexes and Machine Learning Benchmarks',
    cite: `${AU_LP} Beyond Organic Molecules: MetalLipoDB, a Lipophilicity Data Set for Metal Complexes and Machine Learning Benchmarks. <i>J. Chem. Inf. Model.</i> <b>2026</b>.`,
    bib: `@article{Krasnov2026MetalLipoDB,\n  title = {Beyond Organic Molecules: {MetalLipoDB}, a Lipophilicity Data Set for Metal Complexes and Machine Learning Benchmarks},\n  author = {Krasnov, Lev and Malikov, Dmitry and Kiseleva, Marina A. and Lvov, Artem and Tatarin, Sergei V. and Bezzubov, Stanislav I.},\n  journal = {Journal of Chemical Information and Modeling},\n  year = {2026},\n  doi = {10.1021/acs.jcim.6c03597}\n}` },
];
const ZEN = [
  { db: 'MetalCytoToxDB', doi: '10.5281/zenodo.20153879', title: 'MetalCytoToxDB: a dataset of transition metal complexes cytotoxicities against various cell lines',
    cite: 'Krasnov, L.; Malikov, D.; Kiseleva, M.; Nykhrikova, E.; Tatarin, S.; Bezzubov, S. MetalCytoToxDB: a Dataset of Transition Metal Complexes Cytotoxicities against Various Cell Lines. Zenodo, <b>2026</b>.' },
  { db: 'MetalLipoDB', doi: '10.5281/zenodo.23084573', title: 'MetalLipoDB: a dataset of experimental octanol-water lipophilicities of metal complexes',
    cite: 'Krasnov, L.; Malikov, D.; Kiseleva, M.; Lvov, A.; Tatarin, S.; Bezzubov, S. MetalLipoDB: a Dataset of Experimental Octanol-Water Lipophilicities of Metal Complexes. Zenodo, <b>2026</b>.' },
];
const doiUrl = (d, label = `https://doi.org/${d}`) => `<a href="https://doi.org/${d}" target="_blank" rel="noopener">${esc(label)}</a>`;
const datasetPaperLink = db => {
  const paper = PAPERS.find(paper => paper.db === db);
  return paper ? doiUrl(paper.doi, db) : esc(db);
};
const plain = h => h.replace(/<[^>]+>/g, '');
function dataPage() {
  const S = IDX.stats;
  app.innerHTML = `<div class="page"><div class="sec-head"><p class="eyebrow">Download and cite</p><h2>Download and cite</h2>
  <p>If you use OpenBioMetalDB, please cite the papers describing the datasets.</p></div>
  <section class="sec"><h2>Papers</h2><p class="sub">Peer-reviewed descriptions of the datasets.</p>
    ${PAPERS.map((p, i) => `<div class="cite">
      <a class="jlogo" href="https://doi.org/${p.doi}" target="_blank" rel="noopener"><img src="${p.logo}" alt="${p.journal}"></a>
      <div><p class="dbname">${p.db}</p><p class="ctext">${p.cite} ${doiUrl(p.doi)}</p>
      <div class="cbtns"><button class="copy" data-c="p${i}">Copy citation</button><button class="copy" data-b="p${i}">Copy BibTeX</button></div></div></div>`).join('')}
  </section>
  <section class="sec"><h2>Datasets on Zenodo</h2><p class="sub">Versioned data files under CC BY 4.0. The DOI always resolves to the latest version.</p>
    ${ZEN.map((z, i) => `<div class="cite zen">
      <a class="zlogo" href="https://doi.org/${z.doi}" target="_blank" rel="noopener"><span>zenodo</span></a>
      <div><p class="dbname">${z.db}</p><p class="ctext">${z.cite} ${doiUrl(z.doi)}</p>
      <div class="cbtns"><a class="btn ghost" href="https://doi.org/${z.doi}" target="_blank" rel="noopener">Download from Zenodo</a><button class="copy" data-c="z${i}">Copy citation</button></div></div></div>`).join('')}
  </section>
  </div>`;
  const txt = k => k[0] === 'p' ? plain(PAPERS[+k.slice(1)].cite) + ' https://doi.org/' + PAPERS[+k.slice(1)].doi : plain(ZEN[+k.slice(1)].cite) + ' https://doi.org/' + ZEN[+k.slice(1)].doi;
  const done = b => { const t = b.textContent; b.textContent = 'Copied'; setTimeout(() => b.textContent = t, 1200); };
  app.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { navigator.clipboard?.writeText(txt(b.dataset.c)); done(b); });
  app.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { navigator.clipboard?.writeText(PAPERS[+b.dataset.b.slice(1)].bib); done(b); });
  scrollTo(0, 0);
}

const RELATED_RESEARCH = [
  {
    topic: 'Structure representation and generation',
    works: [
      { title: 'Taming T-REX: a canonical language for geometry-aware generative design of transition-metal complexes',
        url: 'https://doi.org/10.1039/d6dd00129g',
        authors: 'Ilia Kevlishvili and Devmin Dorabawila', journal: 'Digital Discovery', published: '2026-05-27',
        description: 'A text notation for representing metal–ligand connectivity, coordination geometry and stereochemistry.' },
      { title: 'MeCoBi: A fast and accurate transition metal complex builder that generates 3D structures at scale and enables structure-based machine learning',
        url: 'https://chemrxiv.org/doi/full/10.26434/chemrxiv.15011867/v2', preprint: true,
        authors: 'Gustavo Clauss, David R. Husbands, Çağrı Özsan et al.', journal: 'ChemRxiv', published: '2026-11',
        description: 'Builds 3D metal complexes from ligand SMILES and a specified coordination geometry.' },
      { title: 'SMILES all around: structure to SMILES conversion for transition metal complexes',
        url: 'https://link.springer.com/article/10.1186/s13321-025-01008-1',
        authors: 'Maria H. Rasmussen, Magnus Strandgaard, Julius Seumer et al.', journal: 'Journal of Cheminformatics', published: '2025-04-28',
        description: 'Converts Cartesian coordinates and total charge into RDKit-readable SMILES for transition-metal complexes.' },
      { title: 'molSimplify 2.0: Improved Structure Generation for Automating Discovery in Inorganic Molecular and Reticular Chemistry',
        url: 'https://doi.org/10.1021/acs.jcim.5c02733',
        authors: 'Gianmarco G. Terrones, Roland G. St. Michel, Jacob W. Toney et al.', journal: 'Journal of Chemical Information and Modeling', published: '2026-03-09',
        description: 'Extends automated structure generation for inorganic molecules and reticular materials.' },
      { title: 'ELECTRUM: an electron configuration-based universal metal fingerprint for transition metal compounds',
        url: 'https://doi.org/10.1039/d5dd00145e',
        authors: 'Markus Orsi and Angelo Frei', journal: 'Digital Discovery', published: '2025-10-20',
        description: 'A molecular fingerprint that combines ligand features with the electronic configuration of the metal center.' },
    ],
  },
  {
    topic: 'Datasets, molecular descriptors and models',
    works: [
      { title: 'tmQM Dataset—Quantum Geometries and Properties of 86k Transition Metal Complexes',
        url: 'https://doi.org/10.1021/acs.jcim.0c01041',
        authors: 'David Balcells and Bastian Bjerkem Skjelstad', journal: 'Journal of Chemical Information and Modeling', published: '2020-12-28',
        description: 'Provides quantum-optimized geometries and calculated properties for transition-metal complexes.' },
      { title: 'Deep learning metal complex properties with natural quantum graphs',
        url: 'https://doi.org/10.1039/d2dd00129b',
        authors: 'Hannes Kneiding, Ruslan Lukin, Lucas Lang et al.', journal: 'Digital Discovery', published: '2023-03-23',
        description: 'Introduces tmQMg, a dataset of natural quantum graphs and calculated properties for 60,000 transition-metal complexes, and benchmarks graph neural networks on it.' },
      { title: 'tmQMg* Data Set: Excited State Properties of 74k Transition Metal Complexes',
        url: 'https://doi.org/10.1021/acs.jcim.5c01958',
        authors: 'Hannes Kneiding and David Balcells', journal: 'Journal of Chemical Information and Modeling', published: '2025-11-10',
        description: 'Provides calculated excited-state properties for 74,000 transition-metal complexes.' },
      { title: 'BOS-TMC Data Set: DFT Properties of 159k Experimentally Characterized Transition Metal Complexes Spanning Multiple Charge and Spin States',
        url: 'https://doi.org/10.1021/acs.jcim.6c01792',
        authors: 'Aaron G. Garrison, Jacob W. Toney, Tatiana Nikolaeva et al.', journal: 'Journal of Chemical Information and Modeling', published: '2026-09-14',
        description: 'A dataset of calculated properties across multiple charge and spin states.' },
      { title: 'The BOS-Lig Data Set: Accurate Ligand Charges from a Consensus Approach for 66,810 Experimentally Synthesized Ligands',
        url: 'https://doi.org/10.1021/acs.jcim.6c01063',
        authors: 'Roland G. St Michel, Ryan J. Jang, Aaron G. Garrison et al.', journal: 'Journal of Chemical Information and Modeling', published: '2026-07-27',
        description: 'Assigns net charges to 66,810 ligands by combining charge balance, metal oxidation states, and evidence across crystal structures.' },
      { title: 'Physics-based molecular fingerprints from spectral graph theory provide efficient geometry-aware measures of chemical similarity',
        url: 'https://doi.org/10.1039/d6sc06309h',
        authors: 'Jacob W. Toney, Ayleen Y. Farnood, Samir Darouich et al.', journal: 'Chemical Science', published: '2026-10-15',
        description: 'Uses spectral graph fingerprints to compare molecules while accounting for their geometry.' },
      { title: 'ElemeNet: Multiscale Molecular Machine Learning with Uncertainty Quantification across the Periodic Table',
        url: 'https://doi.org/10.1021/acs.jcim.6c02178',
        authors: 'Jacob W. Toney, Samir Darouich, Yiran Wang et al.', journal: 'Journal of Chemical Information and Modeling', published: '2026-10-26',
        description: 'A molecular machine-learning toolkit with uncertainty estimates and representations that support elements 1–100.' },
      { title: 'Online OCHEM multi-task model for solubility and lipophilicity prediction of platinum complexes',
        url: 'https://doi.org/10.1016/j.jinorgbio.2025.112890',
        authors: 'Nesma Mousa, Hristo P. Varbanov, Vidya Kaipanchery et al.', journal: 'Journal of Inorganic Biochemistry', published: '2025-03-10',
        description: 'Predicts the solubility and lipophilicity of Pt(II) and Pt(IV) complexes with a joint model.' },
    ],
  },
  {
    topic: 'Predicting metal–ligand coordination',
    works: [
      { title: 'Graph neural networks for predicting metal–ligand coordination of transition metal complexes',
        url: 'https://doi.org/10.1073/pnas.2415658122',
        authors: 'Jacob W. Toney, Roland G. St. Michel, Aaron G. Garrison et al.', journal: 'Proceedings of the National Academy of Sciences', published: '2025-10-14',
        description: 'Predicts how many ligand atoms coordinate to a metal and identifies the donor atoms.' },
      { title: 'Identifying Dynamic Metal–Ligand Coordination Modes with Ensemble Learning',
        url: 'https://doi.org/10.1021/jacs.5c17169',
        authors: 'Jacob W. Toney, Roland G. St. Michel, Aaron G. Garrison et al.', journal: 'Journal of the American Chemical Society', published: '2025-12-16',
        description: 'Uses ensemble learning to identify alternative metal–ligand binding modes.' },
      { title: 'Hybrid Computational Strategy for Predicting Complex Ligand–Metal Architectures',
        url: 'https://doi.org/10.1002/anie.202524655',
        authors: 'Galymzhan Moldagulov, Kisung Lee, Sanzhar Nurgaliyev et al.', journal: 'Angewandte Chemie International Edition', published: '2026-02-21',
        description: 'Combines machine learning with rules extracted from crystal structures to predict ligand coordination patterns.' },
    ],
  },
  {
    topic: 'Metallodrug discovery',
    works: [
      { title: 'Overcoming cisplatin resistance with AI-driven metallodrug discovery',
        url: 'https://chemrxiv.org/doi/full/10.26434/chemrxiv-2025-pp32k/v2', preprint: true,
        authors: 'Daniil Rusanov et al.', journal: 'ChemRxiv', published: '2026-03',
        description: 'Uses deep learning to design and experimentally test platinum complexes for cisplatin-resistant cancer models.' },
      { title: 'Exploring chemical space for iridium(III) complexes: a direct-to-biology (D2B) approach to identifying anticancer and antibacterial agents',
        url: 'https://doi.org/10.1039/d6sc04917f',
        authors: 'Timothy Kench, Yiran Wang, Jana Seefeldt et al.', journal: 'Chemical Science', published: '2026-10-21',
        description: 'Combines library synthesis, biological screening and modeling to explore the activity of Ir(III) complexes.' },
      { title: 'Combinatorial Synthesis toward the Discovery of Highly Cytotoxic Fe(III) Complexes',
        url: 'https://doi.org/10.1021/acs.jmedchem.4c01875',
        authors: 'Felix Niemeier, Lisa-Marie Servos, Zisis Papadopoulos et al.', journal: 'Journal of Medicinal Chemistry', published: '2025-01-23',
        description: 'Screens a combinatorial library of 495 Fe(III) complexes for cytotoxicity against cancer cells and noncancerous fibroblasts.' },
    ],
  },
  {
    topic: 'Antibacterial metal complexes',
    works: [
      { title: 'Discovery of antibacterial manganese(I) tricarbonyl complexes through combinatorial chemistry',
        url: 'https://doi.org/10.1039/d3sc05326a',
        authors: 'Mirco Scaccaglia, Michael P. Birbaumer, Silvana Pinelli et al.', journal: 'Chemical Science', published: '2024-03-13',
        description: 'Screens a combinatorial library of Mn(I) tricarbonyl complexes for antibacterial activity.' },
      { title: 'Using Machine Learning to Predict the Antibacterial Activity of Ruthenium Complexes',
        url: 'https://onlinelibrary.wiley.com/doi/full/10.1002/anie.202317901',
        authors: 'Markus Orsi, Boon Shing Loh, Cheng Weng et al.', journal: 'Angewandte Chemie International Edition', published: '2024-03-04',
        description: 'Uses experimental activity data to train and test models for ruthenium complexes.' },
      { title: 'Machine Learning-Guided Design of Rhenium Tricarbonyl Complexes for Next-Generation Antibiotics',
        url: 'https://doi.org/10.1021/acsbiomedchemau.5c00125',
        authors: 'Miroslava Nedyalkova, Gozde Demirci, Youri Cortat et al.', journal: 'ACS Bio & Med Chem Au', published: '2025-10-15',
        description: 'Combines machine learning with experimental evaluation of the antibacterial activity of rhenium tricarbonyl complexes.' },
      { title: 'High-throughput triazole-based combinatorial click chemistry for the synthesis and identification of functional metal complexes',
        url: 'https://www.nature.com/articles/s41467-025-67341-z',
        authors: 'David R. Husbands, Çağrı Özsan, Athi Welsh et al.', journal: 'Nature Communications', published: '2025-12-23',
        description: 'Screens a library of triazole-based metal complexes for antimicrobial activity and explores catalytic and photophysical properties.' },
      { title: 'Unlocking Iridium Chemical Space for Antibiotic Discovery through One-Pot Combinatorial Synthesis in a Direct-to-Biology Approach',
        url: 'https://doi.org/10.1021/jacsau.6c00813',
        authors: 'Çağrı Özsan, Athi Welsh, Stefano Zineddu et al.', journal: 'JACS Au', published: '2026-10-26',
        description: 'Applies direct-to-biology screening to a combinatorial library of iridium complexes.' },
      { title: 'Combinatorial Synthesis and Direct-to-Biology Antibacterial Evaluation of Ruthenium(II) and Iridium(III) N^O-Schiff-Base Complexes',
        url: 'https://doi.org/10.1021/acs.jmedchem.6c02512',
        authors: 'Stefano Zineddu, Athi Welsh, Çağrı Özsan et al.', journal: 'Journal of Medicinal Chemistry', published: '2026-11-26',
        description: 'Compares antibacterial activity across two libraries of Ru(II) and Ir(III) Schiff-base complexes.' },
    ],
  },
];

function relatedResearchPage() {
  app.innerHTML = `<div class="page related-research">
    <div class="sec-head"><h2>Related research</h2></div>
    ${RELATED_RESEARCH.map(({ topic, works }) => {
      const newestFirst = [...works].sort((a, b) => b.published.localeCompare(a.published));
      return `<section class="sec">
      <h3>${esc(topic)}</h3>
      <ul>${newestFirst.map(({ title, url, authors, journal, published, description, preprint }) => `<li>
        <a href="${esc(url)}" target="_blank" rel="noopener">${esc(title)}</a>
        ${preprint ? '<span class="ms">Preprint</span>' : ''}
        <p class="research-citation">${esc(authors)} · <cite>${esc(journal)}</cite> · <time datetime="${published}">${published.slice(0, 4)}</time></p>
        <p>${esc(description)}</p>
      </li>`).join('')}</ul>
    </section>`;
    }).join('')}
  </div>`;
  scrollTo(0, 0);
}

/* ================= compound page ================= */
const MECHANISTIC_TITLE = 'Mechanistic evidence';

function studyData(c, mechanistic = []) {
  // Comparators have their own fields. Adapt them for the table only, without
  // inferring a dark exposure or creating a second phototoxicity measurement.
  const dark = c.ic50.map(row => row.role === 'study_control' ? {
    ...row, [IC50_DARK]: row.IC50, IC50_Dark_value: row.IC50_value,
  } : row).filter(r => (r[IC50_DARK] ?? r.IC50_Dark_value) != null);
  const light = c.ic50.filter(r => (r[IC50_LIGHT] ?? r.IC50_Light_value) != null);
  const inVivo = IV.some(k => c[k].length);
  const solubility = c.solubility ?? [];
  const stability = c.stability ?? [];
  const sections = [
    dark.length && ['ic', 'Cytotoxicity'],
    light.length && ['photo', PHOTO_LABEL],
    inVivo && ['iv', 'In vivo'],
    c.logp.length && ['lp', 'Lipophilicity'],
    solubility.length && ['solubility', 'Solubility'],
    stability.length && ['stability', 'Stability'],
    mechanistic.length && ['mechanistic', MECHANISTIC_TITLE],
  ].filter(Boolean);
  return { c, dark, light, inVivo, logp: c.logp, solubility, stability, mechanistic, sections };
}

function studyNavigation(sections) {
  return `<nav class="secnav" aria-label="Data sections">${sections.map(([id, title, kind]) =>
    `<a href="javascript:void(0)" data-to="#${id}">${kind ? dataIcon(kind) : sectionIcon(id)}${title}</a>`).join('')}</nav>`;
}

function trackStudySections(page) {
  const header = $('.top');
  const nav = $('.secnav', page);
  const items = [...nav.querySelectorAll('a[data-to]')].map(link =>
    ({ link, section: $(link.dataset.to, page) })).filter(item => item.section)
    .sort((a, b) => a.section.compareDocumentPosition(b.section) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  let current, bottomTarget, wasAtEnd = false;
  function update() {
    const line = nav.getBoundingClientRect().bottom + 24;
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    let active = items.findLast(item => item.section.getBoundingClientRect().top <= line);
    // Short sections may share the same final scroll position.
    if (wasAtEnd && !atEnd) bottomTarget = null;
    wasAtEnd = atEnd;
    if (atEnd) {
      const targetVisible = bottomTarget && bottomTarget.section.getBoundingClientRect().top >= nav.getBoundingClientRect().bottom - 2;
      active = targetVisible ? bottomTarget : items.at(-1);
    }
    if (active === current) return;
    current?.link.removeAttribute('aria-current');
    current = active;
    current?.link.setAttribute('aria-current', 'location');
    if (current && nav.scrollWidth > nav.clientWidth) {
      const link = current.link.getBoundingClientRect();
      const bounds = nav.getBoundingClientRect();
      if (link.left < bounds.left || link.right > bounds.right) {
        nav.scrollLeft += link.left - bounds.left - (bounds.width - link.width) / 2;
      }
    }
  }
  function resize() {
    page.style.setProperty('--header-height', header.offsetHeight + 'px');
    page.style.setProperty('--section-offset', (header.offsetHeight + nav.offsetHeight + 10) + 'px');
    update();
  }
  function onSectionClick(event) {
    const target = event.target.closest('[data-to]');
    if (!target) return;
    const item = items.find(({ section }) => section.contains($(target.dataset.to, page)));
    bottomTarget = item;
    update();
  }
  page.addEventListener('click', onSectionClick);
  const observer = new ResizeObserver(resize);
  [page, nav, header].forEach(el => observer.observe(el));
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', resize);
  resize();
  return () => {
    observer.disconnect();
    page.removeEventListener('click', onSectionClick);
    removeEventListener('scroll', update);
    removeEventListener('resize', resize);
  };
}

function bindSectionNavigation(container) {
  container.querySelectorAll('[data-to]').forEach(a => {
    a.onclick = () => {
      const section = $(a.dataset.to, container);
      const selector = section?.querySelector('[data-ic-type]');
      if (selector && a.dataset.type) {
        selector.value = a.dataset.type;
        selector.dispatchEvent(new Event('change', { bubbles: true }));
      }
      section?.scrollIntoView({ behavior: 'smooth' });
    };
  });
}

function studyHeading(title, level = 2) {
  return `<div class="study-heading"><h${level}>${title}</h${level}></div>`;
}

// Restrict subscripts to formulae and deuteration labels, preserving ratios and medium names.
function solventLabel(text) {
  return text?.replace(/\b(?:[HD]2O|C[HD]Cl3|C[HD]2Cl2|C[HD]3(?:CN|OD|OH|NO2|COOD|COOH)|Me2SO2?|NaClO4|NaHCO3|K[HD]2PO4|Na2HPO4|Na2CO3|NH4CO3|Et4NCl)\b|-d\d+\b/g,
    formula => formula.replace(/\d/g, digit => '₀₁₂₃₄₅₆₇₈₉'[digit]));
}

function solubilitySection(rows) {
  const onPaper = !!rows[0].paperCompound;
  return `<section class="sec" id="solubility">
    ${studyHeading(sectionIcon('solubility') + 'Solubility')}
    <div class="dtab record-table">
      <table>
        <thead><tr>${onPaper ? '<th scope="col">Compound</th>' : ''}<th scope="col">Reported value</th><th scope="col">mol/L</th><th scope="col">Medium and conditions</th><th scope="col">Counterion</th><th scope="col">Method</th>${onPaper ? '' : '<th scope="col">Source</th>'}</tr></thead>
        <tbody>${rows.map(row => {
          const conditions = [solventLabel(row.medium), solventLabel(row.cosolvent), row.pH && `pH ${row.pH}`, row.temperature_C && `${row.temperature_C} °C`].filter(Boolean);
          return `<tr>
            ${onPaper ? `<td>${studyNameCell(row)}</td>` : ''}
            <td class="study-result">${esc([row.solubility_value, row.solubility_unit].filter(Boolean).join(' ') || '–')}</td>
            <td class="study-result">${esc(row.solubility_mol_L || '–')}</td>
            <td>${esc(conditions.join(' · ') || '–')}</td>
            <td>${esc(row.Counterion || '–')}</td>
            <td>${esc(row.method_type || '–')}</td>
            ${onPaper ? '' : `<td>${row.DOI ? doi(canonicalPaperDoi(row.DOI)) : '–'}</td>`}
          </tr>`;
        }).join('')}</tbody>
      </table>
    </div>
  </section>`;
}

// Classify the analytical readout, not the detector alone (e.g. HPLC-UV).
function stabilityReadout(row) {
  const status = stabilityStatus(row.stability_status);
  const label = stabilityLabel(STABILITY_STATUS_LABELS, status);
  if (['macroscopic observation', 'unspecified'].includes(row.method)) {
    return { group: 'Solution appearance', tone: status === 'precipitation' ? status : 'signal',
      label: status === 'precipitation' ? label : 'No visible change reported' };
  }
  if (row.method === 'SEC-ICP-MS' && row.challenge_agent === 'albumin' && row.transformation_type === 'matrix_interaction_unspecified') {
    return { group: 'Protein association', tone: 'signal', label: 'Protein-bound metal detected' };
  }
  const optical = ['CD', 'UV-Vis', 'Fluorescence', 'FTIR', 'Ellman (DTNB) UV-Vis'].includes(row.method);
  if (!optical && row.method !== 'Conductivity') {
    return { group: 'Chemical stability', tone: status, label, chemical: true };
  }
  const group = optical ? 'Optical signal' : 'Conductivity';
  const retained = row.method === 'Fluorescence' ? 'Emission retained'
    : row.method === 'UV-Vis' ? 'Absorption profile retained'
    : row.method === 'CD' ? 'CD profile retained'
    : row.method === 'FTIR' ? 'IR bands retained'
    : optical ? 'Probe signal retained' : 'Conductivity retained';
  if (status === 'precipitation') return { group, tone: status, label };
  return { group, tone: 'signal', label: status === 'stable' ? retained
    : status === 'intended_activation' ? 'Signal change on activation'
    : status === 'unstable' ? (optical ? 'Signal changed' : 'Conductivity changed') : 'See result' };
}

function stabilityDuration(hours) {
  if (!hours) return '';
  const minutes = Number(hours) * 60;
  if (minutes > 0 && minutes < 60 && Math.abs(minutes - Math.round(minutes)) < 0.001)
    return Math.round(minutes) + ' min';
  return hours + ' h';
}

// Format only isotope labels, leaving dimensionality (2D HSQC) and source data intact.
function nmrLabel(text) {
  return text.replace(/\b(?:1H|13C|15N|19F|31P|195Pt)\b/g,
    isotope => isotope.replace(/\d/g, digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[digit]));
}

function stabilitySummary(rows) {
  const compounds = new Set(rows.map(r => r.paperCompound?.id));
  const groups = new Map();
  for (const row of rows) {
    const { group, tone, label } = stabilityReadout(row);
    if (!groups.has(group)) groups.set(group, new Map());
    const items = groups.get(group);
    const context = [
      compounds.size > 1 && studyName(row),
      row.medium || 'Medium unspecified',
      row.light_condition === 'dark' && 'dark',
      row.challenge_agent && row.challenge_agent !== 'absent' && row.challenge_agent.replaceAll('_', ' '),
      stabilityDuration(row.time_h),
    ].filter(Boolean).join(' · ');
    const key = JSON.stringify([row.paperCompound?.id, row.doi, context, label, row.temperature_C, row.pH, row.light_params]);
    if (!items.has(key)) items.set(key, { context, tone, label, methods: new Set() });
    items.get(key).methods.add(row.method);
  }
  const blocks = ['Chemical stability', 'Optical signal', 'Conductivity', 'Solution appearance', 'Protein association'].filter(g => groups.has(g)).map(group => {
    const items = [...groups.get(group).values()];
    // Large series: count observations by outcome without pooling durations across compounds.
    const compact = items.length > 3;
    const entries = compact ? [...new Set(items.map(x => x.label))].map(label => {
      const matches = rows.filter(r => {
        const view = stabilityReadout(r);
        return view.group === group && view.label === label;
      });
      return { label, tone: stabilityReadout(matches[0]).tone, methods: new Set(matches.map(r => r.method)),
        context: matches.length + (matches.length === 1 ? ' observation' : ' observations') };
    }) : items;
    return `<div class="stab-group"><strong>${group}</strong>${entries.map(item =>
      `<div class="stab-finding"><span class="stability-outcome stability-${item.tone}">${esc(item.label)}</span>
        <span>${esc(solventLabel(item.context))}</span><span>${esc([...item.methods].map(nmrLabel).join(', '))}</span></div>`).join('')}</div>`;
  });
  const notes = [];
  if (groups.has('Optical signal')) notes.push('Optical measurements alone cannot confirm that the complex remains intact.');
  if (groups.has('Solution appearance')) notes.push('Solution appearance alone cannot confirm molecular integrity.');
  if (groups.has('Conductivity')) notes.push('Conductivity measures ionic changes in solution.');
  if (compounds.size === 1 && rows.some(r => r.stage === 'photo_challenge' && r.intended_transformation === 'YES'
      && r.transformation_type === 'ligand_exchange_or_release' && r.product_identity_confirmed === 'YES'
      && r.method_specificity === 'structural_direct')) {
    notes.unshift('Structural evidence supports light-induced ligand exchange or release.');
  }
  return `<div class="stab-summary" aria-label="Stability summary">${blocks.join('')}</div>
    ${notes.length ? `<p class="stab-note">${notes.join(' ')}</p>` : ''}`;
}

function stabilitySection(rows) {
  const onPaper = Boolean(rows[0].paperCompound);
  return `<section class="sec" id="stability">
    ${studyHeading(sectionIcon('stability') + 'Stability')}
    <p class="sub">${rows.length} experimental observation${rows.length === 1 ? '' : 's'} in the pilot dataset. Outcomes apply to the reported conditions and methods.</p>
    ${stabilitySummary(rows)}
    <div class="dtab record-table stability-table">
      <table>
        <thead><tr>${onPaper ? '<th scope="col">Compound</th>' : ''}<th scope="col">Reported outcome</th><th scope="col">Stage and medium</th><th scope="col">Conditions</th><th scope="col">Method</th><th scope="col">Result</th><th scope="col">Source</th></tr></thead>
        <tbody>${rows.map(row => {
          const conditions = [
            solventLabel(row.cosolvent),
            row.pH && `pH ${row.pH}`,
            row.temperature_C && `${row.temperature_C} °C`,
            row.complex_conc_raw || (row.complex_conc_uM && `${row.complex_conc_uM} µM`),
            stabilityDuration(row.time_h),
            row.challenge_agent && row.challenge_agent !== 'absent' && row.challenge_agent !== 'light' && row.challenge_agent.replaceAll('_', ' '),
            row.challenge_conc,
            row.light_condition && row.light_condition !== 'absent' && row.light_condition,
            row.light_params,
          ].filter(Boolean);
          const result = row.endpoint !== 'qualitative_stability' && row.value
            ? [row.value_relation, row.value, row.std && `± ${row.std}`, row.unit].filter(Boolean).join(' ')
            : '';
          const details = [
            ['Timepoints (h)', row.timepoints_h],
            ['Counterion', row.counterion],
            ['Products observed', row.products_observed],
            ['Product identity confirmed', row.product_identity_confirmed],
            ['Limitations', row.limitations],
            ['Reported method', row.method_description && nmrLabel(solventLabel(row.method_description))],
            ['Source location', row.source_locator],
          ].filter(([, value]) => value);
          const view = stabilityReadout(row);
          return `<tr>
            ${onPaper ? `<td>${studyNameCell(row)}</td>` : ''}
            <td><span class="stability-outcome stability-${view.tone}">${esc(view.label)}</span>
              <small>${view.chemical ? esc(stabilityLabel({}, row.outcome_class)) : view.group}</small>
              ${view.chemical && row.transformation_type && row.transformation_type !== 'none_detected' ? `<small>${esc(stabilityLabel({}, row.transformation_type))}</small>` : ''}</td>
            <td>${esc(solventLabel(row.medium) || '–')}<small>${esc(stabilityLabel(STABILITY_STAGE_LABELS, row.stage))}</small></td>
            <td>${esc(conditions.join(' · ') || '–')}</td>
            <td>${esc(nmrLabel(row.method || '–'))}<small>${esc(stabilityLabel(STABILITY_EVIDENCE_LABELS, row.method_specificity))}</small></td>
            <td>${result ? `<strong>${esc(stabilityLabel({}, row.endpoint))}: ${esc(result)}</strong><br>` : ''}${esc(row.value_raw || (result ? '' : '–'))}</td>
            <td>${row.doi ? doi(canonicalPaperDoi(row.doi)) : '–'}
              ${details.length ? `<details class="stability-details"><summary>${row.limitations ? 'Details & limitations' : 'Details'}</summary><dl>${details.map(([label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`).join('')}</dl></details>` : ''}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>
    </div>
  </section>`;
}

const MECHANISTIC_ASSIGNMENTS = {
  interaction_supported: 'Evidence of interaction',
  biochemical_inhibition_supported: 'Evidence of biochemical inhibition',
  expression_or_phosphorylation_response_only: 'Expression or phosphorylation response',
  cellular_activity_modulation_only: 'Cellular activity modulation',
  structural_response_only: 'Structural response',
  indirect_process_evidence_only: 'Indirect evidence of a process',
  functional_dependency_only: 'Functional dependency',
  sensitivity_factor_only: 'Sensitivity factor',
  pathway_response_only: 'Pathway response',
  no_inhibition_observed_under_tested_conditions: 'No inhibition under tested conditions',
};

const MECHANISTIC_ORDER = [
  'interaction_supported',
  'biochemical_inhibition_supported',
  'no_inhibition_observed_under_tested_conditions',
  'functional_dependency_only',
  'sensitivity_factor_only',
];

const MECHANISTIC_ASSAYS = {
  immunoblot: 'Immunoblotting',
  tissue_staining: 'Tissue staining',
  flow_cytometry: 'Flow cytometry',
  immunofluorescence: 'Immunofluorescence microscopy',
  qpcr: 'Quantitative PCR (qPCR)',
  immunoassay: 'Immunoassay',
  chemical_analysis: 'Chemical analysis',
  cellular_enzyme_activity: 'Enzyme activity assay in a cellular system',
  binding_biophysical: 'Biophysical binding assay',
  purified_enzyme_activity: 'Activity assay with purified enzyme',
  rna_seq_or_proteomics: 'RNA sequencing or proteomics',
  pharmacological_rescue: 'Pharmacological rescue experiment',
  genetic_perturbation: 'Genetic perturbation experiment',
  target_engagement_cellular: 'Cellular target engagement assay',
  reporter_assay: 'Reporter assay',
  co_ip: 'Co-immunoprecipitation (co-IP)',
  docking: 'Molecular docking',
  protease_probe_imaging: 'Imaging with a protease probe',
  epigenetic_readout: 'Epigenetic readout',
  chromatin_immunoprecipitation: 'Chromatin immunoprecipitation (ChIP)',
};

function mechanisticCellLines(rows) {
  return [...new Set(rows.flatMap(row => row.Cell_lines ?? []))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

const mechanisticTagText = value => String(value ?? '').replaceAll('_', ' ').replace(/;\s*/g, ' · ');
const mechanisticAssignment = type => MECHANISTIC_ASSIGNMENTS[type] ?? mechanisticTagText(type);

const MECHANISTIC_DEFINITIONS = {
  interaction_supported: 'Binding or association of the compound with the biomolecule was measured.',
  biochemical_inhibition_supported: 'The isolated biomolecule lost activity in a cell-free assay with the compound.',
  no_inhibition_observed_under_tested_conditions: 'Inhibition was tested and not detected under the stated conditions.',
  cellular_activity_modulation_only: 'Activity of the biomolecule changed in treated cells or their lysates. Binding is not shown by this readout.',
  expression_or_phosphorylation_response_only: 'Amount, location or phosphorylation of the biomolecule changed, or stayed unchanged, after treatment.',
  structural_response_only: 'The structure or physical state of the biomolecule changed, for example DNA strand breaks or protein spectra.',
  indirect_process_evidence_only: 'The readout marks a cellular process, such as autophagy or membrane damage, rather than the biomolecule itself.',
  functional_dependency_only: 'Blocking the biomolecule or its pathway changed the effect of the compound.',
  sensitivity_factor_only: 'The level of the biomolecule changed how sensitive cells were to the compound.',
  pathway_response_only: 'A product or partner of the biomolecule changed, not the biomolecule itself.',
};

const MECHANISTIC_DIRECTIONS = {
  increase: ['↑', 'Increase'],
  decrease: ['↓', 'Decrease'],
  inhibition: ['↓', 'Inhibition'],
  binding: ['⇄', 'Binding'],
  stabilization: ['▲', 'Stabilization'],
  no_effect: ['=', 'No change'],
  modifies_sensitivity: ['±', 'Sensitivity'],
  change_unspecified: ['~', 'Changed'],
};

const MECHANISTIC_ENDPOINTS = {
  IC50: 'IC<sub>50</sub>', EC50: 'EC<sub>50</sub>', Kd: 'K<sub>d</sub>', Kb: 'K<sub>b</sub>', "logK'": 'log K′',
  concentration_for_complete_inhibition: 'Complete inhibition at',
};
const MECHANISTIC_PERCENT = { percent_remaining: 'remaining', percent_inhibition: 'inhibition', percent_of_control: 'of control' };

const mechanisticUnits = text => esc(text).replace(/\bu(M|g|L|mol)\b/g, 'µ$1');

function mechanisticNumber(value) {
  const match = String(value).match(/^(-?[\d.]+)e([+-]?\d+)$/i);
  return match ? `${esc(match[1])} × 10<sup>${Number(match[2]).toString().replace('-', '−')}</sup>` : esc(value);
}

function mechanisticValue(row) {
  if (!row.Value || row.Observed_effect?.includes(row.Value)) return '';
  const number = mechanisticNumber(row.Value) + (row.Error ? ` ± ${mechanisticNumber(row.Error)}` : '');
  if (row.Endpoint === 'percent_positive_cells') return `${number}% ${row.Population ? `of ${esc(row.Population)} ` : ''}positive`;
  if (MECHANISTIC_PERCENT[row.Endpoint]) return `${number}% ${MECHANISTIC_PERCENT[row.Endpoint]}`;
  const unit = row.Unit ? ` ${mechanisticUnits(row.Unit).replace(/\^-(\d+)/, '<sup>−$1</sup>')}` : '';
  const endpoint = MECHANISTIC_ENDPOINTS[row.Endpoint] ?? esc(mechanisticTagText(row.Endpoint));
  return `${endpoint}${endpoint.endsWith(' at') ? '' : ' ='} ${number}${unit}`;
}

function mechanisticDirections(rows) {
  const kinds = [...new Set(rows.flatMap(row => String(row.Effect_direction ?? '').split(';').map(part => part.trim()).filter(Boolean)))];
  return kinds.map(kind => {
    const [symbol, text] = MECHANISTIC_DIRECTIONS[kind] ?? ['', mechanisticTagText(kind)];
    return `<span class="mechanistic-direction direction-${esc(kind)}"><span aria-hidden="true">${symbol}</span> ${esc(text)}</span>`;
  }).join('');
}

function mechanisticConditions(row) {
  return [row.Concentration && `Dose ${row.Concentration}`, row.Exposure_time && `Time ${row.Exposure_time}`]
    .filter(Boolean).map(mechanisticUnits).join(' · ');
}

function mechanisticAssay(row) {
  return (row.Assay_description || row.Assay_type || '').replace(/\.$/, '').split(';')
    .map(part => part.trim()).filter(Boolean)
    .map(part => MECHANISTIC_ASSAYS[part.toLowerCase()] ?? mechanisticTagText(part)).join('; ');
}

/* Observations that differ only in their result (e.g. one binding constant per temperature) share one card. */
function mechanisticCards(rows) {
  const cards = new Map();
  for (const row of rows) {
    const key = [row.OBMD_ID, row.DOI, row.Molecular_entity, row.Target_assignment, mechanisticAssay(row),
      row.Cell_line, row.Assay_context, row.Formulation, row.Measured_form, row.Species].join('\u0000');
    if (!cards.has(key)) cards.set(key, []);
    cards.get(key).push(row);
  }
  return [...cards.values()];
}

const MECHANISTIC_MATERIALS = {
  intact_cells: 'intact cells', cell_lysate: 'cell lysate', nuclear_extract: 'nuclear extract',
  cell_lysate_or_cell_assay: 'cells or cell lysate', tumor_tissue: 'tumor tissue', purified_system: 'purified system',
  serum_or_plasma: 'serum or plasma', nontumor_tissue: 'non-tumor tissue',
  culture_medium: 'culture medium', whole_organism: 'whole organism', microsomal_fraction: 'microsomal fraction',
};

function mechanisticCard(rows, showCompound, id) {
  const [row] = rows;
  const cellLine = row.Cell_line_display || row.Cell_line;
  /* As in the other study tables: no source on a paper page, the DOI on a compound page unless a paper heading already names it. */
  const source = row.paperCompound || !showCompound ? '' : doi(canonicalPaperDoi(row.DOI));
  const capital = text => text ? text[0].toUpperCase() + text.slice(1) : '';
  const material = capital(String(row.Assay_context ?? '').split(';').map(part => MECHANISTIC_MATERIALS[part.trim()]).filter(Boolean).join(' and '));
  const form = row.Measured_form?.startsWith('binding site: ')
    ? `Binding site: ${row.Measured_form.slice(14)}` : row.Measured_form ? `Measured: ${row.Measured_form}` : '';
  const formulation = row.Formulation && row.Formulation !== 'free complex' ? row.Formulation : '';
  const sameConditions = new Set(rows.map(mechanisticConditions)).size === 1;
  const results = rows.map(r => {
    const value = mechanisticValue(r);
    const conditions = !sameConditions ? mechanisticConditions(r) : '';
    return `<p>${esc(r.Observed_effect)}${value ? ` <span class="mechanistic-value">${value}</span>` : ''}${conditions ? `<span class="mechanistic-conditions">${conditions}</span>` : ''}</p>`;
  }).join('');
  const shared = sameConditions ? mechanisticConditions(row) : '';
  const assignment = row.Target_assignment;
  return `<li class="mechanistic-observation" id="${id}">
    <div class="mechanistic-subject">
      <strong>${esc(row.Molecular_entity)}</strong>
      ${row.Gene_symbol && row.Gene_symbol.toLowerCase() !== row.Molecular_entity.toLowerCase() ? `<small>${esc(row.Gene_symbol)}</small>` : ''}
      <span class="mechanistic-directions">${mechanisticDirections(rows)}</span>
      ${showCompound && row.paperCompound ? `<span>${studyNameCell(row)}</span>` : ''}
    </div>
    <div class="mechanistic-result">
      ${results}
      ${shared ? `<div class="mechanistic-conditions">${shared}</div>` : ''}
      <div class="mechanistic-assay"><strong>Method</strong> ${esc(mechanisticAssay(row) || 'Unavailable in this record')}</div>
      <div class="mechanistic-meta">
        <span title="${esc(MECHANISTIC_DEFINITIONS[assignment] ?? '')}">${esc(mechanisticAssignment(assignment))}</span>
        ${material ? `<span>${esc(material)}</span>` : ''}
        ${row.Species ? `<span>${esc(row.Species)}</span>` : ''}
        ${cellLine ? `<span>${esc(cellLine)}</span>` : ''}
        ${form ? `<span>${esc(form)}</span>` : ''}
        ${formulation ? `<span>${esc(capital(formulation))}</span>` : ''}
        ${source}
      </div>
    </div>
  </li>`;
}

function mechanisticEvidenceSection() {
  return `<section class="sec" id="mechanistic">
    ${studyHeading(sectionIcon('mechanistic') + MECHANISTIC_TITLE)}
    <div class="record-controls mechanistic-controls">
      <label>Biomolecule or gene <input type="search" id="mechanistic-search" placeholder="e.g. GPX4" spellcheck="false"></label>
      <label id="mechanistic-cell-control" hidden>Cell line <select id="mechanistic-cell-line">
        <option value="">All cell lines</option>
      </select></label>
      <span id="mechanistic-count" role="status"></span>
    </div>
    <div class="mechanistic-types">
      <div class="chips" id="mechanistic-type" role="group" aria-label="Evidence type"></div>
      <details class="mechanistic-legend"><summary>What the evidence types mean</summary>
        <p>Types describe what was measured. They are not ranked by strength.</p>
        <dl id="mechanistic-legend"></dl>
      </details>
    </div>
    <div id="mechanistic-matrix"></div>
    <p class="sub" id="mechanistic-empty" hidden>No observations match these filters.</p>
    <div class="dtab mechanistic-list" id="mechanistic-observations" tabindex="0" role="region" aria-label="Mechanistic observations"></div>
  </section>`;
}

const MECHANISTIC_MATRIX_ORDER = ['increase', 'decrease', 'inhibition', 'binding', 'stabilization', 'modifies_sensitivity', 'change_unspecified', 'no_effect'];
const MECHANISTIC_MATRIX_OPEN = 30;

/* Target × compound overview: each cell summarises the reported directions and opens the first matching card. */
/* Matrix columns: compounds on a paper page, papers on a compound page. */
const MECHANISTIC_BY_COMPOUND = {
  key: row => row.OBMD_ID,
  label: row => studyName(row),
  href: row => `#/c/${row.OBMD_ID}`,
  title: row => studyName(row),
  note: row => row.paperCompound?.approved ? 'approved drug' : '',
  noun: 'compound',
};

const MECHANISTIC_BY_PAPER = {
  key: row => row.DOI,
  label: row => canonicalPaperDoi(row.DOI),
  href: row => `#/paper/${encodeURIComponent(row.DOI)}`,
  title: row => PM[row.DOI]?.t ?? row.DOI,
  note: row => row.Abbreviation_in_the_article ? `as ${row.Abbreviation_in_the_article}` : '',
  noun: 'paper',
};

function mechanisticMatrix(groups, open, dimension, groupId) {
  if (!groups.length) return { markup: '' };
  /* A compound tested as several formulations (free complex, nanoparticle) gets one column per formulation. */
  const columnKeys = new Map();
  const columns = [];
  const columnOf = row => {
    const key = `${dimension.key(row)}\u0000${row.Formulation ?? ''}`;
    if (!columnKeys.has(key)) { columnKeys.set(key, columns.length); columns.push(row); }
    return columnKeys.get(key);
  };
  const formulations = new Map();
  for (const group of groups) for (const card of group) {
    const [row] = card.rows;
    if (!formulations.has(dimension.key(row))) formulations.set(dimension.key(row), new Set());
    formulations.get(dimension.key(row)).add(row.Formulation ?? '');
  }
  /* Name the formulation whenever it is not the plain complex, or when one column key has several. */
  const formulationOf = row => {
    const form = row.Formulation ?? '';
    if (formulations.get(dimension.key(row)).size > 1) return form || 'formulation not stated';
    return form && form !== 'free complex' ? form : '';
  };
  const entities = new Map();
  groups.forEach(group => {
    for (const card of group) {
      const [row] = card.rows;
      const column = columnOf(row);
      const key = row.Molecular_entity.toLowerCase();
      if (!entities.has(key)) entities.set(key, { row, rank: card.rank, cells: new Map() });
      const entity = entities.get(key);
      entity.rank = Math.min(entity.rank, card.rank);
      if (!entity.cells.has(column)) entity.cells.set(column, []);
      entity.cells.get(column).push(card);
    }
  });
  const ordered = [...entities.values()].sort((a, b) => b.cells.size - a.cells.size || a.rank - b.rank
    || a.row.Molecular_entity.localeCompare(b.row.Molecular_entity, 'en', { numeric: true }));
  const cell = (entity, column) => {
    const cards = entity.cells.get(column);
    if (!cards) return `<td class="mechanistic-matrix-empty" title="Not recorded for this ${dimension.noun}"></td>`;
    const rows = cards.flatMap(card => card.rows);
    const kinds = [...new Set(rows.flatMap(row => String(row.Effect_direction ?? '').split(';').map(part => part.trim()).filter(Boolean)))]
      .sort((a, b) => MECHANISTIC_MATRIX_ORDER.indexOf(a) - MECHANISTIC_MATRIX_ORDER.indexOf(b));
    const symbols = [...new Set(kinds.map(kind => MECHANISTIC_DIRECTIONS[kind]?.[0] ?? '~'))].join('');
    const words = kinds.map(kind => MECHANISTIC_DIRECTIONS[kind]?.[1] ?? mechanisticTagText(kind)).join(', ');
    const header = columns[column];
    const name = formulationOf(header) ? `${dimension.label(header)} (${formulationOf(header)})` : dimension.label(header);
    const title = `${name} · ${entity.row.Molecular_entity}: ${words || 'direction not recorded'} · ${rows.length} observation${rows.length === 1 ? '' : 's'}`;
    const negative = kinds.length > 0 && kinds.every(kind => kind === 'no_effect');
    return `<td><a href="#" class="mechanistic-matrix-cell${negative ? ' is-negative' : ''}" data-mech-card="${cards[0].id}" title="${esc(title)}" aria-label="${esc(title)}">${esc(symbols || '•')}</a></td>`;
  };
  const isOpen = open ?? ordered.length <= MECHANISTIC_MATRIX_OPEN;
  return { open: isOpen, markup: `<details class="mechanistic-matrix"${isOpen ? ' open' : ''}>
    <summary>Overview: ${formatCount.format(ordered.length)} biomolecule${ordered.length === 1 ? '' : 's'} × ${formulations.size} ${dimension.noun}${formulations.size === 1 ? '' : 's'}${columns.length > formulations.size ? ' (' + columns.length + ' columns by formulation)' : ''}</summary>
    <div class="mechanistic-matrix-scroll"><table>
      <thead><tr><th scope="col">Biomolecule</th>${columns.map(row => `<th scope="col"${dimension.noun === 'paper' ? ' class="is-doi"' : ''}><a href="${esc(dimension.href(row))}" data-mech-group="${groupId(dimension.key(row))}" title="${esc(dimension.title(row))}">${esc(dimension.label(row))}</a>${[dimension.note(row), formulationOf(row)].some(Boolean) ? `<small>${esc([dimension.note(row), formulationOf(row)].filter(Boolean).join(' · '))}</small>` : ''}</th>`).join('')}</tr></thead>
      <tbody>${ordered.map(entity => `<tr><th scope="row">${biomolecules.matrixLink(entity.row)}${entity.row.Gene_symbol && entity.row.Gene_symbol.toLowerCase() !== entity.row.Molecular_entity.toLowerCase() ? ` <small>${esc(entity.row.Gene_symbol)}</small>` : ''}</th>${columns.map((_, column) => cell(entity, column)).join('')}</tr>`).join('')}</tbody>
    </table></div>
    <p class="mechanistic-matrix-key">↑ increase · ↓ decrease or inhibition · ⇄ binding · ▲ stabilization · ± sensitivity · ~ change of unstated direction · = no change under the tested conditions. An empty cell means no observation is recorded for that pair. Click a cell to open its record.</p>
  </details>` };
}

function bindMechanisticFilters(rows, filters = { query: '', type: '', cellLine: '' }) {
  const search = $('#mechanistic-search');
  const types = $('#mechanistic-type');
  const cellLine = $('#mechanistic-cell-line');
  const lines = filters.lines ?? mechanisticCellLines(rows);
  for (const name of lines) cellLine.add(new Option(name, name));
  $('#mechanistic-cell-control').hidden = !lines.length;
  const count = $('#mechanistic-count');
  const empty = $('#mechanistic-empty');
  const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const list = $('#mechanistic-observations');
  const onPaper = rows.some(row => row.paperCompound);
  const dimension = onPaper ? MECHANISTIC_BY_COMPOUND : MECHANISTIC_BY_PAPER;
  const groupIds = new Map();
  const groupId = key => {
    if (!groupIds.has(key)) groupIds.set(key, `mech-group-${groupIds.size}`);
    return groupIds.get(key);
  };
  /* Paper pages always group by compound; a compound page groups by paper only when there are several. */
  const grouped = onPaper || new Set(rows.map(row => row.DOI)).size > 1;
  const order = new Map(MECHANISTIC_ORDER.map((type, i) => [type, i]));
  const rank = row => order.get(row.Target_assignment) ?? order.size;
  const cards = mechanisticCards(rows).map(cardRows => ({
    rows: cardRows,
    rank: Math.min(...cardRows.map(rank)),
    terms: [normalize(cardRows[0].Molecular_entity), normalize(cardRows[0].Gene_symbol)],
  })).sort((a, b) => a.rank - b.rank
    || a.rows[0].Molecular_entity.localeCompare(b.rows[0].Molecular_entity, 'en', { numeric: true }));
  cards.forEach((card, i) => { card.id = `mech-card-${i}`; });
  const matrix = $('#mechanistic-matrix');
  let matrixOpen;
  const present = Object.keys(MECHANISTIC_ASSIGNMENTS).filter(type => rows.some(row => row.Target_assignment === type));
  if (filters.type && !present.includes(filters.type)) filters.type = '';
  const typeCount = type => rows.filter(row => row.Target_assignment === type).length;
  types.innerHTML = [['', `All · ${formatCount.format(rows.length)}`],
    ...present.map(type => [type, `${mechanisticAssignment(type)} · ${formatCount.format(typeCount(type))}`])]
    .map(([type, text]) => `<button type="button" class="chip" data-type="${type}" title="${esc(MECHANISTIC_DEFINITIONS[type] ?? '')}">${esc(text)}</button>`).join('');
  $('#mechanistic-legend').innerHTML = present
    .map(type => `<dt>${esc(mechanisticAssignment(type))}</dt><dd>${esc(MECHANISTIC_DEFINITIONS[type] ?? '')}</dd>`).join('');
  search.value = filters.query;
  cellLine.value = filters.cellLine;
  const update = () => {
    filters.query = search.value;
    filters.cellLine = cellLine.value;
    for (const chip of types.children) chip.classList.toggle('on', chip.dataset.type === filters.type);
    const query = normalize(filters.query);
    const matches = cards.filter(({ rows: cardRows, terms }) =>
      (!filters.type || cardRows[0].Target_assignment === filters.type)
      && (!filters.cellLine || cardRows[0].Cell_lines?.includes(filters.cellLine))
      && (!query || terms.some(term => term.includes(query))));
    const groups = new Map();
    for (const card of matches) {
      const key = dimension.key(card.rows[0]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(card);
    }
    const records = group => group.reduce((sum, card) => sum + card.rows.length, 0);
    const ordered = [...groups.values()].sort((a, b) =>
      Number(!!a[0].rows[0].paperCompound?.approved) - Number(!!b[0].rows[0].paperCompound?.approved)
      || records(b) - records(a) || a[0].rank - b[0].rank);
    list.innerHTML = ordered.map(group => {
      const [first] = group[0].rows;
      const compound = first.paperCompound;
      const records = group.reduce((sum, card) => sum + card.rows.length, 0);
      const count = `<span class="muted">${formatCount.format(records)} observation${records === 1 ? '' : 's'}</span>`;
      const heading = !grouped ? '' : compound ? `<h3 class="mechanistic-group-heading">
          ${studyNameCell(first)}
          ${compound.approved ? '<span class="mechanistic-badge">Approved drug</span>' : ''}
          ${count}
        </h3>` : `<h3 class="mechanistic-group-heading">
          <a href="${esc(dimension.href(first))}" title="${esc(dimension.title(first))}">${esc(dimension.label(first))}</a>
          ${PM[first.DOI]?.j ? `<span class="muted">${esc(PM[first.DOI].j)}</span>` : ''}
          ${count}
        </h3>`;
      return `<section class="mechanistic-group" id="${groupId(dimension.key(first))}">${heading}<ul class="mechanistic-observations">${group.map(card => mechanisticCard(card.rows, !grouped, card.id)).join('')}</ul></section>`;
    }).join('');
    {
      const html = mechanisticMatrix(ordered, matrixOpen, dimension, groupId);
      matrix.innerHTML = html.markup;
      matrixOpen ??= html.open;
      const details = matrix.firstElementChild;
      if (details) details.ontoggle = () => { matrixOpen = details.open; };
    }
    list.hidden = !matches.length;
    list.scrollTop = 0;
    const shownRecords = matches.reduce((sum, card) => sum + card.rows.length, 0);
    count.textContent = `${formatCount.format(shownRecords)} of ${formatCount.format(rows.length)} observations`;
    empty.hidden = matches.length > 0;
  };
  search.oninput = update;
  cellLine.onchange = update;
  types.onclick = event => {
    const chip = event.target.closest('[data-type]');
    if (!chip) return;
    filters.type = chip.dataset.type;
    update();
  };
  $('#mechanistic').onclick = event => {
    const cell = event.target.closest('[data-mech-card]');
    if (cell) {
      event.preventDefault();
      const card = document.getElementById(cell.dataset.mechCard);
      if (!card) return;
      /* Two smooth scrolls at once cancel each other in Chromium: move the list instantly, then the page. */
      list.scrollTop = card.offsetTop - (card.closest('.mechanistic-group')?.querySelector('.mechanistic-group-heading')?.offsetHeight ?? 0) - 4;
      list.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      card.classList.remove('mechanistic-flash');
      void card.offsetWidth;
      card.classList.add('mechanistic-flash');
      return;
    }
    const link = event.target.closest('[data-mech-group]');
    if (!link) return;
    const reveal = () => document.getElementById(link.dataset.mechGroup);
    if (!reveal() && (filters.type || filters.query || filters.cellLine)) {
      filters.type = ''; filters.cellLine = ''; search.value = ''; cellLine.value = '';
      update();
    }
    const target = reveal();
    if (!target || !target.querySelector('.mechanistic-group-heading')) return;
    event.preventDefault();
    list.scrollTop = target.offsetTop;
    list.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  update();
}

function studySectionMarkup({ dark, light, inVivo, logp, solubility, stability, mechanistic }) {
  return `${dark.length ? cytotoxicitySection('ic', 'Cytotoxicity', dark.some(r => r.role === 'study_control') ? 'including study controls' : 'in the dark', 'var(--accent2)', dark.some(r => r.comparison && ic50Term(r.comparison.value, r.comparison.numeric).value > 0)) : ''}
  ${light.length ? cytotoxicitySection('photo', PHOTO_LABEL, 'under irradiation', '#ffd166') : ''}
  ${inVivo ? ivSection() : ''}
  ${logp.length ? `<section class="sec" id="lp">${studyHeading(sectionIcon('lp') + 'Lipophilicity')}<p class="sub">${logp.length} experimental measurement${logp.length === 1 ? '' : 's'} from ${datasetPaperLink('MetalLipoDB')}. Hover over a point for conditions and source.</p><div id="lpPlot"></div><div class="dtab record-table lp-table" id="lpTab"></div></section>` : ''}
  ${solubility.length ? solubilitySection(solubility) : ''}
  ${stability.length ? stabilitySection(stability) : ''}
  ${mechanistic.length ? mechanisticEvidenceSection() : ''}`;
}

function fillStudySections({ c, dark, light, inVivo, logp, solubility, stability, mechanistic }, scope, meltingPoints, mechanisticFilters) {
  if (dark.length) showCytotoxicity(dark, false, c.id, scope);
  if (light.length) showCytotoxicity(light, true, c.id, scope);
  if (inVivo) fillIV(c, scope);
  if (logp.length) showLipophilicity(logp, scope, c.id);
  if (solubility.length) setRecordCSV($('#solubility .dtab'), `${scope}-solubility`, solubility, c.id);
  if (stability.length) setRecordCSV($('#stability .dtab'), `${scope}-stability`, stability, c.id);
  if (meltingPoints.length) setRecordCSV($('#mp .dtab'), `${scope}-melting-points`, meltingPoints, c.id);
  if (mechanistic.length) bindMechanisticFilters(mechanistic, mechanisticFilters);
}

function ionFormula(formula) {
  if (!formula) return '–';
  const charge = formula.match(/([+-])(\d*)$/);
  const composition = charge ? formula.slice(0, charge.index) : formula;
  const atoms = esc(composition).replace(/\d+/g, '<sub>$&</sub>');
  if (!charge) return atoms;
  const [, sign, magnitude] = charge;
  return `${atoms}<sup>${magnitude === '1' ? '' : magnitude}${sign === '-' ? '−' : '+'}</sup>`;
}

function distinctMeltingPoints(rows) {
  const key = row => JSON.stringify([canonicalPaperDoi(row.source), row.temperature_c, row.event, row.method, row.temperature_type, row.Counterion ?? '']);
  const hasProvenance = row => Boolean(row.source_page?.trim() || row.notes?.trim());
  const documented = new Map();
  for (const row of rows) {
    if (!row.source || !hasProvenance(row)) continue;
    const id = key(row);
    documented.set(id, (documented.get(id) ?? 0) + 1);
  }
  // Keep the cited measurement when a legacy import adds the same observation without provenance.
  return rows.filter(row => !row.source || hasProvenance(row) || documented.get(key(row)) !== 1);
}

function meltingPointSection(rows, onPaper = false) {
  return `<section class="sec" id="mp">
    ${studyHeading(sectionIcon('mp') + 'Melting Point')}
    <div class="dtab record-table mp-table">
      <table>
        <thead><tr>${onPaper ? '<th scope="col">Compound</th>' : ''}<th scope="col">Temperature, °C</th><th scope="col">Reported event</th><th scope="col">Method</th><th scope="col">Counterion</th><th scope="col">Source</th></tr></thead>
        <tbody>${rows.map(row => `<tr>
          ${onPaper ? `<td>${studyNameCell(row)}</td>` : ''}
          <td><strong>${esc(row.temperature_c)}</strong><small>${esc(row.temperature_form)}</small></td>
          <td>${esc(row.event)}</td>
          <td>${esc(row.method)}<small>${esc(row.temperature_type)}</small></td>
          <td>${esc(row.Counterion || '–')}</td>
          <td>${onPaper ? '' : row.source?.startsWith('10.') ? doi(row.source.trim().toLowerCase()) :
            row.url ? `<a href="${esc(row.url)}" target="_blank" rel="noopener">${esc(row.source || 'Supplier datasheet')}</a>` : '–'}
            ${row.source_page || row.notes ? `<details class="stability-details"><summary>Details</summary>
              ${row.source_page ? `<small>${esc(row.source_page)}</small>` : ''}${esc(row.notes || '')}</details>` : onPaper ? '–' : ''}</td>
        </tr>`).join('')}</tbody>
      </table>
    </div>
  </section>`;
}

function clinicalDetails({ fda, drugbank, trials, max_phase, regional_approvals = {} }) {
  return `<dt>Clinical status</dt><dd class="clinical-status">
    ${fda ? `<div><a class="ms clinical-fda" href="${esc(fda.url)}" target="_blank" rel="noopener">${dataIcon('fda')}${CLINICAL_LABELS.fda} · ${esc(fda.year)}</a>
      <span class="clinical-context">${esc(fda.indication)}</span></div>` : ''}
    ${Object.entries(regional_approvals).map(([region, approval]) => `<div>
      <a class="ms clinical-${region}" href="${esc(approval.url)}" target="_blank" rel="noopener">${dataIcon(region)}${CLINICAL_LABELS[region]}${approval.year ? ` · ${esc(approval.year)}` : ''}</a>
      <span class="clinical-context">${esc([approval.brand, approval.number].filter(Boolean).join(' · '))}</span>
      ${approval.note ? `<p class="clinical-approval-note">${esc(approval.note)} ${approval.note_url ? `<a href="${esc(approval.note_url)}" target="_blank" rel="noopener">Source</a>` : ''}</p>` : ''}
    </div>`).join('')}
    ${trials?.length ? `<details><summary class="ms clinical-trials">${dataIcon('trials')}${clinicalPhaseLabel(max_phase)}</summary>
      <ul>${trials.map(t => `<li><a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.id || 'Publication')}</a>${t.start_year
        ? ` · ${t.id ? '' : 'Started '}<time datetime="${esc(t.start_year)}" title="Study start year">${esc(t.start_year)}</time>`
        : t.publication_year ? ` · Published <time datetime="${esc(t.publication_year)}">${esc(t.publication_year)}</time>` : ''}
        ${t.start_year_url ? `<a class="clinical-context" href="${esc(t.start_year_url)}" target="_blank" rel="noopener">Start year source</a>` : ''}
        <span>${esc([t.phase ? `Phase ${t.phase}` : '', t.completion_year ? `Completed in ${t.completion_year}` : t.status, t.role].filter(Boolean).join(' · '))}</span>
        ${t.protocol_phase ? `<span>Overall protocol: Phase ${esc(t.protocol_phase)}${t.phase_url ? ` · <a href="${esc(t.phase_url)}" target="_blank" rel="noopener">Cohort design</a>` : ''}</span>` : ''}
        ${t.enrollment_update ? `<span>${esc(t.enrollment_update)}${t.enrollment_url ? ` <a href="${esc(t.enrollment_url)}" target="_blank" rel="noopener">Sponsor update</a>` : ''}</span>` : ''}
        ${t.randomized_participants ? `<span>${esc(t.randomized_participants.toLocaleString('en'))} participants randomized${t.analyzed_participants ? ` · ${esc(t.analyzed_participants.toLocaleString('en'))} analyzed` : ''}</span>` : ''}
        ${t.outcome ? `<p>${esc(t.outcome)} ${t.results_url ? `<a href="${esc(t.results_url)}" target="_blank" rel="noopener">Published results</a>` : ''}</p>` : ''}
      </li>`).join('')}</ul></details>` : ''}
    ${drugbank ? `<a class="clinical-context" href="https://go.drugbank.com/drugs/${encodeURIComponent(drugbank)}" target="_blank" rel="noopener">DrugBank · ${esc(drugbank)}</a>` : ''}
  </dd>`;
}

async function compoundPage(id) {
  const s = BY[id];
  if (!s) { app.innerHTML = `<p class="empty">${esc(id)} not found</p>`; return; }
  app.innerHTML = `<p class="empty">Loading ${id}…</p>`;
  const loading = app.firstElementChild;
  const [c, { rows: mechanistic }] = await Promise.all([loadCompound(id), loadMechanisticEvidence('compounds', id)]);
  if (!loading.isConnected) return;
  scrollTo(0, 0);
  const n = k => c[k]?.length || 0;
  const paperCount = c.dois.length;
  const data = studyData(c, mechanistic);
  const meltingPoints = distinctMeltingPoints(c.melting_points ?? []);
  const sections = [...data.sections];
  if (meltingPoints.length) sections.push(['mp', 'Melting Point']);
  sections.push(['lit', 'Literature']);
  const { dark, light } = data;
  const catalogReturn = history.state?.catalogReturn;
  const reportedNames = c.names.filter(name => name.toLowerCase() !== c.name?.toLowerCase());
  const heading = c.name ? esc(c.name) : (c.f ? ionFormula(c.f) : '');
  const saltForms = c.salts.slice(0, 6).flatMap(salt =>
    (c.salt_coefficients?.[salt] ?? [1]).map(coefficient =>
      `<span class="saltchip">${esc(formatCounterion(salt, coefficient))}</span>`));
  app.innerHTML = `<div class="page compound-page">
  <p class="crumbs"><a href="#/">Home</a> / <a href="#/compounds">Compounds</a> / <a href="#/compounds?metal=${esc(metalsOf(c.m)[0])}">${esc(c.m)}</a> / ${id}</p>
  <p><a class="btn ghost" id="back-to-results" href="${esc(catalogReturn ?? '#/compounds')}"><span aria-hidden="true">←</span> Back to results</a></p>
  <div class="chead">
    ${structureImage(id, c.name ?? id, false)}
    <div>
      <div class="idrow">${heading ? `<span class="oidbig">${id}</span>` : `<h1 class="oidbig">${id}</h1>`}<button class="copy" data-copy="${id}">copy ID</button>${c.kt !== 'structure' ? '<span class="badge other">matched by ligands</span>' : ''}</div>
      ${heading ? `<h1>${heading}</h1>` : ''}
      <dl class="props">
        ${c.clinical ? clinicalDetails(c.clinical) : ''}
        <dt>Metal</dt><dd>${esc(c.m)}</dd>
        <dt>Formula (ion)</dt><dd>${ionFormula(c.f)}</dd>
        ${reportedNames.length ? `<dt>Reported labels</dt><dd>${reportedNames.map(esc).join(', ')}</dd>` : ''}
        <dt>Molecular weight</dt><dd>${Number.isFinite(c.molecular_weight) ? `${c.molecular_weight.toFixed(2)} g/mol` : '–'}</dd>
        ${c.iso ? `<dt>Isomer</dt><dd>${esc(c.iso)}</dd>` : ''}
        ${c.structure_note ? `<dt>Structure</dt><dd>${esc(c.structure_note)}</dd>` : ''}
        <dt>${c.related_salts?.length ? 'Counterion' : 'Salt forms'}</dt><dd>${saltForms.join('') || '<span class="muted">neutral or not stated</span>'}</dd>
        ${c.related_salts?.length ? `<dt>Related salt</dt><dd>${c.related_salts.map(salt => `<a class="saltchip" href="#/c/${encodeURIComponent(salt.id)}">${esc(salt.name)}</a>`).join('')}</dd>` : ''}
        <dt>SMILES</dt><dd>${c.smi ? `<code class="smi">${esc(c.smi)}</code><button class="copy" data-copy="${esc(c.smi)}" style="margin-top:6px">copy SMILES</button>` : '<span class="muted">no structure in the source</span>'}</dd>
        ${c.ccdc?.length ? `<dt>CCDC</dt><dd>${c.ccdc.map(ccdcLink).join('')}</dd>` : ''}
        <dt>Data</dt><dd><div class="pills">${COMPOUND_DATA_ORDER.map(kind => {
          if (kind === 'photo') {
            return light.length ? `<button type="button" class="pill on" data-to="#photo">${dataIcon(kind)}${PHOTO_SHORT_LABEL} · ${light.length}</button>` : '';
          }
          if (kind === 'ic50') {
            const count = cytoCounts(c).IC50 || 0;
            if (count) {
              const target = dark.some(row => cytoType(row) === 'IC50') ? '#ic'
                : light.some(row => cytoType(row) === 'IC50') ? '#photo' : '';
              const label = `${dataIcon(kind)}IC₅₀ · ${count}`;
              return target ? `<button type="button" class="pill on" data-type="IC50" data-to="${target}">${label}</button>`
                : `<span class="pill">${label}</span>`;
            }
            const target = dark.length ? '#ic' : light.length ? '#photo' : '';
            return target ? `<button type="button" class="pill on" data-to="${target}">${dataIcon(kind)}Cytotoxicity</button>`
              : `<span class="pill">${dataIcon(kind)}IC<sub>50</sub></span>`;
          }
          const count = n(kind);
          const text = kind === 'efficacy' ? 'in vivo' : KIND[kind];
          const target = DATA_SECTIONS[kind];
          return count ? `<button type="button" class="pill on" data-to="${target}">${dataIcon(kind)}${text} · ${count}</button>` : `<span class="pill">${dataIcon(kind)}${text}</span>`;
        }).join('')}
        ${mechanistic.length ? `<button type="button" class="pill on" data-to="#mechanistic">${sectionIcon('mechanistic')}${MECHANISTIC_TITLE} · ${mechanistic.length}</button>` : ''}
        ${meltingPoints.length ? `<button type="button" class="pill on" data-to="#mp">${dataIcon('mp')}Melting Point</button>` : ''}
        <button type="button" class="pill on" data-to="#lit" title="See literature">${paperCount} paper${paperCount === 1 ? '' : 's'}</button></div></dd>
      </dl>
      <p style="margin:16px 0 0"><a class="btn ghost" href="c/${id}.json" download="${id}.json">Download JSON</a></p>
    </div>
  </div>
  ${studyNavigation(sections)}
  ${studySectionMarkup(data)}
  ${meltingPoints.length ? meltingPointSection(meltingPoints) : ''}
  <section class="sec" id="lit">
    ${studyHeading('Literature')}<p class="sub">${paperCount} ${paperCount === 1 ? 'paper reports' : 'papers report'} data for this compound.</p>
    ${paperCount > 1 ? `<div class="record-controls"><label>Sort by <select id="literatureSort">
      <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
    </select></label></div>` : ''}
    <div class="lit" tabindex="0" role="region" aria-label="Papers"></div>
  </section>
  </div>`;
  addTrxrLink(id, $('#app .pills'));
  if (catalogReturn) $('#back-to-results').onclick = event => {
    if (!followsLink(event)) return;
    event.preventDefault();
    history.back();
  };
  bindSectionNavigation(app);
  app.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => { navigator.clipboard?.writeText(b.dataset.copy); b.textContent = 'copied'; });
  fillStudySections(data, id, meltingPoints);
  showLiterature(data, meltingPoints);
  stopSectionTracking = trackStudySections($('.compound-page'));
}

function showLiterature({ c, dark, light, mechanistic }, meltingPoints) {
  const sort = $('#literatureSort');
  const list = $('#lit .lit');
  const paperKinds = new Map(c.dois.map(doi => [doi, new Set()]));
  const addKinds = (kind, rows) => {
    for (const row of rows) {
      const source = canonicalPaperDoi(String(row.DOI ?? row.doi ?? row.source ?? ''));
      paperKinds.get(source)?.add(kind);
    }
  };
  for (const kind of Object.keys(KIND)) {
    if (kind !== 'ic50') addKinds(kind, c[kind] ?? []);
  }
  addKinds('ic50', dark);
  addKinds('photo', light);
  addKinds('mp', meltingPoints);
  addKinds('mechanistic', mechanistic);
  const papers = c.dois.map(d => {
    const count = IDX.papers[d]?.length ?? 0;
    const html = `<a class="row" href="#/paper/${encodeURIComponent(d)}">
      <span class="pref">${pRef(d, 3)}</span>
      <span class="catalog-paper-summary lit-data">${paperDataBadges(d, [...paperKinds.get(d)])}
        <span class="catalog-paper-count">${formatCount.format(count)} complex${count === 1 ? '' : 'es'}</span>
      </span>
    </a>`;
    return { doi: d, dateOrder: paperDateOrder(PM[d]), html };
  });
  if (papers.length) {
    csvButton($('#lit > .study-heading')).onclick = () => downloadCSV(`${c.id}-literature.csv`,
      PAPER_CSV_FIELDS, papers.map(paper => paperCSVRow(paper.doi)));
  }
  const render = () => {
    const direction = sort?.value === 'oldest' ? 1 : -1;
    papers.sort((a, b) => Number(!a.dateOrder) - Number(!b.dateOrder) ||
      direction * (a.dateOrder - b.dateOrder) || a.doi.localeCompare(b.doi));
    list.innerHTML = papers.map(paper => paper.html).join('');
  };
  if (sort) sort.onchange = render;
  render();
}

async function downloadCSV(filename, headers, rows) {
  const safeFilename = filename.replace(/[^\w.-]+/g, '-');
  if (localOrcid) {
    try {
      const response = await fetch('/api/orcid/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: safeFilename }),
      });
      if (response.status === 401) {
        const notice = 'Sign in with ORCID to export CSV. We record your ORCID iD, the export filename, and its time. After signing in, select Download CSV again.';
        if (window.confirm(notice)) startOrcidLogin();
        return;
      }
      if (!response.ok && response.status !== 404) throw new Error('Export unavailable');
    } catch {
      window.alert('CSV export is temporarily unavailable. Please try again.');
      return;
    }
  }
  const cell = value => {
    let text = typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '');
    // Keep imported text from being evaluated as a spreadsheet formula.
    if (/^\s*[=+@-]/.test(text) && !Number.isFinite(Number(text))) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const csv = [headers, ...rows].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFilename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const PAPER_CSV_FIELDS = ['DOI', 'Title', 'Authors', 'Journal', 'Year'];
function paperCSVRow(doi) {
  const meta = PM[doi];
  const title = document.createElement('template');
  title.innerHTML = tHtml(meta?.t ?? '');
  return [doi, title.content.textContent, meta ? pAu(meta) : '', meta?.j, meta?.y];
}

function csvButton(controls) {
  let button = $('.csv-download', controls);
  if (!button) {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn csv-download';
    button.textContent = 'Download CSV';
    controls.append(button);
  }
  return button;
}

function setRecordCSV(table, filename, records, compoundId) {
  const section = table.closest('.block, .sec');
  const button = csvButton($(':scope > .study-heading', section));
  button.disabled = !records.length;
  button.onclick = () => {
    const rows = records.map(({ paperCompound, ...fields }) => ({
      OBMD_ID: paperCompound?.id ?? compoundId,
      ...(paperCompound?.materialType ? { Material_type: paperCompound.materialType } : {}),
      ...fields,
    }));
    const headers = [...new Set(rows.flatMap(Object.keys))];
    downloadCSV(filename + '.csv', headers, rows.map(row => headers.map(key => row[key])));
  };
}

function cytotoxicityTable(container, cols) {
  let rows = [], sk = null, dir = 1, selected = null;
  const orderedRows = () => {
    const sortKey = cols.find(([key]) => key === sk)?.[3] ?? sk;
    return sk == null ? rows : rows.slice().sort((a, b) => { const x = a[sortKey], y = b[sortKey]; return (x == null) - (y == null) || (x < y ? -dir : x > y ? dir : 0); });
  };
  const pageSize = 500;
  const pager = document.createElement('div');
  pager.className = 'record-controls';
  container.after(pager);
  let page = 0;
  const draw = (next = 0) => {
    page = next;
    const start = page * pageSize;
    pager.hidden = rows.length <= pageSize;
    pager.innerHTML = pager.hidden ? '' : `
      <button class="btn" type="button" data-prev ${page ? '' : 'disabled'}>Previous</button>
      <span role="status">Rows ${start + 1}–${Math.min(start + pageSize, rows.length)} of ${rows.length}</span>
      <button class="btn" type="button" data-next ${start + pageSize >= rows.length ? 'disabled' : ''}>Next</button>`;
    if (!pager.hidden) {
      $('[data-prev]', pager).onclick = () => draw(page - 1);
      $('[data-next]', pager).onclick = () => draw(page + 1);
    }
    container.scrollTop = 0;
    container.innerHTML = `<table><tr>${cols.map(([k, l]) => `<th data-k="${k}">${l}${sk === k ? (dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr>` +
      orderedRows().slice(start, start + pageSize).map(x => `<tr data-measurement="${x.rowId}" tabindex="-1"${x.rowId === selected ? ' class="ic-selected"' : ''}>` + cols.map(([k, , num, , render]) => `<td class="${num ? 'num' : ''}">${render ? render(x) : /doi/i.test(k) && x[k] ? doi(x[k]) : esc(num ? fmt(x[k], 3) : x[k] ?? '')}</td>`).join('') + '</tr>').join('') + '</table>';
    container.querySelectorAll('th').forEach(th => th.onclick = () => { dir = sk === th.dataset.k ? -dir : 1; sk = th.dataset.k; draw(); });
  };
  return {
    orderedRows,
    replace(next) {
      rows = next;
      selected = null;
      draw();
    },
    reveal(rowId) {
      const index = orderedRows().findIndex(r => r.rowId === rowId);
      if (index < 0) return;
      const target = Math.floor(index / pageSize);
      if (target !== page) draw(target);
      const row = $(`tr[data-measurement="${rowId}"]`, container);
      if (!row) return;
      selected = rowId;
      $('.ic-selected', container)?.classList.remove('ic-selected');
      row.classList.add('ic-selected');
      row.scrollIntoView({ block: 'center', inline: 'nearest' });
      row.focus({ preventScroll: true });
    },
  };
}

/* strip chart, log or linear x */
const ic50BoundDirection = relation => ({ '<': -1, '≤': -1, '>': 1, '≥': 1 })[relation] ?? 0;

function strip(svg, groups, { log = true, unit = '', W = 1000, left = 170, domain, onSelect } = {}) {
  svg.innerHTML = '';
  const all = groups.flatMap(g => g.pts.map(p => p.v)).filter(v => v > 0 || !log);
  svg.style.display = all.length ? '' : 'none';
  if (!all.length) return;
  let [lo, hi] = domain ?? [Math.min(...all), Math.max(...all)];
  if (log) { lo = Math.pow(10, Math.floor(Math.log10(lo))); hi = Math.pow(10, Math.ceil(Math.log10(hi))); if (lo === hi) hi *= 10; }
  else { const pad = (hi - lo || 1) * .1; lo -= pad; hi += pad; }
  const T = v => log ? Math.log10(v) : v, X = v => left + (T(v) - T(lo)) / (T(hi) - T(lo)) * (W - left - 20);
  const rowH = 22;
  const H = groups.reduce((total, group) => total + (group.lanes?.length ?? 1), 0) * rowH + 40;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const ticks = log ? Array.from({ length: Math.round(Math.log10(hi / lo)) + 1 }, (_, i) => lo * Math.pow(10, i)) : Array.from({ length: 6 }, (_, i) => lo + i * (hi - lo) / 5);
  ticks.forEach(t => { el('line', { x1: X(t), x2: X(t), y1: 6, y2: H - 26, stroke: 'var(--line)' }, svg); el('text', { x: X(t), y: H - 8, 'text-anchor': 'middle' }, svg).textContent = (log ? (t >= 1 ? t : t.toPrecision(1)) : fmt(t, 1)) + (unit && t === ticks[ticks.length - 1] ? ' ' + unit : ''); });
  const drawPoint = (p, cy, delay) => {
    if (log && !(p.v > 0)) return;
    const cx = X(p.v);
    const direction = ic50BoundDirection(p.relation);
    let c;
    if (direction) {
      const end = cx + direction * 12, head = end - direction * 4;
      const path = `M${cx},${cy} H${end} M${head},${cy - 4} L${end},${cy} L${head},${cy + 4}`;
      c = el('g', { 'data-limit': p.relation }, svg);
      el('path', { d: path, fill: 'none', stroke: 'transparent', 'stroke-width': 10 }, c);
      el('path', { d: path, fill: 'none', stroke: p.col, 'stroke-width': p.ref ? 1.4 : 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, c);
    } else {
      c = el('circle', { cx, cy, r: p.ref ? 3.5 : 5, fill: p.col, 'fill-opacity': p.ref ? .6 : .85, stroke: p.ref ? 'none' : 'var(--card)', 'stroke-width': 1 }, svg);
    }
    c.setAttribute('role', 'button');
    c.setAttribute('tabindex', '0');
    c.setAttribute('aria-label', p.label);
    c.setAttribute('data-measurement', p.rowId);
    if (p.condition) c.setAttribute('data-ic-condition', p.condition);
    if (delay != null) {
      c.animate([{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 500, delay, fill: 'backwards', easing: 'ease-out' });
      c.style.transformBox = 'fill-box'; c.style.transformOrigin = 'center';
    }
    c.onmousemove = e => showMeasurementTip(e, p.tip);
    c.onfocus = () => {
      const box = c.getBoundingClientRect();
      showMeasurementTip({ clientX: box.right, clientY: box.top }, p.tip);
    };
    c.onmouseleave = c.onblur = hideTip;
    c.onclick = () => { hideTip(); onSelect(p.rowId); };
    c.onkeydown = e => {
      if (e.key === 'Escape') hideTip();
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.onclick(); }
    };
  };
  let offset = 0;
  groups.forEach((g, i) => {
    const lanes = g.lanes?.length ?? 1;
    const start = 18 + offset * rowH;
    const center = start + (lanes - 1) * rowH / 2;
    offset += lanes;
    el('text', { x: left - 10, y: center + 4, 'text-anchor': 'end', class: 'lab' }, svg).textContent = g.label.length > 24 ? g.label.slice(0, 23) + '…' : g.label;
    el('line', { x1: left, x2: W - 20, y1: center, y2: center, stroke: 'var(--line)', 'stroke-dasharray': '2 4' }, svg);
    if (!g.lanes) {
      g.pts.forEach((p, j) => drawPoint(p, center + (Math.random() - .5) * 8, i * 25 + j * 8));
      return;
    }
    g.lanes.forEach(({ points, connect, bounded }, j) => {
      const [first, second] = points;
      const y = start + j * rowH;
      const separation = second && Math.abs(X(first.v) - X(second.v)) < 25 ? 5 : 0;
      if (second && connect) {
        const line = el('line', { x1: X(first.v), x2: X(second.v), y1: y - separation, y2: y + separation,
          class: bounded ? 'ic-pair-line ic-pair-bound' : 'ic-pair-line' }, svg);
        line.setAttribute('aria-hidden', 'true');
      }
      drawPoint(first, y - separation);
      if (second) drawPoint(second, y + separation);
    });
  });
}
function cytotoxicitySection(id, title, condition, color, reference = false) {
  return `<section class="sec" id="${id}">${studyHeading(sectionIcon(id) + title)}
    <p class="sub"><span data-cyto-type>IC₅₀</span> ${condition} by cell line, on a log scale. From ${datasetPaperLink('MetalCytoToxDB')}.</p>
    <div class="record-controls" id="${id}Controls"></div>
    <div class="lgd" id="${id}Legend"><span><i style="background:${color}"></i>${condition}</span>${reference ? '<span><i style="background:var(--muted)"></i>cisplatin, same paper</span>' : ''}</div>
    <div class="ic-chart"><svg class="strip" id="${id}Strip"></svg></div><div class="dtab" id="${id}Tab"></div>
  </section>`;
}

function ic50Term(raw, numeric) {
  const text = String(raw ?? numeric ?? '').trim();
  const prefix = text.match(/^(>=|<=|[<>≤≥~≈])/)?.[0] ?? '';
  const relation = ({ '>=': '≥', '<=': '≤', '~': '≈' })[prefix] ?? prefix;
  const value = Number.isFinite(numeric) ? numeric : Number(text.slice(prefix.length).trim());
  return { value, relation };
}

function phototoxicityIndex(row) {
  const dark = ic50Term(row[IC50_DARK], row.IC50_Dark_value);
  const light = ic50Term(row[IC50_LIGHT], row.IC50_Light_value);
  const value = dark.value / light.value;
  if (!(dark.value > 0 && light.value > 0) || !Number.isFinite(value)) return { pi: '–' };

  const inverse = { '<': '>', '≤': '≥', '>': '<', '≥': '≤' };
  const signs = [dark.relation, inverse[light.relation] ?? light.relation];
  const lowerBound = signs.some(s => s === '>' || s === '≥');
  const upperBound = signs.some(s => s === '<' || s === '≤');
  const approximate = signs.includes('≈');
  if ((lowerBound && upperBound) || (approximate && (lowerBound || upperBound))) return { pi: '–' };

  const relation = lowerBound ? (signs.includes('>') ? '>' : '≥') :
    upperBound ? (signs.includes('<') ? '<' : '≤') : approximate ? '≈' : '';
  return { pi: relation + Number(value.toPrecision(4)), piSort: value };
}

function showCytotoxicity(rows, photo, compoundId, scope) {
  const id = photo ? 'photo' : 'ic';
  const raw = photo ? IC50_LIGHT : IC50_DARK;
  const numeric = photo ? 'IC50_Light_value' : 'IC50_Dark_value';
  const darkColor = 'var(--accent2)', lightColor = '#ffd166';
  const color = photo ? lightColor : darkColor;
  const conditions = [
    ['Excitation_Wavelength(nm)', 'Wavelength, nm', 'nm'],
    ['Irradiation_Time(minutes)', 'Irradiation, min', 'min irradiation'],
    ['Irradiation_Power(W*m^-2)', 'Irradiance, W/m²', 'W/m²'],
  ];
  const hasControls = rows.some(r => r.role === 'study_control');
  const role = r => r.role === 'study_control' ? 'study_control' :
    r.paperCompound?.materialType === 'Organic control' ? 'organic_control' : 'test_compound';
  const entries = rows.map((r, rowId) => {
    const type = cytoType(r);
    const typeLabel = cytoLabel(type);
    const line = r.Cell_line ?? '?';
    const exposure = String(r['Time(h)'] ?? '');
    const context = r.paperCompound ? [studyName(r)] : [];
    if (exposure) context.push(`${exposure} h exposure`);
    if (photo) for (const [key, , unit] of conditions) {
      if (r[key] != null) context.push(`${r[key]} ${unit}`);
    }
    const value = r[raw] ?? r[numeric];
    const fields = { conditions: [line, ...context].join(' · '), method: r.Method, counterion: formatCounterion(r.Counterion, r.counterion_stoichiometry), doi: r.DOI, year: r.Year };
    const point = (term, col, details, ref = false) => {
      if (!(term.value > 0) || !Number.isFinite(term.value)) return null;
      return { v: term.value, relation: term.relation, col, ref, rowId, label: details.join(', '), tip: measurementTip(details) };
    };
    const sampleTerm = ic50Term(r[raw], r[numeric]);
    const sample = point(sampleTerm, color, measurementDetails({ ...fields, result: `${typeLabel} ${value} µM` }));
    const points = [sample];
    if (!photo && r.comparison) {
      const { value, numeric } = r.comparison;
      const details = measurementDetails({ ...fields, counterion: null, result: `Cisplatin ${typeLabel} ${value} µM` });
      points.push(point(ic50Term(value, numeric), 'var(--muted)', details, true));
    }
    const ratio = photo ? phototoxicityIndex(r) : null;
    let lane = null;
    if (photo && sample) {
      const darkValue = r[IC50_DARK] ?? r.IC50_Dark_value;
      const darkTerm = ic50Term(r[IC50_DARK], r.IC50_Dark_value);
      const details = [
        `Dark vs Light ${typeLabel}`,
        `Dark: ${darkValue == null ? '–' : darkValue + ' µM'}`, `Light: ${value} µM`, `PI: ${ratio.pi}`,
        ...measurementDetails(fields),
      ];
      const dark = point(darkTerm, darkColor, details);
      const light = point(sampleTerm, lightColor, details);
      const bounded = !!(ic50BoundDirection(darkTerm.relation) || ic50BoundDirection(sampleTerm.relation));
      lane = {
        points: [...(dark ? [{ ...dark, condition: 'dark' }] : []), { ...light, condition: 'light' }],
        connect: !!dark && ratio.pi !== '–',
        bounded,
      };
    }
    const measurement = { ...r, [raw]: value, rowId, ...ratio, measurementRole: role(r) };
    return { line, exposure, type, points: points.filter(Boolean), lane, measurement };
  });
  const measurements = cytotoxicityTable($(`#${id}Tab`), [
    ['Abbreviation_in_the_article', 'Name', false, null, studyNameCell],
    ...(hasControls ? [['measurementRole', 'Role', false, null, r => r.measurementRole.replace('_', ' ')]] : []),
    ['Cell_line', 'Cell line'], ['Time(h)', 'Exposure, h', 1],
    ['Type', 'Type', false, null, r => esc(cytoLabel(cytoType(r)))],
    [raw, 'Value, µM', false, numeric, row => {
      const comparison = row.comparison;
      return esc(row[raw]) + (comparison ? cisplatinComparison(comparison) : '');
    }], ...(photo ? [['pi', 'PI (Dark/Light)', false, 'piSort'], ...conditions.map(([key, title]) => [key, title])] : []),
    ['Counterion', 'Counterion', false, null, r => esc(formatCounterion(r.Counterion, r.counterion_stoichiometry))],
    ['Method', 'Method', false, null, r => r.Notes
      ? `<details class="ic-method-note"><summary>${esc(r.Method ?? 'Method details')}</summary><p>${esc(r.Notes)}</p></details>`
      : esc(r.Method)], ['DOI', 'DOI'], ['Year', 'Year', 1],
  ]);
  const getDomain = pointSets => {
    const values = pointSets.flat().map(p => p.v);
    return [Math.min(...values), Math.max(...values)];
  };
  const canCompare = entries.some(e => e.lane?.points.length === 2);
  const svg = $(`#${id}Strip`);
  const controls = $(`#${id}Controls`);
  const legend = $(`#${id}Legend`);
  const originalLegend = legend.innerHTML;
  const times = [...new Set(entries.map(e => e.exposure))].sort((a, b) => Number(!a) - Number(!b) || a.localeCompare(b, 'en', { numeric: true }));
  const types = [...new Set(entries.map(e => e.type))].sort((a, b) => Number(b === 'IC50') - Number(a === 'IC50') || a.localeCompare(b));
  const lines = compoundId ? [...new Set(entries.map(e => e.line))].sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true })) : [];
  if (times.length > 1 || canCompare || types.length > 1 || lines.length > 1) {
    controls.innerHTML = (types.length > 1 ? `<label>Type <select data-ic-type>
      ${types.map(type => `<option value="${esc(type)}">${esc(cytoLabel(type))}</option>`).join('')}
    </select></label>` : '') + (lines.length > 1 ? `<label>Cell line <select data-ic-line><option value="">All cell lines</option>
      ${lines.map((line, i) => `<option value="${i}">${line === '?' ? 'Not reported' : esc(line)}</option>`).join('')}
    </select></label>` : '') + (times.length > 1 ? `<label>Exposure time <select data-ic-exposure><option value="">All exposure times</option>
      ${times.map((time, i) => `<option value="${i}">${time ? esc(time) + ' h' : 'Not reported'}</option>`).join('')}
    </select></label>` : '') + (canCompare ? `<label>View <select data-ic-view>
      <option value="paired" selected>Dark vs Light</option><option value="light">Light only</option>
    </select></label>` : '') + '<span role="status" style="white-space:normal"></span>';
  }
  const download = csvButton($(`#${id} > .study-heading`));
  download.onclick = () => {
    const rows = measurements.orderedRows();
    const includeRoles = hasControls || rows.some(row => row.paperCompound?.materialType === 'Organic control');
    const includeStoichiometry = rows.some(row => row.counterion_stoichiometry);
    const includeComparison = !photo && rows.some(row => row.comparison);
    downloadCSV(`${scope}-${photo ? 'photocytotoxicity' : 'cytotoxicity'}.csv`, [
      'OBMD_ID', 'Measurement_ID', 'Name_in_article', 'Cell_line', 'Exposure_h', 'Type',
      'Reported_value', 'Numeric_value', 'Unit', 'Counterion', 'Method', 'Notes', 'DOI', 'Year',
      ...(includeRoles ? ['Measurement_role'] : []),
      ...(photo ? ['Dark_reported_value', 'Phototoxicity_index', ...conditions.map(([key]) => key)]
        : includeComparison ? ['Cisplatin_OBMD_ID', 'Cisplatin_reported_value'] : []),
      ...(includeStoichiometry ? ['Counterion_stoichiometry'] : []),
    ], rows.map(row => [
      row.paperCompound?.materialType === 'Organic control' ? '' : row.paperCompound?.id ?? compoundId, row.Measurement_ID, row.Abbreviation_in_the_article, row.Cell_line, row['Time(h)'], cytoType(row),
      row[raw], row[numeric], 'µM', row.Counterion, row.Method, row.Notes, row.DOI, row.Year,
      ...(includeRoles ? [role(row)] : []),
      ...(photo ? [row[IC50_DARK] ?? row.IC50_Dark_value, row.pi === '–' ? null : row.pi, ...conditions.map(([key]) => row[key])]
        : includeComparison ? [row.comparison?.compound_id, row.comparison?.value] : []),
      ...(includeStoichiometry ? [row.counterion_stoichiometry] : []),
    ]));
  };

  const render = () => {
    hideTip();
    const selection = $('select[data-ic-exposure]', controls)?.value;
    const line = $('select[data-ic-line]', controls)?.value;
    const paired = $('select[data-ic-view]', controls)?.value === 'paired';
    const type = $('select[data-ic-type]', controls)?.value || types[0];
    const typeEntries = entries.filter(e => e.type === type);
    const visible = typeEntries.filter(e => (!selection || e.exposure === times[Number(selection)]) &&
      (!line || e.line === lines[Number(line)]));
    $(`#${id} [data-cyto-type]`).textContent = cytoLabel(type);
    const by = new Map();
    for (const entry of visible) {
      if (!by.has(entry.line)) by.set(entry.line, []);
      by.get(entry.line).push(entry);
    }
    const groups = [...by].sort((a, b) => b[1].length - a[1].length).map(([line, group]) => {
      if (!paired) return { label: `${line} (${group.length})`, pts: group.flatMap(e => e.points) };
      const lanes = group.map(e => e.lane).filter(Boolean);
      return { label: `${line} (${lanes.length})`, lanes, pts: lanes.flatMap(lane => lane.points) };
    }).filter(group => !paired || group.lanes.length);
    const total = $('[role="status"]', controls);
    if (total) total.textContent = `${visible.length} of ${typeEntries.length} measurements` +
      (!photo && groups.length > 30 ? ' · Chart shows the 30 most frequent cell lines' : '') +
      (visible.length > 500 ? ' · CSV includes all filtered rows' : '');
    download.disabled = !visible.length;
    measurements.replace(visible.map(e => e.measurement));
    svg.parentElement.classList.toggle('is-paired', paired);
    if (photo) {
      const dashed = paired && groups.some(g => g.lanes.some(lane => lane.connect && lane.bounded));
      legend.innerHTML = paired ? `<span><i style="background:${darkColor}"></i>Dark</span><span><i style="background:${lightColor}"></i>Light</span>
        ${dashed ? '<span><i class="ic-bound-key"></i>Dashed line to a reported limit</span>' : ''}` : originalLegend;
    }
    const domain = getDomain(typeEntries.map(e => paired ? e.lane?.points ?? [] : e.points));
    strip(svg, photo ? groups : groups.slice(0, 30), { unit: 'µM', domain, onSelect: rowId => measurements.reveal(rowId) });
  };
  controls.onchange = render;
  render();
}

function cisplatinComparison(comparison) {
  return `<div class="ic-comparison"><span aria-hidden="true">↳</span> <a href="${controlHref(comparison)}">Cisplatin</a> · ${esc(comparison.value)} µM</div>`;
}
const lpNumber = value => fmt(value, 4).replace(/^-/, '−');
const LP_MIN = -4, LP_MAX = 4;
const lpOffScale = value => value < LP_MIN || value > LP_MAX;
const lpLimit = r => ['<', '>', '≤', '≥'].includes(r.value_relation);
const lpValue = r => {
  const relation = r.value_relation === '=' ? '' : r.value_relation ?? '';
  const uncertainty = r.std == null ? '' : ` ± ${lpNumber(r.std)}`;
  return r.value == null ? '–' : `${relation}${lpNumber(r.value)}${uncertainty}`;
};
const lpConditions = r => [r.pH != null && `pH ${r.pH}`, r.temperature_C != null && `${r.temperature_C} °C`].filter(Boolean).join(' · ');

function lpPointDetails(r) {
  return measurementDetails({
    result: lpValue(r),
    conditions: [r.paperCompound && studyName(r), r.aqueous_phase, lpConditions(r),
      lpOffScale(r.value) && 'Outside the plotted range'].filter(Boolean).join(' · '),
    method: [r.method, r.detection].filter(Boolean).join(' · '),
    counterion: formatCounterion(r.counterion, r.counterion_stoichiometry), doi: r.doi, year: r.year,
  });
}

function lpPlot(rows) {
  const points = rows.filter(({ r }) => Number.isFinite(r.value)).sort((a, b) => a.r.value - b.r.value);
  if (!points.length) return '';
  const interval = r => Number.isFinite(r.std) && !lpLimit(r) ? r.std : 0;
  const pos = value => 100 * (Math.max(LP_MIN, Math.min(LP_MAX, value)) - LP_MIN) / (LP_MAX - LP_MIN);
  const ticks = [LP_MIN, -2, 0, 2, LP_MAX];
  const axis = ticks.map(t => `<span class="lp-tick${t === 0 ? ' lp-zero' : ''}" style="--x:${pos(t)}%">${t > 0 ? '+' : ''}${lpNumber(t)}</span>`).join('');

  // Keep the reported x position. Offset nearby points vertically so each can be inspected.
  const lanes = [];
  const positioned = points.map(({ r, i }) => {
    const x = pos(r.value);
    let lane = lanes.findIndex(last => x - last >= 8);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = x;
    return { r, i, x, lane };
  });
  const marks = positioned.map(({ r, i, x, lane }) => {
    const y = (lane - (lanes.length - 1) / 2) * 18;
    const offScale = lpOffScale(r.value);
    const symbol = offScale ? (r.value < LP_MIN ? '‹' : '›') :
      lpLimit(r) ? (r.value_relation === '<' || r.value_relation === '≤' ? '←' : '→') : '';
    const error = interval(r);
    const start = r.value - error, end = r.value + error;
    const caps = `${start < LP_MIN ? ' lp-error-no-start' : ''}${end > LP_MAX ? ' lp-error-no-end' : ''}`;
    return `${pos(start) < pos(end) ? `<i class="lp-error${caps}" style="--x:${pos(start)}%;--end:${pos(end)}%;--y:${y}px" aria-hidden="true"></i>` : ''}
      <button type="button" class="lp-mark${symbol ? ' lp-limit' : ''}${offScale ? ' lp-offscale' : ''}" style="--x:${x}%;--y:${y}px" data-lp-point="${i}" aria-label="${esc(lpPointDetails(r).join(', '))}">${symbol ? `<span aria-hidden="true">${symbol}</span>` : ''}</button>`;
  }).join('');
  return `<div class="lp-plot" role="group" aria-label="Experimental lipophilicity on a scale from −4 to +4">
    <div class="lp-strip" style="--height:${Math.max(42, lanes.length * 18 + 12)}px">${marks}</div>
    <div class="lp-axis" aria-hidden="true">${axis}</div>
    ${points.some(({ r }) => lpOffScale(r.value)) ? '<p class="lp-scale-note">‹ and › mark values outside the plotted range.</p>' : ''}
  </div>`;
}

function revealRecordDetails(details, block) {
  const body = $('.record-details-body', details);
  body.scrollIntoView({ block, inline: 'nearest' });
  body.focus({ preventScroll: true });
}

function showLipophilicity(records, scope, compoundId) {
  const rows = records.map((r, i) => ({ r, i }));
  const plot = $('#lpPlot'), table = $('#lpTab');
  const expanded = new Set();
  const columns = [['value', 'Result'], ['aqueous_phase', 'Conditions'], ['abbreviation_in_the_article', 'Name'], ['counterion', 'Counterion'], ['year', 'Source']];
  let sort = '', direction = 1;
  plot.innerHTML = lpPlot(rows);

  const draw = () => {
    const ordered = sort ? rows.slice().sort((a, b) => {
      const x = a.r[sort], y = b.r[sort];
      return (x == null) - (y == null) || (x < y ? -direction : x > y ? direction : 0);
    }) : rows;
    setRecordCSV(table, `${scope}-lipophilicity`, ordered.map(({ r }) => r), compoundId);
    table.innerHTML = `<table aria-label="Lipophilicity measurements"><thead><tr>
      ${columns.map(([key, title]) => `<th scope="col"${sort === key ? ` aria-sort="${direction > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-lp-sort="${key}">${title}${sort === key ? (direction > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}
      <th scope="col">Method</th>
    </tr></thead><tbody>${ordered.map(({ r, i }) => {
      const open = expanded.has(i), conditions = lpConditions(r);
      const method = [r.method, r.detection].filter(Boolean).map(esc).join(' · ');
      return `<tr>
        <td class="lp-result">${esc(lpValue(r))}</td>
        <td>${esc(r.aqueous_phase || '–')}${conditions ? `<small>${esc(conditions)}</small>` : ''}</td>
        <td>${studyNameCell(r)}</td>
        <td><code>${esc(formatCounterion(r.counterion, r.counterion_stoichiometry) || '–')}</code></td>
        <td>${r.doi ? doi(r.doi) : '–'}${r.year ? `<small>${esc(r.year)}</small>` : ''}</td>
        <td><button type="button" class="copy record-details-toggle" data-lp-method="${i}" aria-controls="lp-method-${i}" aria-expanded="${open}">Method details</button></td>
      </tr><tr id="lp-method-${i}" class="lp-method record-details"${open ? '' : ' hidden'}><td colspan="6"><div class="record-details-body" tabindex="-1">
        ${method ? `<b>${method}</b>` : ''}
        <p>${esc(r.method_description || 'No method description is available in MetalLipoDB for this measurement.')}</p>
      </div></td></tr>`;
    }).join('')}</tbody></table>`;
  };

  const setMethod = (i, open) => {
    const button = $(`[data-lp-method="${i}"]`, table);
    const details = $(`#lp-method-${i}`, table);
    if (open) expanded.add(i);
    else expanded.delete(i);
    details.hidden = !open;
    button.setAttribute('aria-expanded', open);
    return details;
  };
  table.onclick = event => {
    const method = event.target.closest('[data-lp-method]');
    if (method) {
      const i = +method.dataset.lpMethod;
      const open = !expanded.has(i);
      const details = setMethod(i, open);
      if (open && table.scrollLeft) revealRecordDetails(details, 'nearest');
      return;
    }
    const heading = event.target.closest('[data-lp-sort]');
    if (!heading) return;
    const key = heading.dataset.lpSort;
    direction = sort === key ? -direction : 1;
    sort = key;
    draw();
    $(`[data-lp-sort="${key}"]`, table).focus();
  };
  plot.querySelectorAll('[data-lp-point]').forEach(point => {
    const i = +point.dataset.lpPoint;
    const html = measurementTip(lpPointDetails(records[i]));
    const show = () => {
      const box = point.getBoundingClientRect();
      showMeasurementTip({ clientX: box.right, clientY: box.top }, html);
    };
    point.onmouseenter = point.onfocus = show;
    point.onmouseleave = point.onblur = hideTip;
    point.onkeydown = event => { if (event.key === 'Escape') hideTip(); };
    point.onclick = () => {
      hideTip();
      revealRecordDetails(setMethod(i, true), 'center');
    };
  });
  draw();
}

/* ================= in vivo block (from the in vivo prototype) ================= */
const ivSection = () => `<section class="sec" id="iv"><h2>${sectionIcon('iv')}In vivo</h2><p class="sub">Efficacy, toxicity, organ effects, biodistribution, pharmacokinetics and survival in animal models.</p>
  <div class="block" id="bEff">${studyHeading(dataIcon('efficacy') + 'Tumour growth inhibition', 4)}
    <div class="record-controls" id="effControls"></div>
    <div class="dtab record-table study-table" id="effTable"></div>
  </div>
  <div class="block" id="bBio">${studyHeading(dataIcon('biodist') + 'Biodistribution', 4)}
    <div class="record-controls" id="bioControls"><label for="bioSel">Experiment <select id="bioSel"></select></label></div>
    <dl class="study-facts bio-context" id="bioContext"></dl>
    <div class="anatomy-layout">
      <div>
        <svg viewBox="0 65 600 245" class="xray" id="bioMouse" role="group" aria-label="Biodistribution by organ"></svg>
        <div class="legend" id="bioLegend"></div>
      </div>
      <div class="anatomy-records"><div class="dtab bio-table" id="bioTable"></div></div>
    </div>
  </div>
  <div class="block" id="bOrg">${studyHeading(dataIcon('organs') + 'Organ toxicity', 4)}
    <div class="anatomy-layout">
      <svg viewBox="0 65 600 245" class="xray" id="cOrgMouse"></svg>
      <div class="anatomy-records"><div class="ptab" id="orgTable"></div></div>
    </div>
  </div>
  <div class="block" id="bSafety">${studyHeading(dataIcon('biomarkers') + 'Safety biomarkers', 4)}<div class="dtab record-table study-table" id="biomarkerTable"></div></div>
  <div class="block" id="bTox">${studyHeading(dataIcon('toxicity') + 'Acute toxicity', 4)}<div class="dtab record-table study-table" id="toxTable"></div></div>
  <div class="block" id="bPK">${studyHeading(dataIcon('pk') + 'Pharmacokinetics', 4)}<div class="dtab record-table study-table" id="pkTable"></div></div>
  <div class="block" id="bSurv">${studyHeading(dataIcon('survival') + 'Survival', 4)}
    <div class="record-controls" id="survControls"></div>
    <div class="dtab record-table study-table" id="survTable"></div>
  </div>
</section>`;

const ORGANS = {
  brain: { path: 'M478,150 C480,132 516,128 530,146 C536,158 520,172 500,170 C486,168 476,162 478,150Z', lx: 505, ly: 124 },
  lung: { path: 'M362,160 C370,140 420,138 432,158 C440,178 428,196 404,194 C380,198 356,184 362,160Z', lx: 398, ly: 134 },
  heart: { path: 'M404,196 C396,184 380,190 384,202 C388,214 404,222 408,228 C412,222 428,212 430,202 C432,190 414,184 404,196Z', lx: 446, ly: 222 },
  liver: { path: 'M300,208 C306,186 370,184 384,204 C392,222 376,244 346,246 C316,248 296,230 300,208Z', lx: 340, ly: 264 },
  stomach: { path: 'M286,172 C296,160 322,164 324,182 C326,196 306,202 294,196 C282,190 280,180 286,172Z', lx: 300, ly: 154 },
  spleen: { path: 'M256,222 C262,212 296,212 300,222 C302,230 268,234 258,230Z', lx: 268, ly: 250 },
  kidney: { path: 'M236,166 C240,154 266,154 268,170 C270,182 258,188 252,180 C246,186 232,180 236,166Z', lx: 248, ly: 148 },
  intestine: { path: 'M180,238 C190,220 214,250 230,232 C246,214 262,250 250,262 C236,276 214,256 200,268 C186,280 170,254 180,238Z', lx: 214, ly: 286 },
  blood: { path: 'M150,200 C220,196 300,196 470,180', stroke: true, lx: 160, ly: 192 },
  tumor: { circle: [232, 122, 22], lx: 232, ly: 88 },
};
const ALIAS = { tumour: 'tumor', serum: 'blood', plasma: 'blood', 'blood cell pellet': 'blood', 'blood pellet': 'blood', 'small intestine': 'intestine', colon: 'intestine', urine: 'kidney', kidneys: 'kidney', lungs: 'lung' };
const SIL = 'M120,232 C108,150 200,104 300,108 C380,110 430,118 470,133 C522,148 560,170 573,190 C580,201 571,211 556,215 C520,226 480,242 440,263 C400,286 330,293 260,291 C190,289 128,272 120,232 Z';
function anatomy(svg, onPick) {
  svg.innerHTML = '';
  el('path', { d: SIL, class: 'silhouette' }, svg);
  el('ellipse', { cx: 452, cy: 122, rx: 30, ry: 36, class: 'silhouette' }, svg);
  el('path', { d: 'M128,238 C70,246 52,300 8,296', fill: 'none', stroke: 'var(--organ-line)', 'stroke-width': 3, 'stroke-dasharray': '4 5' }, svg);
  const nodes = {};
  for (const [name, o] of Object.entries(ORGANS)) {
    const n = o.circle ? el('circle', { cx: o.circle[0], cy: o.circle[1], r: o.circle[2], class: 'organ' }, svg) : el('path', { d: o.path, class: 'organ' }, svg);
    if (o.stroke) { n.style.fill = 'none'; n.setAttribute('stroke-width', 6); }
    n.dataset.organ = name; nodes[name] = n;
    if (onPick) n.addEventListener('click', () => onPick(name));
    el('text', { x: o.lx, y: o.ly, class: 'organ-label', 'text-anchor': 'middle' }, svg).textContent = name;
  }
  return nodes;
}
const ramp = t => { const st = [[44, 51, 96], [124, 108, 255], [34, 211, 197], [255, 245, 154]]; t = Math.max(0, Math.min(1, t)) * 3; const i = Math.min(2, Math.floor(t)), f = t - i; return `rgb(${st[i].map((c, k) => Math.round(c + (st[i + 1][k] - c) * f)).join(',')})`; };
const paint = (node, col, isStroke) => isStroke ? node.style.stroke = col : node.style.fill = col;
const organKey = o => { o = String(o).trim().toLowerCase(); return ALIAS[o] || o; };

function fillIV(c, scope) {
  showEff(c, scope); showBio(c, scope); showOrgans(c, scope); showBiomarkers(c, scope);
  showTox(c, scope); showPK(c, scope); showSurv(c, scope);
}

const hasTumourVolume = value => Number.isFinite(value) && value >= 0;

function tumourVolumeComparison(e) {
  const treated = e.result_tumor_volume_mm3, control = e.control_tumor_volume_mm3;
  const reference = e.reference_tumor_volume_mm3;
  if (e.Timepoint_days == null || !hasTumourVolume(treated) || !hasTumourVolume(control)) return '';
  const bars = [
    { label: 'Treated', kind: 'treated', volume: treated },
    { label: 'Control', kind: 'control', volume: control },
  ];
  if (hasTumourVolume(reference)) {
    bars.push({ label: 'Reference', kind: 'reference', volume: reference, drug: e.reference_drug });
  }
  const max = Math.max(...bars.map(bar => bar.volume));
  return `<div class="tgi-comparison"><b>Tumour volume at day ${esc(e.Timepoint_days)}</b>
    ${bars.map(({ label, kind, volume, drug }) => `<div class="tgi-bar tgi-bar-${kind}">
      <span>${label}${drug ? `<small>${esc(drug)}</small>` : ''}</span><div class="track" aria-hidden="true"><i style="width:${max ? volume / max * 100 : 0}%"></i></div>
      <strong>${esc(volume)} mm³</strong>
    </div>`).join('')}
  </div>`;
}

function showEff(c, scope) {
  $('#bEff').hidden = !c.efficacy.length;
  if (!c.efficacy.length) return;
  const controls = $('#effControls'), table = $('#effTable');
  const entries = c.efficacy.map(e => {
    const model = [e.Cell_line_inoculated, e.Model].filter(Boolean).join(' · ') || 'Not reported';
    const modality = e.Activation_modality;
    const activation = e.Activation_therapy || (modality === 'none' ? 'No activation' : modality || 'Not reported');
    return { e, model, activation };
  });
  const filters = [['model', 'Model', 'All models'], ['activation', 'Activation', 'All activation types']].map(([key, label, all]) => ({
    key, label, all, options: [...new Set(entries.map(entry => entry[key]))].sort((a, b) => a.localeCompare(b)),
  })).filter(filter => filter.options.length > 1);
  const showActivation = entries.some(({ activation }) => activation !== 'No activation' && activation !== 'Not reported');
  if (filters.length) {
    controls.innerHTML = filters.map(({ key, label, all, options }) => `<label>${label}
      <select data-filter="${key}"><option value="">${all}</option>
      ${options.map(option => `<option value="${esc(option)}">${esc(option)}</option>`).join('')}</select></label>`).join('') + '<span role="status"></span>';
  }
  const showVolumeChange = entries.some(({ e }) => e.TGI_volume_delta != null);
  const headers = [
    'Treatment', 'Model', 'Group size', 'Dose / route', ...(showActivation ? ['Activation'] : []),
    'Day', 'TGI by volume, %', ...(showVolumeChange ? ['TGI by volume change, %'] : []), 'TGI by weight, %', 'Source',
  ];
  const fields = [
    ['schedule', 'Dosing schedule'], ['dosing_days', 'Dosing days'], ['Dose_umol_kg', 'Dose (µmol/kg)'],
    ['Experiment', 'Experiment'], ['Sex', 'Sex'], ['vehicle', 'Control vehicle'],
    ['baseline_volume_mm3', 'Treated baseline volume (mm³)'], ['control_baseline_volume_mm3', 'Control baseline volume (mm³)'],
    ['result_tumor_weight_g', 'Treated tumour weight (g)'], ['control_tumor_weight_g', 'Control tumour weight (g)'],
    ['TGI_volume_delta', 'TGI by volume change (%)'],
    ['reference_drug', 'Reference drug'], ['reference_SMILES_Complex', 'Reference SMILES'],
    ['reference_dose_mg_kg', 'Reference dose (mg/kg)'],
    ['reference_TGI_volume', 'Reference TGI by volume (%)'],
    ['reference_TGI_volume_delta', 'Reference TGI by volume change (%)'],
    ['reference_TGI_weight', 'Reference TGI by weight (%)'],
    ['Data_source', 'Data source'], ['Notes', 'Study notes'],
    ['max_weight_loss_pct', 'Maximum weight loss (%)'], ['drug_related_deaths', 'Drug-related deaths'],
    ['Light_wavelength_nm', 'Wavelength (nm)'], ['Light_dose_J_cm2', 'Light dose (J/cm²)'], ['Light_power_mW', 'Light power (mW)'],
  ];
  const render = () => {
    const selects = [...controls.querySelectorAll('select')];
    const visible = entries.filter(entry => selects.every(s => !s.value || entry[s.dataset.filter] === s.value));
    setRecordCSV(table, `${scope}-tumour-growth-inhibition`, visible.map(({ e }) => e), c.id);
    const status = $('[role="status"]', controls);
    if (status) status.textContent = `${visible.length} of ${entries.length} experiments`;
    table.scrollTop = 0;
    if (!visible.length) {
      table.innerHTML = '<p class="study-empty">No experiments match these filters.</p>';
      return;
    }
    const records = visible.map(({ e, model, activation }) => {
      const treatment = [e.Formulation, e.Treatment_context === 'combination' && 'Combination'].filter(Boolean).join(' · ');
      const dose = e.Dose_mg_kg != null ? `${e.Dose_mg_kg} mg/kg` : e.Dose_umol_kg != null ? `${e.Dose_umol_kg} µmol/kg` : null;
      const comparison = tumourVolumeComparison(e);
      return {
        cells: [
          `<td>${studyNameCell(e)}${treatment ? `<small>${esc(treatment)}</small>` : ''}</td>`,
          `<td>${esc(model)}${e.Target === 'distant_tumor' ? '<small>Distant tumour</small>' : ''}</td>`,
          `<td class="study-result">${esc(e.Group_size ?? '–')}</td>`,
          `<td>${esc([dose, e.Route].filter(Boolean).join(' · ') || '–')}</td>`,
          ...(showActivation ? [`<td>${esc(activation)}</td>`] : []),
          ...[e.Timepoint_days, e.TGI_volume, ...(showVolumeChange ? [e.TGI_volume_delta] : []), e.TGI_weight]
            .map(value => `<td class="study-result">${esc(value ?? '–')}</td>`),
          `<td>${e.DOI ? doi(e.DOI) : '–'}</td>`,
        ],
        facts: [
          ['Animals', [e.Species, e.Strain].filter(Boolean).join(' ')],
          ['Tumour target', ({ primary_tumor: 'Primary tumour', distant_tumor: 'Distant tumour' })[e.Target] ?? e.Target],
          ...fields.map(([key, title]) => [title, e[key]]),
          ...(!comparison ? [['Treated tumour volume (mm³)', e.result_tumor_volume_mm3], ['Control tumour volume (mm³)', e.control_tumor_volume_mm3]] : []),
          ['Reference tumour volume (mm³)', comparison && hasTumourVolume(e.reference_tumor_volume_mm3) ? null : e.reference_tumor_volume_mm3],
        ],
        comparison,
      };
    });
    renderStudyTable(table, 'Tumour growth inhibition experiments', headers, records);
  };
  controls.onchange = render;
  render();
}

const bioUnit = b => String(b.Unit ?? '').replace(/\bug\b/g, 'µg');
const bioTime = b => [
  b.Time_after_last_dose_h != null && `${b.Time_after_last_dose_h} h after last dose`,
  b.Timepoint_days != null && `Study day ${b.Timepoint_days}`,
].filter(Boolean).join(' · ');

function bioScaleKey(b) {
  const context = b.context ?? {};
  if (!b.consistent_context || !b.DOI || !b.Unit || !b.Method || !b.Formulation || !b.Route || !context.Analyte || !context.schedule ||
      (b.Dose_mg_kg == null && context.Dose_umol_kg == null) || !bioTime(b)) return null;
  return JSON.stringify([b.DOI, b.paperCompound?.id, b.Abbreviation_in_the_article, b.Formulation, b.Route, b.Dose_mg_kg, b.Unit, b.Method,
    b.Cell_line_inoculated, b.Time_after_last_dose_h != null ? 'after-dose' : 'study-day', context]);
}

function showBio(c, scope) {
  const sets = c.biodist;
  $('#bBio').hidden = !sets.length;
  if (!sets.length) return;
  const select = $('#bioSel'), series = new Map();
  $('#bioControls').hidden = sets.length === 1;
  const scales = sets.map((b, i) => {
    const unit = bioUnit(b), key = bioScaleKey(b);
    const label = [studyName(b), b.paperCompound?.id, bioTime(b), b.Method, unit].filter(Boolean).join(' · ');
    select.add(new Option(label, i));
    const maximum = Math.max(0, ...Object.values(b.tissues));
    if (!key) return { maximum, count: 1 };
    if (!series.has(key)) series.set(key, { maximum, count: 0 });
    const scale = series.get(key);
    scale.maximum = Math.max(scale.maximum, maximum);
    scale.count++;
    return scale;
  });
  const render = () => drawBio(sets[select.value], scales[select.value], scope, c.id);
  select.onchange = render;
  render();
}

function drawBio(b, scale, scope, compoundId) {
  hideTip();
  const table = $('#bioTable'), unit = bioUnit(b), context = b.context ?? {};
  const dose = [
    b.Dose_mg_kg != null && `${b.Dose_mg_kg} mg/kg`,
    context.Dose_umol_kg != null && `${context.Dose_umol_kg} µmol/kg`,
    b.Route,
  ].filter(Boolean).join(' · ');
  const metadata = [
    ['Label in article', b.Abbreviation_in_the_article], ['Formulation', b.Formulation],
    ['Dose / route', dose], ['Sampling time', bioTime(b)], ['Analyte', context.Analyte],
    ['Method', b.Method], ['Unit', unit],
  ];
  $('#bioContext').innerHTML = metadata.filter(([, value]) => value != null && value !== '')
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('') +
    (b.DOI ? `<div><dt>Source</dt><dd>${doi(b.DOI)}</dd></div>` : '');

  const byOrgan = new Map();
  const samples = Object.entries(b.tissues).sort((a, z) => z[1] - a[1]).map(([tissue, value]) => {
    const key = organKey(tissue);
    const organ = tissue.trim().toLowerCase() !== 'urine' && Object.hasOwn(ORGANS, key) ? key : null;
    const sample = { tissue, value, organ };
    if (organ) {
      if (!byOrgan.has(organ)) byOrgan.set(organ, []);
      byOrgan.get(organ).push(sample);
    }
    return sample;
  });
  const { tissues, context: experimentContext, ...experiment } = b;
  setRecordCSV(table, `${scope}-biodistribution`, samples.map(({ tissue, value }) =>
    ({ ...experiment, ...experimentContext, Tissue: tissue, Value: value })), compoundId);
  table.innerHTML = `<table aria-label="Biodistribution measurements">
    <thead><tr><th scope="col">Tissue / sample</th><th scope="col">Value${unit ? ` <small>${esc(unit)}</small>` : ''}</th></tr></thead>
    <tbody>${samples.map(({ tissue, value, organ }) => `<tr${organ ? ` data-bio-organ="${organ}"` : ''}>
      <td>${organ ? `<button type="button" aria-pressed="false">${esc(tissue)}</button>` : esc(tissue)}</td>
      <td class="num">${esc(value)}</td>
    </tr>`).join('')}</tbody></table>`;

  const maximum = scale.maximum;
  $('#bioLegend').innerHTML = maximum > 0 ? `<span>0</span><i aria-hidden="true"></i><span>${esc([maximum, unit].filter(Boolean).join(' '))}</span>` :
    `<span>${esc([0, unit].filter(Boolean).join(' '))}</span>`;
  if (scale.count > 1) $('#bioLegend').insertAdjacentHTML('beforeend', '<span class="bio-scale-note">Shared scale across time points</span>');
  let selected = null;
  const nodes = anatomy($('#bioMouse'), organ => selectOrgan(organ, true));
  for (const [organ, node] of Object.entries(nodes)) {
    const matches = byOrgan.get(organ);
    if (!matches) {
      node.classList.add('bio-unmeasured');
      continue;
    }
    const color = matches.length === 1 ? ramp(maximum ? matches[0].value / maximum : 0) : 'var(--muted)';
    paint(node, color, ORGANS[organ].stroke);
    const values = matches.map(({ tissue, value }) => [tissue, value, unit].filter(v => v !== '').join(' '));
    const tipLines = [organ, ...values];
    node.setAttribute('role', 'button');
    node.setAttribute('tabindex', '0');
    node.setAttribute('aria-label', tipLines.join(', '));
    node.setAttribute('aria-pressed', 'false');
    const html = measurementTip(tipLines);
    node.onmousemove = event => showMeasurementTip(event, html);
    node.onfocus = () => {
      const box = node.getBoundingClientRect();
      showMeasurementTip({ clientX: box.right, clientY: box.top }, html);
    };
    node.onmouseleave = node.onblur = hideTip;
    node.onkeydown = event => {
      if (event.key === 'Escape') hideTip();
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectOrgan(organ, true); }
    };
  }
  table.onclick = event => {
    const row = event.target.closest('tr[data-bio-organ]');
    if (row) selectOrgan(row.dataset.bioOrgan, false);
  };

  function selectOrgan(organ, scroll) {
    if (!byOrgan.has(organ)) return;
    hideTip();
    selected = selected === organ ? null : organ;
    Object.entries(nodes).forEach(([key, node]) => {
      node.classList.toggle('sel', key === selected);
      if (byOrgan.has(key)) node.setAttribute('aria-pressed', key === selected);
    });
    table.querySelectorAll('tr[data-bio-organ]').forEach(row => {
      const active = row.dataset.bioOrgan === selected;
      row.classList.toggle('bio-selected', active);
      $('button', row).setAttribute('aria-pressed', active);
    });
    if (scroll && selected) $('.bio-selected', table)?.scrollIntoView({ block: 'nearest' });
  }
}
function showOrgans(c, scope) {
  const rows = c.organs; $('#bOrg').hidden = !rows.length; if (!rows.length) return;
  const showCompound = rows.some(r => r.paperCompound);
  const by = {};
  rows.forEach(r => String(r.Organ).split(';').forEach(o => { const k = organKey(o); (by[k] = by[k] || []).push(r); }));
  const nodes = anatomy($('#cOrgMouse'), o => table(o));
  for (const [k, n] of Object.entries(nodes)) {
    const rs = by[k]; if (!rs) { n.style.opacity = .3; continue; }
    const ch = rs.filter(r => r.Outcome && r.Outcome !== 'no_change').length / rs.length;
    setTimeout(() => paint(n, ch ? `color-mix(in srgb, var(--hot) ${30 + 70 * ch}%, var(--organ))` : 'var(--accent2)', ORGANS[k].stroke), 200);
    n.onmousemove = e => showTip(e, `<b>${k}</b><br>${rs.length} records · ${Math.round(ch * 100)}% changed`); n.onmouseleave = hideTip;
  }
  function table(o) {
    Object.entries(nodes).forEach(([k, n]) => n.classList.toggle('sel', k === o));
    const rs = o ? by[o] || [] : rows;
    setRecordCSV($('#orgTable'), `${scope}-organ-effects`, rs, c.id);
    $('#orgTable').innerHTML = `<table><tr>${showCompound ? '<th>Compound</th>' : ''}<th>Organ</th><th>Parameter</th><th>Dose / route</th><th>Outcome</th><th>DOI</th></tr>` +
      rs.map(r => `<tr>${showCompound ? `<td>${studyNameCell(r)}</td>` : ''}<td>${esc(r.Organ)}</td><td>${esc(r.Parameter ?? r.Method ?? '–')}${organStudyNotes(r)}</td><td>${esc(studyDose(r))}${r.Treatment_arm ? `<small>${esc(r.Treatment_arm)}</small>` : ''}</td><td class="o-${esc(r.Outcome)}">${esc(r.Outcome?.replaceAll('_', ' ') ?? '–')}</td><td>${r.DOI ? doi(r.DOI) : '–'}</td></tr>`).join('') + '</table>';
  }
  table(null);
}

function organStudyNotes(row) {
  return row.Notes ? `<details><summary>Study notes</summary><small>${esc(row.Notes)}</small></details>` : '';
}

function studyDose(row) {
  const dose = row.Dose_mg_kg == null ? '' : `${row.Dose_mg_kg} mg/kg`;
  return [dose, row.Route].filter(Boolean).join(' · ') || '–';
}

function showBiomarkers(c, scope) {
  const rows = c.biomarkers ?? [];
  $('#bSafety').hidden = !rows.length;
  if (!rows.length) return;
  const table = $('#biomarkerTable');
  setRecordCSV(table, `${scope}-safety-biomarkers`, rows, c.id);
  const showOutcome = rows.some(row => row.Outcome);
  const headers = ['Biomarker', 'Sample / organ', 'Treatment', 'Treated', 'Control', 'Unit', 'Dose / route', 'Day', ...(showOutcome ? ['Outcome'] : []), 'DOI'];
  table.innerHTML = `<table aria-label="Safety biomarkers measurements"><thead><tr>
    ${headers.map(header => `<th scope="col">${header}</th>`).join('')}
  </tr></thead><tbody>${rows.map(r => `<tr>
    <td>${esc(r.Parameter ?? '–')}${r.Method ? `<small>${esc(r.Method.replaceAll('_', ' '))}</small>` : ''}</td>
    <td>${esc(r.Organ ?? '–')}</td>
    <td>${studyNameCell(r)}${r.Species ? `<small>${esc(r.Species)}</small>` : ''}${r.Treatment_arm ? `<small>${esc(r.Treatment_arm)}</small>` : ''}${organStudyNotes(r)}</td>
    <td class="study-result">${esc(r.value_treated ?? '–')}</td>
    <td class="study-result">${esc(r.value_control ?? '–')}</td>
    <td>${esc(r.Unit ?? '–')}</td>
    <td>${esc(studyDose(r))}</td>
    <td class="study-result">${esc(r.Timepoint_days ?? '–')}</td>
    ${showOutcome ? `<td>${esc(r.Outcome?.replaceAll('_', ' ') ?? '–')}</td>` : ''}
    <td>${r.DOI ? doi(r.DOI) : '–'}</td>
  </tr>`).join('')}</tbody></table>`;
}

function renderStudyTable(table, name, headings, records) {
  const prefix = table.id.replace(/Table$/, '');
  const headers = [...headings, 'Protocol'];
  table.tabIndex = 0;
  table.setAttribute('role', 'region');
  table.setAttribute('aria-label', name);
  table.innerHTML = `<table aria-label="${esc(name)}"><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${records.map(({ cells, facts, comparison = '' }, i) => {
      const id = `${prefix}-details-${i}`;
      const details = facts.filter(([, value]) => value != null && value !== '').map(([label, value]) =>
        `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('');
      const hasDetails = details || comparison;
      return `<tr>${cells.join('')}
        <td>${hasDetails ? `<button type="button" class="copy record-details-toggle" aria-controls="${id}" aria-expanded="false">Study details</button>` : '–'}</td>
      </tr>${hasDetails ? `<tr id="${id}" class="record-details" hidden><td colspan="${headers.length}">
        <div class="record-details-body" tabindex="-1">${comparison}${details ? `<dl class="study-facts">${details}</dl>` : ''}</div>
      </td></tr>` : ''}`;
    }).join('')}</tbody></table>`;
  table.onclick = event => {
    const button = event.target.closest('button[aria-controls]');
    if (!button) return;
    const details = document.getElementById(button.getAttribute('aria-controls'));
    const open = details.hidden;
    details.hidden = !open;
    button.setAttribute('aria-expanded', open);
    if (open && (table.scrollLeft || details.getBoundingClientRect().bottom > table.getBoundingClientRect().bottom)) revealRecordDetails(details, 'nearest');
  };
}

function showTox(c, scope) {
  $('#bTox').hidden = !c.toxicity.length;
  if (!c.toxicity.length) return;
  setRecordCSV($('#toxTable'), `${scope}-acute-toxicity`, c.toxicity, c.id);
  const fields = [
    ['doses_tested_mg_kg', 'Doses tested (mg/kg)'], ['Observation_period_days', 'Observation (days)'],
    ['survival_pct', 'Survival (%)'], ['max_weight_loss_pct', 'Maximum weight loss (%)'],
    ['Group_size', 'Group size'], ['Sex', 'Sex'], ['Age', 'Age'], ['Body_weight_range_g', 'Body weight (g)'],
    ['Vehicle', 'Vehicle'], ['Fasted', 'Fasted'], ['LD50_calculation_method', `${LD50} calculation method`],
    ['Notes', 'Source notes'],
  ];
  const records = c.toxicity.map(t => ({
    cells: [
      `<td class="study-result">${esc(t.LD50_mg_kg ?? '–')}</td>`,
      `<td class="study-result">${esc(t.MTD_mg_kg ?? '–')}</td>`,
      `<td>${studyNameCell(t)}</td>`,
      `<td>${esc([t.Species, t.Strain].filter(Boolean).join(' ') || '–')}</td>`,
      `<td>${esc(t.Route ?? '–')}</td>`,
      `<td>${esc(t.administration_type?.replaceAll('_', ' ') || '–')}</td>`,
      `<td>${t.DOI ? doi(t.DOI) : '–'}</td>`,
    ],
    facts: fields.map(([key, title]) => [title, key === 'Fasted' ? (({ TRUE: 'Yes', FALSE: 'No' })[t[key]] ?? t[key]) : t[key]]),
  }));
  renderStudyTable($('#toxTable'), 'Toxicity experiments',
    [`${LD50}, mg/kg`, 'MTD, mg/kg', 'Label in article', 'Animals', 'Route', 'Dosing', 'Source'], records);
}

function showPK(c, scope) {
  $('#bPK').hidden = !c.pk.length;
  if (!c.pk.length) return;
  setRecordCSV($('#pkTable'), `${scope}-pharmacokinetics`, c.pk, c.id);
  const endpoints = [
    ['t_half_h', 't½', 'h'], ['Tmax_h', 'T<sub>max</sub>', 'h'], ['Cmax_ug_mL', 'C<sub>max</sub>', 'µg/mL'],
    ['AUC_0_t_ug_h_mL', 'Interval AUC', 'µg·h/mL'], ['AUC_0_inf_ug_h_mL', 'AUC<sub>0–∞</sub>', 'µg·h/mL'],
    ['F_pct', 'Absolute bioavailability', '%'],
  ].filter(([key]) => c.pk.some(p => p[key] != null));
  const quantity = (value, unit) => value == null ? null : [value, unit].filter(v => v != null && v !== '').join(' ');
  const records = c.pk.map(p => {
    const animals = [p.Species, p.Strain].filter(Boolean).join(' ');
    const dose = [quantity(p.Dose_mg_kg, 'mg/kg'), p.Route].filter(Boolean).join(' · ');
    const study = [p.Formulation !== 'free complex' && p.Formulation, animals, dose].filter(Boolean).join(' · ');
    return {
      cells: [
        `<td>${studyNameCell(p)}${study ? `<small>${esc(study)}</small>` : ''}</td>`,
        `<td>${esc(p.Analyte ?? '–')}${p.Matrix ? `<small>${esc(p.Matrix)}</small>` : ''}</td>`,
        ...endpoints.map(([key]) => `<td class="study-result">${esc(p[key] ?? '–')}</td>`),
        `<td>${p.DOI ? doi(p.DOI) : '–'}</td>`,
      ],
      facts: [
        ['Clearance (CL)', quantity(p.CL, p.CL_unit)], ['Volume of distribution (Vd)', quantity(p.Vd, p.Vd_unit)],
        ['Mean residence time (h)', p.MRT_h], ['PK model', p.PK_model],
        ['Formulation', p.Formulation], ['Dosing', p.Dosing], ['Counterion', p.Counterion],
        ['Group size', p.Group_size], ['Sex', p.Sex],
        ['Tumour bearing', ({ TRUE: 'Yes', FALSE: 'No' })[p.Tumor_bearing] ?? p.Tumor_bearing],
        ['Source notes', p.Notes],
      ],
    };
  });
  renderStudyTable($('#pkTable'), 'Pharmacokinetics experiments',
    ['Treatment', 'Analyte / matrix', ...endpoints.map(([, title, unit]) => `${title} <small>${unit}</small>`), 'Source'], records);
}
function survivalComparison(row) {
  const treated = row.median_survival_days, control = row.control_median_survival_days;
  if (![treated, control].every(value => Number.isFinite(value) && value >= 0)) return '';
  const step = Math.max(1, Math.ceil(Math.max(treated, control) / 4));
  const x = days => 20 + 380 * days / (step * 4);
  const treatedColor = treated >= control ? 'var(--accent2)' : 'var(--hot)';
  const ticks = [0, 1, 2, 3, 4].map(i => {
    const day = i * step, position = x(day);
    return `<line x1="${position}" x2="${position}" y1="8" y2="37" stroke="var(--line)"/>
      <text x="${position}" y="52" text-anchor="middle">${day} d</text>`;
  }).join('');
  return `<figure class="surv-comparison">
    <figcaption><b>Median survival</b><span class="surv-key"><i></i>Control ${control} days</span>
      <span class="surv-key" style="--point-color:${treatedColor}"><i></i>Treated ${treated} days</span></figcaption>
    <svg viewBox="0 0 420 58" role="img" aria-label="Median survival in days. Control ${control}, treated ${treated}.">
      ${ticks}
      <line x1="${x(control)}" x2="${x(treated)}" y1="23" y2="23" stroke="${treatedColor}" stroke-width="3"/>
      <circle cx="${x(treated)}" cy="23" r="6" fill="${treatedColor}"><title>Treated ${treated} days</title></circle>
      <circle cx="${x(control)}" cy="23" r="${control === treated ? 3 : 5}" fill="var(--muted)"><title>Control ${control} days</title></circle>
    </svg>
  </figure>`;
}

function survivalResults(row) {
  const results = [];
  const duration = (kind, label, treated, control) => {
    if (treated == null && control == null) return;
    const value = treated == null ? `Control ${control} days` :
      `${treated}${control == null ? '' : ` vs ${control}`} days`;
    results.push({ kind, label, value });
  };
  duration('median', 'Median', row.median_survival_days, row.control_median_survival_days);
  duration('mean', 'Mean', row.mean_survival_days, row.control_mean_survival_days);
  if (row.ILS_pct != null) {
    const value = `${row.ILS_pct > 0 && Number.isFinite(row.ILS_pct) ? '+' : ''}${row.ILS_pct}%`;
    results.push({ kind: 'ils', label: 'ILS', value });
  }
  if (row.survivors_end_n != null || row.survivors_end_pct != null) {
    const count = row.survivors_end_n;
    const size = row.Group_size;
    const value = count != null
      ? Number.isInteger(count) && Number.isInteger(size) && size > 0 && count >= 0 && count <= size
        ? `${count}/${size}` : `${count} animals`
      : `${row.survivors_end_pct}%`;
    const when = row.Observation_days == null ? '' : ` at day ${row.Observation_days}`;
    const label = ['tumour-volume threshold', 'tumour appearance', 'humane', 'death or humane'].includes(row.Endpoint) ? 'Event-free' : 'Survived';
    results.push({ kind: 'end', label, value: value + when });
  }
  if (row.toxic_deaths != null) results.push({ kind: 'deaths', label: 'Drug-related deaths', value: row.toxic_deaths });
  if (!results.length) results.push({ kind: 'other', label: 'Follow-up', value: row.Observation_days == null ? 'See study details' : `${row.Observation_days} days` });
  return results;
}

function showSurv(c, scope) {
  const block = $('#bSurv'), controls = $('#survControls'), table = $('#survTable');
  block.hidden = !c.survival.length;
  if (block.hidden) return;
  const entries = c.survival.map(row => ({
    row,
    model: [row.Cell_line_inoculated, row.Model].filter(Boolean).join(' · ') || 'Not reported',
    results: survivalResults(row),
  }));
  const models = [...new Set(entries.map(entry => entry.model))].sort((a, b) => a.localeCompare(b));
  const kinds = [['median', 'Median survival'], ['mean', 'Mean survival'], ['ils', 'ILS'],
    ['end', 'Survival at end of follow-up'], ['deaths', 'Drug-related deaths'], ['other', 'Follow-up']];
  const available = new Set(entries.flatMap(entry => entry.results.map(result => result.kind)));
  controls.innerHTML = `<label>Model <select id="survModel"><option value="">All models</option>
    ${models.map(model => `<option value="${esc(model)}">${esc(model)}</option>`).join('')}</select></label>
    <label>Result <select id="survResult"><option value="">All result types</option>
    ${kinds.filter(([key]) => available.has(key)).map(([key, title]) => `<option value="${key}">${title}</option>`).join('')}</select></label>
    <span role="status"></span>`;
  const render = () => {
    const model = $('#survModel', controls).value, kind = $('#survResult', controls).value;
    const visible = entries.filter(entry => (!model || model === entry.model) &&
      (!kind || entry.results.some(result => result.kind === kind)));
    setRecordCSV(table, `${scope}-survival`, visible.map(({ row }) => row), c.id);
    $('[role="status"]', controls).textContent = `${visible.length} of ${entries.length} records`;
    table.scrollTop = 0;
    if (!visible.length) {
      table.innerHTML = '<p class="study-empty">No survival records match these filters.</p>';
      return;
    }
    const records = visible.map(({ row, model, results }) => ({
      cells: [
        `<td>${studyNameCell(row)}</td>`,
        `<td>${esc(model)}</td>`,
        `<td>${esc(row.Dose_mg_kg == null && row.Dose_umol_kg != null
          ? [`${row.Dose_umol_kg} µmol/kg`, row.Route].filter(Boolean).join(' · ') : studyDose(row))}</td>`,
        `<td>${results.map(({ label, value }) => `<div class="surv-result"><span>${label}</span> <b>${esc(value)}</b></div>`).join('')}</td>`,
        `<td>${row.DOI ? doi(row.DOI) : '–'}</td>`,
      ],
      facts: [
        ['Endpoint', row.Endpoint], ['Time origin', row.Time_origin], ['Observation (days)', row.Observation_days],
        ['Animals', [row.Species, row.Strain, row.Sex].filter(Boolean).join(' · ')],
        ['Treated group size', row.Group_size], ['Control group size', row.control_group_size],
        ['Dosing schedule', row.schedule], ['Dosing days', row.dosing_days], ['Formulation', row.Formulation],
        ['Treatment context', row.Treatment_context], ['ILS basis', row.ILS_basis],
        ['At end of follow-up (%)', row.survivors_end_pct],
        ['Reference drug', row.reference_drug], ['Reference dose (mg/kg)', row.reference_dose_mg_kg],
        ['Reference median (days)', row.reference_median_survival_days], ['Reference ILS (%)', row.reference_ILS_pct],
        ['DOI', row.DOI], ['Source notes', row.paperCompound?.materialType ? row.Notes : null],
      ],
      comparison: survivalComparison(row),
    }));
    renderStudyTable(table, 'Survival records', ['Treatment', 'Model', 'Dose / route', 'Result', 'Source'], records);
  };
  controls.onchange = render;
  render();
}
