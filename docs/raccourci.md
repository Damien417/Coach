# Relier l'Apple Watch à Coach (10 minutes, une seule fois)

Apple ne laisse pas une web app lire Santé. On passe donc par l'app **Raccourcis** de l'iPhone :
à la fin de chaque séance Watch, une automatisation lit la séance dans Santé et la dépose
dans un **Gist GitHub secret** (un petit fichier en ligne, gratuit). Coach le lit à chaque ouverture.

> Les noms des actions peuvent varier légèrement selon la version d'iOS. En cas de doute,
> tape le début du nom dans la recherche d'actions de Raccourcis.

---

## 1. Créer le Gist (2 min)

1. Dans Safari, va sur **gist.github.com** (connecté avec ton compte GitHub).
2. Nom du fichier : `LISEZMOI.md`. Contenu : `Coach`.
3. Touche **Create secret gist**.
4. Dans l'adresse de la page, copie la fin : c'est l'**identifiant du Gist**
   (exemple : `gist.github.com/Damien417/`**`3f2a9c1e5b7d4e8a9c21`**).

## 2. Créer un jeton GitHub (2 min)

1. Va sur **github.com/settings/tokens** → **Generate new token** → **Generate new token (classic)**.
2. Note : `Coach`. Expiration : **No expiration**.
3. Coche **uniquement** la case `gist`.
4. **Generate token**, puis copie le jeton (`ghp_…`). Il ne s'affiche qu'une fois.

## 3. Le coller dans Coach

Coach → **Réglages** → *Identifiant du Gist* + *Jeton GitHub* → **Enregistrer et tester**.
Le message « À jour : rien de nouveau » veut dire que tout est bien relié.

---

## 4. Raccourci « Coach début »

Il note l'heure de début de la séance dans le Gist (un fichier `debut`).

Raccourcis → **+** (nouveau raccourci), nomme-le `Coach début`, puis ajoute :

1. **Date actuelle**
2. **Formater la date** → Format : **ISO 8601**, *Inclure l'heure* activé
3. **Obtenir le contenu de l'URL** :
   - URL : `https://api.github.com/gists/` + ton identifiant de Gist
   - Méthode : **PATCH**
   - En-têtes : `Authorization` = `Bearer ghp_…` (ton jeton) et `Accept` = `application/vnd.github+json`
   - Corps de la requête : **JSON**, une clé `files` de type **Dictionnaire**, qui contient une clé `debut`
     de type **Dictionnaire**, qui contient une clé `content` de type **Texte** = *Date formatée*.

## 5. Raccourci « Coach séance »

Il lit la séance dans Santé et l'envoie au Gist. Nouveau raccourci `Coach séance` :

