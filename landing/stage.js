// The map behind the landing page's scroll section and its film. The site
// serves this folder at its root and app/ at /screen/, so the example plots
// are read from the app's own copy.
//
// createStage(container, {capture}) builds a MapLibre map over satellite imagery
// with every layer the plot screen reads, all hidden. setState({key: opacity})
// shows them. The scroll section (index.html) and the film page (film.html)
// both take their states and cameras from storyboard.json, so the page and the
// film always show the same thing.
//
// Rasters come from the lab's titiler over the catalog's COGs. Boundaries come
// from the catalog's PMTiles. The URLs are those in app/layers-input.json's
// STAC collections.
(function () {
  const S3 = 'https://s3-west.nrp-nautilus.io';
  const TITILER = 'https://titiler.nrp-nautilus.io';
  // Raster tiles go through the retry:// protocol below, since titiler can
  // answer a busy moment with a 504 and MapLibre never asks for a tile again.
  const cog = (url, q) => `retry://${TITILER.slice(8)}/cog/tiles/WebMercatorQuad/{z}/{x}/{y}.png?url=${encodeURIComponent(url)}&${q}`;

  // Loss year 1 to 20 is 2001 to 2020; 21 to 25 is 2021 to 2025.
  const lossMap = {};
  for (let y = 1; y <= 20; y++) lossMap[y] = [214, 196, 160, 190];
  for (let y = 21; y <= 25; y++) lossMap[y] = [232, 72, 34, 255];

  // Each state key, with its legend name and colour. index.html names the same
  // maps in its cards, with the same colours.
  const KEYS = {
    plots:  { name: 'Your farms or sites', color: '#c2664a' },
    cover:  { name: 'Forest in 2000', color: '#5f8a34' },
    loss:   { name: 'Forest cleared since 2020', color: '#e84822', note: 'cleared before 2021 in pale tan' },
    wdpa:   { name: 'Protected areas', color: '#5b7be0' },
    kba:    { name: 'Key places for species', color: '#9a7fe0' },
    land:   { name: 'Indigenous and community lands', color: '#d08a45' },
    msa:    { name: 'How intact nature is', color: '#9fc46a', note: 'darker green is more intact' },
    eco:    { name: 'Ecoregions', color: '#3f9f98' },
    carbon: { name: 'Carbon stored in land', color: '#9a6230', note: 'darker is more carbon' },
    grid:   { name: 'The shared hexagon grid', color: '#ffffff' },
  };
  // The colours match the blocks of blocks.js, so the film's map and its stack agree.

  // In drawing order: cleared forest goes on top so it shows over carbon.
  const RASTERS = {
    cover:  cog(`${S3}/public-forest-change/tree-cover-loss/tree-cover-2000-cog.tif`, 'rescale=0,100&colormap_name=greens'),
    msa:    cog(`${S3}/public-globio/globio-msa-2015-overall-cog.tif`, 'rescale=0,1&colormap_name=ylgn'),
    carbon: cog(`${S3}/public-carbon/v2/cogs/vulnerable_c_total_2018.tif`, 'rescale=0,300&colormap_name=ylorbr'),
    loss:   cog(`${S3}/public-forest-change/tree-cover-loss/loss-year-cog.tif`, 'colormap=' + encodeURIComponent(JSON.stringify(lossMap))),
  };
  // The forest layers cover 60 degrees south to 80 north; no tiles are asked for outside.
  const BOUNDS = { cover: [-180, -60, 180, 80], loss: [-180, -60, 180, 80] };
  const OPACITY = { cover: 0.45, loss: 0.85, msa: 0.85, carbon: 0.75 };
  const VECTORS = {
    wdpa: { url: `${S3}/public-wdpa/wdpa-june-2026.pmtiles`, layer: 'wdpa-june-2026' },
    kba:  { url: `${S3}/public-kba/kba-2026-03/sites.pmtiles`, layer: 'sites' },
    land: { url: `${S3}/public-indigenous/landmark/iplc-poly.pmtiles`, layer: 'iplc-poly' },
    eco:  { url: `${S3}/public-ecoregion/ecoregion.pmtiles`, layer: 'ecoregion' },
  };
  // Fill opacity at full strength for each vector layer.
  const FILL = { wdpa: 0.32, kba: 0.32, land: 0.32, eco: 0.42 };

  let protocol = false;

  function createStage(container, opts = {}) {
    const capture = !!opts.capture;
    if (!protocol) {
      maplibregl.addProtocol('pmtiles', new pmtiles.Protocol().tile);
      // Fetch over https, retrying server errors up to five times with backoff.
      maplibregl.addProtocol('retry', async (params, abort) => {
        const url = 'https://' + params.url.slice(8);
        for (let i = 0; ; i++) {
          const r = await fetch(url, { signal: abort.signal });
          if (r.ok) return { data: await r.arrayBuffer() };
          if (r.status < 500 || i >= 4) throw new Error(`${r.status} ${url}`);
          await new Promise((ok) => setTimeout(ok, 500 * 2 ** i));
        }
      });
      protocol = true;
    }
    if (typeof container === 'string') container = document.getElementById(container);
    const map = new maplibregl.Map({
      container,
      center: [20, 0], zoom: 1.5,
      fadeDuration: capture ? 0 : 300,
      interactive: !!opts.interactive,
      attributionControl: { compact: true },
      canvasContextAttributes: { preserveDrawingBuffer: capture, antialias: true },
      style: {
        version: 8,
        sources: {
          dem: {
            type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 13,
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            attribution: 'Terrain: Mapzen, AWS Open Data',
          },
          imagery: {
            type: 'raster', tileSize: 256, maxzoom: 17,
            tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
            attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
          },
        },
        sky: {
          'sky-color': '#0b1420', 'horizon-color': '#2a3540', 'fog-color': '#141a1f',
          'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.8, 'atmosphere-blend': 0.7,
        },
        layers: [
          { id: 'bg', type: 'background', paint: { 'background-color': '#05080a' } },
          { id: 'imagery', type: 'raster', source: 'imagery',
            paint: { 'raster-brightness-max': 0.72, 'raster-saturation': -0.35, 'raster-fade-duration': capture ? 0 : 300 } },
        ],
      },
    });

    let state = {};
    const ready = new Promise((resolve) => map.on('load', async () => {
      if (opts.globe) map.setProjection({ type: 'globe' });
      if (opts.terrain) map.setTerrain({ source: 'dem', exaggeration: 1.5 });
      const attrib = {
        cover: 'Hansen Global Forest Change v1.13', loss: 'Hansen Global Forest Change v1.13',
        msa: 'GLOBIO 4 MSA 2015', carbon: 'Conservation International 2018',
        wdpa: 'WDPA', kba: 'Key Biodiversity Areas', land: 'LandMark', eco: 'RESOLVE Ecoregions 2017',
      };
      for (const [k, tiles] of Object.entries(RASTERS)) {
        map.addSource(k, { type: 'raster', tiles: [tiles], tileSize: 256, maxzoom: 13, attribution: attrib[k], ...(BOUNDS[k] ? { bounds: BOUNDS[k] } : {}) });
        map.addLayer({ id: k, type: 'raster', source: k, layout: { visibility: 'none' },
          paint: { 'raster-opacity': 0, 'raster-fade-duration': capture ? 0 : 300, 'raster-resampling': 'nearest' } });
      }
      for (const [k, v] of Object.entries(VECTORS)) {
        map.addSource(k, { type: 'vector', url: `pmtiles://${v.url}`, attribution: attrib[k] });
        // Ecoregions get one of five teal and sage tones, so neighbours differ.
        const fill = k === 'eco'
          ? ['match', ['%', ['length', ['to-string', ['get', 'ECO_NAME']]], 5],
              0, '#58c4bc', 1, '#8fb86a', 2, '#3f8f8a', 3, '#c4b47a', '#7fb0d0']
          : KEYS[k].color;
        map.addLayer({ id: `${k}-fill`, type: 'fill', source: k, 'source-layer': v.layer, layout: { visibility: 'none' },
          paint: { 'fill-color': fill, 'fill-opacity': 0 } });
        map.addLayer({ id: `${k}-line`, type: 'line', source: k, 'source-layer': v.layer, layout: { visibility: 'none' },
          paint: { 'line-color': k === 'eco' ? '#e8fff9' : KEYS[k].color, 'line-width': k === 'eco' ? 2.6 : 2, 'line-opacity': 0 } });
      }
      const plots = await fetch(opts.plots || 'screen/data/example-plots.geojson').then((r) => r.json());
      const centres = { type: 'FeatureCollection', features: plots.features.map((f) => {
        const ring = f.geometry.coordinates[0], n = ring.length - 1;
        let x = 0, y = 0; for (let i = 0; i < n; i++) { x += ring[i][0]; y += ring[i][1]; }
        return { type: 'Feature', properties: f.properties, geometry: { type: 'Point', coordinates: [x / n, y / n] } };
      }) };
      map.addSource('plots', { type: 'geojson', data: plots });
      map.addSource('plot-pts', { type: 'geojson', data: centres });
      map.addLayer({ id: 'plots-fill', type: 'fill', source: 'plots', paint: { 'fill-color': KEYS.plots.color, 'fill-opacity': 0 } });
      map.addLayer({ id: 'plots-line', type: 'line', source: 'plots', paint: { 'line-color': '#fff', 'line-width': 2.5, 'line-opacity': 0 } });
      // Plots of a few hectares vanish below zoom 13, so a ring marks each one there.
      map.addLayer({ id: 'plots-pt', type: 'circle', source: 'plot-pts', maxzoom: 13.5,
        paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 5, 12, 9], 'circle-color': 'rgba(0,0,0,0)',
                 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5, 'circle-opacity': 0, 'circle-stroke-opacity': 0 } });
      map.addLayer({ id: 'plots-dot', type: 'circle', source: 'plot-pts', maxzoom: 13.5,
        paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3, 12, 5], 'circle-color': KEYS.plots.color, 'circle-opacity': 0 } });
      // The H3 resolution-7 cells (about 5 km²) around the Peru plots, as the
      // shared grid every map is cut into. Needs h3-js; skipped without it.
      if (window.h3 && opts.gridBox) {
        const [w, sth, e, n] = opts.gridBox;
        const cells = h3.polygonToCells([[sth, w], [sth, e], [n, e], [n, w], [sth, w]], 7);
        const grid = { type: 'FeatureCollection', features: cells.map((c) => ({ type: 'Feature', properties: {},
          geometry: { type: 'LineString', coordinates: h3.cellToBoundary(c, true) } })) };
        map.addSource('grid', { type: 'geojson', data: grid });
        map.addLayer({ id: 'grid', type: 'line', source: 'grid', layout: { visibility: 'none' },
          paint: { 'line-color': '#fff', 'line-width': 1.1, 'line-opacity': 0 } }, 'plots-fill');
      }
      // Start with the credits folded behind their button, except in a film.
      if (!capture) container.querySelector?.('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      resolve(true);
    }));

    function setState(st) {
      state = { ...state, ...st };
      for (const k of Object.keys(KEYS)) {
        const o = Math.max(0, Math.min(1, +(state[k] || 0)));
        const vis = o > 0.001 ? 'visible' : 'none';
        if (RASTERS[k]) {
          map.setLayoutProperty(k, 'visibility', vis);
          map.setPaintProperty(k, 'raster-opacity', o * OPACITY[k]);
        } else if (VECTORS[k]) {
          map.setLayoutProperty(`${k}-fill`, 'visibility', vis);
          map.setLayoutProperty(`${k}-line`, 'visibility', vis);
          map.setPaintProperty(`${k}-fill`, 'fill-opacity', o * FILL[k]);
          map.setPaintProperty(`${k}-line`, 'line-opacity', o * 0.95);
        } else if (k === 'grid') {
          if (!map.getLayer('grid')) continue;
          map.setLayoutProperty('grid', 'visibility', vis);
          map.setPaintProperty('grid', 'line-opacity', o * 0.7);
        } else if (k === 'plots') {
          map.setPaintProperty('plots-fill', 'fill-opacity', o * 0.35);
          map.setPaintProperty('plots-line', 'line-opacity', o);
          map.setPaintProperty('plots-pt', 'circle-stroke-opacity', o);
          map.setPaintProperty('plots-dot', 'circle-opacity', o);
        }
      }
    }

    // Resolves once every tile is loaded and the current state is drawn.
    async function frameReady() {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      while (!(map.loaded() && map.areTilesLoaded() && !map.isMoving())) await sleep(30);
      await new Promise((r) => { map.once('render', () => requestAnimationFrame(() => r())); map.triggerRepaint(); });
    }

    return { map, ready, setState, frameReady, getState: () => ({ ...state }) };
  }

  // The storyboard's shots with the state each one starts from and ends on, as
  // glen-videos' storyboard recorder computes them: "set" applies at a shot's
  // first frame and "fade" runs from its first value to its last.
  function planShots(board) {
    let state = { ...(board.state || {}) }, start = 0;
    return board.shots.map((shot) => {
      state = { ...state, ...(shot.set || {}) };
      const s = { ...shot, start, state0: { ...state } };
      for (const [k, f] of Object.entries(shot.fade || {})) state[k] = f[1];
      s.state1 = { ...state };
      start += shot.seconds;
      return s;
    });
  }

  window.NatureStage = { createStage, planShots, KEYS };
})();
