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
 *      {{PLOT_ATTRS}} SQL with plot, supplier, commodity and polygon_ha;
 *      {{H0}}         a filter on the hive partition column, h0 IN (...),
 *                     listing the resolution-0 cells of the plots' vertices.
 *                     With literal values DuckDB opens only those partition
 *                     files, instead of reading the footer of all 122.
 *    A drawn area is one plot, "Drawn area", and its {{H0}} is TRUE.
 * 3. The GLAM 1.0 factor table. The plugin fetches it from its Zenodo record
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
            if (!feats.length) { plots = null; return; }
            const grouped = groupedAoi(feats, '__plot');
            const rows = feats.map(f => `(${sqlText(f.properties.__plot)}, ${sqlText(pick(f.properties, SUPPLIER_COLUMNS))}, ${sqlText(pick(f.properties, COMMODITY_COLUMNS))}, ${areaHa(f.geometry).toFixed(4)})`);
            plots = {
                name: rec.displayName || null,
                sql: grouped.sql,
                h0: h0Filter(feats),
                attrs: `SELECT * FROM (VALUES ${rows.join(', ')}) t(plot, supplier, commodity, polygon_ha)`,
            };
        });

        const isUpload = (subject) => plots && subject?.kind === 'plots' && String(subject?.id || '').startsWith('poly:') && subject?.name !== 'Drawn area';

        ctx.reportToken('PLOTS', ({ subject }) => (isUpload(subject)
            ? plots.sql
            : "SELECT h0, h8, h10, 'Drawn area' AS grp FROM ({{SHAPE}})"));
        ctx.reportToken('H0', ({ subject }) => (isUpload(subject) ? plots.h0 : 'TRUE'));
        ctx.reportToken('PLOT_ATTRS', ({ subject }) => (isUpload(subject)
            ? plots.attrs
            : "SELECT 'Drawn area' AS plot, NULL AS supplier, NULL AS commodity, (SELECT sum(h3_cell_area(h10, 'km^2')) * 100 FROM ({{SHAPE}})) AS polygon_ha"));

        ctx.addPrompt(`## Notice

This is an academic research tool, not a compliance certification. Never say that a product, plot, supplier or company is "compliant", "deforestation-free" or "EUDR-ready". Say what the maps show, for example "no tree cover loss after 2020 was detected in the maps used, at about 74 ha resolution". When you report a result, name the datasets and the assumptions it depends on.`);
    },
};
