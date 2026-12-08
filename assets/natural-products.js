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
    <p class="intro">Explore natural product families, their scaffolds, and the reactions used to build them.</p>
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
        <p id="atlas-help">Drag background to pan · Drag nodes to arrange · Scroll to zoom · Select a node to highlight connections</p>
        <div class="atlas-legend"><span>● Family hub</span><span>○ Scaffold</span><span>· Compound</span><span>┄ Synthetic connection</span></div><p id="atlas-level" role="status"></p>
      </section>
      <aside id="atlas-detail" class="atlas-detail" aria-label="Selected atlas entry" aria-live="polite"></aside>
    </div>
    <p class="catalog-note">${naturalAtlasCatalog.filter(node => node.kind === 'family').length} families · ${naturalAtlasCatalog.filter(node => node.kind === 'compound').length} compounds · ${coconutAtlasMetadata.compoundCount} records from <a href="https://coconut.naturalproducts.net/download" target="_blank" rel="noopener noreferrer">COCONUT (${coconutAtlasMetadata.release}, CC0)</a>. Graph positions and distances are illustrative, not calculated similarity or biosynthetic pathways. Structural groups overlap; edges in the family map mean membership, not chemical transformations. Imported classifications: NPClassifier via COCONUT (predicted). Imported structures: RDKit from source SMILES; original examples: PubChem. This is a selected subset, not the full database. <a href="${coconutAtlasMetadata.citation}" target="_blank" rel="noopener noreferrer">COCONUT citation ↗</a>. Synthetic links are curated only for the sarpagine example.</p>`;
  const viewport = main.querySelector('#atlas-viewport');
  const world = main.querySelector('#atlas-world');
  const mode = main.querySelector('#atlas-mode');
  mode.value = atlasMode;
  let zoom = 1, base = 1, tx = 0, ty = 0, drag = null;
  const width = 1500, height = 840;
  let displayed = [], edges = [], local = false, suppressClick = false;
  function familyColor(node) {
    if (node.kind === 'reaction') return '#ca8f56';
    for (let entry = node; entry; entry = atlasNode(entry.parent)) {
      if (entry.color) return entry.color;
    }
    return '#929aaa';
  }
  function graphLayout() {
    const selected = atlasNode(atlasSelection);
    const center = selected?.kind === 'compound' ? atlasNode(selected.parent) : selected || atlasRoot;
    const children = atlasChildren(center.id);
    const nodes = [{...center, x:750, y:420}];
    const parent = atlasNode(center.parent) || (center.kind === 'family' ? atlasRoot : null);
    if (parent) nodes.push({...parent, parent:null, x:750, y:65});
    // Only one neighborhood is expanded at a time. All records remain searchable.
    children.forEach((child, i) => {
      const angle = -Math.PI / 2 + (i + 0.5) * 2 * Math.PI / children.length;
      const ring = children.length > 22 && i % 2 ? 0.67 : 1;
      nodes.push({...child, parent:center.id, x:750 + Math.cos(angle)*520*ring, y:420 + Math.sin(angle)*275*ring});
    });
    if (parent) nodes[0].parent = parent.id;
    return nodes;
  }
  function highlight(id = atlasSelection) {
    const connected = new Set(id ? [id] : displayed.map(node => node.id));
    edges.forEach(([a,b]) => { if (a.id === id) connected.add(b.id); if (b.id === id) connected.add(a.id); });
    world.querySelectorAll('[data-atlas-node]').forEach(button => {
      button.classList.toggle('is-dimmed', !connected.has(button.dataset.atlasNode));
      button.setAttribute('aria-pressed', String(button.dataset.atlasNode === atlasSelection));
    });
    world.querySelectorAll('line').forEach((line, i) => {
      const active = !id || edges[i].some(node => node.id === id);
      line.classList.toggle('is-dimmed', !active);
      line.classList.toggle('is-connected', !!id && active);
    });
  }
  function updatePositions() {
    displayed.forEach(node => {
      const button = world.querySelector(`[data-atlas-node="${node.id}"]`);
      button.style.left = `${node.x}px`; button.style.top = `${node.y}px`;
    });
    world.querySelectorAll('line').forEach((line, i) => {
      const [a,b] = edges[i];
      line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
      line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
    });
  }
  function paint() {
    world.style.setProperty('--atlas-scale', base * zoom);
    world.style.transform = `translate(${tx}px, ${ty}px) scale(${base * zoom})`;
    world.dataset.compact = String(base * zoom < 0.42);
    world.dataset.level = zoom >= 2.8 ? 'compounds' : zoom >= 1.5 ? 'scaffolds' : 'families';
    main.querySelector('#atlas-level').textContent = atlasMode === 'synthetic'
      ? 'Dashed lines: documented synthetic methods, not a step-by-step route.'
      : `${Math.round(zoom * 100)}% · ${local ? 'Local connections' : 'Connected family graph'} · Select a node to explore`;
    main.querySelector('[data-atlas-zoom="1.35"]').disabled = zoom >= 6;
    main.querySelector('[data-atlas-zoom="0.74"]').disabled = zoom <= 1;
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
  function draw() {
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
      neighbors.forEach((node,i) => {
        const angle = -Math.PI / 2 + i * 2 * Math.PI / neighbors.length;
        node.x = 750 + Math.cos(angle)*380; node.y = 420 + Math.sin(angle)*260;
      });
    }
    if (local && displayed.length <= 8 && viewport.clientWidth < 500) {
      displayed.sort((a,b) => Number(b.id === atlasSelection) - Number(a.id === atlasSelection));
      displayed.forEach((node,i) => { node.x = 200; node.y = 75 + i * 150; });
    }
    world.dataset.dense = String(displayed.length > 22);
    world.className = `atlas-world atlas-${atlasMode}${local ? ' atlas-local' : ''}${local && displayed.length <= 8 ? ' atlas-local-cards' : ''}`;
    world.innerHTML = `<svg class="atlas-edges" width="1500" height="840" aria-hidden="true">${edges.map(([a,b]) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${a.kind === 'reaction' || b.kind === 'reaction' ? 'synthetic-edge' : ''}" />`).join('')}</svg>` +
      displayed.map(node => `<button type="button" class="atlas-node atlas-${node.kind}" data-atlas-node="${node.id}" style="left:${node.x}px;top:${node.y}px;--node-color:${familyColor(node)}" aria-label="${escapeHTML(node.name)} (${node.kind})" aria-pressed="${node.id === atlasSelection}"><span>${escapeHTML(node.name)}${atlasChildren(node.id).length ? `<small>${atlasChildren(node.id).length} ${node.kind === 'scaffold' ? 'compounds' : 'groups'}</small>` : ''}</span></button>`).join('');
    main.querySelector('#atlas-local').disabled = !atlasSelection;
    main.querySelector('#atlas-local').setAttribute('aria-pressed', String(local));
    highlight();
    reset();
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
  }
  function renderDetail() {
    const node = atlasNode(atlasSelection);
    const trail = [];
    for (let entry = node; entry; entry = atlasNode(entry.parent)) trail.unshift(entry);
    main.querySelector('#atlas-breadcrumb').innerHTML = '<button class="text-button" data-atlas-world>World map</button>' + trail.map(entry => `<span aria-hidden="true"> / </span><button class="text-button" data-atlas-select="${entry.id}" ${entry.id === node.id ? 'aria-current="location"' : ''}>${escapeHTML(entry.name)}</button>`).join('');
    const detail = main.querySelector('#atlas-detail');
    if (!node) {
      detail.innerHTML = '<h2>Explore chemical space</h2><p>Choose a family to reveal its structural groups, then choose a group to explore individual compounds. Only one neighborhood is expanded at a time to keep the graph readable.</p><p>Drag nodes to arrange the graph, or choose Local graph after selecting an entry to isolate its neighborhood.</p><button class="text-button" data-atlas-select="sarpagine">Explore sarpagine →</button>';
      return;
    }
    const children = atlasChildren(node.id);
    detail.innerHTML = `<p class="atlas-kind">${node.kind}</p><h2>${escapeHTML(node.name)}</h2>
      ${node.image ? `<img class="atlas-structure" src="${node.image}" alt="${escapeHTML(node.name)} molecular structure">` : ''}
      <p>${escapeHTML(node.description)}</p>
      ${node.source ? `<a href="${node.source}" target="_blank" rel="noopener noreferrer">${node.coconutId ? `COCONUT · ${node.coconutId}` : `Structure record · PubChem CID ${node.cid}`} ↗</a>` : ''}
      ${node.coconutId ? `<dl class="atlas-properties"><dt>Formula</dt><dd>${escapeHTML(node.formula)}</dd><dt>Molecular weight</dt><dd>${escapeHTML(node.molecularWeight)} g/mol</dd><dt>NPClassifier class</dt><dd>${escapeHTML(node.classification)}</dd><dt>Superclass</dt><dd>${escapeHTML(node.superclass)}</dd></dl><details><summary>Structure data & provenance</summary><p>COCONUT ${coconutAtlasMetadata.release}; source annotation level ${node.annotationLevel}/5. Predicted classification; natural occurrence has not been independently verified here.</p><p>InChIKey: ${escapeHTML(node.inchiKey)}</p><code class="atlas-smiles">${escapeHTML(node.smiles)}</code></details>` : ''}
      ${children.length ? `<h3>${node.kind === 'family' ? 'Structural groups' : 'Compounds'}</h3><ul class="atlas-children">${children.map(child => `<li><button class="text-button" data-atlas-select="${child.id}">${escapeHTML(child.name)}</button></li>`).join('')}</ul>` : ''}
      ${atlasHasSynthesis(node.id) ? `<h3>Published synthetic connections</h3><p>Methods used in the cited sarpagine routes. Open a reaction to study its general mechanism.</p><ul>${naturalAtlasReactions.map(reaction => `<li><button class="text-button" data-detail="${reaction.reactionId}">${reaction.name} →</button></li>`).join('')}</ul><p>Intramolecular palladium coupling is another key transformation in the 2000 route.</p><h3>Literature</h3><ul>${naturalAtlasPapers.map(paper => `<li><a href="${paper.url}" target="_blank" rel="noopener noreferrer">${paper.label} ↗</a></li>`).join('')}</ul><button class="text-button" id="atlas-show-synthetic">View synthetic connections</button>` : '<p class="catalog-note">Synthetic routes have not been curated for this entry yet.</p>'}`;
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
    const matches = [...naturalAtlasCatalog, ...naturalAtlasReactions].filter(node => searchKey(`${node.name} ${node.coconutId || ''} ${node.classification || ''}`).includes(term));
    results.innerHTML = term ? (matches.length ? `<p class="atlas-result-count">${matches.length} matches${matches.length > 30 ? ' · Showing the first 30; refine your search.' : ''}</p>` + matches.slice(0, 30).map(node => `<button class="button secondary" data-atlas-select="${node.id}">${escapeHTML(node.name)} <small>· ${node.kind}</small></button>`).join('') : '<p>No atlas entries found. Try a broader name.</p>') : '';
  });
  viewport.addEventListener('wheel', event => {
    event.preventDefault();
    const rect = viewport.getBoundingClientRect();
    zoomAt(Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * 0.003), event.clientX - rect.left, event.clientY - rect.top);
  }, {passive:false});
  world.addEventListener('pointerover', event => {
    const button = event.target.closest('[data-atlas-node]');
    if (button && !drag) highlight(button.dataset.atlasNode);
  });
  world.addEventListener('pointerout', event => {
    if (!drag && !event.relatedTarget?.closest?.('[data-atlas-node]')) highlight();
  });
  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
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
      updatePositions();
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
    if (local) draw(); else reset();
    if (atlasSelection) focusNode(atlasSelection);
  });
  observer.observe(viewport);
  atlasCleanup = () => { observer.disconnect(); atlasCleanup = null; };
}
