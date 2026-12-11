/**
 * eudr.js — app code for the plot screen (a plugin the app lists by URL).
 *
 * 1. The notice. A first-visit dialog that must be acknowledged, shown again
 *    whenever NOTICE_VERSION changes, and a one-line footer that stays.
 * 2. Per-plot tokens. glen's uploaded-area subject gives the report the
 *    area's cells ({{SHAPE}}) but not which plot each cell belongs to. This
 *    plugin keeps the uploaded features and builds two tokens:
 *      {{PLOTS}}      SQL with h0, h8, h10 and grp (the plot id), one plot per
 *                     feature, filled with H3 resolution-10 cells by glen's
 *                     own helper (app/shape-area.js);
 *      {{PLOT_ATTRS}} SQL with plot, supplier, commodity, polygon_ha and
 *                     tonnes (annual volume, from a column such as tonnes,
 *                     or NULL);
 *      {{H0}}         a filter on the hive partition column, h0 IN (...),
 *                     listing the resolution-0 cells of the plots' vertices.
 *                     With literal values DuckDB opens only those partition
 *                     files, instead of reading the footer of all 122.
 *    A drawn area is one plot, "Drawn area", and its {{H0}} is TRUE.
 * 3. The plot map. The card type `plot-status` takes the screen's rows (the
 *    section query it names, so the screen is not run twice), shows the
 *    count of plots by status, and colours the uploaded plots on the map by
 *    status. Clicking a plot shows its row.
 * 4. The GLAM 1.0 factor table. The plugin fetches it from its Zenodo record
 *    and gives it to the in-browser SQL engine as /upload/glam-cf-domain.csv,
 *    converted from Latin-1 to UTF-8, so queries read it as {{GLAM_CF}}.
 */

const GLEN = 'https://cdn.jsdelivr.net/gh/SchmidtDSE/glen@v5.1.1';
const GEO_QUERY_WASM = 'https://cdn.jsdelivr.net/gh/SchmidtDSE/geo-query-wasm@v0.8.0';
export const GLAM_CF_URL = 'https://zenodo.org/api/records/10114493/files/CF_domain.csv/content';
const GLAM_CF_NAME = 'glam-cf-domain.csv';
const NOTICE_VERSION = '2026-12-11';
const NOTICE_KEY = 'eudr-notice-accepted';

export const NOTICE_HTML = `
<p><strong>This is an academic research tool.</strong> It is not a compliance certification, an audit or legal advice, and it does not determine whether any product, plot or company complies with the EU Deforestation Regulation or any other law or standard.</p>
<p>Its results are calculations from global maps, each of which has known errors, and from the choices listed under Assumptions. Every calculation, dataset and assumption is shown so that you, or anyone else, can check it.</p>
<p>Some datasets have their own terms of use, listed under Data, and those terms apply to your use of the results. Carbon, protected area and Key Biodiversity Area data are licensed for non-commercial use.</p>
<p>The plots you upload stay in your browser. The queries run in your browser and read only public data.</p>`;

const FOOTER_TEXT = 'Academic research tool. Not a compliance certification or legal advice.';

const ID_COLUMNS = ['plot_id', 'plotid', 'plot', 'id', 'name', 'farm_id'];
const SUPPLIER_COLUMNS = ['supplier', 'cooperative', 'producer', 'owner'];
const COMMODITY_COLUMNS = ['commodity', 'crop', 'product'];
// Annual volume in tonnes. A value that is not a number is read as missing.
const VOLUME_COLUMNS = ['tonnes', 'tonnage', 'volume_t', 'quantity_t', 'volume', 'quantity'];
const sqlNumber = (v) => {
    const n = Number(String(v ?? '').replace(/,/g, ''));
    return v != null && String(v).trim() !== '' && Number.isFinite(n) && n > 0 ? String(n) : 'NULL';
};

const sqlText = s => `'${String(s ?? '').replace(/'/g, "''")}'`;
const pick = (props, names) => {
    const keys = Object.keys(props || {});
    for (const n of names) {
        const k = keys.find(x => x.toLowerCase() === n);
        if (k && props[k] != null && String(props[k]).trim() !== '') return String(props[k]).trim();
    }
    return null;
};

