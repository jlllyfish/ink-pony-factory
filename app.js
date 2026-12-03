// ink — code du widget (chargé par index_pdf.html)
// ════════════════════════════════════════════════════════════════
// Configuration
// ════════════════════════════════════════════════════════════════
// Version : lue dans l'URL de ce fichier (app.js?v=…), écrite par la publication automatique.
// « dev » quand le widget est servi sans publication (test local).
const VERSION = (() => {
  const v = new URL(import.meta.url).searchParams.get("v");
  return v && v !== "__VERSION__" ? v : "dev";
})();
const TABLE_MODELES = "Modeles_PDF";
const COLS_MODELE = { nom: "Nom", contenu: "Contenu", tableRef: "Table_cible", tableNom: "Table_cible_nom",
                      images: "Images", mode: "Mode", nomFichier: "Nom_fichier", miseEnPage: "Mise_en_page" };
// Types attendus pour la création ou la réparation automatique de Modeles_PDF
const TYPES_MODELE = {
  Nom:             { type: "Text", label: "Nom" },
  Contenu:         { type: "Text", label: "Contenu" },
  Table_cible:     { type: "Int", label: "Table cible" },
  Table_cible_nom: { type: "Text", label: "Table cible (nom)" },
  Mode:            { type: "Choice", label: "Mode",
                     widgetOptions: JSON.stringify({ choices: ["Fiche", "Rapport"], choiceOptions: {} }) },
  Nom_fichier:     { type: "Text", label: "Nom de fichier" },
  Mise_en_page:    { type: "Text", label: "Mise en page" },
  Images:          { type: "Attachments", label: "Images" },
};
// Archivage : chaque PDF généré peut être déposé dans Documents_PDF.
// Une ligne par couple (modèle, clé) : régénérer remplace le PDF précédent.
const TABLE_DOCS = "Documents_PDF";
const COLS_DOC = { cle: "Cle", fichier: "Fichier", lien: "Lien", modele: "Modele", table: "Table_source",
                   ligne: "Ligne_source", mode: "Mode", nb: "Nb_lignes", le: "Genere_le", par: "Genere_par" };
const TYPES_DOC = {
  Cle:          { type: "Text", label: "Clé" },
  Fichier:      { type: "Attachments", label: "Fichier" },
  Lien:         { type: "Text", label: "Lien", widgetOptions: JSON.stringify({ widget: "HyperLink" }) },
  Modele:       { type: `Ref:${TABLE_MODELES}`, label: "Modèle" },
  Table_source: { type: "Text", label: "Table source" },
  Ligne_source: { type: "Int", label: "Ligne source" },
  Mode:         { type: "Choice", label: "Mode",
                  widgetOptions: JSON.stringify({ choices: ["Fiche", "Rapport"], choiceOptions: {} }) },
  Nb_lignes:    { type: "Int", label: "Nombre de lignes" },
  Genere_le:    { type: "DateTime:Europe/Paris", label: "Généré le" },
  Genere_par:   { type: "Text", label: "Généré par" },
};
// Formules déclenchées : recalculées à la création et à chaque remplacement (recalcWhen 2 = mises à jour manuelles)
const DECLENCHEES_DOC = { Genere_le: "NOW()", Genere_par: "user.Name" };
const CLE_RAPPORT = "(rapport)";
const TYPES_CLE = ["Text", "Int", "Choice"];
const TYPES_GROUPE = ["Text", "Int", "Choice", "Ref"];
const SANS_VALEUR = "(sans valeur)";
const DELAI_SAUVEGARDE = 1500;
const ICONES_TYPE = { Text: "ri-text", Numeric: "ri-hashtag", Int: "ri-hashtag", Date: "ri-calendar-line", DateTime: "ri-time-line",
  Bool: "ri-checkbox-line", Choice: "ri-list-check", ChoiceList: "ri-list-check-2", Ref: "ri-links-line", RefList: "ri-links-line" };
const FONCTIONS = { somme: "Somme", moyenne: "Moyenne", min: "Minimum", max: "Maximum" };
const FORMATS = { a4: { l: 210, h: 297, css: "A4" }, a5: { l: 148, h: 210, css: "A5" }, letter: { l: 216, h: 279, css: "letter" } };
const MEP_DEFAUT = {
  format: "a4", orientation: "portrait", police: 11, interligne: 1.35,
  marges: { haut: 20, bas: 20, gauche: 20, droite: 20 },
  enTete: { g: "", c: "", d: "" },
  pied: { g: "", c: "", d: "" },
  sansPremiere: false, colLibelle: null,
  archive: false, colCle: null, colGroupe: null,
};
// Interlignage, comme dans Word : 1 = simple (hauteur naturelle de la police), 2 = double.
// pdfmake multiplie la hauteur naturelle de Marianne (ascendante + descendante = 1,387 em) ;
// l'éditeur applique le même produit en CSS pour que l'écran corresponde au PDF.
const INTERLIGNES = [1, 1.15, 1.35, 1.5, 2];
const HAUTEUR_MARIANNE = 1.387;
const lireInterligne = (v) => { const n = Math.round(parseFloat(v) * 100) / 100; return n >= 0.8 && n <= 3 ? n : null; };
const virgule = (n) => String(n).replace(".", ",");
const CONTENU_VIDE = { type: "doc", content: [
  { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Titre du document" }] },
  { type: "paragraph", content: [{ type: "text", text: "Tapez @ pour insérer un champ, ou cliquez sur un champ dans la colonne de gauche." }] }] };

// Formats de valeur proposés selon le type de colonne
const FORMATS_VALEUR = {
  Date: { "": "31/12/2026", long: "31 décembre 2026", moisAn: "décembre 2026", annee: "2026", iso: "2026-12-31" },
  DateTime: { "": "31/12/2026 14:05", long: "31 décembre 2026 à 14:05", dateSeule: "31/12/2026", heure: "14:05" },
  Numeric: { "": "Comme dans Grist", entier: "1 235", deux: "1 234,50", euro: "1 234,50 €", pourcent: "12,3 %" },
  Int: { "": "Comme dans Grist", deux: "1 234,00", euro: "1 234,00 €", pourcent: "12 %" },
  Text: { "": "Tel quel", majuscules: "MAJUSCULES", minuscules: "minuscules", capitale: "Première Lettre" },
  Choice: { "": "Tel quel", majuscules: "MAJUSCULES", minuscules: "minuscules", capitale: "Première Lettre" },
  Ref: { "": "Tel quel", majuscules: "MAJUSCULES", minuscules: "minuscules", capitale: "Première Lettre" },
  ChoiceList: { "": "Virgules", pointVirgule: "Points-virgules", lignes: "Une par ligne", puces: "Puces • une par ligne" },
  RefList: { "": "Virgules", pointVirgule: "Points-virgules", lignes: "Une par ligne", puces: "Puces • une par ligne" },
  Bool: { "": "Oui / Non", croix: "X ou rien", coche: "✓ ou rien", vraiFaux: "Vrai / Faux" },
};
const OPERATEURS = {
  rempli: "est rempli", vide: "est vide",
  egal: "est égal à", different: "est différent de",
  contient: "contient", superieur: "est supérieur à", inferieur: "est inférieur à",
  vrai: "est coché", faux: "n'est pas coché",
};
const OP_SANS_VALEUR = ["rempli", "vide", "vrai", "faux"];

// ════════════════════════════════════════════════════════════════
// État
// ════════════════════════════════════════════════════════════════
const $ = (id) => document.getElementById(id);
let editor = null;
let TABLES = [];
let META_COLS = [];
let COLONNES = [];
let COLS = new Map();
let MODELES = [];
let GALERIE = [];
let modele = null;
let mep = structuredClone(MEP_DEFAUT);
let modeDoc = "Fiche";
let modeleNomFichier = "";
let colLibelle = null;
let tableCourante = null;
let tableLiee = null;
let modeLie = false;
let recsLies = [];
let enregistrements = [];
let index = 0;
let pret = false;
let enApercu = false;
let chargement = false;
let minuteur = null;
let dernierEtat = null;
let ecritureEnCours = false;
let baliseEnCours = null;   // { pos, attrs }
let condEnCours = null;     // { pos, attrs }

const estRapport = () => modeDoc === "Rapport";

// ════════════════════════════════════════════════════════════════
// Utilitaires
// ════════════════════════════════════════════════════════════════
// Marianne ne contient pas l'espace fine insécable produite par toLocaleString
const nbsp = (s) => String(s ?? "").replace(/[\u202F\u2009]/g, "\u00A0");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const attendre = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
const typeBase = (type) => String(type || "Any").split(":")[0];
const listeIds = (v) => (Array.isArray(v) ? (v[0] === "L" ? v.slice(1) : v).filter(Number.isInteger) : []);
const borner = (v, min, max, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
const estNumerique = (col) => ["Numeric", "Int"].includes(typeBase(col.type));

function statut(msg) { $("statut").textContent = msg || ""; }
function alerte(msg, niveau = "error") {
  $("alerte").innerHTML = msg ? `<div class="fr-alert fr-alert--${niveau} fr-alert--sm"><p>${esc(msg)}</p></div>` : "";
}
function etatSauvegarde(cle) {
  const t = { enregistre: `<i class="ri-check-line"></i>Enregistré`, encours: `<i class="ri-loader-4-line"></i>Enregistrement…`,
              modifie: `<i class="ri-pencil-line"></i>Modifié`, erreur: `<i class="ri-error-warning-line"></i>Non enregistré`, "": "" };
  $("etat-sauvegarde").innerHTML = t[cle] ?? "";
  $("etat-sauvegarde").style.color = cle === "erreur" ? "#CE0500" : "#666";
}
function colonnesEnLignes(t) {
  return t.id.map((id, i) => { const r = { id }; for (const k in t) r[k] = t[k][i]; return r; });
}
const memoire = {
  lire: (k) => { try { return localStorage.getItem(`publipostage:${k}`); } catch { return null; } },
  ecrire: (k, v) => { try { localStorage.setItem(`publipostage:${k}`, v); } catch {} },
};

// ════════════════════════════════════════════════════════════════
// Pièces jointes Grist → blob URL
// ════════════════════════════════════════════════════════════════
const CACHE_PJ = new Map();
// Moindre privilège : on tente d'abord un jeton en lecture seule. Mais en lecture seule,
// Grist plafonne le rôle à « viewer » et refuse les pièces jointes (403 « Cannot access
// attachment ») si des règles d'accès limitent les lecteurs : on bascule alors sur un
// jeton complet, et on s'en souvient pour la session.
const JETONS = { lecture: null, complet: null };
let jetonCompletRequis = false;
function jeton(complet) {
  const k = complet ? "complet" : "lecture";
  if (!JETONS[k]) JETONS[k] = grist.docApi.getAccessToken({ readOnly: !complet }).catch((e) => { JETONS[k] = null; throw e; });
  return JETONS[k];
}
async function tenterPJ(id, complet, renouveler = false) {
  if (renouveler) JETONS[complet ? "complet" : "lecture"] = null;
  const { token, baseUrl } = await jeton(complet);
  return fetch(`${baseUrl}/attachments/${id}/download?auth=${encodeURIComponent(token)}`);
}
const refuse = (r) => r.status === 401 || r.status === 403;
async function telechargerPJ(id) {
  let r;
  if (!jetonCompletRequis) {
    r = await tenterPJ(id, false);
    if (refuse(r)) r = await tenterPJ(id, false, true);   // jeton expiré
  }
  if (!r || refuse(r)) {
    r = await tenterPJ(id, true);
    if (refuse(r)) r = await tenterPJ(id, true, true);
    if (r.ok) jetonCompletRequis = true;
  }
  if (!r.ok) throw new Error(`Pièce jointe ${id} : HTTP ${r.status} ${(await r.text().catch(() => "")).slice(0, 120)}`);
  return URL.createObjectURL(await typerImage(await r.blob()));
}
// Un SVG servi sans type image/svg+xml ne s'affiche pas : on le retype d'après son contenu
async function typerImage(blob) {
  if (blob.type.startsWith("image/")) return blob;
  const debut = (await blob.slice(0, 512).text()).trimStart().toLowerCase();
  const svg = debut.startsWith("<svg") || (debut.startsWith("<?xml") && debut.includes("<svg"));
  return svg ? new Blob([blob], { type: "image/svg+xml" }) : blob;
}
function urlPJ(id) {
  if (!CACHE_PJ.has(id)) CACHE_PJ.set(id, telechargerPJ(id).catch((e) => { CACHE_PJ.delete(id); throw e; }));
  return CACHE_PJ.get(id);
}
async function chargerGalerie() {
  const ids = new Set();
  MODELES.forEach((m) => listeIds(m[COLS_MODELE.images]).forEach((id) => ids.add(id)));
  // Les noms de fichiers sont un plus : si les règles d'accès bloquent _grist_Attachments
  // (règle par défaut refusant la lecture), la galerie reste utilisable sans eux.
  let noms = new Map();
  try {
    const a = await grist.docApi.fetchTable("_grist_Attachments");
    noms = new Map(a.id.map((id, i) => [id, a.fileName[i]]));
  } catch (e) { console.info("[ink] noms des images indisponibles :", e.message); }
  GALERIE = [...ids].map((id) => ({ id, nom: noms.get(id) || `Image ${id}` }));
}

// ════════════════════════════════════════════════════════════════
// Images selon la ligne : pièce jointe lue dans une colonne de la table source,
// ou dans la table liée par une colonne Référence (ex. Établissement › Logo).
// Le nœud image porte imgCol (colonne source) et imgSub (colonne de la table liée).
// ════════════════════════════════════════════════════════════════
const metaCol = (ref) => META_COLS.find((c) => c.ref === ref) || null;
const colonnesPJ = (tableRef) => META_COLS.filter((c) => c.parent === tableRef && typeBase(c.type) === "Attachments")
  .sort((a, b) => a.pos - b.pos);
function sourcesImages() {
  if (!tableCourante) return [];
  const directes = colonnesPJ(tableCourante.ref).map((c) => ({ col: c.ref, sub: null, libelle: c.label }));
  const liees = COLONNES.filter((c) => ["Ref", "RefList"].includes(typeBase(c.type))).flatMap((c) => {
    const cible = TABLES.find((t) => t.tableId === String(c.type).split(":")[1]);
    return cible ? colonnesPJ(cible.ref).map((a) => ({ col: c.ref, sub: a.ref, libelle: `${c.label} › ${a.label}` })) : [];
  });
  return [...directes, ...liees];
}
// Chemin de lecture, ou null si une colonne a disparu ou changé de type
function cheminImage(colRef, subRef) {
  const col = metaCol(colRef);
  if (!col || col.parent !== tableCourante?.ref) return null;
  const t = typeBase(col.type);
  if (!subRef) return t === "Attachments" ? { colId: col.colId, libelle: col.label } : null;
  if (t !== "Ref" && t !== "RefList") return null;
  const table = String(col.type).split(":")[1];
  const sub = metaCol(subRef);
  const cible = TABLES.find((x) => x.tableId === table);
  if (!sub || !cible || sub.parent !== cible.ref || typeBase(sub.type) !== "Attachments") return null;
  return { colId: col.colId, table, subColId: sub.colId, libelle: `${col.label} › ${sub.label}` };
}
// Première ligne pointée par une Référence ou une liste de Références
function premiereRef(v) {
  if (typeof v === "number") return v || null;
  if (Array.isArray(v)) return v[0] === "L" ? premiereRef(v[1]) : v[0] === "R" ? (v[2] || null) : premiereRef(v[0]);
  if (v && typeof v === "object") return v.rowId ?? v.id ?? null;
  return null;
}
// Tables liées : relues au plus toutes les 10 s pour voir les logos ajoutés entre deux aperçus
const CACHE_TABLES = new Map();
function lignesTable(tableId) {
  const c = CACHE_TABLES.get(tableId);
  if (c && Date.now() - c.t < 10000) return c.p;
  const p = grist.docApi.fetchTable(tableId).then((t) => new Map(colonnesEnLignes(t).map((r) => [r.id, r])));
  p.catch(() => CACHE_TABLES.delete(tableId));
  CACHE_TABLES.set(tableId, { t: Date.now(), p });
  return p;
}
async function idImage(rec, chemin) {
  if (!chemin) return null;
  if (!chemin.table) return listeIds(rec[chemin.colId])[0] ?? null;
  const id = premiereRef(rec[chemin.colId]);
  if (!id) return null;
  const ligne = (await lignesTable(chemin.table)).get(id);
  return ligne ? listeIds(ligne[chemin.subColId])[0] ?? null : null;
}
// Dimensions réelles, pour inscrire l'image dans le cadre sans la déformer
const CACHE_DIMS = new Map();
function dimsPJ(id) {
  if (!CACHE_DIMS.has(id)) {
    CACHE_DIMS.set(id, urlPJ(id).then(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { l: img.naturalWidth, h: img.naturalHeight };
    }).catch((e) => { CACHE_DIMS.delete(id); throw e; }));
  }
  return CACHE_DIMS.get(id);
}
// Résolu avant la fusion (asynchrone), lu pendant la fusion (synchrone)
const IMAGES_LIGNES = new Map();   // "ligne|col|sub" → { url, l, h } ou null
const cleImage = (rec, col, sub) => `${rec.id}|${col}|${sub ?? ""}`;
async function prechargerImagesLignes(html, recs) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  const specs = new Map();
  tmp.querySelectorAll("img[data-img-col]").forEach((img) => {
    const col = Number(img.dataset.imgCol), sub = Number(img.dataset.imgSub) || null;
    specs.set(`${col}|${sub ?? ""}`, { col, sub, chemin: cheminImage(col, sub) });
  });
  const taches = [];
  for (const { col, sub, chemin } of specs.values()) {
    for (const rec of recs) {
      taches.push((async () => {
        let res = null;
        try {
          const id = await idImage(rec, chemin);
          if (id) {
            const [url, d] = await Promise.all([urlPJ(id), dimsPJ(id)]);
            res = { url, ...d };
          }
        } catch (e) { console.warn("Image de la ligne indisponible :", e); }
        IMAGES_LIGNES.set(cleImage(rec, col, sub), res);
      })());
    }
  }
  await Promise.all(taches);
}
// Remplace chaque cadre par l'image de la ligne, inscrite dans le cadre ; pas d'image → rien
function remplacerImagesLignes(racine, rec) {
  racine.querySelectorAll("img[data-img-col]").forEach((img) => {
    const col = Number(img.dataset.imgCol), sub = Number(img.dataset.imgSub) || null;
    const res = rec && IMAGES_LIGNES.get(cleImage(rec, col, sub));
    if (!res || !res.l || !res.h) return img.remove();
    const cadreL = parseFloat(img.getAttribute("width")) || 200;
    const cadreH = parseFloat(img.getAttribute("height")) || cadreL / 2;
    const k = Math.min(cadreL / res.l, cadreH / res.h);
    img.setAttribute("src", res.url);
    img.setAttribute("width", String(Math.round(res.l * k)));
    img.setAttribute("height", String(Math.round(res.h * k)));
    img.removeAttribute("style");
    delete img.dataset.imgCol;
    delete img.dataset.imgSub;
  });
}
// Cadre affiché dans l'éditeur à la place de l'image
const CACHE_CADRES = new Map();
function cadreImage(libelle) {
  const cle = libelle ?? "";
  if (!CACHE_CADRES.has(cle)) {
    const coul = libelle ? "#000091" : "#CE0500";
    const ligne2 = libelle ? esc(libelle.length > 26 ? `${libelle.slice(0, 25)}…` : libelle) : "Colonne introuvable";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100">`
      + `<rect x="1" y="1" width="198" height="98" rx="4" fill="#F5F5FE" stroke="${coul}" stroke-width="1.5" stroke-dasharray="6 4"/>`
      + `<text x="100" y="44" font-family="Marianne, Arial, sans-serif" font-size="11" text-anchor="middle" fill="#666">Image selon la ligne</text>`
      + `<text x="100" y="64" font-family="Marianne, Arial, sans-serif" font-size="13" font-weight="700" text-anchor="middle" fill="${coul}">${ligne2}</text></svg>`;
    CACHE_CADRES.set(cle, URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })));
  }
  return CACHE_CADRES.get(cle);
}
const libelleImageLigne = (attrs) => cheminImage(attrs.imgCol, attrs.imgSub)?.libelle ?? null;
// Met à jour les cadres (libellés, colonnes disparues) sans marquer le modèle comme modifié
function peindreImagesLignes() {
  if (!editor) return;
  const tr = editor.state.tr;
  editor.state.doc.descendants((n, pos) => {
    if (n.type.name !== "image" || !n.attrs.imgCol) return;
    const libelle = libelleImageLigne(n.attrs);
    const src = cadreImage(libelle);
    if (n.attrs.src !== src) tr.setNodeMarkup(pos, undefined, { ...n.attrs, src, alt: libelle || "Image selon la ligne" });
  });
  if (!tr.docChanged) return;
  const etait = chargement;
  chargement = true;
  editor.view.dispatch(tr.setMeta("addToHistory", false));
  chargement = etait;
}

