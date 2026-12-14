// The shared building blocks and the methods that use them, for the landing
// page (index.html) and its film (film.html), so both tell the same story.
//
// BLOCKS are the eight maps, top to bottom, named for what they show, with the
// colour each is drawn in on the stack and on the film's map. METHODS are the
// cards of the landing page's scroll section and the chapters of the film: the
// method in plain words, where it comes from, its question, and the blocks it
// lights with their role in it. stack() draws the blocks as an isometric stack
// and light() highlights one method's blocks on it.
(function () {
  const NS = 'http://www.w3.org/2000/svg';

  const BLOCKS = [
    { id: 'plots',  name: 'Your farms or sites',            c: '#c2664a' },
    { id: 'forest', name: 'Forest and forest loss',         c: '#5f8a34' },
    { id: 'prot',   name: 'Protected areas',                c: '#5b7be0' },
    { id: 'kba',    name: 'Key places for species',         c: '#9a7fe0' },
    { id: 'land',   name: 'Indigenous and community lands', c: '#d08a45' },
    { id: 'intact', name: 'How intact nature is',           c: '#8fae5a' },
    { id: 'eco',    name: 'Ecoregions',                     c: '#3f9f98' },
    { id: 'carbon', name: 'Carbon stored in land',          c: '#9a6230' },
  ];

  const METHODS = [
    { id: 'blocks', fw: 'Shared building blocks', t: 'Eight global maps, kept once',
      p: 'Every method below reads from the same maps of forests, protected land, species and carbon.',
      lit: Object.fromEntries(BLOCKS.map((b) => [b.id, ''])) },
    { id: 'eudr', fw: 'Deforestation check', src: 'the EU Deforestation Regulation', from: 'EU Deforestation Regulation',
      t: 'Was this land forest at the end of 2020, and has it been cleared since?',
      p: 'European buyers of products such as cocoa, coffee and palm oil must show that their supply did not come from land cleared after 2020.',
      lit: { plots: 'what is checked', forest: 'forest in 2020 and loss since' } },
    { id: 'leap', fw: 'Sensitive locations', src: 'the Taskforce on Nature-related Financial Disclosures', from: 'Taskforce on Nature-related Financial Disclosures',
      t: 'Does this land overlap places that matter for nature or for people?',
      p: 'Overlap is a reason to look more closely at permits and land rights. It is not a finding of wrongdoing.',
      lit: { plots: 'what is checked', prot: 'overlap', kba: 'overlap', land: 'overlap' } },
    { id: 'msa', fw: 'Biodiversity intactness', src: 'GLOBIO mean species abundance', from: 'GLOBIO mean species abundance',
      t: 'How much of the original wildlife does this land still support?',
      p: 'The area of each plot is weighed by how far its wildlife has fallen below an undisturbed state.',
      lit: { plots: 'area', intact: 'intactness score' } },
    { id: 'glam', fw: 'Species loss from land use', src: 'the Life Cycle Initiative of the UN Environment Programme', from: 'UN Environment Programme Life Cycle Initiative',
      t: 'What share of species does farming this land put at risk?',
      p: 'The ecoregion and the type of farming pick a published factor. The type of farming is a choice, and it can change the answer by up to five times.',
      lit: { plots: 'area and type of farming', eco: 'looks up the factor' } },
    { id: 'carbon', fw: 'Carbon', src: 'the GHG Protocol land sector guidance', from: 'GHG Protocol land sector guidance',
      t: 'How much carbon was lost with the cleared forest?',
      p: 'Carbon on land cleared since 2020 is spread over twenty years and shared across the product grown there.',
      lit: { plots: 'area and harvest', forest: 'land cleared', carbon: 'carbon lost' } },
    { id: 'roles', fw: 'One map, many roles', t: 'The same map answers different questions',
      p: 'The forest map is the baseline for the deforestation check and the cleared area for carbon. Change it once and every method that uses it moves.',
      lit: { plots: 'in every method', forest: 'deforestation and carbon', intact: 'intactness', eco: 'species loss' } },
  ];

  // Isometric stack. Each block maps a 200 by 200 square onto a rhombus.
  const hexes = (seed) => {
    const out = [], r = 8, w = r * 1.732; let row = 0;
    for (let y = 0; y <= 208; y += r * 1.5, row++)
      for (let x = (row % 2 ? w / 2 : 0); x <= 208; x += w)
        out.push([x, y, (Math.sin(x * .071 * seed + y * .053 + seed) * Math.cos(y * .067 - x * .029 * seed) + 1) / 2]);
    return out;
  };
  const hexPath = (x, y, r) => {
    let d = '';
    for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; d += (i ? 'L' : 'M') + (x + r * Math.cos(a)).toFixed(1) + ' ' + (y + r * Math.sin(a)).toFixed(1); }
    return d + 'Z';
  };
  const shapes = {
    plots: '<path d="M40 50l30-6 8 26-32 6z M110 40l34 4-4 30-34-6z M60 120l40-8 6 30-40 6z M140 110l30 10-10 30-28-12z M95 165l28 2-2 24-28-2z"/>',
    prot: '<path d="M20 30C70 10 120 40 110 90S40 140 20 100z"/>',
    kba: '<path d="M120 20c40 0 70 30 60 70s-50 30-60 10-30-80 0-80z"/>',
    land: '<path d="M60 130c40-20 100-10 120 20s-20 50-70 40-80-40-50-60z"/>',
    eco: '<path d="M0 0H200V60C150 90 90 40 0 90z" opacity=".55"/><path d="M0 140C60 120 130 170 200 130V200H0z" opacity=".35"/>',
  };
  let made = 0;

  // stack(el, ids, labels): the blocks named in ids, top to bottom, with a name
  // and a role line beside each when labels is true. Colours come from the
  // page's --paper, --rule and --ink.
  function stack(el, ids, labels) {
    const gap = labels ? 54 : 46, W = labels ? 930 : 640, H = gap * (ids.length - 1) + 150, k = 's' + (made++);
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('role', 'img');
    s.innerHTML = ids.slice().reverse().map((id, ri) => {
      const i = ids.length - 1 - ri, l = BLOCKS.find((x) => x.id === id), y = 10 + i * gap, seed = 1 + BLOCKS.indexOf(l) * .37;
      const cells = id === 'plots' ? '' : hexes(seed).map(([x, y2, v]) => {
        const on = id === 'intact' || id === 'carbon' ? v : (id === 'forest' ? (v > .72 ? 1 : v * .35) : v * .25);
        return `<path d="${hexPath(x, y2, 7.4)}" fill="${l.c}" fill-opacity="${(.12 + on * .75).toFixed(2)}"/>`;
      }).join('');
      const extra = shapes[id] ? `<g fill="${l.c}" fill-opacity="${id === 'plots' ? 1 : .55}">${shapes[id]}</g>` : '';
      return `<g class="lay" data-id="${id}">
        <g transform="matrix(1.1 .32 -1.1 .32 ${labels ? 300 : 320} ${y})">
          <clipPath id="cl-${k}-${id}"><rect width="200" height="200" rx="6"/></clipPath>
          <rect width="200" height="200" rx="6" fill="var(--paper)" stroke="var(--rule)" stroke-width="1.5"/>
          <g clip-path="url(#cl-${k}-${id})">${cells}${extra}</g>
        </g>
        ${labels ? `<g transform="translate(526 ${y + 64})">
          <line x1="-10" y1="0" x2="8" y2="0" stroke="${l.c}" stroke-width="2"/>
          <text x="14" y="5" font-family="Bricolage Grotesque, sans-serif" font-weight="700" font-size="24" fill="var(--ink)">${l.name}</text>
          <text class="role" x="14" y="32" font-family="DM Mono, monospace" font-size="19" fill="${l.c}"></text>
        </g>` : ''}
      </g>`;
    }).join('');
    el.appendChild(s);
    return s;
  }

  // light(svg, lit, pull): show the blocks in lit at full strength with their
  // roles, dim the rest, and slide the lit ones out when pull is true.
  function light(svg, lit, pull) {
    svg.querySelectorAll('.lay').forEach((g) => {
      const r = lit[g.dataset.id], on = r !== undefined;
      g.style.opacity = on ? 1 : .12;
      g.style.transform = on && pull ? 'translateX(-34px)' : 'none';
      const role = g.querySelector('.role');
      if (role) role.textContent = r || '';
    });
  }

  window.NatureBlocks = { BLOCKS, METHODS, stack, light };
})();
