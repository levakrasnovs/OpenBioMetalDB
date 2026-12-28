/* Saved searches reuse the catalog's filters, including its chemistry engine. */
const searchAlertsEndpoint = '/api/orcid/search-alerts';
const alertBell = document.querySelector('#search-alerts');
const alertStatus = document.querySelector('#search-alert-status');
let searchAlertState = { searches: [], notifications: [], unread: 0 };
let searchAlertRefresh;

async function searchAlertRequest(action, params = {}) {
  const options = action ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...params })
  } : { cache: 'no-store' };
  const path = searchAlertsEndpoint + (action ? '' : '?' + new URLSearchParams(params));
  const response = await fetch(path, options);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Search alerts are temporarily unavailable.');
  }
  return response.json();
}

function searchParameters(route) {
  return new URLSearchParams(route.split('?')[1] || '');
}

function savedCatalogRoute(route) {
  const params = searchParameters(route);
  params.delete('alert');
  params.delete('alertNew');
  params.delete('r');
  params.sort();
  return '#/compounds' + (params.size ? '?' + params : '');
}

function notificationRoute(notification, newOnly = false) {
  const params = searchParameters(notification.route);
  params.set('alert', notification.id);
  if (newOnly) params.set('alertNew', '1');
  // Show matching compound cards so new measurements can be highlighted.
  params.delete('view');
  return '#/compounds?' + params;
}

function measurementCount(entry) {
  return Object.values(entry.kinds).reduce((total, count) => total + count, 0);
}

function alertQuantity(count, singular, plural = singular + 's') {
  return `${count.toLocaleString('en')} ${count === 1 ? singular : plural}`;
}

function newAlertCompounds(notification) {
  return Object.values(notification.counts).filter(entry => entry.new).length;
}

function notificationSummary(notification, includeNew = true) {
  const entries = Object.values(notification.counts);
  const measurements = entries.reduce((total, entry) => total + measurementCount(entry), 0);
  const newCompounds = includeNew ? newAlertCompounds(notification) : 0;
  return `${alertQuantity(measurements, 'new measurement')} · ${alertQuantity(entries.length, 'complex', 'complexes')}`
    + (newCompounds ? ` · ${newCompounds.toLocaleString('en')} new to the catalog` : '');
}

function displaySearchAlerts(state) {
  searchAlertState = state;
  const badge = document.querySelector('#search-alert-count');
  badge.hidden = !state.unread;
  badge.textContent = state.unread > 99 ? '99+' : state.unread;
  alertBell.querySelector('summary').setAttribute('aria-label',
    state.unread ? `Search alerts, ${state.unread} unread` : 'Search alerts');
  document.querySelector('#search-alert-read').hidden = !state.unread;
  const list = document.querySelector('#search-alert-list');
  list.replaceChildren();
  for (const notification of state.notifications) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = notificationRoute(notification);
    if (!notification.read) item.className = 'unread';
    const title = document.createElement('strong');
    title.textContent = notification.name;
    const details = document.createElement('small');
    details.textContent = notificationSummary(notification, false);
    link.append(title, details);
    item.append(link);
    const newCompounds = newAlertCompounds(notification);
    if (newCompounds) {
      const newLink = document.createElement('a');
      newLink.className = 'search-alert-new';
      newLink.href = notificationRoute(notification, true);
      newLink.textContent = `${newCompounds.toLocaleString('en')} new to the catalog`;
      item.append(newLink);
    }
    list.append(item);
  }
  alertStatus.textContent = state.notifications.length ? ''
    : state.searches.some(search => search.enabled) ? 'No alerts yet.' : 'Save a search to follow new measurements.';
  renderSavedSearches();
}