function showNotice(doc, { force = false } = {}) {
    if (!force) {
        try { if (localStorage.getItem(NOTICE_KEY) === NOTICE_VERSION) return; } catch { /* private mode */ }
    }
    const wrap = doc.createElement('div');
    wrap.className = 'eudr-notice';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'eudr-notice-title');
    wrap.innerHTML = `
      <div class="eudr-notice-box">
        <h2 id="eudr-notice-title">Notice</h2>
        ${NOTICE_HTML}
        <button type="button" class="eudr-notice-ok">I understand</button>
      </div>`;
    doc.body.appendChild(wrap);
    const ok = wrap.querySelector('.eudr-notice-ok');
    ok.addEventListener('click', () => {
        try { localStorage.setItem(NOTICE_KEY, NOTICE_VERSION); } catch { /* private mode */ }
        wrap.remove();
    });
    ok.focus();
}

function addFooter(doc) {
    const bar = doc.createElement('div');
    bar.className = 'eudr-footer';
    bar.innerHTML = `${FOOTER_TEXT} <a href="#" class="eudr-footer-link">Read the notice</a>`;
    bar.querySelector('a').addEventListener('click', (e) => { e.preventDefault(); showNotice(doc, { force: true }); });
    doc.body.appendChild(bar);
}

const CSS = `
.eudr-notice { position: fixed; inset: 0; z-index: 10000; background: rgba(0,0,0,0.55);
  display: flex; align-items: center; justify-content: center; padding: 16px; }
.eudr-notice-box { max-width: 560px; background: var(--glen-surface, #fff); color: var(--glen-text, #222);
  border-radius: 8px; padding: 20px 24px; box-shadow: 0 8px 32px rgba(0,0,0,0.3); font-size: 14px; line-height: 1.45; }
.eudr-notice-box h2 { margin: 0 0 8px; font-size: 18px; }
.eudr-notice-ok { margin-top: 8px; padding: 8px 16px; border: 0; border-radius: 4px;
  background: var(--glen-primary, #2e6b3a); color: #fff; font-size: 14px; cursor: pointer; }
.eudr-footer { position: fixed; left: 8px; bottom: 6px; z-index: 900; max-width: calc(100vw - 16px);
  background: rgba(255,255,255,0.92); color: #333; font-size: 12px; padding: 3px 8px; border-radius: 4px; }
.eudr-footer a { color: inherit; }
.eudr-status-legend { list-style: none; margin: 0; padding: 0; font-size: 14px; }
.eudr-status-legend li { display: flex; align-items: center; gap: 8px; margin: 4px 0; }
.eudr-status-legend button { display: flex; align-items: center; gap: 8px; border: 0; background: none; padding: 2px 0;
  font: inherit; color: inherit; cursor: pointer; text-align: left; }
.eudr-status-legend button:hover { text-decoration: underline; }
.eudr-swatch { display: inline-block; width: 14px; height: 14px; border-radius: 3px; }
.eudr-status-note { margin: 8px 0 0; font-size: 13px; color: var(--glen-muted, #555); }
.eudr-popup { font-size: 13px; }
.eudr-popup-sub { margin-top: 6px; font-weight: 600; color: #555; }
.eudr-popup table { margin-top: 4px; border-collapse: collapse; }
.eudr-popup th { text-align: left; font-weight: 500; padding: 1px 8px 1px 0; color: #555; }
`;

/**
 * Fetch the GLAM factor table once and give it to every SQL worker the page
 * starts. The browser's DuckDB may read only the catalog's buckets, so the
 * table reaches it as a file, as an upload does.
 */
function giveGlamFactors(sqlWorker) {
    let text = null;
    const load = async () => {
        if (text === null) {
            const res = await fetch(GLAM_CF_URL);
            if (!res.ok) throw new Error(`GLAM factors: HTTP ${res.status}`);
            text = new TextDecoder('latin1').decode(await res.arrayBuffer());
        }
        return text;
    };
    const give = async (worker) => {
        try {
            const [{ addFile }, csv] = await Promise.all([import(`${GEO_QUERY_WASM}/src/files.js`), load()]);
            await addFile(worker, new Blob([csv], { type: 'text/csv' }), GLAM_CF_NAME);
        } catch (err) {
            console.warn('[eudr] Could not give the GLAM factors to the SQL worker:', err?.message || err);
        }
    };
    sqlWorker.onStart(give);
    Promise.resolve(sqlWorker.get()).then(give);
}

