/**
 * eudr.js — app code for the plot screen (a plugin the app lists by URL).
 *
 * 0. The example plots, imported on arrival (EXAMPLES), the Plots menu, and
 *    the metric view: the Overview or one metric at a time.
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
 *      {{H0_50KM}}    the same filter for the land within about 50 km of
 *                     the plots, which the landscape attribution reads.
 *    A drawn area is one plot, "Drawn area", and its {{H0}} is TRUE.
 * 3. The plot map. The card type `plot-colour` takes its section query's rows
 *    (so nothing runs twice) and draws a legend. One such card colours the
 *    uploaded plots on the map, by status, by classes or on a ramp: the one
 *    the reader chose, else the first metric on show in the Metrics menu.
 *    Clicking a plot shows that section's fields. {{METRICS}} lists the
 *    metrics on show, for the assumptions table.
 * 4. The plot-by-plot walk. The card type `eudr-walk` takes the EUDR screen's
 *    rows and goes through its steps for one plot at a time, with the land
 *    rights check's rows, which a hidden `eudr-rows` card hands over.
 * 5. Questions for the chat. The card type `fw-ask` lists a tab's questions
 *    and puts the one the reader picks into the chat's input.
 */

const GLEN = 'https://cdn.jsdelivr.net/gh/SchmidtDSE/glen@v5.20.0';
// Read before glen writes its own state into the address.
const ARRIVAL = new URLSearchParams(location.search);
// The example plot sets. The first is imported when the page opens, as if the
// reader had uploaded it, so it is on the layer list, the report runs on it and
// the chat can read it. ?plots=ucayali opens on another set, and ?plots=none on
// none. The note is a sentence about the set, shown under the plots menu.
const EXAMPLES = [
    { id: 'example', file: 'data/example-plots.geojson', name: 'Example plots',
      note: 'Thirteen invented plots in Côte d’Ivoire, Indonesia and Peru, chosen so that each outcome of the deforestation check appears at least once. Each has an invented supplier and annual volume.' },
    { id: 'ucayali', file: 'data/ucayali-cocoa-fields.geojson', name: 'Cocoa fields in Ucayali',
      note: 'Twenty real cocoa fields in Ucayali, Peru, traced from satellite imagery by SERVIR-Amazonia, ACCA and CIAT (CC BY 4.0). They have no supplier or volume, so per-tonne results are empty. The full set of 462 is the layer Cacao reference plots in Ucayali and Huánuco.' },
    { id: 'ledger', file: 'data/ucayali-ledger-example.geojson', name: 'Cocoa fields and conservation actions in Ucayali',
      note: 'The twenty real cocoa fields in Ucayali with six invented conservation actions near them, one for each rule of the Gains ledger tab. The actions are left out of the other tabs.' },
];
const FIRST_PLOTS = ARRIVAL.get('plots') || 'example';

// Settings start folded on a visitor's first visit, so the plots and their
// results come first. glen keeps each visitor's folds per page in
// localStorage, and a visitor who opens Settings keeps it open.
try {
    const FOLD_KEY = 'glen.panel.folded';
    const all = JSON.parse(localStorage.getItem(FOLD_KEY) || '{}');
    if (!(location.pathname in all)) {
        all[location.pathname] = ['settings'];
        localStorage.setItem(FOLD_KEY, JSON.stringify(all));
    }
} catch { /* storage blocked: Settings start open */ }
const NOTICE_VERSION = '2026-12-16';
const NOTICE_KEY = 'eudr-notice-accepted';

export const NOTICE_HTML = `
<p><strong>This is an academic research tool.</strong> It is not a compliance certification, an audit or legal advice, and it does not determine whether any product, plot or company complies with the EU Deforestation Regulation or any other law or standard.</p>
<p>Its results are calculations from global maps, each of which has known errors, and from the choices listed under Assumptions. Every calculation, dataset and assumption is shown so that you, or anyone else, can check it.</p>
<p>Some datasets have their own terms of use, listed under Data, and those terms apply to your use of the results. Carbon and protected area data are licensed for non-commercial use.</p>`;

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

