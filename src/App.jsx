import { useEffect, useLayoutEffect } from 'react';
import { BrowserRouter, HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom';
import { ROUTEUR_HASH, BOUTIQUE } from './config';
import { FournisseurBoutique, useBoutique } from './store';
import Entete from './components/Entete';
import BarreBas from './components/BarreBas';
import Accueil from './pages/Accueil';
import Catalogue from './pages/Catalogue';
import Produit from './pages/Produit';
import Speciales from './pages/Speciales';
import SpecialeDetail from './pages/SpecialeDetail';
import { BoutonTelecharger } from './components/Telecharger';
import Panier from './pages/Panier';
import Commande from './pages/Commande';
import Favoris from './pages/Favoris';
import Vendeur from './pages/Vendeur';
import Boutique from './pages/Boutique';
import Compte from './pages/Compte';
import Messages from './pages/Messages';
import ConnexionGoogle from './pages/ConnexionGoogle';
import { pageVue } from './pixel';

const Routeur = ROUTEUR_HASH ? HashRouter : BrowserRouter;

// Position de défilement : nouvelle page → en haut ; retour arrière → on revient exactement où l'on était
const positions = new Map();
try { Object.entries(JSON.parse(sessionStorage.getItem('kb_positions') || '{}')).forEach(([k, v]) => positions.set(k, v)); } catch { /* rien */ }
const sauverPositions = () => { try { sessionStorage.setItem('kb_positions', JSON.stringify(Object.fromEntries([...positions].slice(-40)))); } catch { /* rien */ } };

function RemonterEnHaut() {
  const loc = useLocation();
  const type = useNavigationType();
  const naviguer = useNavigate();

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    // Ancien lien de la forme kolounluxure.com/#/article/12
    if (window.location.hash.startsWith('#/') && !ROUTEUR_HASH) naviguer(window.location.hash.slice(1), { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { pageVue(loc.pathname); }, [loc.pathname]); // Meta Pixel : une page vue

  // Mémorise la position de la page affichée (retiré avant que la page suivante ne s'affiche)
  useLayoutEffect(() => {
    const cle = loc.key;
    const noter = () => { positions.set(cle, window.scrollY); };
    window.addEventListener('scroll', noter, { passive: true });
    return () => { noter(); window.removeEventListener('scroll', noter); sauverPositions(); };
  }, [loc.key]);

  useLayoutEffect(() => {
    if (type === 'POP' && positions.has(loc.key)) {
      const y = positions.get(loc.key);
      let essais = 0; let fini = false;
      const essayer = () => {
        if (fini) return;
        window.scrollTo({ top: y, left: 0, behavior: 'instant' }); // sans glissement : on y est directement
        if (Math.abs(window.scrollY - y) > 2 && essais++ < 60) setTimeout(essayer, 50); // attend que la page soit remplie
      };
      essayer();
      const arreter = () => { fini = true; };
      window.addEventListener('touchstart', arreter, { once: true, passive: true });
      window.addEventListener('wheel', arreter, { once: true, passive: true });
      return () => { fini = true; window.removeEventListener('touchstart', arreter); window.removeEventListener('wheel', arreter); };
    }
    if (type === 'PUSH') window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    return undefined;
  }, [loc.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// Lien un peu abîmé (copié depuis WhatsApp, majuscules, « / » en trop, ponctuation collée…) : on retrouve la bonne page
const ROUTES_CONNUES = ['/', '/catalogue', '/commande-speciale', '/panier', '/favoris', '/boutique', '/vendeur', '/compte', '/messages'];
function cheminCorrige(chemin) {
  let c = chemin;
  try { c = decodeURIComponent(c); } catch { /* rien */ }
  c = c.toLowerCase().replace(/\s+/g, '').replace(/\/{2,}/g, '/').replace(/[.,;:!?*_)\]>"'»]+$/, '').replace(/\/+$/, '') || '/';
  const sp = c.match(/^\/(?:commandes?[-_]?sp[eé]ciales?|sp[eé]ciales?|special)(?:\/(\d+))?/);
  if (sp) return sp[1] ? `/commande-speciale/${sp[1]}` : '/commande-speciale';
  const art = c.match(/^\/(?:articles?|produits?)\/(\d+)/);
  if (art) return `/article/${art[1]}`;
  const cmd = c.match(/^\/c\/([a-z0-9-]+)/);
  if (cmd) return `/c/${chemin.split('/').filter(Boolean)[1].replace(/[^A-Za-z0-9-]/g, '')}`;
  return ROUTES_CONNUES.includes(c) ? c : null;
}

// « /article/12. » ou « /Commande-Speciale/16* » → on garde seulement le numéro
function NumeroPropre({ base, children }) {
  const { id } = useParams();
  const { pathname, search } = useLocation();
  const n = String(id || '').match(/\d+/)?.[0];
  if (n && (n !== id || !pathname.startsWith(base))) return <Navigate to={`${base}/${n}${search}`} replace />;
  return children;
}

function Introuvable() {
  const loc = useLocation();
  const cible = cheminCorrige(loc.pathname);
  if (cible && cible !== loc.pathname) return <Navigate to={`${cible}${loc.search}`} replace />;
  return (
    <div className="page vide">
      <h1>Page introuvable</h1>
      <p className="petit">Ce lien ne mène à aucune page. L'article a peut-être été retiré.</p>
      <div className="actions-vide">
        <Link className="btn btn-sombre" to="/catalogue">Voir le catalogue</Link>
        <Link className="btn" to="/commande-speciale">Commandes spéciales</Link>
      </div>
    </div>
  );
}

function Toast() {
  const { toast } = useBoutique();
  if (!toast) return null;
  return (
    <div className="toast" role="status" key={toast.id}>
      <span>{toast.message}</span>
      {toast.action && <Link to={toast.action.to}>{toast.action.libelle}</Link>}
    </div>
  );
}

function PiedPage() {
  const { compte, vendeur } = useBoutique();
  const { pathname } = useLocation();
  if (pathname === '/messages') return null; // la discussion occupe tout l'écran
  return (
    <footer className="pied">
      <div className="pied-int">
        <p className="pied-marque">Koloun Luxure</p>
        <p>{BOUTIQUE.slogan} · {BOUTIQUE.adresse}</p>
        <p className="pied-liens">
          <Link to="/compte">Mes commandes</Link>
          <Link to="/boutique">Nous trouver</Link>
          {vendeur ? <Link to="/vendeur">Espace vendeur</Link> : compte ? <Link to="/compte">Mon compte</Link> : <Link to="/compte">Connexion / Inscription</Link>}
        </p>
        <div className="pied-appli"><BoutonTelecharger className="btn btn-contour-clair" /></div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <FournisseurBoutique>
      <Routeur>
        <RemonterEnHaut />
        <Entete />
        <main>
          <Routes>
            <Route path="/" element={<Accueil />} />
            <Route path="/catalogue" element={<Catalogue />} />
            <Route path="/article/:id" element={<NumeroPropre base="/article"><Produit /></NumeroPropre>} />
            <Route path="/commande-speciale" element={<Speciales />} />
            <Route path="/commande-speciale/:id" element={<NumeroPropre base="/commande-speciale"><SpecialeDetail /></NumeroPropre>} />
            <Route path="/panier" element={<Panier />} />
            <Route path="/c/:code" element={<Commande />} />
            <Route path="/favoris" element={<Favoris />} />
            <Route path="/mes-commandes" element={<Navigate to="/compte" replace />} />
            <Route path="/boutique" element={<Boutique />} />
            <Route path="/vendeur" element={<Vendeur />} />
            <Route path="/compte" element={<Compte />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/connexion-google" element={<ConnexionGoogle />} />
            <Route path="*" element={<Introuvable />} />
          </Routes>
        </main>
        <PiedPage />
        <BarreBas />
        <Toast />
      </Routeur>
    </FournisseurBoutique>
  );
}