/** Screen statuses, in legend order, by the start of their text. */
const STATUSES = [
    { key: 'loss', prefix: 'Tree cover loss', color: '#b3261e' },
    { key: 'clear', prefix: 'No loss', color: '#2e7d32' },
    { key: 'open', prefix: 'Little tree cover', color: '#9e9e9e' },
];
// Plots with no screen result: the screen is running, or another metric is in focus.
const PENDING_COLOR = '#1565c0';
const statusOf = (text) => STATUSES.find(st => String(text || '').startsWith(st.prefix)) || null;

/** The legend of statuses with their counts, drawn in the report card. */
function renderStatusCard(body, rows, { escapeHtml }, onPick) {
    const counts = new Map();
    for (const r of rows) counts.set(r.status, (counts.get(r.status) || 0) + 1);
    const items = [...counts.entries()]
        .sort((a, b) => STATUSES.indexOf(statusOf(a[0])) - STATUSES.indexOf(statusOf(b[0])))
        .map(([text, n]) => `<li><button type="button" data-status="${escapeHtml(text)}"><span class="eudr-swatch" style="background:${statusOf(text)?.color || '#666'}"></span>${escapeHtml(text)}: ${n} ${n === 1 ? 'plot' : 'plots'}</button></li>`);
    body.innerHTML = `<ul class="eudr-status-legend">${items.join('')}</ul>
      <p class="eudr-status-note">The map colours each plot by its status. Click a status to zoom to its plots, and click a plot to see its results.</p>`;
    body.querySelectorAll('button[data-status]').forEach(b => b.addEventListener('click', () => onPick?.(b.dataset.status)));
}

/**
 * The uploaded plots as a MapLibre layer of the app's own, coloured by the
 * screen's status. show(features, rows) draws them; rows null means the
 * screen has not finished, and the plots are drawn in a neutral colour.
 */
