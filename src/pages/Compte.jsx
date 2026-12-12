import { inscription } from '../pixel';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useBoutique } from '../store';
import useCharger from '../useCharger';
import Img from '../components/Img';
import { STATUTS, gnf, libelleStatut, lienWhatsApp } from '../utils';
import { ReglageArrivages } from '../components/Arrivages';
import { oublierAlertes } from '../components/AlerteTaille';
import { estAppliIphone, preparerCodeGoogle, recupererConnexionGoogle, URL_RETOUR_GOOGLE } from '../googleIphone';

const GOOGLE_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export const telephoneLisible = (t) => {
  const n = String(t || '');
  if (n.length === 12 && n.startsWith('224')) return `+224 ${n.slice(3, 6)} ${n.slice(6, 8)} ${n.slice(8, 10)} ${n.slice(10)}`;
  return n;
};

// Bouton officiel « Continuer avec Google » (affiché seulement quand la clé Google est configurée)
function BoutonGoogle({ onJeton }) {
  const zone = useRef(null);
  const rappel = useRef(onJeton);
  rappel.current = onJeton;
  useEffect(() => {
    if (!GOOGLE_ID) return undefined;
    let annule = false;
    const dessiner = async () => {
      if (!window.google?.accounts?.id || !zone.current) return;
      const reglages = { client_id: GOOGLE_ID, callback: (r) => rappel.current(r.credential) };
      // iPhone, application installée : redirection vers Google puis retour (la fenêtre ne marche qu'une fois)
      if (estAppliIphone()) {
        try {
          reglages.nonce = await preparerCodeGoogle();
          reglages.ux_mode = 'redirect';
          reglages.login_uri = URL_RETOUR_GOOGLE;
        } catch { /* serveur injoignable : on garde la fenêtre Google */ }
      }
      if (annule || !zone.current) return;
      window.google.accounts.id.initialize(reglages);
      window.google.accounts.id.renderButton(zone.current, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'fr', width: Math.min(360, zone.current.offsetWidth || 320) });
    };
    if (window.google?.accounts?.id) { dessiner(); return () => { annule = true; }; }
    let script = document.getElementById('gsi');
    if (!script) {
      script = document.createElement('script');
      script.id = 'gsi';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', dessiner);
    return () => { annule = true; script.removeEventListener('load', dessiner); };
  }, []);
  if (!GOOGLE_ID) return null;
  return (
    <>
      <div className="separateur"><span>ou</span></div>
      <div ref={zone} className="zone-google" />
    </>
  );
}

