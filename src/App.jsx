import { useEffect } from 'react';
import { BrowserRouter, HashRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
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

function RemonterEnHaut() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); pageVue(pathname); }, [pathname]); // + Meta Pixel : une page vue
  return null;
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
            <Route path="/article/:id" element={<Produit />} />
            <Route path="/commande-speciale" element={<Speciales />} />
            <Route path="/commande-speciale/:id" element={<SpecialeDetail />} />
            <Route path="/panier" element={<Panier />} />
            <Route path="/c/:code" element={<Commande />} />
            <Route path="/favoris" element={<Favoris />} />
            <Route path="/mes-commandes" element={<Navigate to="/compte" replace />} />
            <Route path="/boutique" element={<Boutique />} />
            <Route path="/vendeur" element={<Vendeur />} />
            <Route path="/compte" element={<Compte />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/connexion-google" element={<ConnexionGoogle />} />
            <Route path="*" element={<div className="page vide"><h1>Page introuvable</h1><Link className="btn btn-sombre" to="/">Retour à l'accueil</Link></div>} />
          </Routes>
        </main>
        <PiedPage />
        <BarreBas />
        <Toast />
      </Routeur>
    </FournisseurBoutique>
  );
}