// ════════════════════════════════════════════════════════════════
// Métadonnées : tables et colonnes
// ════════════════════════════════════════════════════════════════
// fetchTable("_grist_Tables") est soumis aux règles par défaut du document : si elles refusent
// la lecture aux éditeurs (« Blocked by table read access rules »), on lit les mêmes métadonnées
// par l'API REST, que Grist filtre au lieu de refuser. Résultat au même format que fetchTable.
let metaParRest = false;
const estRefusRegles = (e) => /access rules/i.test(e?.message || "");
async function getRest(chemin) {
  for (const renouveler of [false, true]) {
    if (renouveler) JETONS.complet = null;
    const { token, baseUrl } = await jeton(true);
    const sep = chemin.includes("?") ? "&" : "?";
    const r = await fetch(`${baseUrl}${chemin}${sep}auth=${encodeURIComponent(token)}`);
    if (refuse(r) && !renouveler) continue;
    if (!r.ok) throw new Error(`${chemin} : HTTP ${r.status} ${(await r.text().catch(() => "")).slice(0, 120)}`);
    return r.json();
  }
}
async function lireMetaRest() {
  const { tables } = await getRest("/tables");
  const parTable = await Promise.all(tables.map((tb) =>
    getRest(`/tables/${encodeURIComponent(tb.id)}/columns?hidden=true`).then((x) => x.columns || [])));
  const t = { id: [], tableId: [], summarySourceTable: [] };
  const c = { id: [], parentId: [], parentPos: [], colId: [], label: [], type: [], displayCol: [], formula: [], widgetOptions: [] };
  tables.forEach((tb, i) => {
    const cols = parTable[i];
    const ref = tb.fields?.tableRef ?? cols.find((x) => x.fields?.parentId)?.fields.parentId;
    if (!ref) return;
    t.id.push(ref); t.tableId.push(tb.id); t.summarySourceTable.push(tb.fields?.summarySourceTable || 0);
    for (const col of cols) {
      const f = col.fields || {};
      if (!f.colRef) continue;
      c.id.push(f.colRef); c.parentId.push(f.parentId ?? ref); c.parentPos.push(f.parentPos ?? 0);
      c.colId.push(col.id); c.label.push(f.label || ""); c.type.push(f.type || "Any");
      c.displayCol.push(f.displayCol || 0); c.formula.push(f.formula || ""); c.widgetOptions.push(f.widgetOptions || "");
    }
  });
  return [t, c];
}
async function lireMeta() {
  if (!metaParRest) {
    try {
      return await Promise.all([grist.docApi.fetchTable("_grist_Tables"), grist.docApi.fetchTable("_grist_Tables_column")]);
    } catch (e) {
      if (!estRefusRegles(e)) throw e;
      console.info("[ink] métadonnées lues par l'API REST (règles d'accès)");
      metaParRest = true;
    }
  }
  return lireMetaRest();
}
const lireOptions = (w) => { try { const o = typeof w === "string" ? JSON.parse(w || "{}") : w; return o && typeof o === "object" ? o : {}; } catch { return {}; } };
async function chargerMeta() {
  const [t, c] = await lireMeta();
  TABLES = t.id.map((ref, i) => ({ ref, tableId: t.tableId[i], resume: t.summarySourceTable[i] }))
    .filter((x) => !x.resume && !x.tableId.startsWith("GristHidden_") && x.tableId !== TABLE_MODELES && x.tableId !== TABLE_DOCS)
    .sort((a, b) => a.tableId.localeCompare(b.tableId));
  META_COLS = c.id.map((ref, i) => ({ ref, parent: c.parentId[i], pos: c.parentPos[i], colId: c.colId[i],
    label: c.label[i] || c.colId[i], type: c.type[i], displayCol: c.displayCol[i], formula: c.formula?.[i] || "",
    opts: lireOptions(c.widgetOptions?.[i]) }));

  const refModeles = t.id.find((_, i) => t.tableId[i] === TABLE_MODELES);
  if (!refModeles) return { table: false, manquantes: Object.keys(TYPES_MODELE), mauvais: [] };
  const parCol = new Map(META_COLS.filter((c) => c.parent === refModeles).map((c) => [c.colId, c]));
  const manquantes = Object.keys(TYPES_MODELE).filter((c) => !parCol.has(c));
  // Un CSV réimporté perd les types : on repère aussi les colonnes mal typées
  const mauvais = Object.entries(TYPES_MODELE)
    .filter(([colId, def]) => parCol.has(colId) && typeBase(parCol.get(colId).type) !== def.type)
    .map(([colId]) => colId);
  return { table: true, manquantes, mauvais };
}

// Crée la table ou complète les colonnes manquantes ou mal typées
async function installerTable(etat) {
  const actions = [];
  if (!etat.table) {
    actions.push(["AddTable", TABLE_MODELES,
      Object.entries(TYPES_MODELE).map(([colId, def]) => ({ id: colId, ...def }))]);
  } else {
    for (const colId of etat.manquantes)
      actions.push(["AddColumn", TABLE_MODELES, colId, { ...TYPES_MODELE[colId], isFormula: false }]);
    for (const colId of etat.mauvais)
      actions.push(["ModifyColumn", TABLE_MODELES, colId, { ...TYPES_MODELE[colId] }]);
  }
  await grist.docApi.applyUserActions(actions);
}
function colonnesDe(tableRef) {
  const parRef = new Map(META_COLS.map((c) => [c.ref, c]));
  return META_COLS
    .filter((c) => c.parent === tableRef && c.colId !== "manualSort" && !c.colId.startsWith("gristHelper_") && typeBase(c.type) !== "Attachments")
    .sort((a, b) => a.pos - b.pos)
    .map((c) => ({ ...c, displayColId: c.displayCol ? parRef.get(c.displayCol)?.colId : null }));
}

