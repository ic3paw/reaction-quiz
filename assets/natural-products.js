'use strict';

const naturalAtlasReactions = [
  {id:'atlas-pictet', name:'Pictet–Spengler', kind:'reaction', reactionId:'pictet-spengler-tetrahydroisoquinoline-synthesis', x:350, y:250,
    description:'Used in the published sarpagine synthesis to establish the nitrogen-containing framework.'},
  {id:'atlas-dieckmann', name:'Dieckmann cyclization', kind:'reaction', reactionId:'dieckmann-condensation', x:350, y:570,
    description:'Used to construct a tetracyclic intermediate in the published sarpagine synthesis.'},
];
const naturalAtlasPapers = [
  {label:'Vellosimine total synthesis · 2000', url:'https://pubmed.ncbi.nlm.nih.gov/10891229/'},
  {label:'Sarpagine alkaloid total syntheses · 2003', url:'https://pubmed.ncbi.nlm.nih.gov/14510528/'},
];
let atlasCleanup = null;
let atlasSelection = null;
let atlasMode = 'scaffold';
const atlasRoot = {id:'natural-products', name:'Natural products', kind:'root', description:'Explore the connected families, structural groups and compounds in this atlas.'};
const naturalAtlasCatalog = [...naturalAtlasNodes, ...coconutAtlasNodes];
const atlasNodeIndex = new Map([atlasRoot, ...naturalAtlasCatalog, ...naturalAtlasReactions].map(node => [node.id, node]));
const atlasNode = id => atlasNodeIndex.get(id);
const atlasChildren = id => naturalAtlasCatalog.filter(node => id === atlasRoot.id ? node.kind === 'family' : node.parent === id);
const atlasHasSynthesis = id => ['sarpagine','compound-sarpagine','atlas-pictet','atlas-dieckmann'].includes(id);

// Used by the reaction detail dialog for navigation back to the atlas.
function naturalAtlasReactionLinks(reactionId) {
  if (!naturalAtlasReactions.some(node => node.reactionId === reactionId)) return '';
  return '<div class="detail-section"><h3>Natural Product Atlas</h3><button class="text-button" data-atlas-return="sarpagine">Explore the sarpagine scaffold →</button></div>';
}
document.addEventListener('click', event => {
  const link = event.target.closest('[data-atlas-return]');
  if (!link) return;
  atlasSelection = link.dataset.atlasReturn;
  atlasMode = 'synthetic';
  reactionDialog.close();
  if (location.hash === '#natural-products') naturalProducts();
  else location.hash = 'natural-products';
});