function renderSavedSearches() {
  const list = document.querySelector('#account-searches');
  const status = document.querySelector('#account-search-status');
  if (!list) return;
  list.replaceChildren();
  status.textContent = searchAlertState.searches.length ? '' : 'Save a search from the catalog to find it here.';
  for (const search of searchAlertState.searches) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = search.route;
    link.textContent = search.name;
    const actions = document.createElement('div');
    actions.className = 'search-alert-actions';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'btn ghost';
    toggle.setAttribute('aria-pressed', Boolean(search.enabled));
    toggle.setAttribute('aria-label', `Alerts for ${search.name}`);
    toggle.textContent = search.enabled ? 'Alerts on' : 'Alerts off';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn ghost';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${search.name}`);
    async function apply(action, params) {
      toggle.disabled = remove.disabled = true;
      status.textContent = '';
      try {
        displaySearchAlerts(await searchAlertRequest(action, params));
      } catch (error) {
        status.textContent = error.message;
      } finally {
        toggle.disabled = remove.disabled = false;
      }
    }
    toggle.onclick = () => apply('save', { name: search.name, route: search.route, enabled: !search.enabled });
    remove.onclick = () => apply('remove', { id: search.id });
    actions.append(toggle, remove);
    item.append(link, actions);
    list.append(item);
  }
}

async function matchAlertMeasurements(route, measurements, index, metadata, compounds, structureResults) {
  const q = searchParameters(route);
  const needsMechanistic = q.get('has')?.split(',').includes('mechanistic');
  const mechanistic = needsMechanistic ? await loadMechanisticData() : null;
  if (needsMechanistic && !mechanistic) throw new Error('Could not load mechanistic evidence');
  const context = catalogContext(q, index, metadata, mechanistic);
  const { CS, st } = context;
  if (CS.smi) {
    const key = JSON.stringify([CS.smi, CS.mode, CS.thr]);
    if (!structureResults.has(key)) structureResults.set(key, structureSearch(CS.smi, CS.mode, CS.thr));
    CS.res = await structureResults.get(key);
  }
  const { baseOK, facets, scope, observations, matchesPaperQuery, assayOK } = catalogCriteria(context);
  const requiredKinds = [...st.has].filter(kind => kind !== 'mechanistic' && Object.hasOwn(FILTER_KIND, kind));
  if (requiredKinds.includes('invivo')) requiredKinds.push(...IV);
  const ic = hasICFilter(st);
  const compoundMatches = new Map();
  return measurements.filter(([, compoundId, kind, doi, assay]) => {
    if (!ic && requiredKinds.length && !requiredKinds.includes(kind)) return false;
    if (!matchesPaperQuery(doi)) return false;
    if (ic && (kind !== 'ic50' || assay?.[3] !== 'IC50' || !Number.isFinite(assay[2]) || !assayOK(...assay))) return false;
    if (!compoundMatches.has(compoundId)) {
      const compound = compounds.get(compoundId);
      let matches = false;
      if (compound && baseOK(compound)) {
        const { otherFacetsOK, weightOK } = facets(compound);
        matches = otherFacetsOK && weightOK && observations(scope(context.sources.compounds.get(compoundId))).ok;
      }
      compoundMatches.set(compoundId, matches);
    }
    return compoundMatches.get(compoundId);
  }).map(([id]) => id);
}