// ════════════════════════════════════════════════════════════════
// Valeurs : lecture et formatage
// ════════════════════════════════════════════════════════════════
function brute(rec, col) {
  if (!rec) return null;
  if (col.displayColId && col.displayColId in rec) return rec[col.displayColId];
  return rec[col.colId];
}
function dateDe(v) {
  if (v instanceof Date) return v;
  if (typeof v === "number") return new Date(v * 1000);
  if (Array.isArray(v) && (v[0] === "d" || v[0] === "D")) return new Date(v[1] * 1000);
  return null;
}
function texteSelonFormat(txt, fmt) {
  if (fmt === "majuscules") return txt.toLocaleUpperCase("fr-FR");
  if (fmt === "minuscules") return txt.toLocaleLowerCase("fr-FR");
  if (fmt === "capitale") return txt.replace(/(^|\s|['-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase("fr-FR"));
  return txt;
}
function formater(v, col, fmt = "") {
  const type = typeBase(col.type);
  if (v === false) return type === "Bool" ? formaterBool(false, fmt) : "";
  if (v === null || v === undefined || v === "") return "";
  if (type === "Bool") return formaterBool(!!v, fmt);

  // Listes
  if (Array.isArray(v) && v[0] === "L") {
    const sous = { ...col, type: type === "RefList" ? "Ref" : type === "ChoiceList" ? "Choice" : "Any" };
    const items = v.slice(1).map((x) => formater(x, sous, ["majuscules", "minuscules", "capitale"].includes(fmt) ? fmt : "")).filter(Boolean);
    if (!items.length) return "";
    if (fmt === "pointVirgule") return items.join(" ; ");
    if (fmt === "lignes") return items.join("\n");
    if (fmt === "puces") return items.map((x) => `• ${x}`).join("\n");
    return items.join(", ");
  }
  if (Array.isArray(v) && typeof v[0] === "string" && v[0].length === 1) {
    const [code] = v;
    if (code === "E") return "#Erreur";
    if (code === "R") return texteSelonFormat(String(v[2]), fmt);
    if (code !== "d" && code !== "D") return "";
  } else if (Array.isArray(v)) {
    return v.map((x) => formater(x, { ...col, type: "Any" }, fmt)).filter(Boolean).join(", ");
  }

  // Dates
  if (type === "Date" || type === "DateTime") {
    const d = dateDe(v);
    if (!d || isNaN(d)) return String(v);
    const tz = type === "Date" ? "UTC" : (String(col.type).split(":")[1] || undefined);
    const o = (opts) => { try { return d.toLocaleString("fr-FR", { timeZone: tz, ...opts }); } catch { return d.toLocaleDateString("fr-FR"); } };
    if (fmt === "long") return type === "DateTime"
      ? o({ dateStyle: "long", timeStyle: "short" }).replace(" ", " à ").replace(/à (\d)/, "à $1")
      : o({ day: "numeric", month: "long", year: "numeric" });
    if (fmt === "moisAn") return o({ month: "long", year: "numeric" });
    if (fmt === "annee") return o({ year: "numeric" });
    if (fmt === "iso") { try { return d.toISOString().slice(0, 10); } catch { return String(v); } }
    if (fmt === "dateSeule") return o({ day: "2-digit", month: "2-digit", year: "numeric" });
    if (fmt === "heure") return o({ hour: "2-digit", minute: "2-digit" });
    return type === "DateTime" ? o({ dateStyle: "short", timeStyle: "short" }) : o({ day: "2-digit", month: "2-digit", year: "numeric" });
  }

  // Nombres
  if (typeof v === "number") {
    if (fmt === "entier") return nbsp(v.toLocaleString("fr-FR", { maximumFractionDigits: 0 }));
    if (fmt === "deux") return nbsp(v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    if (fmt === "euro") return nbsp(v.toLocaleString("fr-FR", { style: "currency", currency: "EUR" }));
    if (fmt === "pourcent") return nbsp(v.toLocaleString("fr-FR", { maximumFractionDigits: 2 })) + "\u00A0%";
    return nombreGrist(v, col.opts);
  }
  if (v instanceof Date) return v.toLocaleDateString("fr-FR");
  return texteSelonFormat(String(v), fmt);
}
// Format « Comme dans Grist » : reprend les réglages du panneau de la colonne (décimales min/max,
// monnaie, pourcentage, scientifique, négatifs entre parenthèses) avec la même logique que Grist
// (NumberFormat.ts). Seule différence voulue : séparateur de milliers toujours présent.
// Colonne sans aucun réglage : ancien comportement d'ink (3 décimales au plus).
const defini = (x) => x !== undefined && x !== null && x !== "" && Number.isFinite(Number(x));
const borne = (x, min) => Math.min(20, Math.max(min, Math.round(Number(x))));
function nombreGrist(v, o = {}) {
  const nf = { useGrouping: true };
  if (o.numMode === "currency") Object.assign(nf, { style: "currency", currency: o.currency || "EUR" });
  else if (o.numMode === "percent") nf.style = "percent";
  else if (o.numMode === "scientific") nf.notation = "scientific";
  if (defini(o.decimals)) nf.minimumFractionDigits = borne(o.decimals, 0);
  const tmp = new Intl.NumberFormat("fr-FR", nf).resolvedOptions();
  const min = tmp.minimumFractionDigits || 0;
  if (defini(o.maxDecimals)) nf.maximumFractionDigits = borne(o.maxDecimals, min);
  else if (!o.numMode) nf.maximumFractionDigits = borne(defini(o.decimals) ? 10 : 3, min);
  let txt;
  try { txt = new Intl.NumberFormat("fr-FR", nf).format(o.numSign === "parens" ? Math.abs(v) : v); }
  catch { txt = v.toLocaleString("fr-FR"); }
  if (o.numSign === "parens" && v < 0) txt = `(${txt})`;
  return nbsp(txt);
}
function formaterBool(b, fmt) {
  if (fmt === "croix") return b ? "X" : "";
  if (fmt === "coche") return b ? "✓" : "";
  if (fmt === "vraiFaux") return b ? "Vrai" : "Faux";
  return b ? "Oui" : "Non";
}
function valeurBalise(rec, col, fmt, siVide) {
  const txt = formater(brute(rec, col), col, fmt);
  return txt === "" ? (siVide || "") : txt;
}
function libelleEnregistrement(rec, i) {
  const col = COLS.get(colLibelle) || COLONNES[0];
  const txt = col ? formater(brute(rec, col), col) : "";
  return `${i + 1}. ${txt || `Ligne ${rec.id}`}`.slice(0, 80);
}
function nombreDe(rec, col) {
  const v = rec?.[col.colId];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
function calculer(fonc, col, recs, fmt = "") {
  if (fonc === "nb") return nbsp(recs.length.toLocaleString("fr-FR"));
  if (fonc === "datejour") return formater(new Date(), { type: "Date" }, fmt);
  if (!col) return "";
  const vals = recs.map((r) => nombreDe(r, col)).filter((v) => v !== null);
  if (!vals.length) return "";
  let n;
  if (fonc === "somme") n = vals.reduce((a, b) => a + b, 0);
  else if (fonc === "moyenne") n = vals.reduce((a, b) => a + b, 0) / vals.length;
  else if (fonc === "min") n = Math.min(...vals);
  else if (fonc === "max") n = Math.max(...vals);
  else return "";
  return formater(n, col, fmt || "");
}
function libelleBalise(colRef, fonc, secours) {
  const col = COLS.get(colRef);
  if (fonc === "nb") return "Nombre de lignes";
  if (fonc === "datejour") return "Date du jour";
  if (!col) return secours || "Champ inconnu";
  if (!fonc) return col.label;
  const prefixe = { somme: "Σ", moyenne: "Moy.", min: "Min.", max: "Max." }[fonc] || fonc;
  return `${prefixe} ${col.label}`;
}
function formatsPour(colRef, fonc) {
  if (fonc === "nb") return null;
  if (fonc === "datejour") return FORMATS_VALEUR.Date;
  const col = COLS.get(colRef);
  if (!col) return null;
  if (fonc) return FORMATS_VALEUR.Numeric;
  return FORMATS_VALEUR[typeBase(col.type)] || null;
}

// ════════════════════════════════════════════════════════════════
// Conditions
// ════════════════════════════════════════════════════════════════
function resumeCondition(attrs) {
  const col = COLS.get(attrs.colRef);
  const nom = col ? col.label : "champ supprimé";
  const op = OPERATEURS[attrs.op] || attrs.op;
  return OP_SANS_VALEUR.includes(attrs.op) ? `Si ${nom} ${op}` : `Si ${nom} ${op} « ${attrs.valeur || ""} »`;
}
function conditionVraie(attrs, rec) {
  const col = COLS.get(attrs.colRef);
  if (!col) return true;
  const v = brute(rec, col);
  const txt = formater(v, col);
  const cible = String(attrs.valeur ?? "").trim();
  switch (attrs.op) {
    case "rempli": return txt !== "";
    case "vide": return txt === "";
    case "vrai": return !!v && v !== "false";
    case "faux": return !v || v === "false";
    case "egal": return norm(txt) === norm(cible);
    case "different": return norm(txt) !== norm(cible);
    case "contient": return norm(txt).includes(norm(cible));
    case "superieur": case "inferieur": {
      const a = typeof v === "number" ? v : parseFloat(String(txt).replace(/\s/g, "").replace(",", "."));
      const b = parseFloat(cible.replace(/\s/g, "").replace(",", "."));
      if (Number.isNaN(a) || Number.isNaN(b)) return attrs.op === "superieur" ? norm(txt) > norm(cible) : norm(txt) < norm(cible);
      return attrs.op === "superieur" ? a > b : a < b;
    }
    default: return true;
  }
}

// ════════════════════════════════════════════════════════════════
// Mise en page
// ════════════════════════════════════════════════════════════════
function dimensions() {
  const f = FORMATS[mep.format] || FORMATS.a4;
  return mep.orientation === "paysage" ? { l: f.h, h: f.l, css: `${f.css} landscape` } : { l: f.l, h: f.h, css: `${f.css} portrait` };
}
function normaliserMep(brut) {
  const m = structuredClone(MEP_DEFAUT);
  if (!brut || typeof brut !== "object") return m;
  if (FORMATS[brut.format]) m.format = brut.format;
  if (brut.orientation === "paysage") m.orientation = "paysage";
  m.police = borner(brut.police, 7, 16, MEP_DEFAUT.police);
  m.interligne = lireInterligne(brut.interligne) ?? MEP_DEFAUT.interligne;
  for (const k of ["haut", "bas", "gauche", "droite"]) m.marges[k] = borner(brut.marges?.[k], 0, 60, MEP_DEFAUT.marges[k]);
  for (const k of ["g", "c", "d"]) {
    m.enTete[k] = String(brut.enTete?.[k] ?? "").slice(0, 120);
    m.pied[k] = String(brut.pied?.[k] ?? "").slice(0, 120);
  }
  m.sansPremiere = !!brut.sansPremiere;
  m.colLibelle = Number.isInteger(brut.colLibelle) ? brut.colLibelle : null;
  m.archive = !!brut.archive;
  m.colCle = Number.isInteger(brut.colCle) ? brut.colCle : null;
  m.colGroupe = Number.isInteger(brut.colGroupe) ? brut.colGroupe : null;
  return m;
}
function remplirColLibelle() {
  $("mep-col-libelle").innerHTML = COLONNES.length
    ? COLONNES.map((c) => `<option value="${c.ref}">${esc(c.label)}</option>`).join("")
    : `<option value="">Aucune colonne</option>`;
  // Relit toujours le choix enregistré (mep) : au chargement du modèle, les colonnes
  // de la table ne sont pas encore connues et ne doivent pas écraser ce choix.
  colLibelle = COLS.has(mep.colLibelle) ? mep.colLibelle : (COLONNES[0]?.ref ?? null);
  $("mep-col-libelle").value = colLibelle ?? "";
}
function remplirFormulaireMep() {
  $("mep-mode").value = modeDoc;
  $("mep-format").value = mep.format;
  $("mep-orientation").value = mep.orientation;
  $("mep-police").value = mep.police;
  $("mep-interligne").value = String(mep.interligne);
  for (const k of ["haut", "bas", "gauche", "droite"]) $(`mep-${k}`).value = mep.marges[k];
  $("mep-eg").value = mep.enTete.g; $("mep-ec").value = mep.enTete.c; $("mep-ed").value = mep.enTete.d;
  $("mep-pg").value = mep.pied.g; $("mep-pc").value = mep.pied.c; $("mep-pd").value = mep.pied.d;
  $("mep-sans-premiere").checked = mep.sansPremiere;
  $("mep-nom-fichier").value = modeleNomFichier;
  $("mep-sans-entete").checked = !Object.values(mep.enTete).some(Boolean);
  $("mep-sans-pied").checked = !Object.values(mep.pied).some(Boolean);
  colLibelle = mep.colLibelle;
  remplirColLibelle();
  $("mep-archive").checked = mep.archive;
  remplirColCle();
  majBlocsMep();
  majApercuNom();
}
function majBlocsMep() {
  for (const [c, b] of [["mep-sans-entete", "bloc-entete"], ["mep-sans-pied", "bloc-pied"]]) {
    const off = $(c).checked;
    $(b).style.opacity = off ? ".4" : "1";
    $(b).querySelectorAll("input").forEach((i) => (i.disabled = off));
  }
  majBlocArchive();
}
function lireFormulaireMep() {
  const modeAvant = modeDoc, groupeAvant = mep.colGroupe;
  modeDoc = $("mep-mode").value === "Rapport" ? "Rapport" : "Fiche";
  mep = normaliserMep({
    format: $("mep-format").value, orientation: $("mep-orientation").value, police: $("mep-police").value,
    interligne: $("mep-interligne").value,
    marges: { haut: $("mep-haut").value, bas: $("mep-bas").value, gauche: $("mep-gauche").value, droite: $("mep-droite").value },
    enTete: $("mep-sans-entete").checked ? {} : { g: $("mep-eg").value, c: $("mep-ec").value, d: $("mep-ed").value },
    pied: $("mep-sans-pied").checked ? {} : { g: $("mep-pg").value, c: $("mep-pc").value, d: $("mep-pd").value },
    sansPremiere: $("mep-sans-premiere").checked,
    colLibelle: Number($("mep-col-libelle").value) || null,
    archive: $("mep-archive").checked,
    colCle: Number($("mep-col-cle").value) || null,
    colGroupe: Number($("mep-col-groupe").value) || null,
  });
  colLibelle = mep.colLibelle;
  // L'index change de sens (fiche ↔ groupe) : on repart du début
  if (modeAvant !== modeDoc || groupeAvant !== mep.colGroupe) index = 0;
  majBlocsMep();
  majNav();
  modeleNomFichier = $("mep-nom-fichier").value.slice(0, 200);
  appliquerMepEcran();
  if (modeAvant !== modeDoc) appliquerMode();
  majApercuNom();
  marquerModifie();
  if (enApercu) rafraichirApercu();
}
function appliquerMepEcran() {
  const d = dimensions();
  const f = $("feuille");
  f.style.width = `${d.l}mm`;
  f.style.minHeight = `${d.h}mm`;
  f.style.padding = `${mep.marges.haut}mm ${mep.marges.droite}mm ${mep.marges.bas}mm ${mep.marges.gauche}mm`;
  f.style.fontSize = `${mep.police}pt`;
  f.style.setProperty("--interligne", mep.interligne);
  const util = d.h - mep.marges.haut - mep.marges.bas;
  f.querySelector(".ProseMirror")?.style.setProperty("min-height", `${Math.max(util, 20)}mm`);
}
function nomFichierCalcule(rec) {
  const gabarit = modeleNomFichier.trim() || "{modele}";
  const brutNom = gabarit.replace(/\{([^}]+)\}/g, (_, cle) => {
    const k = cle.trim();
    if (k === "date") return new Date().toLocaleDateString("fr-CA");
    if (k === "modele") return modele?.[COLS_MODELE.nom] || "";
    const col = COLONNES.find((c) => c.colId === k) || COLONNES.find((c) => norm(c.label) === norm(k));
    return col && rec ? formater(brute(rec, col), col) : "";
  });
  const nom = brutNom.replace(/[\/\\:*?"<>|]/g, "_").replace(/\s+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "").slice(0, 120);
  return `${nom || "document"}.pdf`;
}
function majApercuNom() {
  const rec = recsCourants()[0];
  $("apercu-nom").textContent = rec ? nomFichierCalcule(rec) : "—";
}
["mep-mode", "mep-format", "mep-orientation", "mep-police", "mep-interligne", "mep-haut", "mep-bas", "mep-gauche", "mep-droite",
 "mep-eg", "mep-ec", "mep-ed", "mep-pg", "mep-pc", "mep-pd", "mep-sans-premiere", "mep-nom-fichier",
 "mep-sans-entete", "mep-sans-pied", "mep-col-libelle", "mep-archive", "mep-col-cle", "mep-col-groupe"]
  .forEach((id) => $(id).addEventListener("change", lireFormulaireMep));
$("mep-nom-fichier").addEventListener("input", () => { modeleNomFichier = $("mep-nom-fichier").value; majApercuNom(); });
function afficherMep(visible) {
  $("panneau-mep").hidden = !visible;
  $("btn-mise-en-page").classList.toggle("actif", visible);
}
$("btn-mise-en-page").addEventListener("click", () => afficherMep($("panneau-mep").hidden));
$("mep-defaut").addEventListener("click", () => {
  // L'archivage n'est pas de la mise en page : on le conserve
  mep = { ...structuredClone(MEP_DEFAUT), archive: mep.archive, colCle: mep.colCle, colGroupe: mep.colGroupe };
  remplirFormulaireMep();
  lireFormulaireMep();
});

function appliquerMode() {
  const r = estRapport();
  $("badge-mode-doc").className = `fr-badge fr-badge--sm ${r ? "fr-badge--purple-glycine" : ""}`;
  $("badge-mode-doc").textContent = r ? "Rapport" : "Fiche";
  $("bloc-rapport").hidden = !r;
  $("btn-repetee").hidden = !r;
  $("bloc-groupe").hidden = !r;
  afficherCalculs();
  majBlocArchive();
  majNav();
}

// ════════════════════════════════════════════════════════════════
// Modèles
// ════════════════════════════════════════════════════════════════
async function chargerModeles() {
  MODELES = colonnesEnLignes(await grist.docApi.fetchTable(TABLE_MODELES));
  trierModeles();
}
function trierModeles() {
  MODELES.sort((a, b) => String(a[COLS_MODELE.nom] || "").localeCompare(String(b[COLS_MODELE.nom] || ""), "fr"));
}
function nomTable(ref) { return TABLES.find((t) => t.ref === ref)?.tableId || ""; }
function afficherModeles() {
  $("sel-modele").innerHTML = MODELES.length
    ? MODELES.map((m) => {
        const t = nomTable(m[COLS_MODELE.tableRef]) || m[COLS_MODELE.tableNom] || "";
        return `<option value="${m.id}">${esc(m[COLS_MODELE.nom] || "Sans nom")}${t ? ` — ${esc(t)}` : ""}</option>`;
      }).join("")
    : `<option value="">Aucun modèle</option>`;
  $("sel-modele").value = modele ? String(modele.id) : "";
  ["btn-dupliquer", "btn-renommer", "btn-supprimer"].forEach((b) => ($(b).disabled = !modele));
}
function imagesUtilisees() {
  const ids = new Set();
  editor?.state.doc.descendants((n) => { if (n.type.name === "image" && n.attrs.att) ids.add(n.attrs.att); });
  return ids;
}
function nettoyerBlobs(n) {
  if (Array.isArray(n)) return n.map(nettoyerBlobs);
  if (!n || typeof n !== "object") return n;
  const c = { ...n };
  if (c.type === "image" && (c.attrs?.att || c.attrs?.imgCol)) c.attrs = { ...c.attrs, src: null };
  if (c.content) c.content = nettoyerBlobs(c.content);
  return c;
}
function marquerModifie() {
  if (chargement) return;
  etatSauvegarde("modifie");
  clearTimeout(minuteur);
  minuteur = setTimeout(() => sauvegarder(), DELAI_SAUVEGARDE);
}
function champsCourants() {
  const conservees = new Set([...listeIds(modele?.[COLS_MODELE.images]), ...imagesUtilisees()]);
  return {
    [COLS_MODELE.contenu]: JSON.stringify(nettoyerBlobs(editor.getJSON())),
    [COLS_MODELE.miseEnPage]: JSON.stringify(mep),
    [COLS_MODELE.mode]: modeDoc,
    [COLS_MODELE.nomFichier]: modeleNomFichier,
    [COLS_MODELE.images]: ["L", ...conservees],
    [COLS_MODELE.tableRef]: tableCourante?.ref ?? null,
    [COLS_MODELE.tableNom]: tableCourante?.tableId ?? "",
  };
}
const empreinte = (c) => JSON.stringify([c[COLS_MODELE.contenu], c[COLS_MODELE.miseEnPage], c[COLS_MODELE.mode],
                                         c[COLS_MODELE.nomFichier], c[COLS_MODELE.tableRef]]);
async function creerModele(nom, champs) {
  const c = { [COLS_MODELE.nom]: nom, [COLS_MODELE.mode]: "Fiche", ...champs };
  const r = await grist.docApi.applyUserActions([["AddRecord", TABLE_MODELES, null, c]]);
  const m = { id: r.retValues[0], ...c };
  MODELES.push(m);
  trierModeles();
  return m;
}
// N'écrit QUE dans un modèle déjà ouvert : aucune création implicite.
async function sauvegarder(force = false) {
  clearTimeout(minuteur);
  if (!editor || !modele || !pret || chargement || ecritureEnCours) return;
  const champs = champsCourants();
  const etat = empreinte(champs);
  if (!force && etat === dernierEtat) return;
  ecritureEnCours = true;
  etatSauvegarde("encours");
  try {
    await grist.docApi.applyUserActions([["UpdateRecord", TABLE_MODELES, modele.id, champs]]);
    Object.assign(modele, champs);
    dernierEtat = etat;
    etatSauvegarde("enregistre");
  } catch (e) {
    console.error(e);
    etatSauvegarde("erreur");
    alerte(`Enregistrement impossible : ${e.message}`);
  } finally { ecritureEnCours = false; }
}
addEventListener("pagehide", () => sauvegarder());
addEventListener("blur", () => sauvegarder());

async function ouvrirModele(id) {
  await sauvegarder();
  fermerReglages();
  modele = MODELES.find((m) => m.id === id) || null;
  chargement = true;
  try {
    let contenu = CONTENU_VIDE;
    if (modele?.[COLS_MODELE.contenu]) {
      try { contenu = JSON.parse(modele[COLS_MODELE.contenu]); }
      catch { alerte("Le contenu de ce modèle est illisible : un document vide est affiché à la place.", "warning"); }
    }
    let brutMep = null;
    try { brutMep = modele?.[COLS_MODELE.miseEnPage] ? JSON.parse(modele[COLS_MODELE.miseEnPage]) : null; } catch {}
    mep = normaliserMep(brutMep);
    modeDoc = modele?.[COLS_MODELE.mode] === "Rapport" ? "Rapport" : "Fiche";
    modeleNomFichier = String(modele?.[COLS_MODELE.nomFichier] || "");
    editor.commands.setContent(contenu, { emitUpdate: false });
    remplirFormulaireMep();
    appliquerMepEcran();
    const ref = modele?.[COLS_MODELE.tableRef];
    await choisirTable(TABLES.some((t) => t.ref === ref) ? ref : tableParDefaut());
    appliquerMode();
    dernierEtat = empreinte(champsCourants());
  } finally { chargement = false; }
  afficherModeles();
  etatSauvegarde(modele ? "enregistre" : "");
  editor.setEditable(!!modele);
  $("feuille").style.opacity = modele ? "1" : ".5";
  alerte(modele ? "" : "Aucun modèle ouvert : cliquez sur + pour en créer un.", "info");
  if (modele) memoire.ecrire("modele", String(modele.id));
  restaurerImages();
  majOutils();
}
async function restaurerImages() {
  const aCharger = [];
  editor.state.doc.descendants((n, pos) => {
    if (n.type.name === "image" && n.attrs.att && !String(n.attrs.src || "").startsWith("blob:")) aCharger.push({ pos, att: n.attrs.att });
  });
  for (const { pos, att } of aCharger) {
    try {
      const src = await urlPJ(att);
      const n = editor.state.doc.nodeAt(pos);
      if (n?.type.name !== "image") continue;
      const etait = chargement;
      chargement = true;
      editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...n.attrs, src }));
      chargement = etait;
    } catch { console.warn(`Image ${att} indisponible`); }
  }
}

$("sel-modele").addEventListener("change", (e) => ouvrirModele(Number(e.target.value)));
$("btn-nouveau").addEventListener("click", async () => {
  const nom = prompt("Nom du nouveau modèle :", "Nouveau modèle");
  if (nom === null) return;
  await sauvegarder();
  try {
    const m = await creerModele(nom.trim() || "Nouveau modèle", {
      [COLS_MODELE.contenu]: JSON.stringify(CONTENU_VIDE),
      [COLS_MODELE.miseEnPage]: JSON.stringify({ ...MEP_DEFAUT, pied: { g: "", c: "", d: "Page {page}/{pages}" } }),
      [COLS_MODELE.tableRef]: tableCourante?.ref ?? null,
      [COLS_MODELE.tableNom]: tableCourante?.tableId ?? "",
    });
    await ouvrirModele(m.id);
  } catch (e) { alerte(`Création impossible : ${e.message}`); }
});
$("btn-dupliquer").addEventListener("click", async () => {
  if (!modele) return;
  const nom = prompt("Nom de la copie :", `${modele[COLS_MODELE.nom] || "Modèle"} (copie)`);
  if (nom === null) return;
  await sauvegarder(true);
  try {
    const champs = { ...modele };
    delete champs.id;
    delete champs[COLS_MODELE.nom];
    const m = await creerModele(nom.trim() || "Copie", champs);
    await ouvrirModele(m.id);
  } catch (e) { alerte(`Duplication impossible : ${e.message}`); }
});
$("btn-renommer").addEventListener("click", async () => {
  if (!modele) return;
  const nom = prompt("Nouveau nom :", modele[COLS_MODELE.nom] || "");
  if (nom === null || !nom.trim()) return;
  try {
    await grist.docApi.applyUserActions([["UpdateRecord", TABLE_MODELES, modele.id, { [COLS_MODELE.nom]: nom.trim() }]]);
    modele[COLS_MODELE.nom] = nom.trim();
    trierModeles();
    afficherModeles();
    majApercuNom();
  } catch (e) { alerte(`Renommage impossible : ${e.message}`); }
});
$("btn-supprimer").addEventListener("click", async () => {
  if (!modele || !confirm(`Supprimer définitivement le modèle « ${modele[COLS_MODELE.nom]} » ? Cette action est irréversible.`)) return;
  clearTimeout(minuteur);
  const id = modele.id;
  modele = null;
  try {
    await grist.docApi.applyUserActions([["RemoveRecord", TABLE_MODELES, id]]);
    MODELES = MODELES.filter((m) => m.id !== id);
    memoire.ecrire("modele", "");
    await ouvrirModele(MODELES[0]?.id ?? null);
  } catch (e) { alerte(`Suppression impossible : ${e.message}`); }
});

// ════════════════════════════════════════════════════════════════
// Panneau des champs et des calculs
// ════════════════════════════════════════════════════════════════
function tagHtml(item) {
  const icone = item.fonc ? "ri-functions" : (ICONES_TYPE[typeBase(item.type)] || "ri-code-line");
  const cls = item.fonc ? "fr-tag fr-tag--sm tag-agg" : "fr-tag fr-tag--sm";
  return `<button type="button" class="${cls}" data-ref="${item.ref ?? ""}" data-fonc="${item.fonc || ""}" title="${esc(item.titre || item.colId || "")}"><i class="${icone}"></i>${esc(item.libelle)}</button>`;
}
function afficherChamps() {
  const q = norm($("filtre-champs").value.trim());
  const liste = COLONNES.filter((c) => !q || norm(c.label).split(/\s+/).some((w) => w.startsWith(q)) || norm(c.colId).startsWith(q));
  $("liste-champs").innerHTML = liste.length
    ? liste.map((c) => tagHtml({ ref: c.ref, libelle: c.label, type: c.type, colId: c.colId, titre: `${c.colId} (${typeBase(c.type)})` })).join("")
    : `<p class="aide">${COLONNES.length ? "Aucun champ ne correspond." : "Choisissez une table source."}</p>`;
}
const BALISE_DATE = { ref: null, fonc: "datejour", libelle: "Date du jour", titre: "Date de génération du PDF" };
function afficherCalculs() {
  $("bloc-fiche").hidden = estRapport();
  $("liste-speciales").innerHTML = tagHtml(BALISE_DATE);
  if (!estRapport()) return;
  const fonc = $("sel-fonction").value;
  const num = COLONNES.filter(estNumerique);
  const items = [
    { ref: null, fonc: "nb", libelle: "Nombre de lignes", titre: "Nombre de lignes affichées" },
    BALISE_DATE,
    ...num.map((c) => ({ ref: c.ref, fonc, libelle: libelleBalise(c.ref, fonc), titre: `${FONCTIONS[fonc]} de ${c.colId}` })),
  ];
  $("liste-calculs").innerHTML = items.map(tagHtml).join("")
    + (num.length ? "" : `<p class="aide">Aucune colonne numérique dans cette table.</p>`);
}
$("sel-fonction").addEventListener("change", afficherCalculs);
function insererBalise(item, chaine = editor.chain().focus()) {
  return chaine.insertContent([
    { type: "balise", attrs: { colRef: item.ref ?? null, fonc: item.fonc || null, label: item.libelle, fmt: null, siVide: null } },
    { type: "text", text: " " },
  ]).run();
}
for (const zone of ["liste-champs", "liste-calculs", "liste-speciales"]) {
  $(zone).addEventListener("click", (e) => {
    const b = e.target.closest("[data-ref]");
    if (!b || !editor) return;
    const ref = b.dataset.ref ? Number(b.dataset.ref) : null;
    insererBalise({ ref, fonc: b.dataset.fonc || null, libelle: libelleBalise(ref, b.dataset.fonc || null) });
  });
}
$("filtre-champs").addEventListener("input", afficherChamps);

// ════════════════════════════════════════════════════════════════
// Autocomplétion @
// ════════════════════════════════════════════════════════════════
let suggestProps = null;
let suggestIndex = 0;
function itemsSuggestion(query) {
  const q = norm(query);
  const champs = COLONNES.map((c) => ({ ref: c.ref, fonc: null, libelle: c.label, colId: c.colId, type: c.type }));
  const calculs = estRapport()
    ? [{ ref: null, fonc: "nb", libelle: "Nombre de lignes", colId: "calcul" },
       { ref: null, fonc: "datejour", libelle: "Date du jour", colId: "calcul" },
       ...COLONNES.filter(estNumerique).flatMap((c) =>
         Object.keys(FONCTIONS).map((f) => ({ ref: c.ref, fonc: f, libelle: libelleBalise(c.ref, f), colId: c.colId, type: c.type })))]
    : [{ ref: null, fonc: "datejour", libelle: "Date du jour", colId: "date" }];
  return [...champs, ...calculs]
    .filter((it) => !q || norm(it.libelle).split(/\s+/).some((w) => w.startsWith(q)) || norm(it.colId).startsWith(q))
    .slice(0, 12);
}
function dessinerSuggestion() {
  const menu = $("menu-suggest");
  if (!suggestProps) { menu.hidden = true; return; }
  const items = suggestProps.items;
  menu.innerHTML = items.length
    ? items.map((c, i) => `<button type="button" class="suggest-item${i === suggestIndex ? " actif" : ""}" data-i="${i}"><i class="${c.fonc ? "ri-functions" : (ICONES_TYPE[typeBase(c.type)] || "ri-code-line")}"></i><span>${esc(c.libelle)}</span><small>${esc(c.colId)}</small></button>`).join("")
    : `<p class="vide">Aucun champ ne correspond.</p>`;
  menu.hidden = false;
  const r = suggestProps.clientRect?.();
  if (r) {
    const h = menu.offsetHeight;
    menu.style.left = `${Math.min(r.left, innerWidth - menu.offsetWidth - 8)}px`;
    menu.style.top = `${r.bottom + 4 + h > innerHeight ? r.top - h - 4 : r.bottom + 4}px`;
  }
}
function rendreSuggestion() {
  return {
    onStart(p) { suggestProps = p; suggestIndex = 0; dessinerSuggestion(); },
    onUpdate(p) { suggestProps = p; suggestIndex = 0; dessinerSuggestion(); },
    onKeyDown({ event }) {
      if (!suggestProps) return false;
      const n = suggestProps.items.length;
      if (event.key === "ArrowDown" && n) { suggestIndex = (suggestIndex + 1) % n; dessinerSuggestion(); return true; }
      if (event.key === "ArrowUp" && n) { suggestIndex = (suggestIndex - 1 + n) % n; dessinerSuggestion(); return true; }
      if ((event.key === "Enter" || event.key === "Tab") && n) { suggestProps.command(suggestProps.items[suggestIndex]); return true; }
      if (event.key === "Escape") { $("menu-suggest").hidden = true; return true; }
      return false;
    },
    onExit() { suggestProps = null; $("menu-suggest").hidden = true; },
  };
}
$("menu-suggest").addEventListener("mousedown", (e) => {
  const b = e.target.closest("[data-i]");
  if (!b || !suggestProps) return;
  e.preventDefault();
  suggestProps.command(suggestProps.items[Number(b.dataset.i)]);
});

// ════════════════════════════════════════════════════════════════
// Éditeur TipTap
// ════════════════════════════════════════════════════════════════
function peindreTag(dom) {
  const ref = dom.dataset.colref ? Number(dom.dataset.colref) : null;
  const fonc = dom.dataset.fonc || null;
  const fmt = dom.dataset.fmt || "";
  const col = COLS.get(ref);
  const orpheline = ref !== null && !col;
  dom.className = `balise${fonc ? " balise-agg" : ""}${orpheline ? " balise-orpheline" : ""}`;
  const libelle = libelleBalise(ref, fonc, dom.dataset.label);
  const formats = formatsPour(ref, fonc);
  dom.innerHTML = esc(libelle) + (fmt && formats?.[fmt] ? ` <em>· ${esc(formats[fmt])}</em>` : "");
  dom.title = orpheline ? "Ce champ n'existe pas dans la table source" : "Cliquez pour régler le format";
}
function rafraichirTags() { editor?.view.dom.querySelectorAll(".balise").forEach(peindreTag); }

async function initEditeur() {
  // TipTap et ProseMirror regroupés dans un seul fichier local (vendor/tiptap.js)
  const mods = await import("./vendor/tiptap.js");
  const core = mods.core, sk = mods.starter, im = mods.image,
        tb = mods.table, al = mods.align, sg = mods.suggestion, ts = mods.style;
  const { Editor, Node, mergeAttributes } = core;
  const StarterKit = sk.StarterKit ?? sk.default;
  const Suggestion = sg.Suggestion ?? sg.default;

  const Balise = Node.create({
    name: "balise", group: "inline", inline: true, atom: true, selectable: true, draggable: true,
    addAttributes() {
      return {
        colRef: { default: null, parseHTML: (el) => Number(el.getAttribute("data-colref")) || null, renderHTML: (a) => (a.colRef ? { "data-colref": a.colRef } : {}) },
        fonc: { default: null, parseHTML: (el) => el.getAttribute("data-fonc") || null, renderHTML: (a) => (a.fonc ? { "data-fonc": a.fonc } : {}) },
        fmt: { default: null, parseHTML: (el) => el.getAttribute("data-fmt") || null, renderHTML: (a) => (a.fmt ? { "data-fmt": a.fmt } : {}) },
        siVide: { default: null, parseHTML: (el) => el.getAttribute("data-vide") || null, renderHTML: (a) => (a.siVide ? { "data-vide": a.siVide } : {}) },
        label: { default: "", parseHTML: (el) => el.getAttribute("data-label") || el.textContent, renderHTML: (a) => ({ "data-label": a.label }) },
      };
    },
    parseHTML() { return [{ tag: "span[data-colref]" }, { tag: "span[data-fonc]" }]; },
    renderHTML({ node, HTMLAttributes }) {
      return ["span", mergeAttributes(HTMLAttributes, { class: "balise" }), libelleBalise(node.attrs.colRef, node.attrs.fonc, node.attrs.label)];
    },
    renderText({ node }) { return `[${libelleBalise(node.attrs.colRef, node.attrs.fonc, node.attrs.label)}]`; },
    addNodeView() {
      return ({ node, getPos }) => {
        const dom = document.createElement("span");
        dom.contentEditable = "false";
        const peindre = (n) => {
          for (const [k, a] of [["colRef", "colref"], ["fonc", "fonc"], ["fmt", "fmt"], ["siVide", "vide"]]) {
            if (n.attrs[k]) dom.dataset[a] = n.attrs[k]; else delete dom.dataset[a];
          }
          dom.dataset.label = n.attrs.label;
          peindreTag(dom);
        };
        peindre(node);
        dom.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          ouvrirReglagesBalise(typeof getPos === "function" ? getPos() : null);
        });
        return { dom, update: (n) => (n.type.name === "balise" ? (peindre(n), true) : false) };
      };
    },
    addProseMirrorPlugins() {
      return [Suggestion({
        editor: this.editor,
        char: "@",
        items: ({ query }) => itemsSuggestion(query),
        command: ({ editor: ed, range, props }) => insererBalise(props, ed.chain().focus().deleteRange(range)),
        render: rendreSuggestion,
      })];
    },
  });

  const SautPage = Node.create({
    name: "sautPage", group: "block", atom: true, selectable: true,
    parseHTML() { return [{ tag: "div[data-saut-page]" }]; },
    renderHTML() { return ["div", { "data-saut-page": "", class: "saut-page" }]; },
  });

  // Bloc affiché seulement si sa condition est vraie
  const BlocConditionnel = Node.create({
    name: "blocCond", group: "block", content: "block+", defining: true,
    addAttributes() {
      return {
        colRef: { default: null, parseHTML: (el) => Number(el.getAttribute("data-cond-col")) || null, renderHTML: (a) => ({ "data-cond-col": a.colRef }) },
        op: { default: "rempli", parseHTML: (el) => el.getAttribute("data-cond-op") || "rempli", renderHTML: (a) => ({ "data-cond-op": a.op }) },
        valeur: { default: "", parseHTML: (el) => el.getAttribute("data-cond-val") || "", renderHTML: (a) => ({ "data-cond-val": a.valeur }) },
      };
    },
    parseHTML() { return [{ tag: "div[data-cond-col]" }]; },
    renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { class: "bloc-cond" }), 0]; },
    addNodeView() {
      return ({ node, getPos }) => {
        const dom = document.createElement("div");
        dom.className = "bloc-cond";
        const contenu = document.createElement("div");
        dom.appendChild(contenu);
        const peindre = (n) => {
          dom.dataset.condCol = n.attrs.colRef ?? "";
          dom.dataset.condOp = n.attrs.op;
          dom.dataset.condVal = n.attrs.valeur ?? "";
          dom.setAttribute("data-resume", resumeCondition(n.attrs));
        };
        peindre(node);
        dom.addEventListener("click", (e) => {
          if (e.target !== dom) return;
          e.preventDefault();
          ouvrirReglagesCondition(typeof getPos === "function" ? getPos() : null);
        });
        return { dom, contentDOM: contenu, update: (n) => (n.type.name === "blocCond" ? (peindre(n), true) : false) };
      };
    },
  });

  const ImagePJ = im.Image.extend({
    addAttributes() {
      return {
        ...this.parent?.(),
        att: { default: null, parseHTML: (el) => Number(el.getAttribute("data-att")) || null, renderHTML: (a) => (a.att ? { "data-att": a.att } : {}) },
        align: { default: null, parseHTML: (el) => el.getAttribute("data-align"), renderHTML: (a) => (a.align ? { "data-align": a.align } : {}) },
        imgCol: { default: null, parseHTML: (el) => Number(el.getAttribute("data-img-col")) || null, renderHTML: (a) => (a.imgCol ? { "data-img-col": a.imgCol } : {}) },
        imgSub: { default: null, parseHTML: (el) => Number(el.getAttribute("data-img-sub")) || null, renderHTML: (a) => (a.imgSub ? { "data-img-sub": a.imgSub } : {}) },
      };
    },
  }).configure({ resize: { enabled: true, directions: ["bottom-right", "bottom-left"], minWidth: 30, alwaysPreserveAspectRatio: true } });

  // Interlignage propre à un paragraphe ou un titre (sinon : celui de la mise en page)
  const Interligne = core.Extension.create({
    name: "interligne",
    addGlobalAttributes() {
      return [{ types: ["paragraph", "heading"], attributes: { interligne: {
        default: null,
        parseHTML: (el) => lireInterligne(el.style.getPropertyValue("--interligne")),
        renderHTML: (a) => (a.interligne ? { style: `--interligne: ${a.interligne}` } : {}),
      } } }];
    },
    addCommands() {
      return {
        setInterligne: (v) => ({ commands }) =>
          ["paragraph", "heading"].map((t) => commands.updateAttributes(t, { interligne: v })).some(Boolean),
        unsetInterligne: () => ({ commands }) =>
          ["paragraph", "heading"].map((t) => commands.resetAttributes(t, "interligne")).some(Boolean),
      };
    },
  });

  const LigneRepetee = tb.TableRow.extend({
    addAttributes() {
      return {
        ...this.parent?.(),
        repete: { default: false, parseHTML: (el) => el.hasAttribute("data-repete"), renderHTML: (a) => (a.repete ? { "data-repete": "" } : {}) },
      };
    },
  });

  editor = new Editor({
    element: $("editeur"),
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      ts.TextStyle, ts.FontSize,
      al.TextAlign.configure({ types: ["heading", "paragraph"] }), Interligne,
      tb.Table.configure({ resizable: true }), LigneRepetee, tb.TableHeader, tb.TableCell,
      ImagePJ, Balise, SautPage, BlocConditionnel,
    ],
    content: CONTENU_VIDE,
  });
  editor.on("transaction", majOutils);
  editor.on("update", marquerModifie);
}

