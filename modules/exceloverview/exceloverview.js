import { el, clear } from "../../core/dom.js";
import { sectionCard } from "../../core/layout.js";
import { router } from "../../core/router.js";
import { loadDataset, loadMeta } from "../../core/storage.js";
import { ensureFixedDatasetLoaded, FIXED_DATASET_URL } from "../../core/excel.js";

function fmtUpdated(iso){
  if(!iso) return "";
  const d = new Date(iso);
  if(isNaN(d.getTime())) return "";
  return d.toLocaleString("nl-NL");
}

function pill(k, v){
  return el("div", { class:"chip", style:"display:inline-flex; gap:6px; align-items:center; margin:0 6px 6px 0;" }, [
    el("span", { style:"opacity:.7; font-weight:900;" }, k + ":"),
    el("span", { style:"font-weight:1000;" }, String(v))
  ]);
}

function pickColumns(kind, rows){
  if(!rows || !rows.length) return [];

  if(kind === "Results (genormaliseerd)"){
    const preferred = [
      "season","tournament","distance","sex","skaterName","pos","runKey","dateISO","locatie","nat","opmerking"
    ];
    const keys = Object.keys(rows[0]);
    const out = preferred.filter(k => keys.includes(k));
    for(const k of keys){
      if(out.length >= 16) break;
      if(out.includes(k)) continue;
      if(k.startsWith("_")) continue;
      out.push(k);
    }
    return out;
  }

  const keys = Object.keys(rows[0]);
  const out = [];
  for(const k of keys){
    if(out.length >= 16) break;
    out.push(k);
  }
  return out;
}

function renderTable(kind, rows, pageIdx, pageSize){
  const cols = pickColumns(kind, rows);
  const start = pageIdx * pageSize;
  const end = Math.min(rows.length, start + pageSize);
  const slice = rows.slice(start, end);

  const table = el("table", { class:"dataTable" });
  const thead = el("thead");
  const trh = el("tr");
  for(const c of cols){
    trh.appendChild(el("th", null, c));
  }
  thead.appendChild(trh);

  const tbody = el("tbody");
  for(const r of slice){
    const tr = el("tr");
    for(const c of cols){
      const v = r?.[c];
      tr.appendChild(el("td", null, v == null ? "" : String(v)));
    }
    tbody.appendChild(tr);
  }

  table.appendChild(thead);
  table.appendChild(tbody);

  return el("div", { class:"tableWrap" }, table);
}

export async function mountExcelOverview(root){
  clear(root);

  // Ensure dataset exists
  try{ await ensureFixedDatasetLoaded(); }catch(e){ /* handled below */ }

  const meta = loadMeta();
  const ds = await loadDataset();

  if(!ds){
    root.appendChild(sectionCard({
      title:"Excel-overzicht",
      subtitle:"Geen dataset beschikbaar.",
      children:[
        el("div", { class:"notice" }, "Kon de dataset niet laden. Ga terug naar Menu om de vaste dataset opnieuw te laden."),
        el("div", { style:"height:10px" }),
        el("button", { class:"btn", type:"button", onclick:()=>router.go("home") }, "Terug naar menu")
      ]
    }));
    return;
  }

  const sources = [
    { key:"results", label:"Results (genormaliseerd)", rows: ds.results || [] },
    { key:"skaters", label:"Skaters", rows: ds.skaters || [] },
    { key:"relay", label:"Relay", rows: ds.relay || [] },
    { key:"teams", label:"Teams", rows: ds.teams || [] },
    { key:"wtNames", label:"WT Names", rows: ds.wtNames || [] },
  ];

  const state = {
    activeKey: sources[0].key,
    page: 0,
    pageSize: 25,
  };

  const headerMeta = el("div");
  if(meta){
    headerMeta.appendChild(pill("Bestand", meta.fileName || "-"));
    headerMeta.appendChild(pill("Bron", meta.fileSource === "repo" ? "repo" : (meta.fileSource || "-")));
    if(meta.updatedAt) headerMeta.appendChild(pill("Bijgewerkt", fmtUpdated(meta.updatedAt)));
    if(meta.allowedSheets?.length) headerMeta.appendChild(pill("Tabbladen", meta.allowedSheets.join(", ")));
  }

  const downloadRow = el("div", { class:"row", style:"gap:10px; flex-wrap:wrap" }, [
    el("a", { class:"btn btn--ghost", href: FIXED_DATASET_URL, download:"silo-data.xlsx" }, "Download vaste Excel"),
    el("button", { class:"btn", type:"button", onclick:()=>router.go("home") }, "Terug naar menu"),
  ]);

  const chipRow = el("div", { class:"row", style:"gap:8px; flex-wrap:wrap" });
  const tableSlot = el("div");

  const pager = el("div", { class:"row", style:"gap:10px; align-items:center; flex-wrap:wrap; margin-top:10px" });

  function setActive(key){
    state.activeKey = key;
    state.page = 0;
    render();
  }

  function render(){
    // chips
    clear(chipRow);
    for(const s of sources){
      const active = s.key === state.activeKey;
      const b = el("button", { type:"button", class: active ? "chip chip--on" : "chip" }, `${s.label} (${s.rows.length})`);
      b.addEventListener("click", ()=> setActive(s.key));
      chipRow.appendChild(b);
    }

    const src = sources.find(s => s.key === state.activeKey) || sources[0];

    // table
    clear(tableSlot);
    if(!src.rows.length){
      tableSlot.appendChild(el("div", { class:"notice" }, "Geen rijen in dit tabblad."));
    }else{
      tableSlot.appendChild(renderTable(src.label, src.rows, state.page, state.pageSize));
    }

    // pager
    clear(pager);
    const totalPages = Math.max(1, Math.ceil((src.rows.length || 0) / state.pageSize));
    const btnPrev = el("button", { class:"btn btn--ghost", type:"button", disabled: state.page <= 0 }, "◀ Vorige");
    const btnNext = el("button", { class:"btn btn--ghost", type:"button", disabled: state.page >= totalPages - 1 }, "Volgende ▶");
    btnPrev.addEventListener("click", ()=>{ state.page = Math.max(0, state.page - 1); render(); });
    btnNext.addEventListener("click", ()=>{ state.page = Math.min(totalPages - 1, state.page + 1); render(); });

    pager.appendChild(btnPrev);
    pager.appendChild(el("div", { class:"notice", style:"padding:10px 12px" }, `Pagina ${state.page+1} / ${totalPages} — ${src.rows.length} rijen`));
    pager.appendChild(btnNext);
  }

  root.appendChild(sectionCard({
    title:"Excel-overzicht",
    subtitle:"Overzicht van de vaste dataset in de repo (meta + tabellen).",
    children:[
      headerMeta,
      el("div", { style:"height:8px" }),
      downloadRow,
      el("div", { style:"height:10px" }),
      el("div", { class:"hr" }),
      el("div", { class:"card__sub" }, "Kies een tabblad (dataset)."),
      chipRow,
      el("div", { style:"height:8px" }),
      tableSlot,
      pager
    ]
  }));

  render();
}
