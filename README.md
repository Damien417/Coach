# Coach

Web app iPhone (PWA) de suivi diète + coaching tennis, course et musculation, reliée à l'Apple Watch
par des Raccourcis iOS. 100 % gratuite, sans serveur : les données restent sur le téléphone.

- **Aujourd'hui** : budget calories qui s'ajuste aux séances, macros, conseils du coach.
- **Manger** : favoris, « comme hier », recherche et scan de codes-barres (Open Food Facts), aliments perso.
- **Séance** : programme full body A/B guidé, chrono de repos, progression automatique des charges.
- **Plan** : semaine organisée selon les priorités (tennis › course › muscu), qui s'adapte aux imprévus.
- **Bilan** : bilan hebdo du coach, poids, charge d'entraînement.

Installation sur iPhone : ouvrir l'adresse GitHub Pages dans Safari → Partager → **Sur l'écran d'accueil**.
Relier la Watch : voir [docs/raccourci.md](docs/raccourci.md).

Développement : `npm test` (Node 22, aucune dépendance). Le lecteur de codes-barres
`js/vendor/zxing-browser.min.js` vient de [@zxing/browser](https://github.com/zxing-js/browser) 0.1.5 (MIT).