// ════════════════════════════════════════════════════════════════
// Réglages d'une balise
// ════════════════════════════════════════════════════════════════
function placerPop(pop, cible) {
  pop.hidden = false;
  const r = cible.getBoundingClientRect();
  const h = pop.offsetHeight;
  pop.style.left = `${Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8))}px`;
  pop.style.top = `${r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6}px`;
}
function fermerReglages() {
  $("pop-balise").hidden = true;
  $("pop-condition").hidden = true;
  baliseEnCours = null;
  condEnCours = null;
}
function ouvrirReglagesBalise(pos) {
  if (pos === null || !modele) return;
  const node = editor.state.doc.nodeAt(pos);
  if (!node || node.type.name !== "balise") return;
  fermerReglages();
  baliseEnCours = { pos, attrs: node.attrs };
  const { colRef, fonc, fmt, siVide, label } = node.attrs;
  $("bal-titre").textContent = libelleBalise(colRef, fonc, label);
  const formats = formatsPour(colRef, fonc);
  $("bal-champ-format").hidden = !formats;
  if (formats) {
    $("bal-format").innerHTML = Object.entries(formats).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("");
    $("bal-format").value = fmt && formats[fmt] ? fmt : "";
  }
  $("bal-vide").value = siVide || "";
  const dom = editor.view.nodeDOM(pos) || editor.view.dom;
  placerPop($("pop-balise"), dom);
}
function majBalise(champs) {
  if (!baliseEnCours) return;
  const { pos } = baliseEnCours;
  const node = editor.state.doc.nodeAt(pos);
  if (!node || node.type.name !== "balise") return fermerReglages();
  const attrs = { ...node.attrs, ...champs };
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, attrs));
  baliseEnCours = { pos, attrs };
  if (enApercu) rafraichirApercu();
}
$("bal-format").addEventListener("change", (e) => majBalise({ fmt: e.target.value || null }));
$("bal-vide").addEventListener("change", (e) => majBalise({ siVide: e.target.value || null }));
$("bal-fermer").addEventListener("click", fermerReglages);

