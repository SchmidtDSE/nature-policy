// The shared building blocks and the methods that use them, for the landing
// page (index.html) and its film (film.html), so both tell the same story.
//
// BLOCKS are the eight maps, top to bottom, with the colour each is drawn in on
// the stack and on the film's map. METHODS are the cards of the landing page's
// scroll section and the chapters of the film: the framework's name (fw), the
// method in plain words (plain, shown only in the film), the card's title (t),
// its text (p) and the blocks it lights with their role in it. The two cards
// on the shared maps, blocks and roles, have no plain line. The film shows only
// the methods its storyboard names, so esrs and seea appear on the page alone. stack() draws the blocks as an isometric stack
// and light() highlights one method's blocks on it.
(function () {
  const NS = 'http://www.w3.org/2000/svg';

  const BLOCKS = [
    { id: 'plots',  name: 'Farm plots',                     c: '#c2664a' },
    { id: 'forest', name: 'Forest and forest loss',         c: '#5f8a34' },
    { id: 'prot',   name: 'Protected areas',                c: '#5b7be0' },
    { id: 'kba',    name: 'Key Biodiversity Areas',         c: '#9a7fe0' },
    { id: 'land',   name: 'Indigenous and community lands', c: '#d08a45' },
    { id: 'intact', name: 'Mean species abundance',         c: '#8fae5a' },
    { id: 'eco',    name: 'Ecoregions',                     c: '#3f9f98' },
    { id: 'carbon', name: 'Carbon density',                 c: '#9a6230' },
  ];

  const METHODS = [
    { id: 'blocks', fw: 'Shared maps', t: 'Global maps in the lab catalog',
      p: 'The frameworks below read the same global maps of forest, protected and community land, species abundance, ecoregions and carbon. The app reads each map from the lab’s open catalog.',
      lit: Object.fromEntries(BLOCKS.map((b) => [b.id, ''])) },
    { id: 'eudr', fw: 'EU Deforestation Regulation', plain: 'Deforestation check',
      t: 'Tree cover loss after 2020',
      p: 'The regulation requires that cocoa, coffee, oil palm, soy, cattle, rubber and wood placed on the EU market come from land that was not deforested after 31 December 2020. The app checks each plot for tree cover in 2020 and for tree cover loss since.',
      lit: { plots: 'what is checked', forest: 'forest in 2020 and loss since' } },
    { id: 'leap', fw: 'TNFD LEAP approach', plain: 'Locate and Evaluate',
      t: 'Sensitive locations and dependencies',
      p: 'TNFD asks a company to locate where it meets nature and to evaluate its dependencies and impacts there. The app checks each plot for overlap with protected areas and Indigenous and community lands, and lists the ENCORE ratings of what each commodity depends on and the pressures it drives. An overlap calls for a review of permits and land rights.',
      lit: { plots: 'what is checked', prot: 'overlap', land: 'overlap' } },
    { id: 'esrs', fw: 'ESRS E4 biodiversity and ecosystems', plain: 'EU sustainability reporting',
      t: 'Datapoints for a sustainability statement',
      p: 'Companies under the Corporate Sustainability Reporting Directive report land use change and the state of nature in their sustainability statements. The app gathers the datapoints that the other frameworks compute for the plots and places them in the revised standard.',
      lit: { plots: 'area', forest: 'land use change', intact: 'reported as an entity metric' } },
    { id: 'seea', fw: 'UN System of Environmental-Economic Accounting', plain: 'Ecosystem accounts',
      t: 'Extent and condition accounts',
      p: 'SEEA Ecosystem Accounting is the statistical standard for ecosystem extent and condition, and the Nature Positive state of nature metrics take their terms from it. The app enters the plots’ canopy area as extent and their mean species abundance as condition.',
      lit: { plots: 'area', forest: 'extent', intact: 'condition' } },
    { id: 'msa', fw: 'GLOBIO mean species abundance', plain: 'Biodiversity intactness',
      t: 'Intactness of the plots',
      p: 'GLOBIO models how far species abundance has fallen below an undisturbed state from maps of land use, roads, nitrogen deposition and climate. The app weighs each plot’s area by that loss. The Nature Positive guidance accepts such a pressure model only as a preparatory stand-in for ecosystem condition.',
      lit: { plots: 'area', intact: 'mean species abundance' } },
    { id: 'glam', fw: 'UNEP GLAM life cycle factors', plain: 'Species loss from land use',
      t: 'Potential species loss',
      p: 'Life cycle assessment counts the share of species that a year of land use could eventually remove. The ecoregion and the land use class pick a published factor. The class is a setting, and in our tests it changes the result by up to five times.',
      lit: { plots: 'area and land use class', eco: 'looks up the factor' } },
    { id: 'carbon', fw: 'GHG Protocol land sector guidance', plain: 'Land use change emissions',
      t: 'Carbon lost with cleared forest',
      p: 'The guidance counts emissions from recent land clearing in a company’s greenhouse gas inventory. The app takes the carbon on land cleared since 2020, spreads it over twenty years and divides it among the product grown there.',
      lit: { plots: 'area and harvest', forest: 'land cleared', carbon: 'carbon lost' } },
    { id: 'roles', fw: 'Shared maps', t: 'One map in several frameworks',
      p: 'The forest map gives the 2020 baseline for the EUDR check, the extent entry in SEEA and the cleared area for carbon. A change to that map therefore moves every framework that reads it.',
      lit: { plots: 'in every framework', forest: 'EUDR, SEEA and carbon', intact: 'GLOBIO, SEEA and ESRS', eco: 'GLAM' } },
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