function refreshSearchAlerts() {
  if (!orcidProfile || searchAlertRefresh) return searchAlertRefresh;
  const owner = orcidProfile.orcid;
  searchAlertRefresh = (async () => {
    try {
      const state = await searchAlertRequest(null);
      if (orcidProfile?.orcid !== owner) return;
      displaySearchAlerts(state);
      if (!state.searches.some(search => search.enabled)) return;
      const changes = await searchAlertRequest(null, { changes: 1 });
      if (!changes.searches.length || orcidProfile?.orcid !== owner) return;
      let index, metadata, compounds;
      if (changes.measurements.length) {
        [index, metadata] = await Promise.all(['index.json', 'paper_meta.json'].map(async path => {
          const response = await fetch(path, { cache: 'no-store' });
          if (!response.ok) throw new Error('The catalog is updating. Try again shortly.');
          return response.json();
        }));
        const current = await searchAlertRequest(null, { stamp: 1 });
        if (changes.stamp !== current.stamp) return;
        compounds = new Map(index.compounds.map(compound => [compound.id, compound]));
      }
      const structureResults = new Map();
      let skipped = false;
      for (const [id, route, after] of changes.searches) {
        if (orcidProfile?.orcid !== owner) return;
        const measurements = changes.measurements.filter(row => row[5] > after);
        let matches = [];
        try {
          if (measurements.length) matches = await matchAlertMeasurements(route, measurements, index, metadata,
            compounds, structureResults);
        } catch {
          skipped = true;
          continue;
        }
        await searchAlertRequest('review', { id, after, version: changes.version, measurements: matches });
      }
      const updated = await searchAlertRequest(null);
      if (orcidProfile?.orcid !== owner) return;
      displaySearchAlerts(updated);
      if (skipped) alertStatus.textContent = 'A saved structure search could not be checked. It will be retried.';
    } catch (error) {
      if (orcidProfile?.orcid === owner) alertStatus.textContent = error.message;
    } finally {
      searchAlertRefresh = null;
    }
  })();
  return searchAlertRefresh;
}

function showSearchAlertAccount(profile) {
  alertBell.hidden = !profile;
  if (profile) refreshSearchAlerts();
  else {
    alertBell.open = false;
    displaySearchAlerts({ searches: [], notifications: [], unread: 0 });
  }
}

alertBell.addEventListener('toggle', () => { if (alertBell.open) refreshSearchAlerts(); });
document.querySelector('#search-alert-read').onclick = async () => {
  try {
    displaySearchAlerts(await searchAlertRequest('read', { id: null }));
  } catch (error) {
    alertStatus.textContent = error.message;
  }
};

const saveSearchDialog = document.querySelector('#save-search-dialog');
const saveSearchForm = document.querySelector('#save-search-form');
const saveSearchName = document.querySelector('#save-search-name');
const saveSearchEnabled = document.querySelector('#save-search-enabled');
const saveSearchStatus = document.querySelector('#save-search-status');
const saveSearchSubmit = document.querySelector('#save-search-submit');

function openSaveSearch(event, summary) {
  if (!orcidProfile) return loginWithOrcid(event);
  const route = savedCatalogRoute(location.hash);
  const previous = searchAlertState.searches.find(search => search.route === route);
  saveSearchName.value = previous?.name || summary.slice(0, 100) || 'All complexes';
  saveSearchEnabled.checked = previous ? Boolean(previous.enabled) : true;
  saveSearchStatus.textContent = '';
  saveSearchForm.onsubmit = async submission => {
    submission.preventDefault();
    saveSearchSubmit.disabled = true;
    try {
      const state = await searchAlertRequest('save', { name: saveSearchName.value, route, enabled: saveSearchEnabled.checked });
      displaySearchAlerts(state);
      saveSearchDialog.close();
      const confirmation = document.querySelector('#save-search-confirmation');
      if (confirmation) confirmation.textContent = 'Search saved.';
    } catch (error) {
      saveSearchStatus.textContent = error.message;
    } finally {
      saveSearchSubmit.disabled = false;
    }
  };
  saveSearchDialog.showModal();
  saveSearchName.select();
}

document.querySelector('#save-search-cancel').onclick = () => saveSearchDialog.close();

async function openSearchNotification(id) {
  if (!/^\d+$/.test(id)) return null;
  alertBell.open = false;
  let notification = searchAlertState.notifications.find(item => String(item.id) === id);
  if (!notification) {
    const state = await searchAlertRequest(null);
    displaySearchAlerts(state);
    notification = state.notifications.find(item => String(item.id) === id);
  }
  if (notification && !notification.read) {
    searchAlertRequest('read', { id: notification.id }).then(displaySearchAlerts).catch(() => {});
  }
  return notification || null;
}
