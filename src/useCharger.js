import { useCallback, useEffect, useState } from 'react';

// Données déjà chargées pendant la visite : au retour sur une page, on les affiche tout de suite
// (puis on les rafraîchit en silence). C'est ce qui permet de revenir exactement où l'on était.
const cache = new Map();

// Charge des données et expose { donnees, chargement, erreur, recharger }
export default function useCharger(fn, deps = []) {
  const cle = `${fn.toString()}|${JSON.stringify(deps)}`;
  const [etat, setEtat] = useState(() => (cache.has(cle)
    ? { donnees: cache.get(cle), chargement: false, erreur: '' }
    : { donnees: null, chargement: true, erreur: '' }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const charger = useCallback(fn, deps);

  const recharger = useCallback(() => {
    let actif = true;
    const enCache = cache.has(cle);
    if (!enCache) setEtat((e) => ({ ...e, chargement: true, erreur: '' }));
    charger()
      .then((donnees) => { cache.set(cle, donnees); if (actif) setEtat({ donnees, chargement: false, erreur: '' }); })
      .catch((e) => { if (actif && !enCache) setEtat({ donnees: null, chargement: false, erreur: e.message }); });
    return () => { actif = false; };
  }, [charger, cle]);

  useEffect(() => recharger(), [recharger]);
  return { ...etat, recharger };
}