function Authentification() {
  const { setCompte, setVendeur } = useBoutique();
  const naviguer = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState(params.get('mode') === 'inscription' ? 'inscription' : 'connexion');
  const [champs, setChamps] = useState({ nom: '', contact: '', identifiant: '', mdp: '', confirmation: '' });
  const [voir, setVoir] = useState(false);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const retour = params.get('retour') || '/compte';

  const maj = (k) => (e) => setChamps((c) => ({ ...c, [k]: e.target.value }));

  const reussi = (r) => {
    if (r.type === 'vendeur') {
      setVendeur({ token: r.token, utilisateur: r.utilisateur });
      naviguer('/vendeur', { replace: true });
    } else {
      setCompte({ token: r.token, compte: r.compte });
      naviguer(retour, { replace: true });
    }
  };

  const soumettre = async (e) => {
    e.preventDefault();
    setErreur('');
    if (mode === 'inscription') {
      if (champs.nom.trim().length < 2) return setErreur('Indiquez votre nom.');
      if (!champs.contact.trim()) return setErreur('Indiquez votre numéro de téléphone ou votre email.');
      if (champs.mdp.length < 6) return setErreur('Le mot de passe doit contenir au moins 6 caractères.');
      if (champs.mdp !== champs.confirmation) return setErreur('Les deux mots de passe ne sont pas identiques.');
    }
    setEnvoi(true);
    try {
      const r = mode === 'inscription'
        ? await api.sInscrire({ nom: champs.nom.trim(), contact: champs.contact.trim(), mot_de_passe: champs.mdp, confirmation: champs.confirmation })
        : await api.seConnecter(champs.identifiant.trim(), champs.mdp);
      if (mode === 'inscription') inscription('compte'); // Meta Pixel
      reussi(r);
    } catch (err) {
      setErreur(err.message);
    } finally { setEnvoi(false); }
  };

  // Retour dans l'application après la connexion Google (iPhone) : on récupère la connexion
  useEffect(() => {
    const verifier = () => {
      if (document.visibilityState !== 'visible') return;
      recupererConnexionGoogle().then((r) => r && reussi(r)).catch((err) => setErreur(err.message));
    };
    verifier();
    document.addEventListener('visibilitychange', verifier);
    window.addEventListener('focus', verifier);
    return () => { document.removeEventListener('visibilitychange', verifier); window.removeEventListener('focus', verifier); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const google = async (credential) => {
    setErreur('');
    try { reussi(await api.connexionGoogle(credential)); } catch (err) { setErreur(err.message); }
  };

  const confirmationFausse = mode === 'inscription' && champs.confirmation && champs.confirmation !== champs.mdp;

  return (
    <div className="page connexion">
      <h1 className="titre-page">{mode === 'connexion' ? 'Connexion' : 'Créer un compte'}</h1>
      <div className="onglets" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'connexion'} className={mode === 'connexion' ? 'actif' : ''} onClick={() => { setMode('connexion'); setErreur(''); }}>Se connecter</button>
        <button type="button" role="tab" aria-selected={mode === 'inscription'} className={mode === 'inscription' ? 'actif' : ''} onClick={() => { setMode('inscription'); setErreur(''); }}>S'inscrire</button>
      </div>

      <p className="intro-compte">
        {mode === 'connexion'
          ? 'Retrouvez vos commandes et commandez plus vite. Les comptes Koloun Gestion ouvrent l\'espace vendeur.'
          : 'Un compte garde vos commandes sur tous vos téléphones, et vos coordonnées sont déjà remplies quand vous commandez.'}
      </p>

      <form className="formulaire" onSubmit={soumettre} noValidate>
        {mode === 'inscription' ? (
          <>
            <label><span>Nom complet</span><input value={champs.nom} onChange={maj('nom')} autoComplete="name" /></label>
            <label><span>Numéro de téléphone ou email</span><input value={champs.contact} onChange={maj('contact')} autoComplete="username" placeholder="620 00 00 00 ou nom@mail.com" /></label>
          </>
        ) : (
          <label><span>Téléphone ou email</span><input value={champs.identifiant} onChange={maj('identifiant')} autoComplete="username" placeholder="620 00 00 00 ou nom@mail.com" /></label>
        )}
        <div className="champ">
          <label htmlFor="champ-mdp">Mot de passe</label>
          <span className="champ-mdp">
            <input id="champ-mdp" type={voir ? 'text' : 'password'} value={champs.mdp} onChange={maj('mdp')} autoComplete={mode === 'inscription' ? 'new-password' : 'current-password'} />
            <button type="button" onClick={() => setVoir((v) => !v)} aria-pressed={voir}>{voir ? 'Masquer' : 'Afficher'}</button>
          </span>
        </div>
        {mode === 'inscription' && (
          <label>
            <span>Confirmer le mot de passe</span>
            <input type={voir ? 'text' : 'password'} value={champs.confirmation} onChange={maj('confirmation')} autoComplete="new-password" aria-invalid={!!confirmationFausse} />
            {confirmationFausse && <small className="erreur">Les deux mots de passe ne sont pas identiques.</small>}
          </label>
        )}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button type="submit" className="btn btn-sombre btn-large" disabled={envoi}>
          {envoi ? 'Patientez…' : mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'}
        </button>
      </form>

      <BoutonGoogle onJeton={google} />

      {mode === 'connexion' && (
        <p className="petit centre">
          Mot de passe oublié ?{' '}
          <a href={lienWhatsApp("Bonjour Koloun Luxure 👋 J'ai oublié le mot de passe de mon compte sur l'application.")} target="_blank" rel="noreferrer">Écrivez à la boutique sur WhatsApp</a>
        </p>
      )}
    </div>
  );
}

const STATUTS_RESA = {
  a_confirmer: 'En attente de confirmation',
  en_attente: 'Confirmée · mise de côté',
  en_livraison: 'En cours de livraison',
  retiree: 'Retirée',
  annulee: 'Annulée',
};

const ONGLETS = [
  ['attente', 'En attente'],
  ['reservations', 'Réservations'],
  ['expediees', 'Expédiées'],
  ['livrees', 'Livrées'],
  ['annulees', 'Annulées'],
];

function MonCompte() {
  const { compte, setCompte } = useBoutique();
  const [params, setParams] = useSearchParams();
  const onglet = ONGLETS.some(([k]) => k === params.get('onglet')) ? params.get('onglet') : 'attente';
  const nouvelle = params.get('nouvelle');
  const reservee = params.get('reservee');
  const res = useCharger(() => api.monCompte(), [compte?.token]);
  const [edition, setEdition] = useState(false);
  const [champs, setChamps] = useState({ nom: '', telephone: '', ancien: '', nouveau: '' });
  const [msg, setMsg] = useState(null);
  const c = res.donnees?.compte || compte.compte;

  useEffect(() => {
    if (res.donnees?.compte) setCompte({ ...compte, compte: res.donnees.compte });
  }, [res.donnees]); // eslint-disable-line react-hooks/exhaustive-deps

  const ouvrirEdition = () => { setChamps({ nom: c.nom, telephone: c.telephone ? telephoneLisible(c.telephone) : '', ancien: '', nouveau: '' }); setMsg(null); setEdition(true); };

  const enregistrer = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      const corps = { nom: champs.nom, telephone: champs.telephone };
      if (champs.nouveau) { corps.ancien = champs.ancien; corps.nouveau = champs.nouveau; }
      const r = await api.modifierCompte(corps);
      setCompte({ ...compte, compte: r.compte });
      setEdition(false);
      setMsg({ ok: true, texte: 'Vos informations sont enregistrées.' });
      res.recharger();
    } catch (err) { setMsg({ ok: false, texte: err.message }); }
  };

  const commandes = res.donnees?.commandes || [];
  const parOnglet = (k) => commandes.filter((x) => (STATUTS[x.statut] || STATUTS.nouvelle).onglet === k);
  const choisirOnglet = (k) => { const p = new URLSearchParams(params); p.set('onglet', k); p.delete('nouvelle'); p.delete('reservee'); setParams(p, { replace: true }); };
  const reservations = res.donnees?.reservations || [];
  const alertes = res.donnees?.alertes || [];
  const retirerAlerte = async (id) => { try { await api.supprimerAlerte(id); oublierAlertes(); res.recharger(); } catch (err) { setMsg({ ok: false, texte: err.message }); } };
  const resasActives = reservations.filter((x) => ['a_confirmer', 'en_attente'].includes(x.statut));
  const visibles = onglet === 'reservations' ? [] : parOnglet(onglet);
  const annulerResa = async (numero) => {
    if (!window.confirm(`Annuler la réservation ${numero} ?`)) return;
    try { await api.annulerReservation(numero); res.recharger(); } catch (err) { setMsg({ ok: false, texte: err.message }); }
  };

  return (
    <div className="page page-compte">
      <div className="tete-compte">
        <span className="avatar">{c.photo ? <img src={c.photo} alt="" referrerPolicy="no-referrer" /> : c.nom.slice(0, 1).toUpperCase()}</span>
        <div>
          <h1 className="titre-page">Bonjour {c.nom.split(' ')[0]}</h1>
          <p className="petit">{[c.telephone && telephoneLisible(c.telephone), c.email].filter(Boolean).join(' · ')}</p>
        </div>
      </div>

      {msg && <p className={msg.ok ? 'succes' : 'erreur'} role="status">{msg.texte}</p>}

      {edition ? (
        <form className="formulaire carte-form" onSubmit={enregistrer}>
          <h2>Mes informations</h2>
          <label><span>Nom complet</span><input value={champs.nom} onChange={(e) => setChamps({ ...champs, nom: e.target.value })} /></label>
          <label><span>Téléphone (pour la boutique)</span><input type="tel" value={champs.telephone} onChange={(e) => setChamps({ ...champs, telephone: e.target.value })} placeholder="620 00 00 00" /></label>
          {!c.google && <label><span>Mot de passe actuel (seulement pour le changer)</span><input type="password" value={champs.ancien} onChange={(e) => setChamps({ ...champs, ancien: e.target.value })} autoComplete="current-password" /></label>}
          <label><span>Nouveau mot de passe (facultatif)</span><input type="password" value={champs.nouveau} onChange={(e) => setChamps({ ...champs, nouveau: e.target.value })} autoComplete="new-password" /></label>
          <div className="deux">
            <button type="button" className="btn btn-contour" onClick={() => setEdition(false)}>Annuler</button>
            <button type="submit" className="btn btn-sombre">Enregistrer</button>
          </div>
        </form>
      ) : (
        <div className="actions-compte">
          <button type="button" className="btn btn-contour" onClick={ouvrirEdition}>Modifier mes informations</button>
          <button type="button" className="btn btn-contour" onClick={() => setCompte(null)}>Se déconnecter</button>
        </div>
      )}

      <ReglageArrivages />

      {alertes.length > 0 && (
        <section aria-labelledby="titre-alertes">
          <div className="titre-section"><h2 id="titre-alertes">Tailles attendues</h2></div>
          <ul className="alertes-compte">
            {alertes.map((a) => (
              <li key={a.produit_taille_id}>
                <Img src={a.image} alt="" />
                <Link to={`/article/${a.produit_id}`}>
                  <strong>{a.nom}</strong>
                  <small className="petit"> · Taille {a.taille}</small>
                  <br />
                  {a.disponible ? <span className="de-retour">De retour : réservez-la !</span> : <small className="petit">En attente · on vous prévient</small>}
                </Link>
                <button type="button" className="lien-annuler" onClick={() => retirerAlerte(a.produit_taille_id)} aria-label={`Ne plus attendre ${a.nom} taille ${a.taille}`}>Retirer</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="titre-mes-commandes">
        <div className="titre-section"><h2 id="titre-mes-commandes">Mes commandes</h2></div>
        {reservee && (
          <div className="bandeau-ok" role="status">
            <p><strong>Réservation {reservee} envoyée.</strong> La boutique va la confirmer et mettre vos articles de côté. Vous payez au retrait à Lambanyi.</p>
          </div>
        )}
        {nouvelle && (
          <div className="bandeau-ok" role="status">
            <p><strong>Commande {nouvelle} envoyée.</strong> La boutique va la confirmer : elle passera dans « Expédiées ».</p>
          </div>
        )}
        <div className="onglets-commandes" role="tablist" aria-label="Mes commandes">
          {ONGLETS.map(([k, l]) => {
            const n = k === 'reservations' ? resasActives.length : parOnglet(k).length;
            return (
              <button key={k} type="button" role="tab" aria-selected={onglet === k} className={onglet === k ? 'actif' : ''} onClick={() => choisirOnglet(k)}>
                {l}{n > 0 && <span className="compteur-onglet">{n}</span>}
              </button>
            );
          })}
        </div>
        {onglet === 'reservations' ? (
          reservations.length ? (
            <ul className="liste-commandes liste-resas">
              {reservations.map((x) => (
                <li key={x.numero}>
                  <div className="resa-client">
                    <Img src={x.image} alt="" />
                    <span>
                      <strong>{x.numero}</strong>
                      <small>{new Date(x.date).toLocaleDateString('fr-FR')} · {x.nb} article{x.nb > 1 ? 's' : ''}{x.date_retrait_prevue ? ` · passage le ${new Date(x.date_retrait_prevue).toLocaleDateString('fr-FR')}` : ''}</small>
                      <small>{x.articles.map((a) => `${a.nom}${a.taille ? ` T.${a.taille}` : ''} ×${a.quantite}`).join(', ')}</small>
                      {x.statut === 'en_attente' && x.date_expiration && <small className="resa-delai">À venir chercher avant le {new Date(x.date_expiration).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</small>}
                      <span className={`statut statut-resa-${x.statut}`}>{STATUTS_RESA[x.statut] || x.statut}</span>
                      {x.statut === 'annulee' && x.motif && <small className="motif">{x.motif}</small>}
                      {x.statut === 'a_confirmer' && <button type="button" className="lien-annuler" onClick={() => annulerResa(x.numero)}>Annuler</button>}
                    </span>
                    <span className="montant">{gnf(x.total)}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="vide-compte">
              <p>Aucune réservation. Dans votre panier, touchez « Réserver » : la boutique met les articles de côté pour vous.</p>
              <Link to="/catalogue" className="btn btn-sombre">Voir le catalogue</Link>
            </div>
          )
        ) : res.chargement && !res.donnees ? <p className="ligne-attente" /> : visibles.length ? (
          <ul className="liste-commandes">
            {visibles.map((x) => (
              <li key={x.code}>
                <Link to={`/c/${x.code}`}>
                  <Img src={x.image} alt="" />
                  <span>
                    <strong>{x.reference}</strong>
                    <small>{new Date(x.date).toLocaleDateString('fr-FR')} · {x.nb} article{x.nb > 1 ? 's' : ''} · {x.mode_livraison === 'retrait' ? 'Retrait' : 'Livraison'}</small>
                    <span className={`statut statut-${x.statut}`}>{libelleStatut(x.statut, x.mode_livraison)}</span>
                    {x.statut === 'annulee' && x.motif && <small className="motif">{x.motif}</small>}
                  </span>
                  <span className="montant">{gnf(x.total + (x.frais_livraison || 0))}{x.total < x.total_initial && <s>{gnf(x.total_initial)}</s>}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="vide-compte">
            <p>{{ attente: 'Aucune commande en attente.', expediees: 'Aucune commande expédiée pour le moment.', livrees: 'Aucune commande livrée pour le moment.', annulees: 'Aucune commande annulée.' }[onglet]}</p>
            {onglet === 'attente' && !commandes.length && <Link to="/catalogue" className="btn btn-sombre">Voir le catalogue</Link>}
          </div>
        )}
      </section>
    </div>
  );
}

// /compte : connexion + inscription, ou « Mon compte » ; un compte Koloun Gestion va vers l'espace vendeur
export default function Compte() {
  const { compte, vendeur } = useBoutique();
  if (vendeur) return <Navigate to="/vendeur" replace />;
  return compte ? <MonCompte /> : <Authentification />;
}