function naturalProducts() {
  atlasCleanup?.();
  main.innerHTML = heading('Natural Product Atlas') + `
    <div class="atlas-toolbar">
      <label>Map mode<select id="atlas-mode"><option value="scaffold">Family & scaffold graph</option><option value="synthetic">Synthetic connections</option></select></label>
      <label class="atlas-search">Find a family, scaffold or compound<input id="atlas-search" type="search" placeholder="Name, COCONUT ID or structural class" autocomplete="off" aria-controls="atlas-results"></label>
    </div>
    <div id="atlas-results" aria-live="polite" hidden></div>
    <nav id="atlas-breadcrumb" class="atlas-breadcrumb" aria-label="Atlas location"></nav>
    <div class="atlas-layout">
      <section class="atlas-canvas" aria-label="Interactive natural product map">
        <div class="atlas-controls"><button type="button" class="button secondary" data-atlas-zoom="1.35" aria-label="Zoom in">+</button><button type="button" class="button secondary" data-atlas-zoom="0.74" aria-label="Zoom out">−</button><button type="button" class="button secondary" id="atlas-reset">World map</button><button type="button" class="button secondary" id="atlas-local" aria-pressed="false" disabled>Local graph</button></div>
        <div id="atlas-viewport" tabindex="0" role="region" aria-label="Pan and zoom map" aria-describedby="atlas-help"><div id="atlas-world"></div></div>
        <p id="atlas-help" class="visually-hidden">Drag background to pan · Drag nodes to arrange · Scroll to zoom · Select a node to highlight connections</p>
        <div class="atlas-legend"><span>● Family hub</span><span>○ Scaffold</span><span>· Compound</span><span>┄ Synthetic connection</span></div><p id="atlas-level" role="status"></p>
      </section>
      <section id="atlas-detail" class="atlas-detail" aria-label="Selected atlas entry" aria-live="polite" hidden></section>
    </div>
    <p class="catalog-note">${naturalAtlasCatalog.filter(node => node.kind === 'family').length} families · ${naturalAtlasCatalog.filter(node => node.kind === 'compound').length} compounds · ${coconutAtlasMetadata.compoundCount} records from <a href="https://coconut.naturalproducts.net/download" target="_blank" rel="noopener noreferrer">COCONUT (${coconutAtlasMetadata.release}, CC0)</a>. <a href="${coconutAtlasMetadata.citation}" target="_blank" rel="noopener noreferrer">COCONUT citation ↗</a></p>`;
  const viewport = main.querySelector('#atlas-viewport');
  const world = main.querySelector('#atlas-world');
  const mode = main.querySelector('#atlas-mode');
  mode.value = atlasMode;
  let zoom = 1, base = 1, tx = 0, ty = 0, drag = null;
  let width = 1500, height = 840;
  let unfoldFrame = 0, unfolding = false;
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let displayed = [], edges = [], local = false, suppressClick = false;
  const preview = document.createElement('div');
  preview.id = 'atlas-preview';
  preview.className = 'atlas-preview';
  preview.setAttribute('role', 'tooltip');
  preview.hidden = true;
  main.append(preview);
  let previewAnchor = null, previewTimer = 0;
  function hidePreview() {
    clearTimeout(previewTimer);
    previewAnchor?.removeAttribute('aria-describedby');
    previewAnchor = null;
    preview.hidden = true;
  }
  function deferHidePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(hidePreview, 180);
  }
  function showPreview(button) {
    const node = atlasNode(button?.dataset.atlasNode);
    if (!node || node.kind !== 'compound' || drag || unfolding) { hidePreview(); return; }
    clearTimeout(previewTimer);
    if (previewAnchor !== button) {
      hidePreview();
      previewAnchor = button;
      button.setAttribute('aria-describedby', preview.id);
      preview.innerHTML = `<strong>${escapeHTML(node.name)}</strong>
        ${node.image ? `<img src="${escapeHTML(node.image)}" alt="${escapeHTML(node.name)} structure">` : ''}
        <p>${escapeHTML(node.classification || atlasNode(node.parent)?.name || '')}</p>
        <p>${[node.formula, node.molecularWeight ? node.molecularWeight + ' g/mol' : ''].filter(Boolean).map(escapeHTML).join(' · ')}</p>`;
    }
    preview.hidden = false;
    const box = button.getBoundingClientRect();
    const card = preview.getBoundingClientRect();
    let left = box.right + 12, top = box.top - 20;
    if (left + card.width > innerWidth - 12) left = box.left - card.width - 12;
    if (left < 12) {
      left = box.left + box.width / 2 - card.width / 2;
      top = box.bottom + 12;
      if (top + card.height > innerHeight - 12) top = box.top - card.height - 12;
    }
    preview.style.left = `${Math.max(12, Math.min(left, innerWidth - card.width - 12))}px`;
    preview.style.top = `${Math.max(12, Math.min(top, innerHeight - card.height - 12))}px`;
  }
  preview.addEventListener('pointerenter', () => clearTimeout(previewTimer));
  preview.addEventListener('pointerleave', deferHidePreview);
  const dismissPreview = event => { if (event.key === 'Escape') hidePreview(); };
  document.addEventListener('keydown', dismissPreview);
  window.addEventListener('scroll', hidePreview, true);
  window.addEventListener('resize', hidePreview);

  function familyColor(node) {
    if (node.kind === 'reaction') return '#ca8f56';
    for (let entry = node; entry; entry = atlasNode(entry.parent)) {
      if (entry.color) return entry.color;
    }
    return '#929aaa';
  }
  function arrangeBranches(center, children) {
    // Grow concentric rings instead of squeezing every branch onto two ellipses.
    const rings = [];
    let offset = 0;
    while (offset < children.length) {
      const ring = rings.length;
      const count = Math.min(12 + ring * 8, children.length - offset);
      rings.push({offset, count, radius:260 + ring * 210});
      offset += count;
    }
    const radius = rings.at(-1)?.radius || 260;
    width = Math.max(1500, radius * 2 + 360);
    height = Math.max(840, radius * 2 + 260);
    center.x = width / 2; center.y = height / 2;
    rings.forEach((ring, index) => {
      for (let i = 0; i < ring.count; i++) {
        const angle = -Math.PI / 2 + (i + (index % 2 ? 0.5 : 0)) * 2 * Math.PI / ring.count;
        const child = children[ring.offset + i];
        child.x = center.x + Math.cos(angle) * ring.radius;
        child.y = center.y + Math.sin(angle) * ring.radius;
      }
    });
  }
  function graphLayout() {
    const selected = atlasNode(atlasSelection);
    const center = {...(selected?.kind === 'compound' ? atlasNode(selected.parent) : selected || atlasRoot)};
    const children = atlasChildren(center.id).map(child => ({...child, parent:center.id}));
    arrangeBranches(center, children);
    const parent = atlasNode(center.parent) || (center.kind === 'family' ? atlasRoot : null);
    const nodes = [center, ...children];
    if (parent) {
      nodes.push({...parent, parent:null, x:center.x, y:center.y - 135});
      center.parent = parent.id;
    }
    return nodes;
  }
  function layoutLabels() {
    if (unfolding) return;
    const occupied = [];
    const bounds = viewport.getBoundingClientRect();
    const buttons = [...world.querySelectorAll('[data-atlas-node]')];
    // Selected and focused labels get priority, then hubs and nearby entries.
    buttons.sort((a,b) => {
      const priority = button => button.matches(':hover,:focus-visible,[aria-pressed="true"]') ? 0 : button.matches('.atlas-root,.atlas-family') ? 1 : 2;
      return priority(a) - priority(b);
    });
    buttons.forEach(button => {
      button.classList.remove('label-hidden');
      const label = button.querySelector('span');
      const rect = label.getBoundingClientRect();
      const box = {left:rect.left-5, right:rect.right+5, top:rect.top-5, bottom:rect.bottom+5};
      const offscreen = box.right < bounds.left || box.left > bounds.right || box.bottom < bounds.top || box.top > bounds.bottom;
      const collides = occupied.some(other => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top);
      const hide = offscreen || collides;
      button.classList.toggle('label-hidden', hide);
      if (!hide) occupied.push(box);
    });
  }
  function highlight(id = atlasSelection) {
    const connected = new Set(id ? [id] : displayed.map(node => node.id));
    edges.forEach(([a,b]) => { if (a.id === id) connected.add(b.id); if (b.id === id) connected.add(a.id); });
    world.querySelectorAll('[data-atlas-node]').forEach(button => {
      button.classList.toggle('is-dimmed', !connected.has(button.dataset.atlasNode));
      button.setAttribute('aria-pressed', String(button.dataset.atlasNode === atlasSelection));
    });
    const denseHub = edges.filter(pair => pair.some(node => node.id === id)).length > 12;
    world.querySelectorAll('line').forEach((line, i) => {
      const active = !id || edges[i].some(node => node.id === id);
      line.classList.toggle('is-dimmed', !active);
      line.classList.toggle('is-connected', !!id && active && !denseHub);
    });
  }
  function updatePositions(progress = 1, origin = {x:width / 2, y:height / 2}) {
    const position = node => ({x:origin.x + (node.x-origin.x)*progress, y:origin.y + (node.y-origin.y)*progress});
    displayed.forEach(node => {
      const button = world.querySelector(`[data-atlas-node="${node.id}"]`);
      const point = position(node);
      button.style.left = `${point.x}px`; button.style.top = `${point.y}px`;
    });
    world.querySelectorAll('line').forEach((line, i) => {
      const [a,b] = edges[i].map(position);
      line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
      line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
    });
  }
  function stopUnfold() {
    cancelAnimationFrame(unfoldFrame);
    unfolding = false;
    world.classList.remove('is-unfolding');
    updatePositions();
  }
  function unfold() {
    if (motionPreference.matches) { layoutLabels(); return; }
    unfolding = true;
    world.classList.add('is-unfolding');
    world.querySelectorAll('.atlas-node').forEach(button => button.classList.remove('label-hidden'));
    const origin = displayed.find(node => node.id === atlasSelection) || displayed[0];
    const start = performance.now();
    updatePositions(0, origin);
    function frame(now) {
      const progress = Math.min(1, (now-start)/600);
      updatePositions(1 - Math.pow(1-progress, 3), origin);
      if (progress < 1) unfoldFrame = requestAnimationFrame(frame);
      else { unfolding = false; world.classList.remove('is-unfolding'); layoutLabels(); }
    }
    unfoldFrame = requestAnimationFrame(frame);
  }
  function paint() {
    world.style.setProperty('--atlas-scale', base * zoom);
    world.style.transform = `translate(${tx}px, ${ty}px) scale(${base * zoom})`;
    world.dataset.compact = String(base * zoom < 0.42);
    world.dataset.level = zoom >= 2.8 ? 'compounds' : zoom >= 1.5 ? 'scaffolds' : 'families';
    main.querySelector('#atlas-level').textContent = atlasMode === 'synthetic'
      ? 'Dashed lines: documented synthetic methods, not a step-by-step route.'
      : `${Math.round(zoom * 100)}% · ${local ? 'Local connections' : 'Connected family graph'}`;
    main.querySelector('[data-atlas-zoom="1.35"]').disabled = zoom >= 6;
    main.querySelector('[data-atlas-zoom="0.74"]').disabled = zoom <= 1;
    layoutLabels();
  }
  function reset() {
    zoom = 1;
    const localMobile = local && displayed.length <= 8 && viewport.clientWidth < 500;
    const layoutWidth = localMobile ? 400 : width;
    const layoutHeight = localMobile ? displayed.length * 150 : height;
    base = Math.min(viewport.clientWidth / layoutWidth, viewport.clientHeight / layoutHeight);
    tx = (viewport.clientWidth - layoutWidth * base) / 2;
    ty = (viewport.clientHeight - layoutHeight * base) / 2;
    paint();
  }
  function zoomAt(factor, x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) {
    const next = Math.max(1, Math.min(6, zoom * factor));
    const ratio = next / zoom;
    tx = x - (x - tx) * ratio; ty = y - (y - ty) * ratio;
    zoom = next; paint();
  }
  function focusNode(id) {
    const node = displayed.find(item => item.id === id);
    if (!node) return;
    if (local) { reset(); return; }
    zoom = 1;
    tx = viewport.clientWidth / 2 - node.x * base * zoom;
    ty = viewport.clientHeight / 2 - node.y * base * zoom;
    paint();
  }
  function draw(animate = true) {
    hidePreview();
    cancelAnimationFrame(unfoldFrame); unfolding = false;
    width = 1500; height = 840;
    displayed = atlasMode === 'scaffold' ? graphLayout() : [
      {...naturalAtlasReactions[0], x:430, y:220},
      {...naturalAtlasReactions[1], x:430, y:620},
      {...atlasNode('sarpagine'), x:750, y:420},
      {...atlasNode('compound-sarpagine'), x:1130, y:420},
    ];
    edges = atlasMode === 'scaffold'
      ? displayed.filter(node => node.parent && displayed.some(parent => parent.id === node.parent)).map(node => [displayed.find(parent => parent.id === node.parent), node])
      : [[displayed[0], displayed[2]], [displayed[1], displayed[2]], [displayed[2], displayed[3]]];
    if (local && atlasSelection) {
      edges = edges.filter(pair => pair.some(node => node.id === atlasSelection));
      const ids = new Set([atlasSelection, ...edges.flat().map(node => node.id)]);
      displayed = displayed.filter(node => ids.has(node.id));
      const center = displayed.find(node => node.id === atlasSelection);
      if (center) { center.x = 750; center.y = 420; }
      const neighbors = displayed.filter(node => node.id !== atlasSelection);
      if (neighbors.length > 8) arrangeBranches(center, neighbors);
      else neighbors.forEach((node,i) => {
        const angle = -Math.PI / 2 + i * 2 * Math.PI / neighbors.length;
        node.x = 750 + Math.cos(angle)*380; node.y = 420 + Math.sin(angle)*260;
      });
    }
    if (local && displayed.length <= 8 && viewport.clientWidth < 500) {
      displayed.sort((a,b) => Number(b.id === atlasSelection) - Number(a.id === atlasSelection));
      displayed.forEach((node,i) => { node.x = 200; node.y = 75 + i * 150; });
    }
    world.style.width = `${width}px`; world.style.height = `${height}px`;
    world.dataset.dense = String(displayed.length > 22);
    world.className = `atlas-world atlas-${atlasMode}${local ? ' atlas-local' : ''}${local && displayed.length <= 8 ? ' atlas-local-cards' : ''}`;
    world.innerHTML = `<svg class="atlas-edges" width="${width}" height="${height}" aria-hidden="true">${edges.map(([a,b]) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${a.kind === 'reaction' || b.kind === 'reaction' ? 'synthetic-edge' : ''}" />`).join('')}</svg>` +
      displayed.map(node => `<button type="button" class="atlas-node atlas-${node.kind}" data-atlas-node="${node.id}" style="left:${node.x}px;top:${node.y}px;--node-color:${familyColor(node)}" aria-label="${escapeHTML(node.name)} (${node.kind})" aria-pressed="${node.id === atlasSelection}"><span>${escapeHTML(node.name)}${atlasChildren(node.id).length ? `<small>${atlasChildren(node.id).length} ${node.kind === 'scaffold' ? 'compounds' : 'groups'}</small>` : ''}</span></button>`).join('');
    main.querySelector('#atlas-local').disabled = !atlasSelection;
    main.querySelector('#atlas-local').setAttribute('aria-pressed', String(local));
    highlight();
    reset();
    if (animate) unfold();
  }
  function select(id, focus = true) {
    const node = atlasNode(id);
    if (!node) return;
    if (node.kind === 'reaction' && atlasMode !== 'synthetic') { atlasMode = 'synthetic'; mode.value = atlasMode; draw(); }
    if (atlasMode === 'synthetic' && !atlasHasSynthesis(id)) { atlasMode = 'scaffold'; mode.value = atlasMode; draw(); }
    atlasSelection = id;
    world.querySelectorAll('[data-atlas-node]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.atlasNode === id)));
    draw();
    main.querySelector('#atlas-local').disabled = false;
    highlight();
    renderDetail();
    if (focus) focusNode(id);
    if (node.kind === 'compound') {
      const detail = main.querySelector('#atlas-detail');
      detail.tabIndex = -1;
      detail.focus({preventScroll:true});
      detail.scrollIntoView({block:'start', behavior:motionPreference.matches ? 'instant' : 'smooth'});
    }
  }
  function renderDetail() {
    const node = atlasNode(atlasSelection);
    const trail = [];
    for (let entry = node; entry; entry = atlasNode(entry.parent)) trail.unshift(entry);
    main.querySelector('#atlas-breadcrumb').innerHTML = '<button class="text-button" data-atlas-world>World map</button>' + trail.map(entry => `<span aria-hidden="true"> / </span><button class="text-button" data-atlas-select="${entry.id}" ${entry.id === node.id ? 'aria-current="location"' : ''}>${escapeHTML(entry.name)}</button>`).join('');
    const detail = main.querySelector('#atlas-detail');
    detail.hidden = !node;
    if (!node) {
      detail.innerHTML = '';
      return;
    }
    const children = atlasChildren(node.id);
    detail.innerHTML = `<p class="atlas-kind">${node.kind}</p><h2>${escapeHTML(node.name)}</h2>
      ${node.image ? `<img class="atlas-structure" src="${node.image}" alt="${escapeHTML(node.name)} molecular structure">` : ''}
      <p>${escapeHTML(node.description)}</p>
      ${node.source ? `<a href="${node.source}" target="_blank" rel="noopener noreferrer">${node.coconutId ? `COCONUT · ${node.coconutId}` : `Structure record · PubChem CID ${node.cid}`} ↗</a>` : ''}
      ${node.recordFile ? '<div id="atlas-record" aria-live="polite">Loading database record…</div>' : ''}
      ${node.coconutId ? `<dl class="atlas-properties"><dt>Formula</dt><dd>${escapeHTML(node.formula)}</dd><dt>Molecular weight</dt><dd>${escapeHTML(node.molecularWeight)} g/mol</dd><dt>${node.classificationSource?.startsWith('Curated') ? 'Curated structural group' : 'NPClassifier class'}</dt><dd>${escapeHTML(node.classification)}</dd><dt>Superclass</dt><dd>${escapeHTML(node.superclass)}</dd></dl><details><summary>Structure data & provenance</summary><p>COCONUT ${coconutAtlasMetadata.release}; source annotation level ${node.annotationLevel}/5. Predicted classification; natural occurrence has not been independently verified here.</p><p>InChIKey: ${escapeHTML(node.inchiKey)}</p><code class="atlas-smiles">${escapeHTML(node.smiles)}</code></details>` : ''}
      ${children.length ? `<h3>${node.kind === 'family' ? 'Structural groups' : 'Compounds'}</h3><ul class="atlas-children">${children.map(child => `<li><button class="text-button" data-atlas-select="${child.id}">${escapeHTML(child.name)}</button></li>`).join('')}</ul>` : ''}
      ${atlasHasSynthesis(node.id) ? `<h3>Published synthetic connections</h3><p>Methods used in the cited sarpagine routes.</p><ul>${naturalAtlasReactions.map(reaction => `<li><button class="text-button" data-detail="${reaction.reactionId}">${reaction.name} →</button></li>`).join('')}</ul><p>Intramolecular palladium coupling is another key transformation in the 2000 route.</p><h3>Literature</h3><ul>${naturalAtlasPapers.map(paper => `<li><a href="${paper.url}" target="_blank" rel="noopener noreferrer">${paper.label} ↗</a></li>`).join('')}</ul><button class="text-button" id="atlas-show-synthetic">View synthetic connections</button>` : '<p class="catalog-note">Synthetic routes have not been curated for this entry yet.</p>'}`;
    if (node.recordFile) loadRecord(node, detail.querySelector('#atlas-record'));
  }
  async function loadRecord(node, container) {
    try {
      const response = await fetch(node.recordFile);
      if (!response.ok) throw new Error('Record unavailable');
      const record = await response.json();
      if (!container.isConnected) return;
      const fields = record.properties || record;
      const label = key => key.replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2');
      const table = entries => '<dl class="atlas-record-fields">' + entries.map(([key,value]) =>
        `<div><dt>${escapeHTML(label(key))}</dt><dd>${escapeHTML(String(value ?? '') || 'Not supplied')}</dd></div>`).join('') + '</dl>';
      const summaryKeys = record.properties
        ? ['MolecularFormula','MolecularWeight','IUPACName','ExactMass','XLogP','TPSA','HBondDonorCount','HBondAcceptorCount']
        : ['molecular_formula','molecular_weight','iupac_name','organisms','cas','collections'];
      const synonyms = record.synonyms;
      const references = typeof record.dois === 'string' ? record.dois.split('|').filter(Boolean) : [];
      container.innerHTML = table(summaryKeys.filter(key => fields[key] !== undefined).map(key => [key,fields[key]])) +
        (synonyms?.length ? `<details><summary>Synonyms</summary><p>${escapeHTML(Array.isArray(synonyms) ? synonyms.join(' · ') : synonyms.replaceAll('|',' · '))}</p></details>` : '') +
        (references.length ? `<details><summary>Literature (${references.length})</summary><ul>${references.map(doi => `<li><a href="https://doi.org/${encodeURIComponent(doi)}" target="_blank" rel="noopener noreferrer">${escapeHTML(doi)}</a></li>`).join('')}</ul></details>` : '') +
        `<details><summary>All imported database fields</summary>${table(Object.entries(fields))}</details><p><a href="${escapeHTML(node.recordFile)}" download>Download complete imported record (JSON)</a></p>`;
    } catch (error) {
      if (container.isConnected) {
        container.innerHTML = '<p>Could not load the database record.</p><button class="button secondary" type="button">Retry</button>';
        container.querySelector('button').addEventListener('click', () => loadRecord(node, container));
      }
    }
  }
  main.querySelector('.atlas-layout').addEventListener('click', event => {
    const node = event.target.closest('[data-atlas-node]');
    if (node && !suppressClick) select(node.dataset.atlasNode);
    suppressClick = false;
    if (event.target.closest('#atlas-local')) { local = !local; draw(); }
    const zoomButton = event.target.closest('[data-atlas-zoom]');
    if (zoomButton) zoomAt(Number(zoomButton.dataset.atlasZoom));
    if (event.target.closest('#atlas-reset')) { local = false; atlasMode = 'scaffold'; mode.value = atlasMode; atlasSelection = null; draw(); renderDetail(); }
    if (event.target.closest('#atlas-show-synthetic')) { local = false; atlasMode = 'synthetic'; mode.value = atlasMode; draw(); }
  });
  main.querySelectorAll('#atlas-breadcrumb, #atlas-detail, #atlas-results').forEach(container => container.addEventListener('click', event => {
    const button = event.target.closest('[data-atlas-select]');
    if (button) select(button.dataset.atlasSelect);
    if (event.target.closest('[data-atlas-world]')) { local = false; atlasMode = 'scaffold'; mode.value = atlasMode; atlasSelection = null; draw(); renderDetail(); }
  }));
  mode.addEventListener('change', () => { local = false; atlasMode = mode.value; atlasSelection = atlasMode === 'synthetic' ? 'sarpagine' : null; draw(); renderDetail(); });
  main.querySelector('#atlas-search').addEventListener('input', event => {
    const term = searchKey(event.target.value.trim());
    const results = main.querySelector('#atlas-results');
    results.hidden = !term;
    const matches = [...naturalAtlasCatalog, ...naturalAtlasReactions].filter(node => searchKey(`${node.name} ${node.databaseName || ''} ${(node.aliases || []).join(' ')} ${node.coconutId || ''} ${node.classification || ''}`).includes(term));
    results.innerHTML = term ? (matches.length ? `<p class="atlas-result-count">${matches.length} matches${matches.length > 30 ? ' · Showing the first 30; refine your search.' : ''}</p>` + matches.slice(0, 30).map(node => `<button class="button secondary" data-atlas-select="${node.id}">${escapeHTML(node.name)} <small>· ${node.kind}</small></button>`).join('') : '<p>No atlas entries found. Try a broader name.</p>') : '';
  });
  viewport.addEventListener('wheel', event => {
    event.preventDefault();
    hidePreview();
    const rect = viewport.getBoundingClientRect();
    zoomAt(Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * 0.003), event.clientX - rect.left, event.clientY - rect.top);
  }, {passive:false});
  world.addEventListener('pointerover', event => {
    const button = event.target.closest('[data-atlas-node]');
    if (button && !drag) {
      highlight(button.dataset.atlasNode); layoutLabels();
      if (event.pointerType !== 'touch') showPreview(button);
    }
  });
  world.addEventListener('pointerout', event => {
    if (!event.target.closest('[data-atlas-node]')?.contains(event.relatedTarget)) deferHidePreview();
    if (!drag && !event.relatedTarget?.closest?.('[data-atlas-node]')) { highlight(); layoutLabels(); }
  });
  world.addEventListener('focusin', event => { layoutLabels(); showPreview(event.target.closest('[data-atlas-node]')); });
  world.addEventListener('focusout', () => { layoutLabels(); deferHidePreview(); });
  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    hidePreview();
    if (unfolding) stopUnfold();
    const button = event.target.closest('[data-atlas-node]');
    suppressClick = false;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, distance:0, node:displayed.find(node => node.id === button?.dataset.atlasNode)};
    // Capture on the button for nodes so ordinary clicks retain their native target.
    (button || viewport).setPointerCapture(event.pointerId);
    if (!button) viewport.focus({preventScroll:true});
  });
  viewport.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    drag.distance += Math.abs(dx) + Math.abs(dy);
    if (drag.node) {
      drag.node.x += dx / (base * zoom); drag.node.y += dy / (base * zoom);
      updatePositions(); layoutLabels();
    } else { tx += dx; ty += dy; paint(); }
    drag.x = event.clientX; drag.y = event.clientY;
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type => viewport.addEventListener(type, () => {
    if (drag) suppressClick = drag.distance > 5;
    drag = null;
  }));
  viewport.addEventListener('keydown', event => {
    if (event.target !== viewport) return;
    const moves = {ArrowLeft:[60,0], ArrowRight:[-60,0], ArrowUp:[0,60], ArrowDown:[0,-60]};
    if (moves[event.key]) { event.preventDefault(); tx += moves[event.key][0]; ty += moves[event.key][1]; paint(); }
    if (['+','=','-'].includes(event.key)) { event.preventDefault(); zoomAt(event.key === '-' ? 0.74 : 1.35); }
    if (event.key === 'Home') { event.preventDefault(); reset(); }
  });
  draw(); renderDetail();
  if (atlasSelection) focusNode(atlasSelection);
  let lastWidth = viewport.clientWidth;
  const observer = new ResizeObserver(() => {
    if (lastWidth === viewport.clientWidth) return;
    lastWidth = viewport.clientWidth;
    if (unfolding) stopUnfold();
    if (local) draw(false); else reset();
    if (atlasSelection) focusNode(atlasSelection);
  });
  observer.observe(viewport);
  const handleMotionChange = () => { if (motionPreference.matches && unfolding) { stopUnfold(); layoutLabels(); } };
  motionPreference.addEventListener('change', handleMotionChange);
  atlasCleanup = () => { hidePreview(); preview.remove(); document.removeEventListener('keydown', dismissPreview); window.removeEventListener('scroll', hidePreview, true); window.removeEventListener('resize', hidePreview); cancelAnimationFrame(unfoldFrame); observer.disconnect(); motionPreference.removeEventListener('change', handleMotionChange); atlasCleanup = null; };
}