// Fixed column types, so a column of NULLs (a drawn area, or a file with no
// volumes) is text or a number as the queries expect, and never an integer.
const typedAttrs = (sql) => `SELECT CAST(plot AS VARCHAR) AS plot, CAST(supplier AS VARCHAR) AS supplier, CAST(commodity AS VARCHAR) AS commodity, CAST(polygon_ha AS DOUBLE) AS polygon_ha, CAST(tonnes AS DOUBLE) AS tonnes FROM (${sql})`;
const sqlText = s => `'${String(s ?? '').replace(/'/g, "''")}'`;
// The gains ledger's columns. A feature with an action property is a
// conservation action, not a plot: the other tabs leave it out, and the ledger
// reads it from {{ACTIONS}} and {{LEDGER_ATTRS}}. Values are checked in the
// ledger's SQL, which reports any it cannot use.
const isAction = (f) => String(f?.properties?.action ?? '').trim() !== '';
const sqlBool = (v) => (v === true || /^(true|yes|1)$/i.test(String(v ?? '').trim()) ? 'TRUE' : 'FALSE');
const sqlNum = (v) => {
    const n = Number(String(v ?? '').trim());
    return v != null && String(v).trim() !== '' && Number.isFinite(n) ? String(n) : 'NULL';
};
const ledgerAttrs = (sql) => `SELECT CAST(item AS VARCHAR) AS item, CAST(kind AS VARCHAR) AS kind, CAST(class_before AS VARCHAR) AS class_before, CAST(class_after AS VARCHAR) AS class_after, CAST(converted_to AS VARCHAR) AS converted_to, CAST(evidence AS BOOLEAN) AS evidence, CAST(commitment_years AS DOUBLE) AS commitment_years, CAST(conversion_probability AS DOUBLE) AS conversion_probability, CAST(consent AS BOOLEAN) AS consent, CAST(ha AS DOUBLE) AS ha FROM (${sql})`;
const NO_ACTIONS = 'SELECT NULL::UBIGINT AS h0, NULL::UBIGINT AS h8, NULL::UBIGINT AS h10, NULL::VARCHAR AS grp WHERE FALSE';
const ledgerRow = (f, ha) => {
    const p = f.properties;
    const t = (k) => (String(p[k] ?? '').trim() ? sqlText(String(p[k]).trim()) : 'NULL');
    return isAction(f)
        ? `(${sqlText(p.__plot)}, ${sqlText(String(p.action).trim().toLowerCase())}, ${t('class_before')}, ${t('class_after')}, ${t('converted_to')}, ${sqlBool(p.evidence)}, ${sqlNum(p.commitment_years)}, ${sqlNum(p.conversion_probability)}, ${sqlBool(p.consent)}, ${ha.toFixed(4)})`
        : `(${sqlText(p.__plot)}, 'farm', NULL, NULL, NULL, FALSE, NULL, NULL, ${sqlBool(p.consent)}, ${ha.toFixed(4)})`;
};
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
.eudr-ramp-title { font-size: 14px; margin-bottom: 4px; }
.eudr-ramp { height: 12px; border-radius: 3px; }
.eudr-ramp-ends { display: flex; justify-content: space-between; font-size: 13px; margin-top: 2px; }
.eudr-ramp-missing { display: flex; align-items: center; gap: 8px; font-size: 13px; margin-top: 6px; }
.eudr-paint { border: 1px solid currentColor; border-radius: 4px; background: none; color: var(--report-c, #1565c0);
  font: inherit; font-weight: 600; padding: 2px 8px; margin-right: 4px; cursor: pointer; }
.eudr-areas { position: absolute; top: 10px; left: 56px; z-index: 5; max-width: 260px; background: rgba(255,255,255,0.95);
  color: #222; font-size: 13px; padding: 6px 10px; border-radius: 4px; box-shadow: 0 1px 4px rgba(0,0,0,0.3); }
.eudr-areas button { margin-top: 4px; border: 1px solid #888; border-radius: 4px; background: #fff; font: inherit; padding: 2px 8px; cursor: pointer; }
.eudr-frameworks { width: 100%; border-collapse: collapse; font-size: 13px; margin: 8px 0; }
.eudr-frameworks th, .eudr-frameworks td { text-align: left; vertical-align: top; padding: 3px 6px 3px 0; border-bottom: 1px solid #ddd; }
.report-menu, .report-menu-note { display: none !important; }
.eudr-pick { display: grid; gap: 6px; margin: 2px 0 4px; }
.eudr-pick label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.eudr-pick select { font: inherit; padding: 5px 6px; border-radius: 6px; border: 1px solid #bbb; background: #fff; max-width: 100%; }
.eudr-pick p { margin: 0; font-size: 13px; color: #444; }
.eudr-metrics { display: flex; flex-wrap: wrap; gap: 0 2px; margin: 2px 0 8px; border-bottom: 1px solid #ccc; }
.eudr-metrics button { font: inherit; font-size: 14px; font-weight: 600; padding: 7px 10px 6px; border: 0; border-bottom: 3px solid transparent; margin-bottom: -1px; background: none; color: #555; cursor: pointer; }
.eudr-metrics button:hover { color: #1f3b2d; border-bottom-color: #bbb; }
.eudr-metrics button[aria-selected="true"] { color: #1f3b2d; border-bottom-color: #1f3b2d; }
.eudr-metric-note { margin: 0; font-size: 13px; color: #444; }
.eudr-crosswalk { border-collapse: collapse; width: 100%; font-size: 13px; margin: 6px 0; }
.eudr-crosswalk th, .eudr-crosswalk td { border-bottom: 1px solid #ddd; padding: 4px 6px; text-align: left; vertical-align: top; }
.eudr-nc { display: flex; gap: 6px; align-items: baseline; font-size: 13px; color: #444; margin-top: 4px; }
.eudr-compare thead th button { all: unset; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }
.eudr-compare { border-collapse: collapse; font-size: 12px; margin: 6px 0; }
.eudr-compare th, .eudr-compare td { padding: 3px 6px; border: 1px solid #fff; text-align: left; vertical-align: middle; }
.eudr-compare thead th { font-weight: 600; vertical-align: bottom; background: #f4f4f4; }
.eudr-compare tbody th { font-weight: 600; white-space: nowrap; background: #f4f4f4; }
.eudr-compare td { min-width: 64px; }
.eudr-popup { font-size: 13px; }
.eudr-popup-sub { margin-top: 6px; font-weight: 600; color: #555; }
.eudr-popup table { margin-top: 4px; border-collapse: collapse; }
.eudr-popup th { text-align: left; font-weight: 500; padding: 1px 8px 1px 0; color: #555; }
.eudr-metrics { align-items: flex-end; gap: 0 10px; border-bottom: 0; }
.eudr-tabgroup { display: flex; flex-direction: column; border-top: 3px solid var(--c, #ccc); margin-top: 4px; }
.eudr-tabgroup > span { font-size: 11px; color: var(--c, #555); font-weight: 600; padding: 2px 4px 0; text-transform: uppercase; letter-spacing: .03em; }
.eudr-tabgroup > div { display: flex; flex-wrap: wrap; }
.eudr-type { display: flex; flex-wrap: wrap; gap: 2px 10px; align-items: baseline; background: var(--t, #f4f4f4); border-left: 5px solid var(--c, #888);
  padding: 6px 10px; border-radius: 3px; font-size: 13px; }
.eudr-type b { color: var(--c, #333); font-size: 14px; }
.eudr-type .eudr-src { flex-basis: 100%; color: #444; }
.eudr-approach { border: 1px solid #d6d6d6; border-left: 4px solid var(--c, #888); border-radius: 4px; padding: 8px 12px; background: #fcfcfc; font-size: 13.5px; }
.eudr-approach h4 { margin: 0 0 4px; font-size: 14px; }
.eudr-approach dl { margin: 4px 0; }
.eudr-approach dt { font-weight: 600; margin-top: 6px; }
.eudr-approach dd { margin: 1px 0 0 0; }
.eudr-approach .eudr-app { color: var(--c, #333); }
.eudr-approach .eudr-src { margin: 6px 0 0; color: #555; font-size: 12.5px; }
.eudr-part { font-size: 13px; line-height: 1.45; }
.eudr-part p { margin: 0 0 4px; font-size: inherit; }
.eudr-part-head { margin: 10px 0 2px; font-size: 13px; font-weight: 700; color: #555; text-transform: uppercase; letter-spacing: .03em; }
.eudr-settings { display: flex; flex-direction: column; gap: 6px; margin: 4px 0 2px; padding: 6px 8px; background: #f6f6f6; border-radius: 4px; }
.eudr-setting { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; font-size: 13px; }
.eudr-setting > span { font-weight: 600; min-width: 9em; }
.eudr-setting button { font: inherit; font-size: 12.5px; padding: 2px 8px; border: 1px solid #aaa; border-radius: 12px; background: #fff; cursor: pointer; }
.eudr-setting button[aria-pressed="true"] { background: #1f3b2d; border-color: #1f3b2d; color: #fff; }
.eudr-setting select { font: inherit; font-size: 12.5px; padding: 2px 4px; }
.eudr-cats td:first-child { border-left: 5px solid var(--c, #ccc); padding-left: 6px; }
.param-controls { display: none !important; }
.report-card--eudr-rows { display: none !important; }
.eudr-ask { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 4px; }
.eudr-ask button { all: unset; cursor: pointer; display: block; font-size: 13px; line-height: 1.4; padding: 4px 8px; border: 1px solid #d6d6d6; border-radius: 4px; background: #fff; }
.eudr-ask button:hover, .eudr-ask button:focus-visible { border-color: #1f3b2d; background: #f4f7f5; }
.eudr-walk { margin: 6px 0 0; padding: 0; list-style: none; counter-reset: walk; font-size: 13px; line-height: 1.45; }
.eudr-walk li { counter-increment: walk; position: relative; padding: 0 0 8px 30px; border-left: 2px solid #e0e0e0; margin-left: 10px; }
.eudr-walk li:last-child { border-left-color: transparent; }
.eudr-walk li::before { content: counter(walk); position: absolute; left: -11px; top: 0; width: 20px; height: 20px; border-radius: 50%; background: #b3261e; color: #fff; font-size: 12px; font-weight: 600; text-align: center; line-height: 20px; }
.eudr-walk-head { display: flex; flex-wrap: wrap; gap: 2px 8px; align-items: baseline; }
.eudr-walk-head span { color: #666; font-size: 12px; }
.eudr-walk p { margin: 2px 0 0; }
`;

/**
 * The kinds of framework, after the use cases of the Nature Positive
 * Initiative's State of Nature Indicators and Metrics (framework p.9,
 * technical report p.19) and its embedding vehicles (measurement guidance
 * p.33). Accounting standards and biodiversity credits are this app's
 * groupings, not theirs.
 */
const CATEGORIES = {
    compliance: { label: 'Compliance', color: '#b3261e', tint: '#fbe9e7' },
    voluntary: { label: 'Voluntary disclosure', color: '#1565c0', tint: '#e8f0fb' },
    tool: { label: 'Measurement tools', color: '#2e7d32', tint: '#e9f4ea' },
    accounting: { label: 'Accounting standards', color: '#6d4c41', tint: '#f3ece8' },
    credit: { label: 'Biodiversity credits', color: '#6a1b9a', tint: '#f3e9f6' },
};
const catStyle = (id) => { const c = CATEGORIES[id]; return c ? `--c:${c.color};--t:${c.tint}` : ''; };
const links = (list = []) => list.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('; ');

/** Screen statuses, in legend order, by the start of their text. */
const STATUSES = [
    { key: 'loss', prefix: 'Tree cover loss', color: '#b3261e' },
    { key: 'clear', prefix: 'No loss', color: '#2e7d32' },
    { key: 'open', prefix: 'Little tree cover', color: '#9e9e9e' },
];
// Plots with no result for the metric in focus: its queries are running.
const PENDING_COLOR = '#1565c0';
const NO_VALUE_COLOR = '#9e9e9e';
// Viridis, low to high, for metrics drawn on a ramp.
const RAMP = ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'];
const statusOf = (text) => STATUSES.find(st => String(text || '').startsWith(st.prefix)) || null;
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isNum = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));

/**
 * The steps of the EUDR screen for one plot, as the screen applies them
 * (eudr_plots.sql): the plot and its cells, tree cover at the end of 2020,
 * loss after the cutoff, the land rights check, and the status that follows.
 * r is the plot's row of the screen, rr its row of the land rights check
 * (missing when that check is off), and settings the values of the settings.
 */
const CUTOFF = 2020;
function walkSteps(r, rr, rightsOn, settings) {
    const n = (v, d = 1) => (isNum(v) ? Number(v).toLocaleString(undefined, { maximumFractionDigits: d }) : 'no value');
    const tcMin = Number(settings.tc ?? 10);
    const lossMin = Number(settings.loss ?? 0.01);
    const lossLabel = lossMin < 0.001 ? 'any loss' : `loss on ${n(lossMin * 100)}% of the plot’s cells`;
    const share = Number(r.loss_after_cutoff_share) || 0;
    const tc2020 = Number(r.tree_cover_2020_pct);
    const flagged = share >= lossMin;
    const open = !flagged && tc2020 < tcMin;
    const st = statusOf(r.status);
    const what = [r.commodity && `of ${esc(String(r.commodity).toLowerCase())}`, r.supplier && `from ${esc(r.supplier)}`].filter(Boolean).join(' ');
    const cellShare = Number(r.plot_cell_share_pct);
    const agro = /cocoa|cacao|coffee/i.test(r.commodity || '');
    const steps = [
        {
            name: 'Geolocation',
            law: 'Article 9',
            html: `${esc(r.plot)} is a plot of ${n(r.polygon_ha)} ha${what ? ` ${what}` : ''}. The screen reads it on H3 cells of about 74 ha, and the plot is ${n(cellShare)}% of the cells it touches${cellShare < 50 ? ', so the numbers below describe its surroundings more than the plot itself' : ''}.`,
        },
        {
            name: `Forest at the end of ${CUTOFF}`,
            law: 'Article 2(4)',
            html: `Hansen tree cover in 2000 was ${n(r.tree_cover_2000_pct, 0)}% across the plot’s cells. Less the loss from 2001 to ${CUTOFF}, tree cover at the end of ${CUTOFF} is estimated at ${n(tc2020, 0)}%. The tree cover threshold is ${n(tcMin, 0)}%, so the plot ${tc2020 >= tcMin ? 'counts as having tree cover' : 'has little tree cover'} in ${CUTOFF}.${agro ? ` Hansen counts shaded ${esc(String(r.commodity).toLowerCase())} as tree cover, while the regulation does not count land under agricultural use as forest, so this step can read agroforestry as forest.` : ''}`,
        },
        {
            name: `Tree cover loss after ${CUTOFF}`,
            law: 'Article 2(3)',
            html: `${share > 0
                ? `Hansen records loss after ${CUTOFF} on ${n(share * 100)}% of the area of the plot’s cells, about ${n(r.loss_after_cutoff_ha)} ha of the plot, most recently in ${esc(r.last_year)}.`
                : `Hansen records no loss on the plot’s cells from ${CUTOFF + 1} to 2025.`} The screen flags a plot with ${lossLabel}, so this plot ${flagged ? 'is flagged' : 'is not flagged'}.${flagged && tc2020 < tcMin ? ` It is flagged although its tree cover in ${CUTOFF} is below the threshold, because the screen tests loss before tree cover: the ${CUTOFF} estimate is an average over cells of about 74 ha, and the patch that was lost may have been forest.` : ''}`,
        },
        {
            name: 'Land rights and protected areas',
            law: 'Article 3(b)',
            html: !rightsOn
                ? 'The land rights check is off, because it uses data licensed for non-commercial use only.'
                : !rr
                    ? 'The land rights check has not finished for this plot.'
                    : [rr.protected_area && `The plot overlaps a protected area in WDPA: ${esc(rr.protected_area)}.`,
                        rr.community_land && `The plot overlaps Indigenous or community land in LandMark: ${esc(rr.community_land)}.`,
                        rr.isolation_reserve && `The plot overlaps a reserve for Indigenous peoples in isolation or initial contact, as mapped by Peru’s Ministry of Culture: ${esc(rr.isolation_reserve)}. Questions about the reserve are for the ministry, and consent should not be sought from peoples in isolation.`,
                        rr.requested_reserve && `The plot overlaps an area requested as a reserve for Indigenous peoples in isolation or initial contact, as mapped by Peru’s Ministry of Culture: ${esc(rr.requested_reserve)}. The area has no reserve status, but peoples in isolation may live there, and consent should not be sought from them.`,
                        !rr.protected_area && !rr.community_land && !rr.isolation_reserve && !rr.requested_reserve && 'The plot overlaps no protected area in WDPA, no Indigenous or community land in LandMark and no reserve for Indigenous peoples in isolation mapped by Peru’s Ministry of Culture. The maps are incomplete, so this does not show that none exists.',
                        (rr.protected_area || rr.community_land) && (rr.isolation_reserve || rr.requested_reserve
                            ? 'The other overlaps call for permits and land titles.'
                            : 'An overlap calls for permits, land titles and records of consent. Records of consent do not apply to the territories of Indigenous peoples in voluntary isolation, whose rejection of contact is itself a response to consultation.'),
                        (rr.protected_area || rr.community_land || rr.isolation_reserve || rr.requested_reserve) && 'An overlap is not a finding of illegality.']
                        .filter(Boolean).join(' '),
        },
        {
            name: 'Result',
            law: 'Articles 10 and 11',
            html: `<b style="color:${st?.color || 'inherit'}">${esc(r.status)}.</b> ${flagged
                ? 'The operator’s risk assessment would look at this plot more closely, with recent imagery, the supplier’s records or a field visit, before any due diligence statement.'
                : open
                    ? `Too little tree cover was found for the plot to count as forest in ${CUTOFF} under this threshold. A lower threshold, or the EU’s reference map, can give a different answer.`
                    : `Nothing was found at this resolution, which does not show that the plot is deforestation-free: the screen reads tree cover rather than forest, on cells of about 74 ha.`}`,
        },
    ];
    return `<ol class="eudr-walk">${steps.map(s => `<li><div class="eudr-walk-head"><b>${s.name}</b><span>${s.law}</span></div><p>${s.html}</p></li>`).join('')}</ol>`;
}

function rampColor(t) {
    const x = Math.min(Math.max(t, 0), 1) * (RAMP.length - 1);
    const i = Math.min(Math.floor(x), RAMP.length - 2);
    const f = x - i;
    const [a, b] = [RAMP[i], RAMP[i + 1]].map(h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)));
    return `#${a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, '0')).join('')}`;
}

/** Black or white text, whichever reads on a background colour given as #rrggbb. */
function textOn(hex) {
    const m = /^#([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return '#000';
    const [r, g, b] = [0, 2, 4].map(k => parseInt(m[1].slice(k, k + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? '#000' : '#fff';
}

/**
 * The comparison of metrics: one row per plot and one column per metric on
 * show, each cell coloured as that metric colours the map. A metric drawn as
 * classes shows its class, and one drawn on a ramp shows the plot's rank among
 * these plots, 1 for the highest value. cols: [{ id, label, card, rows }].
 * A column heading opens that metric (onMetric).
 */
function renderCompare(body, plotIds, cols, onMetric) {
    if (!plotIds.length) {
        body.innerHTML = '<p class="eudr-status-note">Load plots to compare the metrics on them.</p>';
        return;
    }
    if (!cols.length) {
        body.innerHTML = '<p class="eudr-status-note">The metrics are still running.</p>';
        return;
    }
    const cells = cols.map(({ card, rows }) => {
        const scheme = colourScheme(card, rows);
        const byPlot = new Map(rows.map(r => [r.plot, r]));
        let rank = null;
        if (scheme.ramp) {
            const order = rows.filter(r => isNum(r[card.field])).sort((a, b) => Number(b[card.field]) - Number(a[card.field]));
            rank = new Map(order.map((r, i) => [r.plot, i + 1]));
        }
        return (id) => {
            const r = byPlot.get(id);
            if (!r) return '<td></td>';
            const bg = scheme.colour(r);
            let text;
            if (rank) text = rank.has(id) ? String(rank.get(id)) : '—';
            else if (card.mode === 'status') text = String(r.status || '').replace(/ detected$/, '').replace(/ (after|in) \d{4}$/, '');
            else text = scheme.text(r);
            return `<td style="background:${bg};color:${textOn(bg)}" title="${esc(scheme.text(r))}">${esc(text)}</td>`;
        };
    });
    const head = cols.map(c => `<th scope="col"><button type="button" data-metric="${esc(c.id)}">${esc(c.label)}</button></th>`).join('');
    const body_ = plotIds.map(id => `<tr><th scope="row">${esc(id)}</th>${cells.map(f => f(id)).join('')}</tr>`).join('');
    body.innerHTML = `<table class="eudr-compare"><thead><tr><th scope="col">Plot</th>${head}</tr></thead><tbody>${body_}</tbody></table>`;
    body.querySelectorAll('button[data-metric]').forEach(b => b.addEventListener('click', () => onMetric?.(b.dataset.metric)));
}

/**
 * How a plot-colour card colours the plots: a function from a row to a
 * colour and a short text, and the legend's HTML. Modes:
 *   status   the EUDR screen's status
 *   classes  `classes: [{ min, max?, label, color }]` on a numeric `field`
 *   ramp     viridis from the lowest to the highest `field` among the plots
 */
function colourScheme(card, rows) {
    if (card.mode === 'status') {
        const counts = new Map();
        for (const r of rows) counts.set(r.status, (counts.get(r.status) || 0) + 1);
        const items = [...counts.entries()]
            .sort((a, b) => STATUSES.indexOf(statusOf(a[0])) - STATUSES.indexOf(statusOf(b[0])))
            .map(([text, n]) => ({ key: text, label: text, color: statusOf(text)?.color || '#666', n }));
        return { colour: r => statusOf(r.status)?.color || '#666', text: r => r.status, key: r => r.status, items };
    }
    if (card.mode === 'classes') {
        const cls = (v) => (isNum(v) ? card.classes.find(c => Number(v) >= c.min && (c.max == null || Number(v) <= c.max)) : null);
        const items = card.classes.map(c => ({ key: c.label, label: c.label, color: c.color, n: rows.filter(r => cls(r[card.field]) === c).length }))
            .filter(i => i.n > 0);
        return { colour: r => cls(r[card.field])?.color || NO_VALUE_COLOR, text: r => cls(r[card.field])?.label || 'No value', key: r => cls(r[card.field])?.label, items };
    }
    const vals = rows.map(r => r[card.field]).filter(isNum).map(Number);
    const lo = vals.length ? Math.min(...vals) : 0;
    const hi = vals.length ? Math.max(...vals) : 0;
    const t = (v) => (hi > lo ? (Number(v) - lo) / (hi - lo) : 0.5);
    const missing = rows.filter(r => !isNum(r[card.field])).length;
    return {
        colour: r => (isNum(r[card.field]) ? rampColor(t(r[card.field])) : NO_VALUE_COLOR),
        text: r => (isNum(r[card.field]) ? `${card.label}: ${r[card.field]}` : `${card.label}: no value`),
        ramp: { lo, hi, missing },
    };
}

/** The card's legend, drawn in its report section. */
function renderColourCard(body, card, scheme, painting, onPick, onPaint) {
    const note = painting
        ? 'The map colours each plot by this metric. Click a plot to see its results.'
        : '<button type="button" class="eudr-paint">Colour the map by this metric</button>';
    if (scheme.ramp) {
        const { lo, hi, missing } = scheme.ramp;
        const fmt = (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString() : Number(v.toPrecision(3)).toString());
        body.innerHTML = `<div class="eudr-ramp-title">${esc(card.label)}</div>
          ${hi > lo
            ? `<div class="eudr-ramp" style="background:linear-gradient(to right, ${RAMP.join(', ')})"></div>
          <div class="eudr-ramp-ends"><span>${fmt(lo)}</span><span>${fmt(hi)}</span></div>`
            : `<div class="eudr-ramp-missing"><span class="eudr-swatch" style="background:${rampColor(0.5)}"></span>Every plot: ${fmt(lo)}</div>`}
          ${missing ? `<div class="eudr-ramp-missing"><span class="eudr-swatch" style="background:${NO_VALUE_COLOR}"></span>No value: ${missing} ${missing === 1 ? 'plot' : 'plots'}</div>` : ''}
          <p class="eudr-status-note">${note} The ramp runs from the lowest to the highest value among these plots.</p>`;
        body.querySelector('.eudr-paint')?.addEventListener('click', () => onPaint?.());
        return;
    }
    const items = scheme.items.map(i => `<li><button type="button" data-key="${esc(i.key)}"><span class="eudr-swatch" style="background:${i.color}"></span>${esc(i.label)}: ${i.n} ${i.n === 1 ? 'plot' : 'plots'}</button></li>`);
    body.innerHTML = `<ul class="eudr-status-legend">${items.join('')}</ul>
      <p class="eudr-status-note">${note} Click a class to zoom to its plots.</p>`;
    body.querySelectorAll('button[data-key]').forEach(b => b.addEventListener('click', () => onPick?.(b.dataset.key)));
    body.querySelector('.eudr-paint')?.addEventListener('click', () => onPaint?.());
}

/**
 * The uploaded plots as a MapLibre layer of the app's own. show(features,
 * paint) draws them, coloured by paint = { rows, colour, text, fields } from
 * the card of the metric in focus; paint null draws them in a neutral colour
 * while that metric's queries run.
 */
function createPlotMap(map) {
    const SRC = 'eudr-plots';
    let current = null;
    let featuresById = new Map();
    let popup = null;
    const ready = () => map && (map.isStyleLoaded() || map.loaded());
    const ensure = () => {
        if (map.getSource(SRC)) return;
        map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        const color = ['coalesce', ['get', 'color'], PENDING_COLOR];
        map.addLayer({ id: `${SRC}-fill`, type: 'fill', source: SRC, paint: { 'fill-color': color, 'fill-opacity': 0.45 } });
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
            const Popup = globalThis.maplibregl?.Popup;
            if (!Popup) return;
            popup?.remove();
            popup = new Popup({ maxWidth: '340px' }).setLngLat(e.lngLat)
                .setHTML(plotPopup(id, current, featuresById.get(id)?.properties || {})).addTo(map);
        };
        for (const id of [`${SRC}-fill`, `${SRC}-dot`]) {
            map.on('click', id, onClick);
            map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
            map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
        }
    };
    const draw = (features, paint) => {
        ensure();
        current = paint ? { ...paint, byPlot: new Map(paint.rows.map(r => [r.plot, r])) } : null;
        featuresById = new Map(features.map(f => [f.properties.__plot, f]));
        const data = {
            type: 'FeatureCollection',
            features: features.map(f => {
                const row = current?.byPlot.get(f.properties.__plot);
                return {
                    type: 'Feature',
                    geometry: f.geometry,
                    properties: { plot: f.properties.__plot, ...(row ? { color: current.colour(row) } : {}) },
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
        show(features, paint) {
            if (!map) return;
            if (ready()) draw(features, paint);
            else map.once('idle', () => draw(features, paint));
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
        /** Show or hide the plots, as their row on the layer list does. */
        setVisible(on) {
            for (const id of [`${SRC}-fill`, `${SRC}-casing`, `${SRC}-line`, `${SRC}-dot`]) {
                if (map?.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
            }
            if (!on) popup?.remove();
        },
        clear() {
            popup?.remove();
            current = null;
            for (const id of [SRC, `${SRC}-pts`]) map?.getSource(id)?.setData({ type: 'FeatureCollection', features: [] });
        },
    };
}

/** A note on the map with the number of drawn areas and a button to clear them. */
function createAreaBox(map, onClear) {
    if (!map) return { update() {} };
    const box = document.createElement('div');
    box.className = 'eudr-areas';
    box.hidden = true;
    map.getContainer().appendChild(box);
    return {
        update(n = 0) {
            box.hidden = !n;
            if (!n) return;
            box.innerHTML = `<div>${n === 1 ? 'One area is drawn. Draw another to compare them.' : `${n} areas are drawn. Draw another to add it.`}</div>
              <button type="button">Clear drawn areas</button>`;
            box.querySelector('button').addEventListener('click', onClear);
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

function plotPopup(id, paint, attrs = {}) {
    const line = (label, v) => (v == null || v === '' ? '' : `<tr><th>${esc(label)}</th><td>${esc(v)}</td></tr>`);
    const fileRows = Object.entries(attrs).filter(([k]) => k !== '__plot').map(([k, v]) => line(k, typeof v === 'object' ? JSON.stringify(v) : v)).join('');
    const file = fileRows ? `<div class="eudr-popup-sub">From the file</div><table>${fileRows}</table>` : '';
    const row = paint?.byPlot.get(id);
    if (!row) return `<div class="eudr-popup"><strong>${esc(id)}</strong><div>Results for the metric in focus show here once its queries have run.</div>${file}</div>`;
    const fields = (paint.fields || []).map(f => line(f.label, row[f.field])).join('');
    return `<div class="eudr-popup"><strong>${esc(row.plot)}</strong>
      <div style="color:${paint.colour(row)};font-weight:600">${esc(paint.text(row))}</div>
      <table>${fields}</table>${file}</div>`;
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
        // Resolution-0 cells within 9 rings of resolution-6 cells (about
        // 58 km) of every vertex, for the landscape attribution's 50 km.
        const h0Filter50km = (feats) => {
            const near = new Set();
            const visit = (c) => {
                if (typeof c[0] === 'number') near.add(h3.latLngToCell(c[1], c[0], 6));
                else c.forEach(visit);
            };
            feats.forEach(f => visit(f.geometry.coordinates));
            const cells = new Set();
            for (const c6 of near) for (const d of h3.gridDisk(c6, 9)) cells.add(BigInt(`0x${h3.cellToParent(d, 0)}`).toString());
            return `h0 IN (${[...cells].join(', ')})`;
        };

        const plotMap = createPlotMap(ctx.map?.map);
        // The report shows one framework at a time, as tabs. A tab shows its
        // own sections and hides the rest, which still run, because the
        // overview compares them all. Until glen's one-at-a-time section menu
        // (SchmidtDSE/glen#651) ships, the tabs are drawn here.
        // Grouped by kind (CATEGORIES), in the order the tab bar shows them.
        const VIEWS = [
            { id: 'overview', label: 'Overview', sections: ['compare'], paint: 'eudr' },
            { id: 'eudr', label: 'EUDR', cat: 'compliance', sections: ['eudr', 'rights'], paint: 'eudr' },
            { id: 'esrs', label: 'ESRS E4', cat: 'compliance', sections: ['esrs'], paint: 'eudr' },
            { id: 'leap', label: 'TNFD LEAP', cat: 'voluntary', sections: ['leap', 'rights'], paint: 'eudr' },
            { id: 'msa', label: 'GLOBIO MSA', cat: 'tool', sections: ['msa'], paint: 'msa' },
            { id: 'glam', label: 'UNEP GLAM', cat: 'tool', sections: ['glam'], paint: 'glam' },
            { id: 'seea', label: 'UN SEEA', cat: 'accounting', sections: ['seea'], paint: 'msa' },
            { id: 'ghg', label: 'GHG Protocol', cat: 'accounting', sections: ['ghg', 'carbon', 'landscape'], paint: 'carbon' },
            { id: 'wallacea', label: 'Wallacea Trust', cat: 'credit', sections: ['wallacea'], paint: 'wallacea' },
            { id: 'ledger', label: 'Gains ledger', cat: 'credit', sections: ['ledger'], paint: 'ledger' },
        ];
        const VIEW_SECTIONS = [...new Set(VIEWS.flatMap(v => v.sections))];
        const MENU_SECTIONS = VIEW_SECTIONS.filter(id => id !== 'compare');
        // Sections with a card that colours the map, in the comparison's order.
        const MAP_SECTIONS = ['eudr', 'msa', 'glam', 'carbon', 'landscape', 'wallacea'];
        // The tab each colouring section opens from the comparison.
        const VIEW_OF = { eudr: 'eudr', msa: 'msa', glam: 'glam', carbon: 'ghg', landscape: 'ghg', wallacea: 'wallacea' };
        // The comparison's column headings.
        const SHORT_LABELS = { eudr: 'EUDR', msa: 'GLOBIO MSA', glam: 'UNEP GLAM', carbon: 'Direct LUC', landscape: 'Statistical LUC', wallacea: 'Wallacea rank' };
        // Sections whose data are licensed for non-commercial use only.
        const NON_COMMERCIAL = ['rights', 'carbon', 'wallacea'];
        const shown = () => ctx.report?.shownSections?.() ?? MENU_SECTIONS;
        const viewOf = (id) => VIEWS.find(v => v.id === id) || VIEWS[0];
        let view = viewOf(ARRIVAL.get('metric')).id;
        const painter = () => {
            const on = shown();
            const want = viewOf(view).paint;
            if (on.includes(want)) return want;
            return MAP_SECTIONS.find(id => on.includes(id)) || null;
        };
        const viewStyle = document.createElement('style');
        document.head.appendChild(viewStyle);
        let metricBody = null;
        const applyView = () => {
            const keep = viewOf(view).sections;
            const hide = VIEW_SECTIONS.filter(id => !keep.includes(id));
            viewStyle.textContent = hide.map(id => `.report-group[data-group="${id}"]`).join(', ') + ' { display: none !important; }';
            drawMetricPicker();
        };
        const setView = (id) => {
            view = viewOf(VIEW_OF[id] || id).id;
            applyView();
            redraw();
            const url = new URL(location.href);
            if (view === 'overview') url.searchParams.delete('metric'); else url.searchParams.set('metric', view);
            history.replaceState(history.state, '', url);
            metricBody?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
        };
        const drawMetricPicker = () => {
            if (!metricBody) return;
            const on = shown();
            const nc = NON_COMMERCIAL.every(id => !on.includes(id));
            const tab = (v) => `<button type="button" role="tab" data-view="${v.id}" aria-selected="${v.id === view}" aria-pressed="${v.id === view}">${esc(v.label)}</button>`;
            const groups = [{ cat: null, views: VIEWS.filter(v => !v.cat) }, ...Object.keys(CATEGORIES).map(cat => ({ cat, views: VIEWS.filter(v => v.cat === cat) }))];
            metricBody.innerHTML = `<div class="eudr-metrics" role="tablist" aria-label="Framework">${groups.filter(g => g.views.length).map(g => `<div class="eudr-tabgroup" style="${catStyle(g.cat)}"><span>${g.cat ? esc(CATEGORIES[g.cat].label) : '&nbsp;'}</span><div>${g.views.map(tab).join('')}</div></div>`).join('')}</div>
              <p class="eudr-metric-note">${view === 'overview'
                ? 'Each tab explains one framework on the same plots. The overview says how they relate and compares their numbers.'
                : 'This tab shows one framework. The map colours the plots by its number; click a plot to see its results.'}</p>
              <label class="eudr-nc"><input type="checkbox" ${nc ? 'checked' : ''}> Leave out the land rights check, Carbon and the Wallacea Trust tab, which use data licensed for non-commercial use only</label>`;
            metricBody.querySelectorAll('button[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
            metricBody.querySelector('.eudr-nc input').addEventListener('change', (e) => {
                const menu = MENU_SECTIONS.filter(id => !(e.target.checked && NON_COMMERCIAL.includes(id)));
                ctx.report?.showSections?.(menu);
            });
        };
        // A framework tab's parts: the coloured line naming its kind, the box
        // with the framework's own steps, and the app's application of it,
        // each part with the settings that belong to it.
        ctx.cardType('fw-type', {
            render(body, card) {
                const c = CATEGORIES[card.category];
                body.innerHTML = `<div class="eudr-type" style="${catStyle(card.category)}"><b>${esc(c?.label || '')}</b><span>${card.kind || ''}</span>${card.sources?.length ? `<span class="eudr-src">Sources: ${links(card.sources)}</span>` : ''}</div>`;
            },
        });
        ctx.cardType('fw-approach', {
            render(body, card) {
                body.innerHTML = `<div class="eudr-approach" style="${catStyle(card.category)}"><h4>${esc(card.name || '')}</h4>${card.intro ? `<p>${card.intro}</p>` : ''}<dl>${(card.steps || []).map(st => `<dt>${st.name}</dt><dd>${st.html}${st.app ? ` <span class="eudr-app">In this app: ${st.app}</span>` : ''}</dd>`).join('')}</dl>${card.footnote ? `<p class="eudr-src">${card.footnote}</p>` : ''}</div>`;
            },
        });
        const bus = ctx.params;
        const settingsRows = new Set();
        const drawSetting = (el, id) => {
            const p = bus?.get?.(id);
            if (!p) { el.remove(); return; }
            const val = bus.values[id];
            const opts = p.options || [];
            const optLabel = (o) => (o && typeof o === 'object' ? (o.label ?? o.value) : o);
            const optVal = (o) => (o && typeof o === 'object' ? o.value : o);
            el.innerHTML = `<span>${esc(p.label || id)}</span>` + (opts.length > 5
                ? `<select aria-label="${esc(p.label || id)}">${opts.map(o => `<option value="${esc(String(optVal(o)))}" ${String(optVal(o)) === String(val) ? 'selected' : ''}>${esc(String(optLabel(o)))}</option>`).join('')}</select>`
                : opts.map(o => `<button type="button" data-v="${esc(String(optVal(o)))}" aria-pressed="${String(optVal(o)) === String(val)}">${esc(String(optLabel(o)))}</button>`).join(''));
            const pick = (v) => { const o = opts.find(x => String(optVal(x)) === v); if (o !== undefined) bus.set(id, optVal(o)); };
            el.querySelectorAll('button[data-v]').forEach(b => b.addEventListener('click', () => pick(b.dataset.v)));
            el.querySelector('select')?.addEventListener('change', (e) => pick(e.target.value));
        };
        bus?.subscribe?.(() => { for (const r of [...settingsRows]) { if (!r.el.isConnected) settingsRows.delete(r); else drawSetting(r.el, r.id); } });
        ctx.cardType('fw-part', {
            render(body, card) {
                body.innerHTML = `<div class="eudr-part">${card.heading ? `<div class="eudr-part-head">${esc(card.heading)}</div>` : ''}<p>${card.label ? `<strong>${esc(card.label)}.</strong> ` : ''}${card.html || ''}</p>${card.controls?.length ? '<div class="eudr-settings"></div>' : ''}</div>`;
                const box = body.querySelector('.eudr-settings');
                for (const id of card.controls || []) {
                    const el = doc.createElement('div');
                    el.className = 'eudr-setting';
                    box.appendChild(el);
                    settingsRows.add({ el, id });
                    drawSetting(el, id);
                }
            },
        });
        ctx.cardType('metric-picker', {
            render(body) { metricBody = body; applyView(); },
        });
        const drawn = new Map();   // section id → the card's last { body, card, rows, helpers }
        const drawCard = ({ body, card, rows, helpers }) => {
            const scheme = colourScheme(card, rows);
            const painting = card.section === painter();
            renderColourCard(body, card, scheme, painting, (key) => {
                if (plots) plotMap.zoomTo(plots.shown, rows.filter(r => scheme.key(r) === key).map(r => r.plot));
            }, () => setView(card.section));
            if (painting && plots) plotMap.show(plots.shown, { rows, colour: scheme.colour, text: scheme.text, fields: card.popup || [] });
            drawCompare();
        };
        let compareBody = null;
        const drawCompare = () => {
            if (!compareBody) return;
            const on = shown();
            const cols = MAP_SECTIONS.filter(id => on.includes(id) && drawn.has(id))
                .map(id => ({ id, label: SHORT_LABELS[id] || id, card: drawn.get(id).card, rows: drawn.get(id).rows }));
            renderCompare(compareBody, plots ? plots.features.map(f => f.properties.__plot) : [], cols, setView);
        };
        ctx.cardType('metric-compare', {
            render(body) {
                compareBody = body;
                drawCompare();
            },
        });
        const redraw = () => {
            const p = painter();
            if (plots && !drawn.has(p)) plotMap.show(plots.shown, null);
            for (const st of drawn.values()) drawCard(st);
            drawCompare();
        };
        ctx.cardType('plot-colour', {
            render(body, card, rows, helpers) {
                const st = { body, card, rows, helpers };
                drawn.set(card.section, st);
                drawCard(st);
            },
        });
        // Questions for the chat, on each framework tab (card type `fw-ask`).
        // A question goes into the chat's input on the Chat tab and is not
        // sent, because an answer takes minutes: the reader sends it.
        ctx.cardType('fw-ask', {
            render(body, card) {
                if (!ctx.chat) { body.closest('.report-card')?.setAttribute('hidden', ''); return; }
                body.innerHTML = `<div class="eudr-part"><div class="eudr-part-head">Questions for the chat</div><p>Pick a question to put it in the chat. The assistant answers from the app’s data and its source documents, which takes a few minutes.</p><ul class="eudr-ask">${(card.questions || []).map(q => `<li><button type="button">${esc(q)}</button></li>`).join('')}</ul></div>`;
                body.querySelectorAll('.eudr-ask button').forEach(b => b.addEventListener('click', () => {
                    doc.querySelector('.sidebar-tab[data-tab="chat"]')?.click();
                    const input = doc.getElementById('chat-input');
                    if (!input) return;
                    input.value = b.textContent;
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    input.focus();
                }));
            },
        });
        // The EUDR screen walked through one plot at a time. It draws from the
        // screen's rows (card type `eudr-walk`, in the EUDR section) and from
        // the land rights check's rows, which a hidden card of type
        // `eudr-rows` in that section hands over, so nothing runs twice.
        const walk = { body: null, card: null, screen: null, rights: null, plot: null, settings: {} };
        const drawWalk = () => {
            if (!walk.body) return;
            const rows = walk.screen || [];
            if (!rows.length) { walk.body.innerHTML = '<p class="report-card-empty">No plots.</p>'; return; }
            if (!rows.some(r => r.plot === walk.plot)) walk.plot = rows[0].plot;
            const r = rows.find(x => x.plot === walk.plot);
            const rr = walk.rights?.find(x => x.plot === r.plot);
            walk.body.innerHTML = `<div class="eudr-pick"><label for="eudr-walk-plot">Plot</label><select id="eudr-walk-plot">${rows.map(x => `<option value="${esc(x.plot)}" ${x.plot === r.plot ? 'selected' : ''}>${esc(x.plot)}: ${esc(x.status)}</option>`).join('')}</select></div>${walkSteps(r, rr, walk.rights != null, walk.settings)}`;
            walk.body.querySelector('select').addEventListener('change', (e) => {
                walk.plot = e.target.value;
                drawWalk();
                if (plots) plotMap.zoomTo(plots.shown, [walk.plot]);
            });
        };
        ctx.cardType('eudr-walk', {
            render(body, card, rows, helpers) {
                Object.assign(walk, { body, card, screen: rows, settings: helpers?.settings || {} });
                drawWalk();
            },
        });
        ctx.cardType('eudr-rows', {
            render(body, card, rows) {
                body.closest('.report-card')?.setAttribute('hidden', '');
                walk.rights = rows;
                drawWalk();
            },
        });
        ctx.onReady?.(() => ctx.report?.onSections?.(() => {
            if (!shown().includes('rights')) { walk.rights = null; drawWalk(); }
        }));
        // A new setting: the plots go neutral until the colouring card draws
        // them with the new results.
        ctx.params?.subscribe?.(() => { drawn.clear(); if (plots) plotMap.show(plots.shown, null); drawCompare(); });
        // Metrics turned on or off: another card may colour the map now.
        ctx.onReady?.(() => ctx.report?.onSections?.(() => { applyView(); redraw(); }));

        // The last uploaded file's plots, kept until another file is read.
        let plots = null;
        // True from when new plots are read until they are the report's
        // subject, while a query would mix them with the previous file.
        let switching = false;
        let plotsKey = null;
        ctx.onReady?.(() => ctx.report?.subscribe?.((row) => { if (isUpload(row)) switching = false; }));
        const setPlots = (features, name) => {
            const seen = new Map();
            // __feature is the feature's place in the file, counted from 1, as
            // geo-query numbers the features of a file stored on the query server.
            const all = features
                .map((f, i) => (f ? { ...f, properties: { ...f.properties, __feature: i + 1 } } : f))
                .filter(f => f?.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'))
                .map((f, i) => {
                    let id = pick(f.properties, ID_COLUMNS) || (isAction(f) ? `Action ${i + 1}` : `Plot ${i + 1}`);
                    const n = (seen.get(id) || 0) + 1;
                    seen.set(id, n);
                    if (n > 1) id = `${id} (${n})`;
                    return { ...f, properties: { ...f.properties, __plot: id } };
                });
            const feats = all.filter(f => !isAction(f));
            const actions = all.filter(isAction);
            if (!feats.length) { plots = null; plotMap.clear(); return null; }
            const grouped = groupedAoi(feats, '__plot');
            const rows = feats.map(f => `(${sqlText(f.properties.__plot)}, ${sqlText(pick(f.properties, SUPPLIER_COLUMNS))}, ${sqlText(pick(f.properties, COMMODITY_COLUMNS))}, ${areaHa(f.geometry).toFixed(4)}, ${sqlNumber(pick(f.properties, VOLUME_COLUMNS))})`);
            const mapOf = (fs) => `SELECT * FROM (VALUES ${fs.map(f => `(${f.properties.__feature}, ${sqlText(f.properties.__plot)})`).join(', ')}) t(feature, grp)`;
            plots = {
                features: feats,
                // Plots and actions, as the map draws them.
                shown: [...feats, ...actions],
                name,
                sql: grouped.sql,
                // Each plot's features in the stored file, for {{PLOTS}} read by path.
                featureMap: mapOf(feats),
                actionSql: actions.length ? groupedAoi(actions, '__plot').sql : NO_ACTIONS,
                actionMap: actions.length ? mapOf(actions) : null,
                // The partitions of plots and actions, so the ledger can read both.
                h0: h0Filter(all),
                h0_50km: h0Filter50km(feats),
                attrs: typedAttrs(`SELECT * FROM (VALUES ${rows.join(', ')}) t(plot, supplier, commodity, polygon_ha, tonnes)`),
                ledger: ledgerAttrs(`SELECT * FROM (VALUES ${all.map(f => ledgerRow(f, areaHa(f.geometry))).join(', ')}) t(item, kind, class_before, class_after, converted_to, evidence, commitment_years, conversion_probability, consent, ha)`),
            };
            // The same file read again keeps its subject, so nothing switches.
            const key = [plots.sql, plots.featureMap, plots.attrs, plots.actionSql, plots.ledger].join();
            if (key !== plotsKey) switching = true;
            plotsKey = key;
            plotMap.show(plots.shown, null);
            drawCompare();
            return feats;
        };

        // The plots' own layer. glen lists an imported file on the layer list
        // and draws it in one colour; this plugin draws the plots coloured by
        // the metric on view instead. So glen's drawing is made transparent,
        // and the file's row on the layer list shows and hides the plugin's.
        let plotsLayerId = null;
        const mm = ctx.map;
        if (mm?.hideLayer && mm?.showLayer) {
            const hide = mm.hideLayer.bind(mm);
            const show = mm.showLayer.bind(mm);
            mm.hideLayer = (id) => { const r = hide(id); if (id === plotsLayerId) plotMap.setVisible(false); return r; };
            mm.showLayer = (id) => { const r = show(id); if (id === plotsLayerId) plotMap.setVisible(true); return r; };
        }
        const muteGlenLayer = (layerId) => {
            const m = ctx.map?.map;
            try {
                if (m?.getLayer(layerId)) m.setPaintProperty(layerId, 'fill-opacity', 0);
                if (m?.getLayer(`${layerId}-outline`)) m.setPaintProperty(`${layerId}-outline`, 'line-opacity', 0);
            } catch { /* glen's drawing stays */ }
        };

        window.addEventListener('geojson-read', (e) => {
            const rec = e.detail;
            if (rec?.kind !== 'polygon' || !rec.geojson?.features) return;
            drawnAreas.length = 0;
            areaBox.update();
            // The previous file stays on the layer list, unticked.
            if (plotsLayerId && plotsLayerId !== rec.layerId) { try { mm.hideLayer(plotsLayerId); } catch { /* gone */ } }
            plotsLayerId = rec.layerId || null;
            plotMap.setVisible(true);
            setPlots(rec.geojson.features, rec.displayName || null);
            if (rec.layerId) muteGlenLayer(rec.layerId);
            current = EXAMPLES.find(x => x.name === rec.displayName)?.id || 'upload';
            uploadName = current === 'upload' ? rec.displayName : uploadName;
            drawPlotPicker();
        });

        // Example plots, imported through glen's own upload path, so they are
        // on the layer list, in the report and readable by the chat, exactly
        // as a file the reader uploads would be.
        let current = null;      // the example id on show, 'upload', 'drawn' or null
        let uploadName = null;   // the reader's last file
        let pickerBody = null;
        const importExample = async (id) => {
            const ex = EXAMPLES.find(x => x.id === id);
            if (!ex) return;
            current = id;
            drawPlotPicker('Loading…');
            try {
                const res = await fetch(ex.file);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const text = await res.text();
                const file = new File([text], `${ex.name}.geojson`, { type: 'application/geo+json' });
                if (ctx.uploads?.handleFile) await ctx.uploads.handleFile(file);
                else window.dispatchEvent(new CustomEvent('geojson-read', { detail: { kind: 'polygon', geojson: JSON.parse(text), text, displayName: ex.name } }));
                if (plots) plotMap.zoomTo(plots.shown, plots.shown.map(f => f.properties.__plot));
            } catch (err) {
                console.warn('Example plots did not load', err);
                drawPlotPicker('The example did not load. Reload the page to try again.');
            }
        };
        const drawPlotPicker = (status) => {
            if (!pickerBody) return;
            const opts = EXAMPLES.map(x => `<option value="${x.id}" ${current === x.id ? 'selected' : ''}>${esc(x.name)}</option>`);
            if (current === 'upload') opts.push(`<option value="upload" selected>${esc(uploadName || 'Your file')}</option>`);
            if (current === 'drawn') opts.push('<option value="drawn" selected>Drawn areas</option>');
            if (!current) opts.unshift('<option value="" selected>No plots</option>');
            const ex = EXAMPLES.find(x => x.id === current);
            const note = status || (ex ? ex.note
                : current === 'upload' ? 'Your file. The report runs on its plots, and the chat can read it.'
                : current === 'drawn' ? 'The areas drawn on the map, one plot each.'
                : 'Choose a set of plots, or upload your own.');
            pickerBody.innerHTML = `<div class="eudr-pick"><label for="eudr-plots">Plots</label>
              <select id="eudr-plots">${opts.join('')}</select>
              <p>${esc(note)}</p></div>`;
            pickerBody.querySelector('select').addEventListener('change', (e) => importExample(e.target.value));
        };
        // The plots menu sits at the top of glen's own Plots block, above its
        // Draw and Upload buttons, and is put back if glen redraws the block.
        const mountPicker = () => {
            const host = document.getElementById('panel-section-subject-body');
            if (!host) return false;
            if (!pickerBody) pickerBody = document.createElement('div');
            if (pickerBody.parentElement !== host) {
                host.insertBefore(pickerBody, host.firstChild);
                drawPlotPicker();
            }
            return true;
        };
        ctx.onReady?.(() => {
            mountPicker();
            const host = document.getElementById('panel-section-subject-body');
            if (host) new MutationObserver(() => mountPicker()).observe(host, { childList: true });
        });
        if (FIRST_PLOTS !== 'none') ctx.onReady?.(() => importExample(EXAMPLES.some(x => x.id === FIRST_PLOTS) ? FIRST_PLOTS : 'example'));

        // Drawn areas. glen's draw tool keeps one polygon, so the plugin keeps
        // each one drawn as Area 1, Area 2 and so on, and makes them the
        // report's subject as if they were an uploaded file of plots. Every
        // section then has a row per area, and the map colours them.
        const drawnAreas = [];
        const areaBox = createAreaBox(ctx.map?.map, () => {
            drawnAreas.length = 0;
            areaBox.update();
            plots = null;
            plotMap.clear();
            current = null;
            drawPlotPicker();
            ctx.report?.clear?.({ source: 'draw' });
        });
        window.addEventListener('region-drawn', () => {
            const geoms = ctx.draw?.getGeometries?.() || [];
            if (!geoms.length) return;
            drawnAreas.push(geoms[geoms.length - 1]);
            // glen makes its own subject from the one polygon on this event;
            // the plugin's subject comes after it, so the report keeps the newer one.
            setTimeout(() => {
                try { ctx.draw?.draw?.deleteAll(); } catch { /* glen's copy stays drawn */ }
                const feats = setPlots(drawnAreas.map((geometry, i) => ({ type: 'Feature', properties: { name: `Area ${i + 1}` }, geometry })), 'Drawn areas');
                areaBox.update(drawnAreas.length);
                current = 'drawn';
                drawPlotPicker();
                const kind = ctx.report?.shapeKinds?.find(k => k.pick?.includes('draw'))?.id;
                // source 'map' keeps the view, so the next area can be drawn where the last one was.
                if (feats) ctx.report?.chooseShape?.(null, { features: feats, name: 'Drawn areas', kind, source: 'map' });
            }, 0);
        });

        // glen gives an uploaded file the id poly:… when the browser fills its cells,
        // and up:… when it is stored on the query server (glen v5.7.0, storage "server").
        const isUpload = (subject) => plots && subject?.kind === 'plots' && /^(poly|up):/.test(String(subject?.id || '')) && subject?.name !== 'Drawn area';

        // A file stored on the query server (an up:… subject) is read there by
        // path, so a query carries the path and one row per plot rather than
        // every plot's outline, which kept large uploads under nginx's request
        // limit (#1). A file filled in the browser sends the outlines.
        const storedPath = (subject) => {
            if (!String(subject?.id || '').startsWith('up:')) return null;
            const m = /read_parquet\('(s3:\/\/[^'\s]+\.parquet)'\)/.exec(String(subject?.shape || ''));
            return m ? m[1] : null;
        };
        const cellsSql = (subject, browserSql, featureMap) => {
            const path = storedPath(subject);
            if (!path || !featureMap) return browserSql;
            return `SELECT DISTINCT s.h0::UBIGINT AS h0, s.h8::UBIGINT AS h8, s.h10::UBIGINT AS h10, m.grp FROM read_parquet(${sqlText(path)}) s JOIN (${featureMap}) m USING (feature) WHERE s.h10 IS NOT NULL`;
        };
        const plotsSql = (subject) => cellsSql(subject, plots.sql, plots.featureMap);
        ctx.reportToken('PLOTS', ({ subject }) => (isUpload(subject)
            ? plotsSql(subject)
            : "SELECT h0, h8, h10, 'Drawn area' AS grp FROM ({{SHAPE}})"));
        ctx.reportToken('ACTIONS', ({ subject }) => (isUpload(subject)
            ? cellsSql(subject, plots.actionSql, plots.actionMap)
            : NO_ACTIONS));
        ctx.reportToken('LEDGER_ATTRS', ({ subject }) => (isUpload(subject)
            ? plots.ledger
            : ledgerAttrs("SELECT 'Drawn area' AS item, 'farm' AS kind, NULL AS class_before, NULL AS class_after, NULL AS converted_to, FALSE AS evidence, NULL AS commitment_years, NULL AS conversion_probability, FALSE AS consent, (SELECT sum(h3_cell_area(h10, 'km^2')) * 100 FROM ({{SHAPE}})) AS ha")));
        ctx.reportToken('H0', ({ subject }) => (isUpload(subject) ? plots.h0 : 'TRUE'));
        ctx.reportToken('H0_50KM', ({ subject }) => (isUpload(subject) ? plots.h0_50km : 'TRUE'));
        ctx.reportToken('PLOT_ATTRS', ({ subject }) => (isUpload(subject)
            ? plots.attrs
            : typedAttrs("SELECT 'Drawn area' AS plot, NULL AS supplier, NULL AS commodity, (SELECT sum(h3_cell_area(h10, 'km^2')) * 100 FROM ({{SHAPE}})) AS polygon_ha, NULL AS tonnes")));

        // The chat reads the rows of the Explore tab's tables through this tool,
        // so its numbers are the ones on screen. ctx.report.run fills a query in
        // with the current plots and settings and shares its run with the table.
        const resultTables = (section) => {
            const tables = {};
            for (const c of section?.cards || []) {
                if (c.type !== 'table' || !c.query || c.query === 'assumptions') continue;
                const t = tables[c.query] ??= { columns: {} };
                // Several tables of one query can repeat a label, so it takes its table's title.
                for (const col of c.columns || []) t.columns[col.field] ??= c.title && col.field !== 'plot' ? `${c.title}: ${col.label}` : col.label;
            }
            return tables;
        };
        const resultSections = (ctx.config?.sections || []).filter(x => Object.keys(resultTables(x)).length);
        const RESULTS_WAIT_MS = 30000;
        const RUNNING = 'Still running. Ask again in a moment.';
        const readTable = async (id, query, stop) => {
            const late = stop.then(() => ({ ready: false, note: RUNNING }));
            const run = ctx.report.run(null, `${id}/${query}`).then(
                rows => ({ ready: true, rows }),
                () => ({ ready: false, note: 'This table did not load.' }));
            return Promise.race([run, late]);
        };
        // The plots and settings a set of results belongs to.
        const resultState = () => JSON.stringify([switching, plotsKey, ctx.report?.current?.id, bus?.values]);
        ctx.tools?.registerLocal?.({
            name: 'get_plot_results',
            description: 'Get the results the app has computed for the loaded plots, as its tables show them, with the method, the column labels and the current settings. '
                + `Sections: ${resultSections.map(x => `${x.id} (${x.label || x.id})`).join(', ')}. `
                + 'eudr has a table of plots (tree cover loss after 2020 in ha, tree cover in 2020, area, supplier, commodity and annual tonnes) and a table of suppliers with the totals of their plots. '
                + 'rights has the protected areas, the Indigenous and community lands and the reserves for Indigenous peoples in isolation in Peru, established or requested, that a plot overlaps, not those nearby. '
                + 'esrs has the ESRS E4 datapoints for all the plots together, with the biodiversity-sensitive areas they are in or near. '
                + 'leap has the ENCORE dependencies and pressures by commodity. seea has the SEEA accounting entries for all the plots together. carbon has carbon density. '
                + 'Call this first for a question about the loaded plots or their suppliers.',
            inputSchema: {
                type: 'object',
                properties: { sections: { type: 'array', items: { type: 'string', enum: resultSections.map(x => x.id) } } },
                required: ['sections'],
            },
            execute: async ({ sections }) => {
                const wanted = resultSections.filter(x => [].concat(sections).includes(x.id));
                if (!wanted.length) return JSON.stringify({ success: false, error: `Name one or more sections: ${resultSections.map(x => x.id).join(', ')}.` });
                const until = Date.now() + RESULTS_WAIT_MS;
                let results;
                let state;
                // Plots or settings changed during the wait: read again.
                do {
                    while (plots && (switching || !isUpload(ctx.report?.current)) && Date.now() < until) await new Promise(r => setTimeout(r, 250));
                    if (!plots) return JSON.stringify({ success: false, error: 'No plots are loaded.' });
                    if (switching || !isUpload(ctx.report?.current)) return JSON.stringify({ success: false, error: 'The plots are still loading. Ask again in a moment.' });
                    state = resultState();
                    // Stop waiting when time is up or the plots or settings change.
                    let timer;
                    const stop = new Promise(r => { timer = setInterval(() => { if (Date.now() >= until || state !== resultState()) r(); }, 250); });
                    results = Object.fromEntries(await Promise.all(wanted.map(async (section) => {
                        if (!shown().includes(section.id)) return [section.id, { label: section.label, note: 'This section is turned off.' }];
                        const tables = await Promise.all(Object.entries(resultTables(section)).map(async ([query, t]) => [query, { ...t, ...await readTable(section.id, query, stop) }]));
                        return [section.id, { label: section.label, method: section.method, tables: Object.fromEntries(tables) }];
                    })));
                    clearInterval(timer);
                } while (state !== resultState() && Date.now() < until);
                if (state !== resultState()) return JSON.stringify({ success: false, error: 'The plots or settings changed. Ask again in a moment.' });
                const settings = Object.fromEntries((bus?.describe?.() || []).map(c => [c.label, c.value_label ?? c.value]));
                return JSON.stringify({ success: true, plots: plots.name, settings, results }, (k, v) => (typeof v === 'bigint' ? Number(v) : v));
            },
        });

        ctx.addPrompt(`## Results already computed

For a question about the loaded plots or their suppliers, call \`get_plot_results\` before writing any SQL. Its rows are the numbers on the Explore tab, so report them as they are and do not recompute them. They hold for the current \`settings\` only, so do not say what another setting would give. Write SQL only for what the rows do not hold, such as which plot is near which area or other datasets, and say when a number comes from your own query. State a setting by the value in \`settings\`, never by its token.`);

        ctx.addPrompt(`## Notice

This is an academic research tool, not a compliance certification. Never say that a product, plot, supplier or company is "compliant", "deforestation-free" or "EUDR-ready". Say what the maps show, for example "no tree cover loss after 2020 was detected in the maps used, at about 74 ha resolution". When you report a result, name the datasets and the assumptions it depends on.`);
    },
};
