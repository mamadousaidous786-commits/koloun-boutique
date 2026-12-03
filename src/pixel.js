// ============================================================
// META PIXEL (Facebook / Instagram) — mesure des visites et des achats pour les publicités
// Le numéro du pixel se met dans Vercel : variable VITE_META_PIXEL_ID (sans numéro, rien n'est chargé).
// Événements envoyés : PageView (chaque page), ViewContent (fiche article), AddToCart, InitiateCheckout,
// Purchase (commande envoyée), Lead (réservation), Search, Contact (Discuter), CompleteRegistration.
// Meta n'accepte pas le franc guinéen : les montants sont convertis en dollars (taux VITE_META_TAUX_USD).
// ============================================================
import { DEMO } from './config';

const PIXEL_ID = String(import.meta.env.VITE_META_PIXEL_ID || '').trim();
const TAUX_USD = Number(import.meta.env.VITE_META_TAUX_USD) || 8650; // GNF pour 1 dollar
const actif = !!PIXEL_ID && !DEMO && typeof window !== 'undefined';

let charge = false;
function charger() {
  if (!actif || charge) return;
  charge = true;
  /* eslint-disable */
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
    t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  window.fbq('init', PIXEL_ID);
}

const envoyer = (...args) => {
  if (!actif) return;
  try { charger(); window.fbq(...args); } catch { /* le pixel ne doit jamais bloquer la boutique */ }
};
// Montant en GNF → dollars (2 décimales)
const usd = (gnf) => Math.round((Number(gnf) || 0) / TAUX_USD * 100) / 100;
const valeur = (gnf) => ({ value: usd(gnf), currency: 'USD' });

// Évite de compter deux fois la même page (React peut afficher deux fois de suite)
let dernierePage = '';
// Arrivée depuis une pub (lien avec fbclid) : on garde le clic pour la commande, même après navigation
if (actif) {
  try {
    const fbclid = new URLSearchParams(window.location.search).get('fbclid');
    if (fbclid && !document.cookie.includes('_fbc=')) {
      document.cookie = `_fbc=fb.1.${Date.now()}.${fbclid}; path=/; max-age=${90 * 24 * 3600}; SameSite=Lax`;
    }
  } catch { /* rien */ }
}

export function pageVue(chemin) {
  if (chemin === dernierePage) return;
  dernierePage = chemin;
  envoyer('track', 'PageView');
}

export const articleVu = (p) => envoyer('track', 'ViewContent', {
  content_ids: [String(p.id)], content_name: p.nom, content_type: 'product', content_category: p.categorie || undefined, ...valeur(p.prix),
});

export const ajoutPanier = (l) => envoyer('track', 'AddToCart', {
  content_ids: [String(l.produit_id || l.special_id || '')], content_name: l.nom, content_type: 'product', contents: [{ id: String(l.produit_id || l.special_id || ''), quantity: l.quantite || 1 }],
  ...valeur((l.prix || 0) * (l.quantite || 1)),
});

const contenus = (lignes) => ({
  content_ids: lignes.map((l) => String(l.produit_id || l.special_id || '')),
  contents: lignes.map((l) => ({ id: String(l.produit_id || l.special_id || ''), quantity: l.quantite })),
  content_type: 'product',
  num_items: lignes.reduce((s, l) => s + l.quantite, 0),
});

export const debutCommande = (lignes) => envoyer('track', 'InitiateCheckout', { ...contenus(lignes), ...valeur(lignes.reduce((s, l) => s + l.prix * l.quantite, 0)) });

// Commande envoyée (payée à la livraison ou au retrait) : c'est la « vente » pour Meta
export const commandeEnvoyee = (reference, lignes, totalGnf) => envoyer('track', 'Purchase', { ...contenus(lignes), ...valeur(totalGnf), order_id: reference }, { eventID: `cmd-${reference}` });

export const reservationEnvoyee = (numero, lignes, totalGnf) => envoyer('track', 'Lead', { ...contenus(lignes), content_category: 'reservation', ...valeur(totalGnf) }, { eventID: `res-${numero}` });

let derniereRecherche = '';
export function recherche(terme) {
  const t = String(terme || '').trim();
  if (t.length < 2 || t === derniereRecherche) return;
  derniereRecherche = t;
  envoyer('track', 'Search', { search_string: t });
}

export const contact = () => envoyer('track', 'Contact');
export const inscription = (methode) => envoyer('track', 'CompleteRegistration', { status: true, content_name: methode });

// Pour l'API Conversions (serveur) : cookies du pixel et page, envoyés avec la commande / réservation
const cookie = (nom) => (typeof document === 'undefined' ? undefined : document.cookie.split('; ').find((c) => c.startsWith(`${nom}=`))?.slice(nom.length + 1));
export function suiviMeta() {
  if (!actif) return undefined;
  return { fbp: cookie('_fbp'), fbc: cookie('_fbc'), url: window.location.href };
}