// ════════════════════════════════════════════════════════════════
// Réglages d'un bloc conditionnel
// ════════════════════════════════════════════════════════════════
function positionBloc() {
  const { $from } = editor.state.selection;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name === "blocCond") return { pos: $from.before(d), node: $from.node(d) };
  }
  return null;
}
function operateursPour(col) {
  const t = col ? typeBase(col.type) : "Text";
  if (t === "Bool") return ["vrai", "faux"];
  if (["Numeric", "Int", "Date", "DateTime"].includes(t)) return ["rempli", "vide", "egal", "different", "superieur", "inferieur"];
  return ["rempli", "vide", "egal", "different", "contient"];
}
function ouvrirReglagesCondition(pos) {
  if (pos === null) return;
  const node = editor.state.doc.nodeAt(pos);
  if (!node || node.type.name !== "blocCond") return;
  fermerReglages();
  condEnCours = { pos };
  $("cond-col").innerHTML = COLONNES.map((c) => `<option value="${c.ref}">${esc(c.label)}</option>`).join("");
  $("cond-col").value = node.attrs.colRef ?? COLONNES[0]?.ref ?? "";
  majOperateurs(node.attrs.op);
  $("cond-valeur").value = node.attrs.valeur || "";
  const dom = editor.view.nodeDOM(pos) || editor.view.dom;
  placerPop($("pop-condition"), dom);
}
function majOperateurs(choisi) {
  const col = COLS.get(Number($("cond-col").value));
  const ops = operateursPour(col);
  $("cond-op").innerHTML = ops.map((o) => `<option value="${o}">${esc(OPERATEURS[o])}</option>`).join("");
  $("cond-op").value = ops.includes(choisi) ? choisi : ops[0];
  $("cond-champ-valeur").hidden = OP_SANS_VALEUR.includes($("cond-op").value);
}
function majCondition() {
  if (!condEnCours) return;
  const { pos } = condEnCours;
  const node = editor.state.doc.nodeAt(pos);
  if (!node || node.type.name !== "blocCond") return fermerReglages();
  $("cond-champ-valeur").hidden = OP_SANS_VALEUR.includes($("cond-op").value);
  const attrs = {
    colRef: Number($("cond-col").value) || null,
    op: $("cond-op").value,
    valeur: OP_SANS_VALEUR.includes($("cond-op").value) ? "" : $("cond-valeur").value,
  };
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, attrs));
  if (enApercu) rafraichirApercu();
}
$("cond-col").addEventListener("change", () => { majOperateurs($("cond-op").value); majCondition(); });
$("cond-op").addEventListener("change", majCondition);
$("cond-valeur").addEventListener("change", majCondition);
$("cond-fermer").addEventListener("click", fermerReglages);
$("cond-supprimer").addEventListener("click", () => {
  const bloc = condEnCours ? { pos: condEnCours.pos, node: editor.state.doc.nodeAt(condEnCours.pos) } : positionBloc();
  fermerReglages();
  if (!bloc?.node) return;
  const contenu = bloc.node.content;
  editor.view.dispatch(editor.state.tr.replaceWith(bloc.pos, bloc.pos + bloc.node.nodeSize, contenu));
  editor.commands.focus();
});
$("btn-condition").addEventListener("click", () => {
  if (!editor || !modele) return;
  const existant = positionBloc();
  if (existant) return ouvrirReglagesCondition(existant.pos);
  if (!COLONNES.length) return alerte("Choisissez d'abord une table source.", "warning");
  editor.chain().focus().wrapIn("blocCond", { colRef: COLONNES[0].ref, op: "rempli", valeur: "" }).run();
  const cree = positionBloc();
  if (cree) ouvrirReglagesCondition(cree.pos);
});

// ── Ligne répétée ──
function positionLigne() {
  const { $from } = editor.state.selection;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name === "tableRow") return { pos: $from.before(d), node: $from.node(d) };
  }
  return null;
}
$("btn-repetee").addEventListener("click", () => {
  const l = positionLigne();
  if (!l) return;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(l.pos, undefined, { ...l.node.attrs, repete: !l.node.attrs.repete }));
  editor.commands.focus();
});

// ── Barre d'outils ──
const CMD = {
  annuler: (c) => c.undo(), retablir: (c) => c.redo(),
  gras: (c) => c.toggleBold(), italique: (c) => c.toggleItalic(), souligne: (c) => c.toggleUnderline(), barre: (c) => c.toggleStrike(),
  gauche: (c) => c.setTextAlign("left"), centre: (c) => c.setTextAlign("center"),
  droite: (c) => c.setTextAlign("right"), justifie: (c) => c.setTextAlign("justify"),
  puces: (c) => c.toggleBulletList(), numeros: (c) => c.toggleOrderedList(),
  tableau: (c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
  ligne: (c) => c.addRowAfter(), colonne: (c) => c.addColumnAfter(),
  supprLigne: (c) => c.deleteRow(), supprColonne: (c) => c.deleteColumn(), supprTableau: (c) => c.deleteTable(),
  saut: (c) => c.insertContent({ type: "sautPage" }),
  effacer: (c) => c.unsetAllMarks().clearNodes().unsetInterligne(),
};
const ACTIF = {
  gras: ["bold"], italique: ["italic"], souligne: ["underline"], barre: ["strike"],
  gauche: [{ textAlign: "left" }], centre: [{ textAlign: "center" }], droite: [{ textAlign: "right" }], justifie: [{ textAlign: "justify" }],
  puces: ["bulletList"], numeros: ["orderedList"],
};
const ALIGNEMENTS = { gauche: "left", centre: "center", droite: "right", justifie: null };
function majOutils() {
  if (!editor || enApercu) return;
  const dansTableau = editor.isActive("table");
  document.querySelectorAll("#outils [data-cmd]").forEach((b) => {
    const a = ACTIF[b.dataset.cmd];
    b.classList.toggle("actif", !!a && editor.isActive(...a));
    if (b.hasAttribute("data-table")) b.disabled = !dansTableau;
    else if (b.dataset.cmd in ALIGNEMENTS) b.disabled = false;
  });
  if (editor.isActive("image")) {
    const a = editor.getAttributes("image").align || "left";
    for (const [cmd, val] of Object.entries(ALIGNEMENTS)) {
      const bouton = document.querySelector(`#outils [data-cmd="${cmd}"]`);
      if (bouton) { bouton.classList.toggle("actif", val === a); bouton.disabled = val === null; }
    }
  }
  const ligne = positionLigne();
  $("btn-repetee").disabled = !ligne;
  $("btn-repetee").classList.toggle("actif", !!ligne?.node.attrs.repete);
  $("btn-condition").classList.toggle("actif", !!positionBloc());
  $("sel-style").value = [1, 2, 3].find((n) => editor.isActive("heading", { level: n })) ?? "p";
  $("btn-lien").classList.toggle("actif", editor.isActive("link"));
  // Sans taille explicite, on affiche celle de la mise en page
  const tailleTexte = (editor.getAttributes("textStyle").fontSize || "").replace("pt", "");
  const selT = $("sel-taille");
  selT.options[0].textContent = `Par défaut (${mep.police})`;
  if (tailleTexte && ![...selT.options].some((o) => o.value === tailleTexte))
    selT.add(new Option(tailleTexte, tailleTexte), 1);
  selT.value = tailleTexte;
  // Interlignage du paragraphe courant (vide = celui de la mise en page)
  const il = editor.getAttributes(editor.isActive("heading") ? "heading" : "paragraph").interligne;
  const selI = $("sel-interligne");
  selI.options[0].textContent = `Défaut (${virgule(mep.interligne)})`;
  if (il && ![...selI.options].some((o) => o.value === String(il))) selI.add(new Option(virgule(il), String(il)), 1);
  selI.value = il ? String(il) : "";
}
$("outils").addEventListener("mousedown", (e) => { if (e.target.closest("button")) e.preventDefault(); });
$("outils").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cmd]");
  if (!b || !editor || b.disabled) return;
  const cmd = b.dataset.cmd;
  if (cmd in ALIGNEMENTS && editor.isActive("image")) {
    const align = ALIGNEMENTS[cmd];
    if (align !== null) editor.chain().focus().updateAttributes("image", { align }).run();
    return;
  }
  CMD[cmd](editor.chain().focus()).run();
});
$("sel-style").addEventListener("change", (e) => {
  const v = e.target.value, c = editor.chain().focus();
  (v === "p" ? c.setParagraph() : c.setHeading({ level: Number(v) })).run();
});
$("sel-taille").addEventListener("change", (e) => {
  const v = e.target.value, c = editor.chain().focus();
  (v ? c.setFontSize(`${v}pt`) : c.unsetFontSize()).run();
});
$("sel-interligne").addEventListener("change", (e) => {
  const v = lireInterligne(e.target.value), c = editor.chain().focus();
  (v ? c.setInterligne(v) : c.unsetInterligne()).run();
});

// ── Menus flottants ──
function ouvrirPop(pop, bouton) {
  document.querySelectorAll(".pop:not(.suggest)").forEach((p) => p !== pop && (p.hidden = true));
  pop.hidden = !pop.hidden;
  if (pop.hidden) return;
  const r = bouton.getBoundingClientRect();
  pop.style.left = `${Math.min(r.left, innerWidth - pop.offsetWidth - 8)}px`;
  pop.style.top = `${r.bottom + 4}px`;
}
document.addEventListener("mousedown", (e) => {
  if (e.target.closest(".pop, #btn-images, #btn-lien, #btn-condition, .balise, .bloc-cond")) return;
  document.querySelectorAll(".pop:not(.suggest)").forEach((p) => (p.hidden = true));
  baliseEnCours = null;
  condEnCours = null;
});


$("btn-lien").addEventListener("click", () => {
  const pop = $("pop-lien");
  ouvrirPop(pop, $("btn-lien"));
  if (pop.hidden) return;
  $("champ-lien").value = editor.getAttributes("link").href || "";
  $("btn-lien-suppr").disabled = !editor.isActive("link");
  $("champ-lien").focus();
});
$("pop-lien").addEventListener("mousedown", (e) => { if (e.target.tagName !== "INPUT") e.preventDefault(); });
function appliquerLien() {
  let href = $("champ-lien").value.trim();
  const c = editor.chain().focus().extendMarkRange("link");
  if (!href) c.unsetLink().run();
  else {
    if (!/^(https?:|mailto:|tel:)/i.test(href)) href = `https://${href}`;
    if (editor.state.selection.empty && !editor.isActive("link")) c.insertContent(`<a href="${esc(href)}">${esc(href)}</a> `).run();
    else c.setLink({ href }).run();
  }
  $("pop-lien").hidden = true;
}
$("btn-lien-ok").addEventListener("click", appliquerLien);
$("btn-lien-suppr").addEventListener("click", () => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); $("pop-lien").hidden = true; });
$("champ-lien").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); appliquerLien(); }
  if (e.key === "Escape") { $("pop-lien").hidden = true; editor.commands.focus(); }
});

// Image sélectionnée « selon la ligne » : le menu sert alors à changer sa colonne
function imageLigneSelectionnee() {
  const sel = editor.state.selection;
  const n = sel.node;
  return n?.type.name === "image" && n.attrs.imgCol ? { pos: sel.from, node: n } : null;
}
let imageEnCours = null;   // { pos } quand on modifie une image selon la ligne
$("btn-images").addEventListener("click", async () => {
  const pop = $("pop-images");
  if (!pop.hidden) return (pop.hidden = true);
  const edition = imageLigneSelectionnee();
  imageEnCours = edition ? { pos: edition.pos } : null;
  const sources = sourcesImages();
  const valeur = edition ? `${edition.node.attrs.imgCol}:${edition.node.attrs.imgSub ?? ""}` : "";
  const fixe = edition ? "" : `<div class="titre">Image fixe</div>` + (GALERIE.length
    ? `<div class="galerie">${GALERIE.map((g) => `<button type="button" data-att="${g.id}" title="${esc(g.nom)}"><img alt="${esc(g.nom)}"></button>`).join("")}</div>`
    : `<p class="vide">Déposez des fichiers dans la colonne ${COLS_MODELE.images} de la table ${TABLE_MODELES}, puis cliquez sur Actualiser.</p>`);
  const variable = `<div class="titre">Image selon la ligne</div>` + (sources.length
    ? `<label><span>Colonne de l'image</span><select id="img-source">${sources.map((x) =>
        `<option value="${x.col}:${x.sub ?? ""}">${esc(x.libelle)}</option>`).join("")}</select></label>
       <button type="button" class="fr-btn fr-btn--sm" id="img-ligne-ok">${edition ? "Appliquer" : "Insérer"}</button>
       <p class="vide">Un cadre est inséré : chaque document y place l'image de sa ligne, sans la déformer. Redimensionnez le cadre pour régler la taille maximale.</p>`
    : `<p class="vide">Aucune colonne Pièces jointes dans la table source, ni dans une table liée par une colonne Référence.</p>`);
  pop.innerHTML = fixe + variable;
  ouvrirPop(pop, $("btn-images"));
  if (valeur && $("img-source")) $("img-source").value = valeur;
  for (const b of pop.querySelectorAll("[data-att]")) {
    urlPJ(Number(b.dataset.att)).then((u) => (b.querySelector("img").src = u))
      .catch((e) => { console.error(e); b.title = `Image indisponible : ${e.message}`; });
  }
});
$("pop-images").addEventListener("mousedown", (e) => { if (!["SELECT", "OPTION"].includes(e.target.tagName)) e.preventDefault(); });
$("pop-images").addEventListener("click", async (e) => {
  if (e.target.closest("#img-ligne-ok")) return insererImageLigne();
  const b = e.target.closest("[data-att]");
  if (!b) return;
  const id = Number(b.dataset.att), img = b.querySelector("img");
  let src;
  try { src = await urlPJ(id); }
  catch (err) { console.error(err); return alerte(`Image indisponible : ${err.message}`); }
  editor.chain().focus().setImage({ src, att: id, alt: b.title, width: img.naturalWidth ? Math.min(img.naturalWidth, 250) : 200 }).run();
  $("pop-images").hidden = true;
});
function insererImageLigne() {
  const [col, sub] = $("img-source").value.split(":").map((x) => Number(x) || null);
  if (!col) return;
  const attrs = { imgCol: col, imgSub: sub };
  const libelle = libelleImageLigne(attrs);
  Object.assign(attrs, { src: cadreImage(libelle), alt: libelle || "Image selon la ligne" });
  const n = imageEnCours && editor.state.doc.nodeAt(imageEnCours.pos);
  if (n?.type.name === "image" && n.attrs.imgCol) {
    editor.view.dispatch(editor.state.tr.setNodeMarkup(imageEnCours.pos, undefined, { ...n.attrs, ...attrs }));
    editor.commands.focus();
  } else {
    editor.chain().focus().setImage({ ...attrs, width: 200, height: 100 }).run();
  }
  imageEnCours = null;
  $("pop-images").hidden = true;
  if (enApercu) rafraichirApercu();
}

