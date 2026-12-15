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
const atlasNode = id => [...naturalAtlasNodes, ...naturalAtlasReactions].find(node => node.id === id);
const atlasChildren = id => naturalAtlasNodes.filter(node => node.parent === id);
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
      <label>Map mode<select id="atlas-mode"><option value="scaffold">Family & scaffold map</option><option value="synthetic">Synthetic connections</option></select></label>
      <label class="atlas-search">Find a family, scaffold or compound<input id="atlas-search" type="search" placeholder="Try sarpagine, taxane or vindoline" autocomplete="off" aria-controls="atlas-results"></label>
    </div>
    <div id="atlas-results" aria-live="polite" hidden></div>
    <nav id="atlas-breadcrumb" class="atlas-breadcrumb" aria-label="Atlas location"></nav>
    <div class="atlas-layout">
      <section class="atlas-canvas" aria-label="Interactive natural product map">
        <div class="atlas-controls"><button type="button" class="button secondary" data-atlas-zoom="1.35" aria-label="Zoom in">+</button><button type="button" class="button secondary" data-atlas-zoom="0.74" aria-label="Zoom out">−</button><button type="button" class="button secondary" id="atlas-reset">World map</button></div>
        <div id="atlas-viewport" tabindex="0" role="region" aria-label="Pan and zoom map" aria-describedby="atlas-help"><div id="atlas-world"></div></div>
        <p id="atlas-help">Drag to pan · Scroll or use + / − to zoom · Arrow keys pan when the map is focused</p>
        <p id="atlas-level" role="status"></p>
      </section>
      <aside id="atlas-detail" class="atlas-detail" aria-label="Selected atlas entry" aria-live="polite"></aside>
    </div>
    <p class="catalog-note">Starter atlas · 6 families · 13 representative compounds. Regions and distances are illustrative, not calculated similarity or biosynthetic pathways. Structural groups overlap; edges in the family map mean membership, not chemical transformations. Structure depictions: PubChem. Synthetic links are curated only for the sarpagine example.</p>`;
  const viewport = main.querySelector('#atlas-viewport');
  const world = main.querySelector('#atlas-world');
  const mode = main.querySelector('#atlas-mode');
  mode.value = atlasMode;
  let zoom = 1, base = 1, tx = 0, ty = 0, drag = null;
  const width = 1500, height = 840;
  let displayed = [];
  function paint() {
    world.style.setProperty('--atlas-scale', base * zoom);
    world.style.transform = `translate(${tx}px, ${ty}px) scale(${base * zoom})`;
    world.dataset.level = zoom >= 2.8 ? 'compounds' : zoom >= 1.5 ? 'scaffolds' : 'families';
    main.querySelector('#atlas-level').textContent = atlasMode === 'synthetic'
      ? 'Dashed lines: documented synthetic methods, not a step-by-step route.'
      : `${Math.round(zoom * 100)}% · ${zoom >= 2.8 ? 'Compound structures' : zoom >= 1.5 ? 'Scaffold labels' : 'Family overview'} · Select a node to explore`;
    main.querySelector('[data-atlas-zoom="1.35"]').disabled = zoom >= 6;
    main.querySelector('[data-atlas-zoom="0.74"]').disabled = zoom <= 1;
  }
  function reset() {
    zoom = 1;
    base = Math.min(viewport.clientWidth / width, viewport.clientHeight / height);
    tx = (viewport.clientWidth - width * base) / 2;
    ty = (viewport.clientHeight - height * base) / 2;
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
    zoom = atlasMode === 'synthetic' ? 1.5 : node.kind === 'family' ? 2 : node.kind === 'scaffold' ? 3.2 : 4;
    tx = viewport.clientWidth / 2 - node.x * base * zoom;
    ty = viewport.clientHeight / 2 - (node.y + (node.kind === 'family' ? 120 : 0)) * base * zoom;
    paint();
  }
  function draw() {
    displayed = atlasMode === 'scaffold' ? naturalAtlasNodes : [
      ...naturalAtlasReactions,
      {...atlasNode('sarpagine'), x:800, y:410},
      {...atlasNode('compound-sarpagine'), x:1180, y:410},
    ];
    world.className = `atlas-world atlas-${atlasMode}`;
    const edges = atlasMode === 'scaffold'
      ? naturalAtlasNodes.filter(node => node.parent).map(node => [atlasNode(node.parent), node])
      : [[displayed[0], displayed[2]], [displayed[1], displayed[2]], [displayed[2], displayed[3]]];
    world.innerHTML = `<svg class="atlas-edges" width="1500" height="840" aria-hidden="true">${edges.map(([a,b]) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" />`).join('')}</svg>` +
      (atlasMode === 'scaffold' ? naturalAtlasNodes.filter(node => node.kind === 'family').map(node => `<div class="atlas-region" style="left:${node.x - 220}px;top:${node.y - 32}px;--family-color:${node.color}"></div>`).join('') : '') +
      displayed.map(node => `<button type="button" class="atlas-node atlas-${node.kind}" data-atlas-node="${node.id}" style="left:${node.x}px;top:${node.y}px" aria-label="${escapeHTML(node.name)} (${node.kind})" aria-pressed="${node.id === atlasSelection}">
        ${node.image ? `<img src="${node.image}" alt="${escapeHTML(node.name)} molecular structure" draggable="false">` : ''}<span>${escapeHTML(node.name)}</span>
      </button>`).join('');
    reset();
  }
  function select(id, focus = true) {
    const node = atlasNode(id);
    if (!node) return;
    if (node.kind === 'reaction' && atlasMode !== 'synthetic') { atlasMode = 'synthetic'; mode.value = atlasMode; draw(); }
    if (atlasMode === 'synthetic' && !atlasHasSynthesis(id)) { atlasMode = 'scaffold'; mode.value = atlasMode; draw(); }
    atlasSelection = id;
    world.querySelectorAll('[data-atlas-node]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.atlasNode === id)));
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
      detail.innerHTML = '<h2>Explore chemical space</h2><p>Choose a colored family region, then zoom into scaffolds and individual compounds.</p><p>Use search to jump directly to an entry.</p><button class="text-button" data-atlas-select="sarpagine">Explore sarpagine →</button>';
      return;
    }
    const children = atlasChildren(node.id);
    detail.innerHTML = `<p class="atlas-kind">${node.kind}</p><h2>${escapeHTML(node.name)}</h2>
      ${node.image ? `<img class="atlas-structure" src="${node.image}" alt="${escapeHTML(node.name)} molecular structure">` : ''}
      <p>${escapeHTML(node.description)}</p>
      ${node.source ? `<a href="${node.source}" target="_blank" rel="noopener noreferrer">Structure record · PubChem CID ${node.cid} ↗</a>` : ''}
      ${children.length ? `<h3>${node.kind === 'family' ? 'Structural groups' : 'Representative compound'}</h3><ul>${children.map(child => `<li><button class="text-button" data-atlas-select="${child.id}">${escapeHTML(child.name)}</button></li>`).join('')}</ul>` : ''}
      ${atlasHasSynthesis(node.id) ? `<h3>Published synthetic connections</h3><p>Methods used in the cited sarpagine routes. Open a reaction to study its general mechanism.</p><ul>${naturalAtlasReactions.map(reaction => `<li><button class="text-button" data-detail="${reaction.reactionId}">${reaction.name} →</button></li>`).join('')}</ul><p>Intramolecular palladium coupling is another key transformation in the 2000 route.</p><h3>Literature</h3><ul>${naturalAtlasPapers.map(paper => `<li><a href="${paper.url}" target="_blank" rel="noopener noreferrer">${paper.label} ↗</a></li>`).join('')}</ul><button class="text-button" id="atlas-show-synthetic">View synthetic connections</button>` : '<p class="catalog-note">Synthetic routes have not been curated for this entry yet.</p>'}`;
  }
  main.querySelector('.atlas-layout').addEventListener('click', event => {
    const node = event.target.closest('[data-atlas-node]');
    if (node) select(node.dataset.atlasNode);
    const zoomButton = event.target.closest('[data-atlas-zoom]');
    if (zoomButton) zoomAt(Number(zoomButton.dataset.atlasZoom));
    if (event.target.closest('#atlas-reset')) { atlasMode = 'scaffold'; mode.value = atlasMode; atlasSelection = null; draw(); renderDetail(); }
    if (event.target.closest('#atlas-show-synthetic')) { atlasMode = 'synthetic'; mode.value = atlasMode; draw(); }
  });
  main.querySelectorAll('#atlas-breadcrumb, #atlas-detail, #atlas-results').forEach(container => container.addEventListener('click', event => {
    const button = event.target.closest('[data-atlas-select]');
    if (button) select(button.dataset.atlasSelect);
    if (event.target.closest('[data-atlas-world]')) { atlasMode = 'scaffold'; mode.value = atlasMode; atlasSelection = null; draw(); renderDetail(); }
  }));
  mode.addEventListener('change', () => { atlasMode = mode.value; atlasSelection = atlasMode === 'synthetic' ? 'sarpagine' : null; draw(); renderDetail(); });
  main.querySelector('#atlas-search').addEventListener('input', event => {
    const term = searchKey(event.target.value.trim());
    const results = main.querySelector('#atlas-results');
    results.hidden = !term;
    const matches = [...naturalAtlasNodes, ...naturalAtlasReactions].filter(node => searchKey(node.name).includes(term));
    results.innerHTML = term ? (matches.length ? matches.map(node => `<button class="button secondary" data-atlas-select="${node.id}">${escapeHTML(node.name)} <small>· ${node.kind}</small></button>`).join('') : '<p>No atlas entries found. Try a broader name.</p>') : '';
  });
  viewport.addEventListener('wheel', event => {
    event.preventDefault();
    const rect = viewport.getBoundingClientRect();
    zoomAt(Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * 0.003), event.clientX - rect.left, event.clientY - rect.top);
  }, {passive:false});
  viewport.addEventListener('pointerdown', event => {
    if (event.target.closest('button') || event.button !== 0) return;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY};
    viewport.setPointerCapture(event.pointerId);
    viewport.focus({preventScroll:true});
  });
  viewport.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    tx += event.clientX - drag.x; ty += event.clientY - drag.y;
    drag.x = event.clientX; drag.y = event.clientY; paint();
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type => viewport.addEventListener(type, () => { drag = null; }));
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
    lastWidth = viewport.clientWidth; reset();
    if (atlasSelection) focusNode(atlasSelection);
  });
  observer.observe(viewport);
  atlasCleanup = () => { observer.disconnect(); atlasCleanup = null; };
}
