import { el, clear } from "../../core/dom.js";
import { sectionCard } from "../../core/layout.js";
import { router } from "../../core/router.js";
import { ensureFixedDatasetLoaded, importExcelFromUrl, FIXED_DATASET_URL } from "../../core/excel.js";
import { loadMeta, clearDataset } from "../../core/storage.js";

function menuBtn(title, desc, route){
  const b = el("div", { class:"menuBtn", role:"button", tabindex:"0" }, [
    el("div", { class:"menuBtn__title" }, title),
    el("div", { class:"menuBtn__desc" }, desc),
  ]);
  const go = () => router.go(route);
  b.addEventListener("click", go);
  b.addEventListener("keydown", (e)=>{ if(e.key === "Enter" || e.key === " ") go(); });
  return b;
}

function showPopup(title, message){
  const overlay = el("div", { class:"overlay" }, [
    el("div", { class:"card dialog" }, [
      el("div", { class:"card__title" }, title),
      el("div", { class:"card__sub" }, message),
      el("div", { class:"hr" }),
      el("div", { class:"row", style:"justify-content:flex-end" }, [
        el("button", { class:"btn", type:"button" }, "OK")
      ])
    ])
  ]);
  const btn = overlay.querySelector("button");
  btn.addEventListener("click", ()=> overlay.remove());
  overlay.addEventListener("click", (e)=>{ if(e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

export function mountHome(root){
  clear(root);

  const status = el("div", { style:"color:var(--muted); font-size:12px" }, "Dataset laden…");

  function fmtUpdated(iso){
    if(!iso) return "";
    const d = new Date(iso);
    if(isNaN(d.getTime())) return "";
    return d.toLocaleString("nl-NL");
  }

  async function refreshStatus(){
    const meta = loadMeta();
    if(!meta?.fileName){
      status.textContent = "Geen dataset geladen.";
      return;
    }
    const src = meta.fileSource === "repo" ? "vaste dataset (repo)" : (meta.fileSource || "dataset");
    status.textContent = `${meta.fileName} — ${src}${meta.updatedAt ? ` — bijgewerkt: ${fmtUpdated(meta.updatedAt)}` : ""}`;
  }

  const btnReload = el("button", { class:"btn", type:"button" }, "Herlaad vaste dataset");
  btnReload.addEventListener("click", async ()=>{
    btnReload.disabled = true;
    btnReload.textContent = "Laden…";
    try{
      const res = await importExcelFromUrl(FIXED_DATASET_URL, "silo-data.xlsx");
      await refreshStatus();
      showPopup("Dataset geladen", res?.meta?.fileName ? `✅ ${res.meta.fileName}` : "✅ Dataset geladen");
    }catch(err){
      console.error(err);
      showPopup("Dataset laden mislukt", err?.message || String(err));
    }finally{
      btnReload.disabled = false;
      btnReload.textContent = "Herlaad vaste dataset";
    }
  });

  const btnClear = el("button", { class:"btn btn--ghost", type:"button" }, "Wis lokale cache");
  btnClear.addEventListener("click", async ()=>{
    await clearDataset();
    await refreshStatus();
    showPopup("Cache gewist", "Lokale opslag is leeggemaakt. SILO laadt de vaste dataset opnieuw zodra je een module opent (of als je op 'Herlaad' klikt)." );
  });

  const controls = el("div", { class:"card", style:"margin-bottom:14px" }, [
    el("div", { class:"card__title" }, "Dataset"),
    el("div", { class:"card__sub" }, "SILO gebruikt een vaste Excel uit de repo (geen upload meer)."),
    el("div", { class:"hr" }),
    el("div", { class:"row" }, [btnReload, btnClear]),
    el("div", { style:"height:8px" }),
    status
  ]);

  const grid = el("div", { class:"menuGrid" }, [
    menuBtn("Dashboard", "Rijder selecteren en kerncijfers in tiles.", "dashboard"),
    menuBtn("Filters & parameters", "Combineer filters om specifieke data te vinden.", "filters"),
    menuBtn("Head-to-Head", "Vergelijk rijders en duels in één oogopslag.", "headtohead"),
    menuBtn("Kampioenen", "Top 3 per toernooi, seizoen, afstand en sekse.", "champions"),
    menuBtn("Biografie", "Profiel en volledige resultaten per rijder.", "biography"),
    menuBtn("A Final presentation", "Startposities kiezen en presenteren (2 tegelijk).", "finalpresentation"),
    menuBtn("Excel-overzicht", "Bekijk de inhoud van de vaste Excel (tabellen & meta).", "exceloverview"),
  ]);

  root.appendChild(controls);

  // Auto-load fixed dataset if needed
  (async ()=>{
    try{
      await ensureFixedDatasetLoaded();
    }catch(err){
      console.error(err);
      showPopup("Dataset laden mislukt", err?.message || String(err));
    }finally{
      refreshStatus();
    }
  })();

  root.appendChild(sectionCard({
    title:"Modules",
    subtitle:"Klik om naar een module te gaan.",
    children:[grid]
  }));
}