// ════════════════════════════════════════════════════════════════
// Table source et enregistrements
// ════════════════════════════════════════════════════════════════
function tableParDefaut() {
  return TABLES.find((t) => t.tableId === tableLiee)?.ref ?? TABLES[0]?.ref ?? null;
}
async function choisirTable(ref) {
  tableCourante = TABLES.find((t) => t.ref === ref) || null;
  $("sel-table").value = tableCourante ? String(tableCourante.ref) : "";
  COLONNES = tableCourante ? colonnesDe(tableCourante.ref) : [];
  COLS = new Map(COLONNES.map((c) => [c.ref, c]));
  afficherChamps();
  afficherCalculs();
  remplirColLibelle();
  remplirColCle();
  rafraichirTags();
  peindreImagesLignes();
  await chargerEnregistrements();
}
async function chargerEnregistrements() {
  const idCourant = enregistrements[index]?.id;
  const groupeCourant = parGroupe() ? groupes[index]?.cle : null;
  modeLie = !!tableCourante && tableLiee === tableCourante.tableId;
  if (!tableCourante) enregistrements = [];
  else if (modeLie) enregistrements = recsLies;
  else {
    statut("Chargement des données…");
    enregistrements = colonnesEnLignes(await grist.docApi.fetchTable(tableCourante.tableId));
    statut("");
  }
  const i = enregistrements.findIndex((r) => r.id === idCourant);
  index = i >= 0 ? i : 0;
  if (groupeCourant !== null) {
    calculerGroupes();
    const g = groupes.findIndex((x) => x.cle === groupeCourant);
    index = g >= 0 ? g : 0;
  }
  majMode();
  majNav();
}
function majMode() {
  const b = $("badge-mode");
  if (!tableCourante) { b.className = "fr-badge fr-badge--sm"; b.textContent = "Aucune table"; return; }
  b.className = `fr-badge fr-badge--sm ${modeLie ? "fr-badge--info" : "fr-badge--new"}`;
  b.textContent = modeLie ? "Suit la vue" : "Table indépendante";
  b.title = modeLie
    ? "Le widget suit la ligne sélectionnée et respecte les filtres de la vue."
    : "Le widget n'est pas lié à cette table : choisissez l'enregistrement dans la liste.";
}
function majNav() {
  calculerGroupes();
  const r = estRapport(), g = parGroupe();
  const n = g ? groupes.length : enregistrements.length;
  if (index >= n) index = Math.max(0, n - 1);
  // Rapport sans regroupement : toutes les lignes, pas de navigation
  const fige = r && !g;
  ["btn-prec", "btn-suiv", "sel-rec"].forEach((i) => ($(i).disabled = fige));
  $("bloc-nav").style.opacity = fige ? ".5" : "1";
  $("bloc-nav").title = fige ? "En mode Rapport, toutes les lignes affichées sont utilisées. Pour un rapport par groupe, voir Mise en page." : "";
  $("btn-lot-un").hidden = fige;
  $("btn-lot-zip").hidden = fige;
  libellesRec = g
    ? groupes.map((x, i) => `${i + 1}. ${x.libelle} (${x.recs.length} ligne${x.recs.length > 1 ? "s" : ""})`.slice(0, 80))
    : enregistrements.map((rec, i) => libelleEnregistrement(rec, i));
  libellesNorm = libellesRec.map(normaliserRecherche);
  if (document.activeElement === $("sel-rec") && !$("liste-rec").hidden) comboAfficher();
  else if (document.activeElement !== $("sel-rec")) $("sel-rec").value = libelleCourant();
  const nl = enregistrements.length;
  $("compteur").textContent = !n ? "" : fige ? `${nl} ligne${nl > 1 ? "s" : ""}`
    : g ? `${index + 1} / ${n} · ${nl} ligne${nl > 1 ? "s" : ""}` : `${index + 1} / ${n}`;
  if (!fige) {
    $("btn-prec").disabled = index <= 0;
    $("btn-suiv").disabled = index >= n - 1;
  }
  ["btn-pdf", "btn-lot-un", "btn-lot-zip"].forEach((b) => ($(b).disabled = !n));
  // Quand l'archivage est actif, les boutons qui archivent le disent
  const arch = mep.archive;
  const tag = arch ? `<span class="tag-archive">+ archive</span>` : "";
  const bulle = arch ? `Le PDF est aussi enregistré dans ${TABLE_DOCS}` : "";
  $("btn-pdf").innerHTML = `<i class="ri-file-download-line"></i>&nbsp;Télécharger${estRapport() ? " le rapport" : ""}${tag}`;
  $("btn-pdf").title = bulle;
  $("btn-lot-zip").innerHTML = `<i class="ri-folder-zip-line"></i>&nbsp;${n} ${g ? "rapports" : "PDF"} séparés${tag}`;
  $("btn-lot-zip").title = arch ? `Chaque PDF est aussi enregistré dans ${TABLE_DOCS}` : "";
  $("btn-lot-un").innerHTML = g
    ? `<i class="ri-file-copy-2-line"></i>&nbsp;1 PDF de ${n} rapport${n > 1 ? "s" : ""}`
    : `<i class="ri-file-copy-2-line"></i>&nbsp;1 PDF de ${n} page${n > 1 ? "s" : ""}`;
  $("btn-lot-un").title = arch ? `Ce PDF n'est pas archivé dans ${TABLE_DOCS}` : "";
  majApercuNom();
  if (enApercu) rafraichirApercu();
}
function allerA(i) {
  const g = parGroupe();
  if ((estRapport() && !g) || i < 0 || i >= (g ? groupes.length : enregistrements.length)) return;
  index = i;
  majNav();
  const rec = g ? groupes[i].recs[0] : enregistrements[i];
  if (modeLie) grist.setCursorPos({ rowId: rec.id }).catch(() => {});
}
$("btn-prec").addEventListener("click", () => allerA(index - 1));
$("btn-suiv").addEventListener("click", () => allerA(index + 1));

// Sélecteur d'enregistrement avec recherche (combobox)
const COMBO_MAX = 200;
let libellesRec = [], libellesNorm = [];
let comboFiltre = "", comboVisibles = [], comboActif = -1;
const normaliserRecherche = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const libelleCourant = () => (enregistrements.length ? libellesRec[index] ?? "" : "Aucun enregistrement");
function comboAfficher() {
  const input = $("sel-rec"), liste = $("liste-rec");
  const q = normaliserRecherche(comboFiltre).trim();
  comboVisibles = [];
  for (let i = 0; i < libellesNorm.length; i++) if (!q || libellesNorm[i].includes(q)) comboVisibles.push(i);
  // sans recherche : fenêtre centrée sur l'enregistrement courant
  const debut = q ? 0 : Math.max(0, Math.min(index - 20, comboVisibles.length - COMBO_MAX));
  const fenetre = comboVisibles.slice(debut, debut + COMBO_MAX);
  if (!fenetre.includes(comboActif)) comboActif = fenetre.includes(index) ? index : (fenetre[0] ?? -1);
  let html = fenetre.map((i) =>
    `<li role="option" data-i="${i}" id="rec-opt-${i}"${i === comboActif ? ' class="actif"' : ""}${i === index ? ' aria-selected="true"' : ""}>${esc(libellesRec[i])}</li>`).join("");
  const cachees = comboVisibles.length - fenetre.length;
  if (!comboVisibles.length) html = `<li class="info">Aucun résultat</li>`;
  else if (cachees > 0) html += `<li class="info">${cachees} autre${cachees > 1 ? "s" : ""} — affinez la recherche</li>`;
  liste.innerHTML = html;
  liste.querySelectorAll("li[aria-selected]").forEach((li) => li.classList.add("courant"));
  liste.hidden = false;
  input.setAttribute("aria-expanded", "true");
  const actif = liste.querySelector("li.actif");
  if (actif) { input.setAttribute("aria-activedescendant", actif.id); actif.scrollIntoView({ block: "nearest" }); }
}
function comboFermer(restaurer = true) {
  $("liste-rec").hidden = true;
  $("sel-rec").setAttribute("aria-expanded", "false");
  $("sel-rec").removeAttribute("aria-activedescendant");
  if (restaurer) $("sel-rec").value = libelleCourant();
}
function comboChoisir(i) {
  comboFermer(false);
  $("sel-rec").blur();
  allerA(i);
  $("sel-rec").value = libelleCourant();
}
function comboBouger(delta) {
  if (!comboVisibles.length) return;
  const rendus = [...$("liste-rec").querySelectorAll("li[data-i]")].map((li) => Number(li.dataset.i));
  const pos = Math.max(0, Math.min(rendus.length - 1, rendus.indexOf(comboActif) + delta));
  comboActif = rendus[pos];
  comboAfficher();
}
$("sel-rec").addEventListener("focus", (e) => {
  if (e.target.disabled || !enregistrements.length) return;
  comboFiltre = "";
  comboActif = index;
  e.target.select();
  comboAfficher();
});
$("sel-rec").addEventListener("input", (e) => { comboFiltre = e.target.value; comboActif = -1; comboAfficher(); });
$("sel-rec").addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    if ($("liste-rec").hidden) { comboFiltre = ""; comboActif = index; comboAfficher(); }
    else comboBouger(e.key === "ArrowDown" ? 1 : -1);
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (!$("liste-rec").hidden && comboActif >= 0) comboChoisir(comboActif);
  } else if (e.key === "Escape") {
    comboFermer(); e.target.blur();
  }
});
$("sel-rec").addEventListener("blur", () => comboFermer());
$("liste-rec").addEventListener("mousedown", (e) => {
  e.preventDefault(); // garde le focus pour éviter la fermeture avant le clic
  const li = e.target.closest("li[data-i]");
  if (li) comboChoisir(Number(li.dataset.i));
});
$("sel-table").addEventListener("change", async (e) => { await choisirTable(Number(e.target.value)); sauvegarder(true); });

// ════════════════════════════════════════════════════════════════
// Rendu, aperçu et impression
// ════════════════════════════════════════════════════════════════
function cssContenu(s) {
  return `
  ${s} { font-family: "Marianne", arial, sans-serif; color: #161616; }
  ${s} p, ${s} h1, ${s} h2, ${s} h3 { line-height: calc(var(--interligne, ${MEP_DEFAUT.interligne}) * ${HAUTEUR_MARIANNE}); }
  ${s} h1 { font-size: 1.8em; font-weight: 700; margin: 0 0 4mm; color: #161616; }
  ${s} h2 { font-size: 1.35em; font-weight: 700; margin: 5mm 0 3mm; color: #161616; }
  ${s} h3 { font-size: 1.15em; font-weight: 700; margin: 4mm 0 2mm; color: #161616; }
  ${s} p { margin: 0 0 3mm; font-size: inherit; }
  ${s} p:empty { min-height: 1.5em; }
  ${s} ul, ${s} ol { margin: 0 0 3mm; padding-left: 6mm; }
  ${s} ul { list-style-type: disc; }
  ${s} ol { list-style-type: decimal; }
  ${s} li { margin: 0; padding: 0; }
  ${s} li::marker { font-weight: 400; }
  ${s} li > p { margin: 0; }
  ${s} table { border-collapse: collapse; margin: 0 0 3mm; }
  ${s} th, ${s} td { border: 1px solid #929292; padding: 1.5mm 2.5mm; text-align: left; vertical-align: top; min-width: 2em; }
  ${s} th { background: #EEEEEE; font-weight: 700; }
  ${s} td > p, ${s} th > p { margin: 0; }
  ${s} img { max-width: 100%; height: auto; display: block; }
  ${s} img[data-align="center"] { margin-left: auto; margin-right: auto; }
  ${s} img[data-align="right"] { margin-left: auto; margin-right: 0; }
  ${s} [data-resize-container]:has(img[data-align="center"]) { margin-left: auto; margin-right: auto; width: fit-content; }
  ${s} [data-resize-container]:has(img[data-align="right"]) { margin-left: auto; margin-right: 0; width: fit-content; }
  ${s} a { color: #000091; }`;
}
document.head.insertAdjacentHTML("beforeend", `<style>${cssContenu(".feuille .ProseMirror")}</style>`);

async function htmlModele() {
  const tmp = document.createElement("div");
  tmp.innerHTML = editor.getHTML();
  await Promise.all([...tmp.querySelectorAll("img[data-att]")].map(async (img) => {
    try { img.src = await urlPJ(Number(img.dataset.att)); } catch { img.removeAttribute("src"); img.alt = "Image indisponible"; }
  }));
  return tmp.innerHTML;
}
// Retire les blocs dont la condition est fausse, déballe les autres
function appliquerConditions(racine, rec) {
  let bloc;
  while ((bloc = racine.querySelector("div[data-cond-col]"))) {
    const attrs = { colRef: Number(bloc.dataset.condCol) || null, op: bloc.dataset.condOp || "rempli", valeur: bloc.dataset.condVal || "" };
    if (!conditionVraie(attrs, rec)) { bloc.remove(); continue; }
    const parent = bloc.parentNode;
    while (bloc.firstChild) parent.insertBefore(bloc.firstChild, bloc);
    bloc.remove();
  }
}
function remplacerBalises(racine, rec, recs) {
  racine.querySelectorAll("span[data-colref], span[data-fonc]").forEach((el) => {
    const ref = el.dataset.colref ? Number(el.dataset.colref) : null;
    const fonc = el.dataset.fonc || null;
    const fmt = el.dataset.fmt || "";
    const siVide = el.dataset.vide || "";
    const col = COLS.get(ref);
    const span = document.createElement("span");
    span.className = "valeur";
    let txt;
    if (fonc) txt = calculer(fonc, col, recs, fmt) || siVide;
    else if (col) txt = valeurBalise(rec, col, fmt, siVide);
    else txt = `[${el.dataset.label || "champ introuvable"}]`;
    span.textContent = txt;
    el.replaceWith(span);
  });
}
function entetesRepetees(racine) {
  racine.querySelectorAll("table").forEach((t) => {
    if (t.querySelector(":scope > thead")) return;
    const corps = t.querySelector(":scope > tbody");
    const premiere = corps?.firstElementChild;
    if (!premiere || !premiere.querySelector(":scope > th")) return;
    const thead = document.createElement("thead");
    thead.appendChild(premiere);
    t.insertBefore(thead, corps);
  });
}
function fusionner(html, rec) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  appliquerConditions(tmp, rec);
  remplacerBalises(tmp, rec, [rec]);
  remplacerImagesLignes(tmp, rec);
  entetesRepetees(tmp);
  return tmp.innerHTML;
}
function fusionnerRapport(html, recs) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  const lignes = [...tmp.querySelectorAll("tr[data-repete]")];
  lignes.forEach((tr) => {
    const frag = document.createDocumentFragment();
    recs.forEach((rec) => {
      const copie = tr.cloneNode(true);
      copie.removeAttribute("data-repete");
      appliquerConditions(copie, rec);
      remplacerBalises(copie, rec, recs);
      remplacerImagesLignes(copie, rec);
      frag.appendChild(copie);
    });
    tr.replaceWith(frag);
  });
  appliquerConditions(tmp, recs[0]);
  remplacerBalises(tmp, recs[0], recs);
  remplacerImagesLignes(tmp, recs[0]);
  entetesRepetees(tmp);
  return { html: tmp.innerHTML, lignesRepetees: lignes.length };
}
function verifierCoherence(html, recs) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  tmp.querySelectorAll("tr[data-repete]").forEach((tr) => tr.remove());
  const refs = new Set([...tmp.querySelectorAll("span[data-colref]")]
    .filter((el) => !el.dataset.fonc).map((el) => Number(el.dataset.colref)));
  const ambigus = [...refs].map((r) => COLS.get(r)).filter(Boolean)
    .filter((col) => new Set(recs.map((rec) => formater(brute(rec, col), col))).size > 1);
  return ambigus.map((c) => c.label);
}
async function corpsDocument(recs) {
  const base = await htmlModele();
  await prechargerImagesLignes(base, recs);
  if (!estRapport()) return recs.map((r) => `<section class="fiche">${fusionner(base, r)}</section>`).join("");
  // Un rapport par groupe (chaque groupe commence sur une nouvelle page), ou un seul rapport
  const col = colGroupe();
  const lots = col ? grouper(recs, col).map((x) => x.recs) : [recs];
  const ambigus = new Set();
  let lignesRepetees = 0;
  const sections = lots.map((lot) => {
    const r = fusionnerRapport(base, lot);
    lignesRepetees = r.lignesRepetees;
    if (r.lignesRepetees) verifierCoherence(base, lot).forEach((l) => ambigus.add(l));
    return `<section class="fiche">${r.html}</section>`;
  });
  if (!lignesRepetees) alerte("Aucune ligne répétée : marquez une ligne de tableau avec le bouton Répéter pour lister les enregistrements.", "warning");
  else alerte(ambigus.size
    ? `Hors de la ligne répétée, ces champs varient d'une ligne à l'autre et n'affichent que la première valeur : ${[...ambigus].join(", ")}.`
      + (col ? "" : " Pour un rapport par valeur (par exemple par établissement), choisissez « Un rapport par » dans Mise en page.")
    : "", "warning");
  return sections.join("");
}

// ════════════════════════════════════════════════════════════════
// Conversion du HTML fusionné en document pdfmake
// ════════════════════════════════════════════════════════════════
const PT = 2.834645669;   // 1 mm en points
const PX = 0.75;          // 1 px CSS en points
const TAILLES = { H1: 1.8, H2: 1.35, H3: 1.15 };

