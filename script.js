const UTILISATEUR = "Huzeyfe-ckr";
const API = `https://api.github.com/users/${UTILISATEUR}/repos?per_page=100&sort=pushed`;
const CLE_CACHE = "mes-projets";
const DUREE_CACHE = 10 * 60 * 1000;

// Dépôts qui ne sont pas des projets : le README du profil et cette page.
const IGNORES = [UTILISATEUR, `${UTILISATEUR}.github.io`].map((nom) => nom.toLowerCase());

const ICONE_GITHUB =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/></svg>';

const $ = (id) => document.getElementById(id);
const formatDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });

let projets = [];

function simplifier(depots) {
  return depots
    .filter((depot) => !IGNORES.includes(depot.name.toLowerCase()))
    .map(({ name, description, html_url, has_pages, language, pushed_at }) => ({
      name,
      description,
      html_url,
      has_pages,
      language,
      pushed_at,
    }))
    .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at));
}

function normaliser(texte) {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[-_]/g, " ");
}

function element(balise, classe, texte) {
  const noeud = document.createElement(balise);
  noeud.className = classe;
  if (texte) noeud.textContent = texte;
  return noeud;
}

function creerCarte(projet) {
  const nomLisible = projet.name.replace(/[-_]/g, " ");
  const carte = element("li", "carte");
  const texte = element("div", "carte-texte");

  const lien = element("a", "carte-nom", nomLisible);
  lien.href = projet.has_pages
    ? `https://${UTILISATEUR.toLowerCase()}.github.io/${encodeURIComponent(projet.name)}/`
    : projet.html_url;
  texte.append(lien);

  if (projet.description) texte.append(element("p", "carte-description", projet.description));

  const date = `mis à jour le ${formatDate.format(new Date(projet.pushed_at))}`;
  texte.append(element("p", "carte-infos", projet.language ? `${projet.language}, ${date}` : date));
  carte.append(texte);

  if (projet.has_pages) {
    const depot = element("a", "carte-github");
    depot.href = projet.html_url;
    depot.title = "Voir le code sur GitHub";
    depot.setAttribute("aria-label", `Voir le code de ${nomLisible} sur GitHub`);
    depot.innerHTML = ICONE_GITHUB;
    carte.append(depot);
  }

  return carte;
}

function afficher() {
  const mots = normaliser($("recherche").value).split(/\s+/).filter(Boolean);
  const visibles = projets.filter((projet) => {
    const contenu = normaliser(`${projet.name} ${projet.description ?? ""} ${projet.language ?? ""}`);
    return mots.every((mot) => contenu.includes(mot));
  });
  const sites = visibles.filter((projet) => projet.has_pages);
  const depots = visibles.filter((projet) => !projet.has_pages);

  $("sites").replaceChildren(...sites.map(creerCarte));
  $("depots").replaceChildren(...depots.map(creerCarte));
  $("section-sites").hidden = sites.length === 0;
  $("section-depots").hidden = depots.length === 0;
  $("vide").hidden = visibles.length > 0 || projets.length === 0;

  const enLigne = projets.filter((projet) => projet.has_pages).length;
  $("resume").textContent = `${projets.length} projets, dont ${enLigne} en ligne`;
}

function lireCache() {
  try {
    return JSON.parse(localStorage.getItem(CLE_CACHE));
  } catch {
    return null;
  }
}

function ecrireCache(liste) {
  try {
    localStorage.setItem(CLE_CACHE, JSON.stringify({ date: Date.now(), projets: liste }));
  } catch {
    // Stockage indisponible (navigation privée) : la page marche sans.
  }
}

async function telecharger(url) {
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  return simplifier(await reponse.json());
}

async function charger() {
  const cache = lireCache();
  if (cache?.projets?.length) {
    projets = cache.projets;
    afficher();
    if (Date.now() - cache.date < DUREE_CACHE) return;
  }

  try {
    projets = await telecharger(API);
    ecrireCache(projets);
    afficher();
  } catch {
    // GitHub ne répond pas (ou limite atteinte) : on garde le cache, sinon la copie du dépôt.
    if (projets.length) return;
    try {
      projets = await telecharger("projets.json");
      afficher();
    } catch {
      $("resume").textContent = "Impossible de charger les projets pour le moment.";
    }
  }
}

$("recherche").addEventListener("input", afficher);
$("recherche").addEventListener("keydown", (evenement) => {
  if (evenement.key === "Enter" && evenement.target.value.trim()) {
    document.querySelector(".carte-nom")?.click();
  }
});

charger();