1. **Faire accepter un texte au raccourci** : touche **ⓘ** (en bas de l'éditeur) → active
   **Afficher dans la feuille de partage**. Un bloc *Recevoir … de Feuille de partage* apparaît en haut :
   touche le premier mot bleu et ne garde que **Texte**. Ce texte sera le sport (`tennis`, `course` ou `muscu`).
2. **Attendre** `60` secondes (le temps que la Watch transfère la séance à l'iPhone).
3. **Obtenir le contenu de l'URL** : `https://api.github.com/gists/` + ton identifiant (méthode **GET**,
   mêmes deux en-têtes qu'à l'étape 4).
4. **Obtenir la valeur du dictionnaire** → *Valeur* pour la clé `files.debut.content` dans *Contenu de l'URL*.
5. **Obtenir les dates de** *Valeur du dictionnaire* → renomme la variable `Début`
   (touche le résultat → *Renommer*).
6. **Rechercher des échantillons de santé** où **Type** est *Énergie active*
   et **Date de début** est *après* `Début`.
7. **Calculer les statistiques** → **Somme** de *Échantillons de santé* → renomme `Kcal`.
8. **Rechercher des échantillons de santé** où **Type** est *Fréquence cardiaque*
   et **Date de début** est *après* `Début`.
9. **Calculer les statistiques** → **Moyenne** → renomme `FC`.
10. **Rechercher des échantillons de santé** où **Type** est *Distance de marche et de course*,
    **Date de début** *après* `Début` et **Source** est *ta Watch* (évite de compter deux fois avec l'iPhone).
11. **Calculer les statistiques** → **Somme** → renomme `Distance`.
12. **Dictionnaire** avec ces clés (toutes en *Texte*) :

    | Clé | Valeur |
    | --- | --- |
    | `type` | Entrée du raccourci |
    | `debut` | `Début` (format ISO 8601) |
    | `fin` | Date actuelle (format ISO 8601) |
    | `kcal` | `Kcal` |
    | `fcMoy` | `FC` |
    | `distanceKm` | `Distance` |

13. **Formater la date** → Date actuelle, format personnalisé `yyyyMMdd-HHmmss` → renomme `Horodatage`.
14. **Obtenir le contenu de l'URL** :
    - URL : `https://api.github.com/gists/` + ton identifiant de Gist
    - Méthode : **PATCH**
    - En-têtes : `Authorization` = `Bearer ghp_…` (ton jeton) et `Accept` = `application/vnd.github+json`
    - Corps de la requête : **JSON**, une clé `files` de type **Dictionnaire**, qui contient
      une clé `seance-Horodatage.json` (le mot *seance-*, la variable `Horodatage`, puis *.json*)
      de type **Dictionnaire**, qui contient une clé `content` de type **Texte** = le *Dictionnaire* de l'étape 12.

> **Jeton** : il apparaît à 3 endroits (Coach début étape 4, Coach séance étapes 3 **et** 14), plus Coach → Réglages.
> Si tu le régénères, remplace-le partout, sinon : « Bad credentials » ou « impossible d'analyser la réponse ».

**Test** : lance d'abord `Coach début` à la main, puis `Coach séance` (tape `tennis` quand il demande un texte). Dans Coach, touche **Synchroniser** :
une séance de tennis doit apparaître (avec peu de calories, c'est normal pour un test).
Supprime-la ensuite dans le Gist si besoin.

## 6. Les automatisations

Raccourcis → onglet **Automatisation** → **+** → **Entraînement Apple Watch** :

| Déclencheur | Types d'entraînement | Action |
| --- | --- | --- |
| **Commence** | tous | Exécuter `Coach début` |
| **Se termine** | Tennis | Exécuter `Coach séance` avec l'entrée `tennis` |
| **Se termine** | Course à pied (extérieur et intérieur) | Exécuter `Coach séance` avec l'entrée `course` |
| **Se termine** | Renforcement musculaire traditionnel et fonctionnel | Exécuter `Coach séance` avec l'entrée `muscu` |

Pour chacune, choisis **Exécuter immédiatement** et désactive *Me notifier lors de l'exécution*.

## 7. (Facultatif) Raccourci « Coach jour », chaque soir à 21 h

Envoie ta dernière pesée et ta fréquence cardiaque au repos.

1. **Rechercher des échantillons de santé** *Poids*, *Date de début* aujourd'hui, trier par date, limite 1.
2. **Rechercher des échantillons de santé** *Fréquence cardiaque au repos*, trier par date, limite 1.
3. **Formater la date** → Date actuelle, format `yyyy-MM-dd` → `Jour`.
4. **Dictionnaire** : `date` = `Jour`, `poids` = échantillon 1, `fcRepos` = échantillon 2.
5. **Obtenir le contenu de l'URL** comme à l'étape 14 du raccourci « Coach séance », avec le nom de fichier `jour-Jour.json`.

Automatisation : **Heure de la journée** → 21:00, tous les jours → `Coach jour`, Exécuter immédiatement.

---

### Et si une séance n'arrive pas ?

- L'automatisation « Entraînement Apple Watch » est parfois capricieuse. Dans Coach,
  **J'ai fait autre chose** permet de noter la séance à la main ; si la Watch l'envoie plus tard,
  elle remplace la saisie manuelle.
- Les séances faites avant d'avoir installé les automatisations ne sont pas importées
  (Raccourcis ne sait pas relire l'historique des entraînements de Santé).