function stylesInline(el, herite = {}) {
  const s = { ...herite };
  const t = el.tagName;
  if (t === "STRONG" || t === "B") s.bold = true;
  if (t === "EM" || t === "I") s.italics = true;
  if (t === "U") s.decoration = "underline";
  if (t === "S" || t === "STRIKE" || t === "DEL") s.decoration = s.decoration ? [s.decoration, "lineThrough"] : "lineThrough";
  if (t === "A") { s.link = el.getAttribute("href"); s.color = "#000091"; s.decoration = "underline"; }
  const taille = parseFloat(el.style?.fontSize);
  if (taille) s.fontSize = el.style.fontSize.includes("px") ? taille * PX : taille;
  return s;
}
function inlines(parent, herite = {}) {
  const out = [];
  for (const n of parent.childNodes) {
    if (n.nodeType === 3) { if (n.nodeValue) out.push({ text: nbsp(n.nodeValue), ...herite }); continue; }
    if (n.nodeType !== 1) continue;
    if (n.tagName === "BR") { out.push({ text: "\n" }); continue; }
    if (n.tagName === "IMG") continue;
    out.push(...inlines(n, stylesInline(n, herite)));
  }
  return out.length ? out : [{ text: "" }];
}
function interligneDe(el) {
  const v = lireInterligne(el?.style?.getPropertyValue("--interligne"));
  return v ? { lineHeight: v } : {};
}
function alignementDe(el) {
  const a = el?.style?.textAlign;
  return a && a !== "left" ? { alignment: a } : {};
}
function imagePdf(img) {
  const src = img.getAttribute("src");
  if (!src || !src.startsWith("data:")) return null;
  // TipTap stocke la taille dans l'attribut width, pas toujours dans le style
  const larg = parseFloat(img.style.width) || parseFloat(img.getAttribute("width")) || 0;
  const haut = parseFloat(img.style.height) || parseFloat(img.getAttribute("height")) || 0;
  const dispo = (dimensions().l - mep.marges.gauche - mep.marges.droite) * PT;
  const bloc = { image: src };
  if (larg) {
    bloc.width = Math.min(larg * PX, dispo);
    if (haut && !img.style.height) bloc.height = haut * PX * (bloc.width / (larg * PX));
  } else {
    bloc.fit = [dispo, dispo];   // sans taille connue, on borne à la largeur utile
  }
  const al = img.dataset.align;
  if (al === "center" || al === "right") {
    const vide = { text: "", width: "*" };
    const image = { ...bloc, width: bloc.width || dispo / 2 };
    return { columns: al === "center" ? [vide, image, vide] : [vide, image],
             columnGap: 0, margin: [0, 0, 0, 3 * PT] };
  }
  return { ...bloc, margin: [0, 0, 0, 3 * PT] };
}
function elementsListe(li, base) {
  const parts = [];
  for (const enf of li.children) parts.push(...blocPdf(enf, base));
  if (!parts.length) return { text: inlines(li) };
  if (parts.length === 1) { const p = { ...parts[0] }; delete p.margin; return p; }
  return { stack: parts };
}
function tablePdf(el, base) {
  // :scope : ne pas aspirer les lignes d'un tableau imbriqué
  const lignes = [...el.querySelectorAll(":scope > tr, :scope > thead > tr, :scope > tbody > tr, :scope > tfoot > tr")];
  if (!lignes.length) return null;
  const body = lignes.map((tr) => [...tr.children].map((cel) => {
    const entete = cel.tagName === "TH";
    const dedans = [...cel.children].flatMap((e) => blocPdf(e, base));
    const contenu = dedans.length ? dedans : [{ text: inlines(cel) }];
    contenu.forEach((p, i) => { if (i === contenu.length - 1) p.margin = [0, 0, 0, 0]; });
    const c = { stack: contenu };
    if (entete) { c.bold = true; c.fillColor = "#EEEEEE"; }
    const cs = Number(cel.getAttribute("colspan")) || 1;
    const rs = Number(cel.getAttribute("rowspan")) || 1;
    if (cs > 1) c.colSpan = cs;
    if (rs > 1) c.rowSpan = rs;
    return c;
  }));
  // pdfmake attend des cellules vides derrière une fusion
  body.forEach((r) => { for (let i = 0; i < r.length; i++) { const cs = r[i].colSpan || 1; for (let k = 1; k < cs; k++) r.splice(i + k, 0, {}); i += cs - 1; } });
  const nb = Math.max(...body.map((r) => r.length));
  body.forEach((r) => { while (r.length < nb) r.push({}); });
  const entetes = el.querySelectorAll(":scope > thead > tr").length;
  return {
    // dontBreakRows tronque toute ligne plus haute qu'une page (ex. tableau imbriqué) : on ne l'active que sans imbrication
    table: { headerRows: entetes, dontBreakRows: !el.querySelector("table"), widths: Array(nb).fill("*"), body },
    layout: { hLineWidth: () => 0.7, vLineWidth: () => 0.7, hLineColor: () => "#929292", vLineColor: () => "#929292",
              paddingLeft: () => 2.5 * PT, paddingRight: () => 2.5 * PT, paddingTop: () => 1.5 * PT, paddingBottom: () => 1.5 * PT },
    margin: [0, 0, 0, 3 * PT],
  };
}
function blocPdf(el, base) {
  if (!el || el.nodeType !== 1) return [];
  const t = el.tagName;
  if (el.dataset?.sautPage !== undefined) return [{ text: "", pageBreak: "before" }];
  if (t === "IMG") { const b = imagePdf(el); return b ? [b] : []; }
  if (t === "P" || t === "DIV") {
    const img = el.querySelector(":scope > img");
    if (img && !el.textContent.trim()) { const b = imagePdf(img); return b ? [b] : []; }
    if (t === "DIV" && el.children.length && ![...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()))
      return [...el.children].flatMap((e) => blocPdf(e, base));
    const contenu = inlines(el);
    const vide = contenu.length === 1 && !contenu[0].text;
    return [{ text: contenu, margin: [0, 0, 0, vide ? 1.5 * PT : 3 * PT], ...alignementDe(el), ...interligneDe(el) }];
  }
  if (t === "H1" || t === "H2" || t === "H3") {
    const n = Number(t[1]);
    return [{ text: inlines(el), fontSize: base * TAILLES[t], bold: true,
              margin: [0, n === 1 ? 0 : 5 * PT, 0, (n === 1 ? 4 : 3) * PT], ...alignementDe(el), ...interligneDe(el) }];
  }
  if (t === "UL") return [{ ul: [...el.children].map((li) => elementsListe(li, base)), margin: [0, 0, 0, 3 * PT] }];
  if (t === "OL") return [{ ol: [...el.children].map((li) => elementsListe(li, base)), margin: [0, 0, 0, 3 * PT] }];
  if (t === "TABLE") { const b = tablePdf(el, base); return b ? [b] : []; }
  if (t === "HR") return [{ canvas: [{ type: "line", x1: 0, y1: 0, x2: 500, y2: 0, lineWidth: 0.5, lineColor: "#DDDDDD" }], margin: [0, 2 * PT, 0, 4 * PT] }];
  if (t === "SECTION" || t === "BLOCKQUOTE") return [...el.children].flatMap((e) => blocPdf(e, base));
  if (t === "PRE") return [{ text: nbsp(el.textContent), margin: [0, 0, 0, 3 * PT] }];
  return [];
}
function zoneMarge(gabarits, page, total, hautMarge) {
  if (!Object.values(gabarits).some(Boolean)) return null;
  const pos = { g: "left", c: "center", d: "right" };
  const rempli = (v) => nbsp(String(v || "")
    .replace(/\{page\}/g, page).replace(/\{pages\}/g, total)
    .replace(/\{date\}/g, new Date().toLocaleDateString("fr-FR"))
    .replace(/\{modele\}/g, modele?.[COLS_MODELE.nom] || ""));
  return {
    columns: ["g", "c", "d"].map((k) => ({ text: rempli(gabarits[k]), width: "*", alignment: pos[k] })),
    fontSize: 8, color: "#666666",
    margin: [mep.marges.gauche * PT, hautMarge, mep.marges.droite * PT, 0],
  };
}
function documentPdfmake(html) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  const sections = [...tmp.querySelectorAll(":scope > section.fiche")];
  const racines = sections.length ? sections : [tmp];
  const content = [];
  racines.forEach((sec, i) => {
    const blocs = [...sec.children].flatMap((e) => blocPdf(e, mep.police));
    if (i > 0 && blocs.length) blocs[0] = { ...blocs[0], pageBreak: "before" };
    content.push(...blocs);
  });
  const m = mep.marges;
  return {
    pageSize: (FORMATS[mep.format]?.css || "A4").toUpperCase(),
    pageOrientation: mep.orientation === "paysage" ? "landscape" : "portrait",
    pageMargins: [m.gauche * PT, m.haut * PT, m.droite * PT, m.bas * PT],
    defaultStyle: { font: "Marianne", fontSize: mep.police, lineHeight: mep.interligne, color: "#161616" },
    header: (page, total) => (mep.sansPremiere && page === 1) ? null
      : zoneMarge(mep.enTete, page, total, Math.max(8, m.haut * PT - 24)),
    footer: (page, total) => (mep.sansPremiere && page === 1) ? null
      : zoneMarge(mep.pied, page, total, Math.max(8, m.bas * PT - 28)),
    content: content.length ? content : [{ text: "" }],
    info: { title: modele?.[COLS_MODELE.nom] || "Document", creator: "ink" },
  };
}
let policesPretes = false;
function preparerPdfmake() {
  if (policesPretes) return;
  const pm = globalThis.pdfMake;
  if (!pm) throw new Error("pdfmake n'est pas chargé : vendor/pdfmake.min.js est introuvable.");
  if (!globalThis.pdfMakeMarianne) throw new Error("marianne.js est introuvable à côté du widget.");
  pm.vfs = globalThis.pdfMakeMarianne;
  pm.fonts = { Marianne: { normal: "Marianne-Regular.ttf", bold: "Marianne-Bold.ttf",
                           italics: "Marianne-Italic.ttf", bolditalics: "Marianne-BoldItalic.ttf" } };
  policesPretes = true;
}
// pdfmake exige des images en base64 : les blob URL ne passent pas.
// Il ne lit que PNG et JPEG : les autres formats (SVG, WebP, GIF…) sont convertis en PNG.
async function dataUrlPdf(src) {
  const blob = await (await fetch(src)).blob();
  const tete = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  const png = tete[0] === 0x89 && tete[1] === 0x50 && tete[2] === 0x4E && tete[3] === 0x47;
  const jpeg = tete[0] === 0xFF && tete[1] === 0xD8;
  if (png || jpeg) {
    const b = new Blob([blob], { type: png ? "image/png" : "image/jpeg" });
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = rej;
      fr.readAsDataURL(b);
    });
  }
  const img = new Image();
  img.src = src;
  await img.decode();
  if (!img.naturalWidth || !img.naturalHeight) throw new Error("image sans dimensions");
  // Petites images (SVG notamment) doublées pour rester nettes, grandes bornées à 2000 px
  const cote = Math.max(img.naturalWidth, img.naturalHeight);
  const k = Math.min(2000 / cote, cote < 600 ? 2 : 1);
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}
async function htmlPourPdf(recs) {
  const tmp = document.createElement("div");
  tmp.innerHTML = await corpsDocument(recs);
  await Promise.all([...tmp.querySelectorAll("img")].map(async (img) => {
    const src = img.getAttribute("src");
    if (!src || src.startsWith("data:")) return;
    try { img.setAttribute("src", await dataUrlPdf(src)); }
    catch (e) { console.warn("Image ignorée dans le PDF :", e); img.remove(); }
  }));
  return tmp.innerHTML;
}
async function genererPdf(recs) {
  preparerPdfmake();
  return pdfMake.createPdf(documentPdfmake(await htmlPourPdf(recs)));
}
function nomLot() {
  return `${(modele?.[COLS_MODELE.nom] || "documents").replace(/\s+/g, "_")}`;
}
function telecharger(blob, nom) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}

// ── Aperçu : le PDF réel, donc la pagination exacte ──
let urlApercu = null;
async function rafraichirApercu() {
  if (!enregistrements.length || !modele) return;
  statut("Aperçu en cours…");
  try {
    const pdf = await genererPdf(recsCourants());
    const blob = await new Promise((r) => pdf.getBlob(r));
    if (urlApercu) URL.revokeObjectURL(urlApercu);
    urlApercu = URL.createObjectURL(blob);
    $("apercu").src = `${urlApercu}#view=FitH&toolbar=0`;
    statut("");
  } catch (e) {
    console.error(e);
    statut("");
    alerte(`Aperçu impossible : ${e.message}`);
  }
}
function basculerApercu() {
  enApercu = !enApercu;
  fermerReglages();
  $("feuille").hidden = enApercu;
  $("apercu").hidden = !enApercu;
  document.querySelector(".defil").classList.toggle("mode-apercu", enApercu);
  $("outils").querySelectorAll("button, select").forEach((b) => (b.disabled = enApercu));
  $("btn-apercu").innerHTML = enApercu ? `<i class="ri-edit-line"></i>&nbsp;Modifier` : `<i class="ri-eye-line"></i>&nbsp;Aperçu`;
  if (enApercu) rafraichirApercu();
  else { majOutils(); $("btn-repetee").hidden = !estRapport(); }
}
$("btn-apercu").addEventListener("click", basculerApercu);

// ════════════════════════════════════════════════════════════════
// Archivage dans Grist (table Documents_PDF)
// ════════════════════════════════════════════════════════════════
const colCle = () => COLS.get(mep.colCle) || null;

// ── Rapport par groupe ──
const colGroupe = () => (estRapport() && COLS.get(mep.colGroupe)) || null;
let groupes = [];   // [{ cle, libelle, recs }] dans l'ordre d'apparition
function grouper(recs, col) {
  const m = new Map();
  for (const r of recs) {
    const k = cleDe(r, col) || SANS_VALEUR;
    if (!m.has(k)) m.set(k, { cle: k, libelle: formater(brute(r, col), col) || SANS_VALEUR, recs: [] });
    m.get(k).recs.push(r);
  }
  return [...m.values()];
}
function calculerGroupes() {
  const col = colGroupe();
  groupes = col ? grouper(enregistrements, col) : [];
}
const parGroupe = () => groupes.length > 0 && !!colGroupe();
// Les lignes du document courant : la fiche, le groupe, ou toutes les lignes du rapport
function recsCourants() {
  if (!estRapport()) return enregistrements[index] ? [enregistrements[index]] : [];
  return parGroupe() ? groupes[index]?.recs ?? [] : enregistrements;
}
function remplirColGroupe() {
  const choix = COLONNES.filter((c) => TYPES_GROUPE.includes(typeBase(c.type)));
  $("mep-col-groupe").innerHTML = `<option value="">— Un seul rapport —</option>` +
    choix.map((c) => `<option value="${c.ref}">${esc(c.label)}</option>`).join("");
  $("mep-col-groupe").value = choix.some((c) => c.ref === mep.colGroupe) ? String(mep.colGroupe) : "";
}
// Expression Grist qui redonne la clé d'archive d'une ligne source
function exprGroupe(col) {
  if (typeBase(col.type) !== "Ref") return exprCle(col);
  const disp = META_COLS.find((m) => m.ref === col.displayCol);
  const visible = disp?.formula.match(/\.\s*(\w+)\s*$/)?.[1];
  return `str($${col.colId}.${visible || "id"})`;
}
function exprCle(col) { return typeBase(col.type) === "Int" ? `str($${col.colId})` : `$${col.colId}`; }
function remplirColCle() {
  remplirColGroupe();
  const choix = COLONNES.filter((c) => TYPES_CLE.includes(typeBase(c.type)));
  $("mep-col-cle").innerHTML = `<option value="">— Choisir une colonne —</option>` +
    choix.map((c) => `<option value="${c.ref}">${esc(c.label)}</option>`).join("");
  $("mep-col-cle").value = choix.some((c) => c.ref === mep.colCle) ? String(mep.colCle) : "";
  majBlocArchive();
}
function majBlocArchive() {
  const actif = $("mep-archive").checked;
  const r = estRapport();
  $("bloc-archive").hidden = !actif;
  $("champ-cle").hidden = r;
  const grp = colGroupe();
  $("aide-archive").textContent = r
    ? grp ? `Un rapport archivé par valeur de « ${grp.label} » : chaque génération remplace le précédent.`
      : "Un seul rapport archivé par modèle : chaque génération remplace le précédent."
    : "Une ligne d'archive par valeur de la clé : régénérer un document remplace l'ancien PDF. "
      + "Choisissez une colonne sans doublon ni valeur vide (numéro, identifiant…). Le bouton « 1 PDF » n'est pas archivé.";
  const col = colCle();
  const formule = !modele ? "" : r
    ? grp ? `${TABLE_DOCS}.lookupOne(Modele=${modele.id}, Cle=${exprGroupe(grp)}).Lien`
      : `${TABLE_DOCS}.lookupOne(Modele=${modele.id}).Lien`
    : col ? `${TABLE_DOCS}.lookupOne(Modele=${modele.id}, Cle=${exprCle(col)}).Lien` : "";
  $("formule-archive").textContent = formule;
  $("bloc-formule").hidden = !formule;
}

// Crée Documents_PDF, ou complète ses colonnes manquantes ou mal typées
async function assurerTableDocs() {
  const [t, c] = await lireMeta();
  const ref = t.id.find((_, i) => t.tableId[i] === TABLE_DOCS);
  const parCol = new Map();
  if (ref) c.id.forEach((_, i) => { if (c.parentId[i] === ref) parCol.set(c.colId[i], typeBase(c.type[i])); });
  const manquantes = Object.keys(TYPES_DOC).filter((k) => !parCol.has(k));
  const mauvais = Object.keys(TYPES_DOC).filter((k) => parCol.has(k) && parCol.get(k) !== typeBase(TYPES_DOC[k].type));
  if (ref && !manquantes.length && !mauvais.length) return;
  const actions = [];
  if (!ref) actions.push(["AddTable", TABLE_DOCS, Object.entries(TYPES_DOC).map(([id, def]) => ({ id, ...def, isFormula: false }))]);
  else {
    for (const k of manquantes) actions.push(["AddColumn", TABLE_DOCS, k, { ...TYPES_DOC[k], isFormula: false }]);
    for (const k of mauvais) actions.push(["ModifyColumn", TABLE_DOCS, k, { ...TYPES_DOC[k] }]);
  }
  for (const [k, formula] of Object.entries(DECLENCHEES_DOC))
    if (!ref || manquantes.includes(k)) actions.push(["ModifyColumn", TABLE_DOCS, k, { formula, recalcWhen: 2, recalcDeps: null }]);
  await grist.docApi.applyUserActions(actions);
}
$("mep-archive").addEventListener("change", async () => {
  if (!$("mep-archive").checked) return;
  try { statut("Préparation de la table d'archive…"); await assurerTableDocs(); statut(""); }
  catch (e) {
    statut("");
    $("mep-archive").checked = false;
    lireFormulaireMep();
    alerte(`Création de la table ${TABLE_DOCS} impossible : ${e.message}`);
  }
});