function createPlotMap(map) {
    const SRC = 'eudr-plots';
    let rowsByPlot = new Map();
    let featuresById = new Map();
    let popup = null;
    const ready = () => map && (map.isStyleLoaded() || map.loaded());
    const ensure = () => {
        if (map.getSource(SRC)) return;
        map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        const color = ['coalesce', ['get', 'color'], PENDING_COLOR];
        map.addLayer({ id: `${SRC}-fill`, type: 'fill', source: SRC, paint: { 'fill-color': color, 'fill-opacity': 0.35 } });
        map.addLayer({ id: `${SRC}-casing`, type: 'line', source: SRC, paint: { 'line-color': '#ffffff', 'line-width': 5 } });
        map.addLayer({ id: `${SRC}-line`, type: 'line', source: SRC, paint: { 'line-color': color, 'line-width': 2.5 } });
        // Plots of a few hectares vanish when zoomed out, so a dot marks each one there.
        map.addSource(`${SRC}-pts`, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({
            id: `${SRC}-dot`, type: 'circle', source: `${SRC}-pts`, maxzoom: 13,
            paint: { 'circle-color': color, 'circle-radius': 6, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 },
        });
        const onClick = (e) => {
            const id = e.features?.[0]?.properties?.plot;
            const row = rowsByPlot.get(id);
            const attrs = featuresById.get(id)?.properties || {};
            const Popup = globalThis.maplibregl?.Popup;
            if (!Popup) return;
            popup?.remove();
            popup = new Popup({ maxWidth: '320px' }).setLngLat(e.lngLat).setHTML(plotPopup(id, row, attrs)).addTo(map);
        };
        for (const id of [`${SRC}-fill`, `${SRC}-dot`]) {
            map.on('click', id, onClick);
            map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
            map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
        }
    };
    const draw = (features, rows) => {
        ensure();
        rowsByPlot = new Map((rows || []).map(r => [r.plot, r]));
        featuresById = new Map(features.map(f => [f.properties.__plot, f]));
        const data = {
            type: 'FeatureCollection',
            features: features.map(f => {
                const row = rowsByPlot.get(f.properties.__plot);
                return {
                    type: 'Feature',
                    geometry: f.geometry,
                    properties: { plot: f.properties.__plot, ...(row ? { color: statusOf(row.status)?.color || '#666' } : {}) },
                };
            }),
        };
        map.getSource(SRC).setData(data);
        map.getSource(`${SRC}-pts`).setData({
            type: 'FeatureCollection',
            features: data.features.map(f => ({ type: 'Feature', geometry: { type: 'Point', coordinates: centre(f.geometry) }, properties: f.properties })),
        });
        for (const id of [`${SRC}-fill`, `${SRC}-casing`, `${SRC}-line`, `${SRC}-dot`]) map.moveLayer(id);
    };
    return {
        show(features, rows) {
            if (!map) return;
            if (ready()) draw(features, rows);
            else map.once('idle', () => draw(features, rows));
        },
        /** Fit the map to the named plots. */
        zoomTo(features, ids) {
            if (!map || !ids.length) return;
            const want = new Set(ids);
            let w = 180, s = 90, e = -180, n = -90;
            const visit = (c) => {
                if (typeof c[0] === 'number') { w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]); } else c.forEach(visit);
            };
            features.filter(f => want.has(f.properties.__plot)).forEach(f => visit(f.geometry.coordinates));
            if (w <= e) map.fitBounds([[w, s], [e, n]], { padding: 60, maxZoom: 15, duration: 800 });
        },
        clear() {
            popup?.remove();
            for (const id of [SRC, `${SRC}-pts`]) map?.getSource(id)?.setData({ type: 'FeatureCollection', features: [] });
        },
    };
}

/** The centre of a polygon's bounding box, where its dot goes. */
function centre(geometry) {
    let w = 180, s = 90, e = -180, n = -90;
    const visit = (c) => {
        if (typeof c[0] === 'number') { w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]); } else c.forEach(visit);
    };
    visit(geometry.coordinates);
    return [(w + e) / 2, (s + n) / 2];
}

function plotPopup(id, row, attrs = {}) {
    const esc = (v) => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const line = (label, v) => (v == null || v === '' ? '' : `<tr><th>${esc(label)}</th><td>${esc(v)}</td></tr>`);
    const fileRows = Object.entries(attrs).filter(([k]) => k !== '__plot').map(([k, v]) => line(k, typeof v === 'object' ? JSON.stringify(v) : v)).join('');
    const file = fileRows ? `<div class="eudr-popup-sub">From the file</div><table>${fileRows}</table>` : '';
    if (!row) return `<div class="eudr-popup"><strong>${esc(id)}</strong><div>The tree cover loss status shows here once the EUDR screen has run.</div>${file}</div>`;
    return `<div class="eudr-popup"><strong>${esc(row.plot)}</strong>
      <div style="color:${statusOf(row.status)?.color || '#666'};font-weight:600">${esc(row.status)}</div>
      <table>${line('Supplier', row.supplier)}${line('Commodity', row.commodity)}${line('Area (ha)', row.polygon_ha)}
      ${line('Tree cover 2020 (%)', row.tree_cover_2020_pct)}${line('Loss after cutoff (ha)', row.loss_after_cutoff_ha)}
      ${line('Last loss year', row.last_year)}${line('Volume (t per year)', row.tonnes)}${line('Loss per tonne (m²)', row.loss_m2_per_t)}</table>${file}</div>`;
}