// Dépose des fichiers dans les pièces jointes du document (jeton complet obligatoire).
// Grist accepte plusieurs champs « upload » dans une même requête et renvoie les id dans l'ordre :
// un seul aller-retour et une seule action Grist pour tout le paquet.
async function deposerPJs(fichiers) {
  let r, base;
  const noms = fichiers.map((f) => f.nom).join(", ").slice(0, 80);
  for (const renouveler of [false, true]) {
    if (renouveler) JETONS.complet = null;   // jeton expiré pendant un long lot
    const { token, baseUrl } = await jeton(true);
    base = baseUrl;
    const fd = new FormData();
    for (const { blob, nom } of fichiers) fd.append("upload", blob, nom);
    // Avec un jeton ?auth=, Grist exige cet en-tête sur toute écriture (protection CSRF) :
    // sans lui, il répond 401 sans en-têtes CORS et le navigateur n'affiche que « Failed to fetch ».
    r = await fetch(`${baseUrl}/attachments?auth=${encodeURIComponent(token)}`,
      { method: "POST", body: fd, headers: { "X-Requested-With": "XMLHttpRequest" } });
    if (!refuse(r)) break;
  }
  if (!r.ok) throw new Error(`Dépôt de ${noms} : HTTP ${r.status} ${(await r.text().catch(() => "")).slice(0, 120)}`);
  const ids = await r.json();
  if (!Array.isArray(ids) || ids.length !== fichiers.length || !ids.every(Number.isInteger))
    throw new Error(`Dépôt de ${noms} : réponse inattendue de Grist`);
  return ids.map((id) => ({ id, url: `${base}/attachments/${id}/download` }));
}

// Envoi au fil de l'eau : les PDF partent par paquets pendant que les suivants se génèrent.
const PAQUET_MAX_FICHIERS = 10, PAQUET_MAX_OCTETS = 8 * 1024 * 1024, ENVOIS_SIMULTANES = 2;
function creerDepot() {
  const resultats = [];          // { id, url } par fichier, dans l'ordre d'ajout
  const envois = new Set();
  let paquet = [], debut = 0, octets = 0, erreur = null, faits = 0, total = 0;
  async function envoyer(liste, from) {
    while (envois.size >= ENVOIS_SIMULTANES) await Promise.race(envois);
    const p = deposerPJs(liste)
      .then((pjs) => { pjs.forEach((pj, i) => (resultats[from + i] = pj)); faits += liste.length; })
      .catch((e) => { erreur ??= e; })
      .finally(() => envois.delete(p));
    envois.add(p);
  }
  async function vider() {
    if (!paquet.length || erreur) return;
    const liste = paquet, from = debut;
    paquet = []; debut += liste.length; octets = 0;
    await envoyer(liste, from);
  }
  return {
    async ajouter(f) {
      total++;
      paquet.push(f); octets += f.blob.size;
      if (paquet.length >= PAQUET_MAX_FICHIERS || octets >= PAQUET_MAX_OCTETS) await vider();
    },
    get avancement() { return `${faits} / ${total}`; },
    async terminer() {
      await vider();
      while (envois.size) await Promise.race(envois);
      if (erreur) throw erreur;
      return resultats;
    },
  };
}

// Calcule les clés d'archive avant toute génération ; refuse les clés vides ou en double,
// qui feraient écraser le PDF d'une autre ligne.
function cleDe(rec, col) {
  const v = brute(rec, col);
  return v === null || v === undefined ? "" : String(v);
}
function planArchive(recs) {
  if (!mep.archive) return null;
  if (!modele) throw new Error("Aucun modèle ouvert.");
  if (estRapport()) {
    const grp = colGroupe();
    return grp ? grouper(recs, grp).map((x) => ({ cle: x.cle, ligne: null, nb: x.recs.length }))
      : [{ cle: CLE_RAPPORT, ligne: null, nb: recs.length }];
  }
  const col = colCle();
  if (!col) throw Object.assign(new Error("Archivage : choisissez la colonne clé unique (Mise en page › Archivage dans Grist)."), { archive: true });
  const compte = new Map();
  for (const r of enregistrements) { const k = cleDe(r, col); compte.set(k, (compte.get(k) || 0) + 1); }
  const plan = recs.map((r) => ({ cle: cleDe(r, col), ligne: r.id, nb: 1 }));
  const vides = plan.filter((p) => p.cle === "").length;
  const doublons = [...new Set(plan.map((p) => p.cle).filter((k) => k !== "" && compte.get(k) > 1))];
  if (vides || doublons.length) {
    const quoi = [vides ? `${vides} ligne(s) sans valeur` : "",
      doublons.length ? `valeur(s) en double : ${doublons.slice(0, 5).map((k) => `« ${k} »`).join(", ")}${doublons.length > 5 ? "…" : ""}` : ""]
      .filter(Boolean).join(" ; ");
    throw Object.assign(new Error(`Archivage impossible, la colonne clé « ${col.label} » doit être unique et remplie : ${quoi}. `
      + "Corrigez les données ou décochez l'archivage."), { archive: true });
  }
  return plan;
}
// Dépose les PDF puis crée ou remplace les lignes d'archive en une seule action Grist
async function archiver(plan, fichiers, depot = null) {
  await assurerTableDocs();
  if (!depot) { depot = creerDepot(); for (const f of fichiers) await depot.ajouter(f); }
  const pjs = await depot.terminer();
  const existants = colonnesEnLignes(await grist.docApi.fetchTable(TABLE_DOCS));
  const parCle = new Map(existants.filter((d) => d[COLS_DOC.modele] === modele.id).map((d) => [String(d[COLS_DOC.cle] ?? ""), d.id]));
  const ajouts = [], remplaces = [];
  for (let i = 0; i < plan.length; i++) {
    const { nom } = fichiers[i];
    const pj = pjs[i];
    const ligne = {
      [COLS_DOC.cle]: plan[i].cle, [COLS_DOC.fichier]: ["L", pj.id], [COLS_DOC.lien]: `${nom} ${pj.url}`,
      [COLS_DOC.modele]: modele.id, [COLS_DOC.table]: tableCourante?.tableId ?? "", [COLS_DOC.ligne]: plan[i].ligne,
      [COLS_DOC.mode]: modeDoc, [COLS_DOC.nb]: plan[i].nb,
    };
    const id = parCle.get(plan[i].cle);
    (id ? remplaces : ajouts).push({ id, ligne });
  }
  const colonnes = (liste) => Object.fromEntries(Object.values(COLS_DOC)
    .filter((k) => k in liste[0].ligne).map((k) => [k, liste.map((x) => x.ligne[k])]));
  const actions = [];
  if (ajouts.length) actions.push(["BulkAddRecord", TABLE_DOCS, ajouts.map(() => null), colonnes(ajouts)]);
  if (remplaces.length) actions.push(["BulkUpdateRecord", TABLE_DOCS, remplaces.map((x) => x.id), colonnes(remplaces)]);
  await grist.docApi.applyUserActions(actions);
  return { ajouts: ajouts.length, remplaces: remplaces.length };
}
function bilanArchive(b) {
  const n = b.ajouts + b.remplaces;
  return `${n} PDF archivé(s) dans ${TABLE_DOCS}${b.remplaces ? ` (${b.remplaces} remplacé(s))` : ""}`;
}
// Le téléchargement a déjà eu lieu : un échec ici ne doit pas passer pour un échec de génération
async function archiverApresTelechargement(plan, fichiers, depot = null) {
  try { finir(bilanArchive(await archiver(plan, fichiers, depot))); }
  catch (e) { console.error(e); statut(""); alerte(`PDF téléchargé, mais archivage dans ${TABLE_DOCS} impossible : ${e.message}`); }
}
function echec(e) {
  console.error(e);
  statut("");
  alerte(e.archive ? e.message : `Génération impossible : ${e.message}`);
}
const blobDe = (pdf) => new Promise((r) => pdf.getBlob(r));
function finir(msg) { statut(msg); setTimeout(() => statut(""), 6000); }

// ── Téléchargement ──
$("btn-pdf").addEventListener("click", async () => {
  if (!enregistrements.length) return;
  const recs = recsCourants();
  if (!recs.length) return;
  try {
    const plan = planArchive(recs);
    statut("Génération du PDF…");
    const nom = nomFichierCalcule(recs[0]);
    const blob = await blobDe(await genererPdf(recs));
    telecharger(blob, nom);
    if (!plan) return statut("");
    statut("Archivage…");
    await archiverApresTelechargement(plan, [{ blob, nom }]);
  } catch (e) { echec(e); }
});

$("btn-lot-un").addEventListener("click", async () => {
  const n = enregistrements.length;
  if (!n) return;
  statut(`Génération de ${n} fiche(s)…`);
  try {
    const pdf = await genererPdf(enregistrements);
    pdf.download(`${nomLot()}.pdf`);
    statut("");
  } catch (e) { console.error(e); statut(""); alerte(`Génération impossible : ${e.message}`); }
});

$("btn-lot-zip").addEventListener("click", async () => {
  // Un document par fiche, ou un rapport par groupe
  const lots = parGroupe() ? groupes.map((x) => x.recs) : enregistrements.map((r) => [r]);
  const n = lots.length;
  if (!n) return;
  if (n > 200 && !confirm(`${n} fichiers à générer. Cela peut prendre plusieurs minutes. Continuer ?`)) return;
  try {
    if (!globalThis.JSZip) throw new Error("JSZip n'est pas chargé.");
    const plan = planArchive(enregistrements);
    const depot = plan ? creerDepot() : null;
    const zip = new JSZip();
    const vus = new Map();
    const fichiers = [];
    for (let i = 0; i < n; i++) {
      statut(`Génération ${i + 1} / ${n}…${depot ? ` · archivé ${depot.avancement}` : ""}`);
      const blob = await blobDe(await genererPdf(lots[i]));
      const nomBase = nomFichierCalcule(lots[i][0]);
      let nom = nomBase;
      const compte = (vus.get(nomBase) || 0) + 1;
      vus.set(nomBase, compte);
      if (compte > 1) nom = nomBase.replace(/\.pdf$/, `-${compte}.pdf`);
      zip.file(nom, blob);
      fichiers.push({ blob, nom });
      await depot?.ajouter({ blob, nom });
    }
    statut("Compression de l'archive…");
    telecharger(await zip.generateAsync({ type: "blob" }), `${nomLot()}.zip`);
    if (!plan) return finir(`${n} fichier(s) dans l'archive`);
    statut("Archivage…");
    await archiverApresTelechargement(plan, fichiers, depot);
  } catch (e) { echec(e); }
});



$("btn-actualiser").addEventListener("click", async () => {
  statut("Actualisation…");
  try {
    await sauvegarder();
    const etat = await chargerMeta();
    if (!etat.table || etat.manquantes.length)
      throw new Error(`Table ${TABLE_MODELES} incomplète : rechargez le widget.`);
    await chargerModeles();
    await chargerGalerie();
    remplirTables();
    const id = modele && MODELES.some((m) => m.id === modele.id) ? modele.id : MODELES[0]?.id ?? null;
    modele = null;
    await ouvrirModele(id);
    alerte("");
  } catch (e) { alerte(`Actualisation impossible : ${e.message}`); }
  statut("");
});

// ════════════════════════════════════════════════════════════════
// Grist
// ════════════════════════════════════════════════════════════════
function remplirTables() {
  $("sel-table").innerHTML = TABLES.length
    ? TABLES.map((t) => `<option value="${t.ref}">${esc(t.tableId)}</option>`).join("")
    : `<option value="">Aucune table</option>`;
}

console.log(`[ink] version ${VERSION} chargée`);
$("etat-sauvegarde").title = `Version ${VERSION}`;
$("version-widget").textContent = `ink ${VERSION}`;

// onEditOptions : affiche le bouton « Ouvrir la configuration » dans le panneau de Grist
grist.ready({ requiredAccess: "full", onEditOptions: () => afficherMep(true) });

// ── Colonnes ajoutées, supprimées, renommées ou retypées dans Grist ──
// Les métadonnées ne sont lues qu'au démarrage : on les relit quand les données liées révèlent
// un changement de colonnes, et quand on revient dans le widget (cas d'une table non liée).
const signatureCols = (ref) => JSON.stringify(colonnesDe(ref).map((c) => [c.ref, c.colId, c.label, c.type, c.displayColId]));
let relectureCols = null;
function rafraichirColonnes() {
  if (!pret) return Promise.resolve();
  relectureCols ??= (async () => {
    try {
      const avant = tableCourante ? signatureCols(tableCourante.ref) : "";
      const tablesAvant = TABLES.map((t) => `${t.ref}:${t.tableId}`).join();
      await chargerMeta();
      if (TABLES.map((t) => `${t.ref}:${t.tableId}`).join() !== tablesAvant) remplirTables();
      if (tableCourante) tableCourante = TABLES.find((t) => t.ref === tableCourante.ref) || tableCourante;
      $("sel-table").value = tableCourante ? String(tableCourante.ref) : "";
      if (!tableCourante || signatureCols(tableCourante.ref) === avant) return;
      COLONNES = colonnesDe(tableCourante.ref);
      COLS = new Map(COLONNES.map((c) => [c.ref, c]));
      afficherChamps();
      afficherCalculs();
      remplirColLibelle();
      remplirColCle();
      rafraichirTags();
      await chargerEnregistrements();   // une table non liée doit être relue pour avoir la nouvelle colonne
      if (enApercu) rafraichirApercu();
    } catch (e) { console.warn("[ink] relecture des colonnes", e); }
    finally { relectureCols = null; }
  })();
  return relectureCols;
}
function colonnesChangees(recs) {
  if (!tableCourante || !recs?.length) return false;
  const connues = new Set(META_COLS.filter((c) => c.parent === tableCourante.ref).map((c) => c.colId));
  const recues = Object.keys(recs[0]).filter((k) => k !== "id");
  return recues.some((k) => !connues.has(k))
    || COLONNES.some((c) => !(c.colId in recs[0]));
}
let derniereRelecture = 0;
window.addEventListener("focus", () => {
  if (Date.now() - derniereRelecture < 2000) return;
  derniereRelecture = Date.now();
  rafraichirColonnes();
});

grist.onRecords(async (recs) => {
  recsLies = recs || [];
  tableLiee = grist.getSelectedTableIdSync?.() ?? tableLiee;
  if (!pret || !tableCourante || tableCourante.tableId !== tableLiee) return;
  if (colonnesChangees(recsLies)) await rafraichirColonnes();
  await chargerEnregistrements();
}, { includeColumns: "normal" });

grist.onRecord((rec) => {
  if (!pret || !modeLie || !rec || (estRapport() && !parGroupe())) return;
  const i = parGroupe() ? groupes.findIndex((x) => x.recs.some((r) => r.id === rec.id))
    : enregistrements.findIndex((r) => r.id === rec.id);
  if (i >= 0 && i !== index) { index = i; majNav(); }
}, { includeColumns: "normal" });

async function init() {
  statut("Chargement…");
  try {
    let etat = await chargerMeta();
    if (!etat.table || etat.manquantes.length || etat.mauvais.length) {
      const quoi = !etat.table
        ? `La table ${TABLE_MODELES} est introuvable : elle n'existe pas, ou les règles d'accès vous la masquent.`
        : [etat.manquantes.length ? `colonnes manquantes : ${etat.manquantes.join(", ")}` : "",
           etat.mauvais.length ? `colonnes au mauvais type : ${etat.mauvais.join(", ")}` : ""]
          .filter(Boolean).join(" ; ");
      statut("");
      if (!confirm(`${quoi}\n\nCréer ou corriger automatiquement la table ${TABLE_MODELES} ?`))
        return alerte(`ink a besoin de la table ${TABLE_MODELES}. Rechargez le widget pour relancer l'installation.`);
      statut("Installation…");
      await installerTable(etat);
      etat = await chargerMeta();
      if (!etat.table || etat.manquantes.length) {
        statut("");
        return alerte(`Installation incomplète : ${etat.manquantes.join(", ")}`);
      }
    }
    await chargerModeles();
  } catch (e) {
    console.error("[ink] démarrage", e);
    statut("");
    // Deux causes bien distinctes : le niveau d'accès du widget, ou les règles d'accès du document
    const regles = /blocked by|access rules|règles d'accès/i.test(e.message);
    return alerte(regles
      ? `Les règles d'accès du document bloquent ink : donnez au moins la lecture de ${TABLE_MODELES} `
        + `(et lecture, création, modification de ${TABLE_DOCS} pour l'archivage). Détail : ${e.message}`
      : /accès|access|permission/i.test(e.message)
        ? `Le widget doit avoir l'accès complet au document (panneau de droite, « Accès du widget »). Détail : ${e.message}`
        : e.message);
  }
  tableLiee = await Promise.race([grist.getSelectedTableId(), attendre(2500, null)]);
  try {
    await Promise.all([initEditeur(), chargerGalerie()]);
  } catch (e) {
    console.error(e);
    statut("");
    return alerte(`Chargement de l'éditeur impossible : ${e.message}`);
  }
  remplirTables();
  const memorise = Number(memoire.lire("modele"));
  const id = MODELES.some((m) => m.id === memorise) ? memorise
    : MODELES.find((m) => nomTable(m[COLS_MODELE.tableRef]) === tableLiee)?.id ?? MODELES[0]?.id ?? null;
  await ouvrirModele(id);
  pret = true;
  statut("");
}
init();