export default {
    name: 'eudr',

    async setup(ctx) {
        const doc = document;
        const style = doc.createElement('style');
        style.textContent = CSS;
        doc.head.appendChild(style);
        addFooter(doc);
        showNotice(doc);

        if (ctx.sqlWorker) giveGlamFactors(ctx.sqlWorker);

        const [{ groupedAoi }, { areaHa }, h3] = await Promise.all([
            import(`${GLEN}/app/shape-area.js`),
            import(`${GLEN}/app/upload-reader.js`),
            ctx.loadH3(),
        ]);

        // Resolution-0 cells of every vertex, as decimal ids for SQL. A plot
        // is far smaller than a resolution-0 cell, so a plot that crosses
        // into another one has a vertex in it.
        const h0Filter = (feats) => {
            const cells = new Set();
            const visit = (c) => {
                if (typeof c[0] === 'number') cells.add(BigInt(`0x${h3.latLngToCell(c[1], c[0], 0)}`).toString());
                else c.forEach(visit);
            };
            feats.forEach(f => visit(f.geometry.coordinates));
            return `h0 IN (${[...cells].join(', ')})`;
        };

        const plotMap = createPlotMap(ctx.map?.map);
        ctx.cardType('plot-status', {
            render(body, card, rows, helpers) {
                renderStatusCard(body, rows, helpers, (status) => {
                    if (plots) plotMap.zoomTo(plots.features, rows.filter(r => r.status === status).map(r => r.plot));
                });
                if (plots) plotMap.show(plots.features, rows);
            },
        });

        // The last uploaded file's plots, kept until another file is read.
        let plots = null;
        window.addEventListener('geojson-read', (e) => {
            const rec = e.detail;
            if (rec?.kind !== 'polygon' || !rec.geojson?.features) return;
            const seen = new Map();
            const feats = rec.geojson.features
                .filter(f => f?.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'))
                .map((f, i) => {
                    let id = pick(f.properties, ID_COLUMNS) || `Plot ${i + 1}`;
                    const n = (seen.get(id) || 0) + 1;
                    seen.set(id, n);
                    if (n > 1) id = `${id} (${n})`;
                    return { ...f, properties: { ...f.properties, __plot: id } };
                });
            if (!feats.length) { plots = null; plotMap.clear(); return; }
            const grouped = groupedAoi(feats, '__plot');
            const rows = feats.map(f => `(${sqlText(f.properties.__plot)}, ${sqlText(pick(f.properties, SUPPLIER_COLUMNS))}, ${sqlText(pick(f.properties, COMMODITY_COLUMNS))}, ${areaHa(f.geometry).toFixed(4)}, ${sqlNumber(pick(f.properties, VOLUME_COLUMNS))})`);
            plots = {
                features: feats,
                name: rec.displayName || null,
                sql: grouped.sql,
                h0: h0Filter(feats),
                attrs: `SELECT * FROM (VALUES ${rows.join(', ')}) t(plot, supplier, commodity, polygon_ha, tonnes)`,
            };
            // The plugin's own layer replaces glen's drawing of the file, so a
            // click opens one popup, with the results and the file's columns.
            if (rec.layerId) { try { ctx.map?.hideLayer(rec.layerId); } catch { /* still drawn */ } }
            plotMap.show(feats, null);
        });

        const isUpload = (subject) => plots && subject?.kind === 'plots' && String(subject?.id || '').startsWith('poly:') && subject?.name !== 'Drawn area';

        ctx.reportToken('PLOTS', ({ subject }) => (isUpload(subject)
            ? plots.sql
            : "SELECT h0, h8, h10, 'Drawn area' AS grp FROM ({{SHAPE}})"));
        ctx.reportToken('H0', ({ subject }) => (isUpload(subject) ? plots.h0 : 'TRUE'));
        ctx.reportToken('PLOT_ATTRS', ({ subject }) => (isUpload(subject)
            ? plots.attrs
            : "SELECT 'Drawn area' AS plot, NULL AS supplier, NULL AS commodity, (SELECT sum(h3_cell_area(h10, 'km^2')) * 100 FROM ({{SHAPE}})) AS polygon_ha, CAST(NULL AS DOUBLE) AS tonnes"));

        ctx.addPrompt(`## Notice

This is an academic research tool, not a compliance certification. Never say that a product, plot, supplier or company is "compliant", "deforestation-free" or "EUDR-ready". Say what the maps show, for example "no tree cover loss after 2020 was detected in the maps used, at about 74 ha resolution". When you report a result, name the datasets and the assumptions it depends on.`);
    },
};
