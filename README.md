# Akwaba Quiz

Le quiz 100 % culture ivoirienne, en français et en anglais. Petite PWA en HTML, CSS et JavaScript, sans framework ni étape de build, qui fonctionne hors ligne une fois chargée.

**En ligne : https://akwaba-quiz.vercel.app**

L'ancienne adresse GitHub Pages redirige vers celle-ci et n'est plus mise à jour.

## Lancer

Il suffit de servir le dossier avec n'importe quel serveur statique, par exemple :

```
npx serve .
```

Ouvrir ensuite l'adresse affichée. Le service worker ne marche pas en `file://` : il faut un serveur (ou HTTPS en ligne).

## Mettre en ligne

Rien à faire : un `git push` sur `main` déploie en production. Le dépôt est relié
au projet Vercel, qui met l'adresse officielle à jour en une quinzaine de secondes.

Vercel lance `node tools/build-sw.mjs` à chaque déploiement : la liste du cache
hors ligne est donc toujours à jour, même si on a oublié de la régénérer en local.
`.vercelignore` écarte `maquette` et `.vscode`.

Pour pousser à la main sans passer par git :

```
vercel deploy --prod
```

En local, après avoir modifié un fichier, régénérer la liste du cache hors ligne
pour tester le mode hors connexion dans le bon état :

```
node tools/build-sw.mjs
```

Ce n'est pas nécessaire avant de déployer : Vercel le fait lui-même.

## Contenu

- **1 364 questions sur la Côte d'Ivoire, en 20 thèmes**, toutes en français et en anglais : rap & urbain,
  nouchi, Babi, histoire, géographie, musique, cuisine, sport, traditions, vivre à Babi, peuples & langues,
  nature, économie, écrans & humour, arts & lettres, fêtes & masques, mode & beauté, transports,
  marchés & argent, croyances. Chaque thème compte entre 55 et 80 questions, et l'écran des thèmes
  affiche le compte. Le thème « Vivre à Babi » est pensé pour quelqu'un qui débarque dans le pays.
- **Version française et version anglaise.** Il n'y a pas de fichier de clés de traduction : chaque texte
  d'interface porte ses deux versions à l'endroit où il sert, via l'aide `L(fr, en)` de `js/app.js`, et
  chaque donnée (question, thème, badge, rareté, combo) porte un objet `en: { … }` à côté de ses champs
  français. `prepare()` fusionne les deux une seule fois, au tirage de la question : le score, le journal
  et le récapitulatif ne voient ensuite qu'une question, dans la bonne langue. Le texte français reste
  gardé dans `q0`, pour que la mémoire des questions déjà vues survive à un changement de langue.
  La langue se choisit dans le profil ; par défaut elle suit celle du téléphone.
- **Huit types de question**, mélangés dans la même partie. Le type se déclare avec `mode` dans
  `js/data.js` ; sans `mode`, c'est un QCM.

  | `mode` | Ce que le joueur voit | Ce que la question porte |
  | --- | --- | --- |
  | *(absent)* ou `quiz` | QCM à 4 réponses | `answers` (4), `correct` |
  | `intrus` | QCM à 4 réponses, étiquette « Trouve l'intrus » | `answers` (4), `correct` = l'intrus |
  | `cloze` | Phrase à trou, 3 réponses | `q` contenant `___`, `answers` (3), `correct` |
  | `truefalse` | Deux tuiles Vrai / Faux | `correct` : 0 = vrai, 1 = faux. Pas d'`answers` |
  | `plusmoins` | Un repère chiffré, une cible cachée, deux tuiles Plus / Moins | `ref` et `target` (`art`, `label`, `value`), `correct` : 0 = plus, 1 = moins |
  | `emoji` | Une suite de dessins à décoder, 4 réponses | `suite` (2 à 4 `art`), `answers` (4), `correct` |
  | `anagramme` | Des lettres à remettre dans l'ordre | `mot` en majuscules, 4 à 10 lettres. Pas d'`answers` |
  | `estimation` | Un curseur entre deux bornes | `min`, `max`, `valeur`, `tol`, `pas`, `unite`. Pas d'`answers` |

  Les réponses de `quiz`, `intrus` et `cloze` sont mélangées à chaque partie ; celles de `truefalse`
  et `plusmoins` gardent leur ordre, qui fait partie de la question. Tout passe par `prepare()`
  dans `js/app.js` : le score, le journal et le récapitulatif ne connaissent qu'`answers` et `correct`,
  même quand le joueur a composé sa réponse lui-même.
- **Six formats de partie**, décrits dans la table `MODES` de `js/app.js`. Chacun change les vies,
  le temps, la jauge du bandeau et le record gardé ; les questions, elles, restent les mêmes.

  | Format | Règle | Jauge | Record |
  | --- | --- | --- | --- |
  | Classique | 10 questions, 3 vies | Cœurs | `bestScore` |
  | Défi du jour | Un thème imposé, XP ×2 la première fois | Cœurs | `bestScore` |
  | Le Délestage | 60 secondes en tout, puis le courant saute | Horloge | `bestChrono` |
  | Le Gbaka | Une seule erreur et tu descends, 10 s par question | Cœurs | `bestSurvie` |
  | Le Maquis | Sans fin, 20 s par question, on rentre quand on veut | Compteur | `bestMaquis` |
  | Le Farotage | 500 points en poche, on mise avant chaque question | Cagnotte | `bestFarot` |

  Au Farotage, on choisit un quart, la moitié ou tout : une bonne réponse ajoute la mise, une mauvaise
  l'emporte, et la partie s'arrête les poches vides. Au Maquis, la croix ne fait pas perdre la partie :
  elle la termine et compte les points.
- **On ne rejoue pas ce qu'on vient de voir.** Les questions déjà posées sont retenues dans
  `store.seen`, et un vivier n'est rouvert que lorsqu'il n'a plus de quoi remplir une partie
  entière. L'identifiant est calculé sur le texte de la question, pas sur sa position : on peut
  ajouter ou déplacer des questions dans `js/data.js` sans rien réinitialiser.
- **La série du jour**, sur l'accueil : elle compte les jours joués d'affilée, montre la semaine
  écoulée et prévient quand la série est en jeu. Elle réutilise la flamme à paliers, donc 3 jours
  l'allument, puis 5, 7 et 10 la font changer de couleur.
- 3 vies, XP, série, niveaux, un record par format, étoiles par thème (1 à 3 selon le score).
- La flamme de série évolue par paliers : éteinte en dessous de 3 bonnes réponses d'affilée, puis
  Braise (orange) à 3, Brasier (rose) à 5, Fournaise (violet) à 7 et Plasma (bleu) à 10. Chaque palier
  déclenche une onde de choc et un changement de couleur, et le compteur à côté suit la même couleur.
  Les paliers se règlent dans `TIERS`, en haut de `js/flame.js`.
- Thème clair ou sombre : suit le système par défaut, bouton soleil/lune sur l'accueil.
- **En-têtes collés et fondu du bas.** `#app` est le conteneur qui défile (`body` reste figé) ; les
  en-têtes d'écran sont en `position: sticky` et ne bougent plus. En bas, un voile fixe (`.scrim`)
  applique un `backdrop-filter` dégradé par `mask-image` : le contenu se dissout avant d'arriver sous
  la barre de navigation au lieu de passer derrière. Le dégradé reste opaque sous la barre, pour que
  rien ne se voie dans les gouttières de gauche et de droite.
- **Profil étoffé** : six tuiles de statistiques, les records format par format, trois barres
  d'avancement (thèmes vus, badges, questions rencontrées), les réglages (langue FR/EN, son, thème) et
  une carte « Mes données » pour tout effacer.
- Combos : ×3 Super Combo, ×5 Power Mode (éclair, flash, XP doublé), ×10 Perfect Run.
- Un coffre à la fin de chaque partie. Sa rareté dépend du score, et il contient un badge à collectionner.
- **36 badges sur six paliers** : de base, commun, rare, épique, légendaire et mythique, six badges par
  palier. Les paliers se règlent dans `RARITY`, les badges dans `BADGES` (`js/data.js`), et le tirage dans
  `rollRarity()` (`js/app.js`) : un sans-faute ouvre le mythique, une partie ratée s'arrête au de base.
- Labo secret : taper 5 fois sur le logo de l'accueil. On peut y changer l'XP et les vies, tester les cœurs, les combos, les effets et les coffres, ou tout effacer.
- Clavier : 1 à 4 ou A à D pour répondre, Entrée pour continuer, Échap pour fermer une fenêtre.

Les questions sont dans `js/data.js`. Dans chaque question, `correct` est l'index de la bonne réponse dans `answers`.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html`, `manifest.webmanifest`, `sw.js` | Page, manifeste PWA, cache hors ligne (généré) |
| `css/style.css` | Thèmes clair et sombre, boutons en relief, animations |
| `js/data.js` | Questions, thèmes, badges, combos — chaque entrée porte son `en: { … }` |
| `js/art.js` | Drapeau animé, dessins SVG, icônes, émojis animés |
| `js/flame.js` | Flamme de série animée (se rallume, grandit, s'éteint) |
| `js/feedback.js` | Panneau Correct / Raté et annonces (combo, Power mode, niveau) |
| `js/audio.js` | Sons (Web Audio) |
| `js/fx.js` | Confettis, éclair, flash, XP volant, bandeaux, compteurs |
| `js/app.js` | Écrans, formats de partie, règles du jeu, sauvegarde, labo |

## Crédits

- Émojis animés : [Noto Emoji Animation](https://googlefonts.github.io/noto-emoji-animation/) de Google, licence CC BY 4.0.
- Éléphant du badge légendaire : dessin Noto Emoji de Google. L'éléphant n'existe pas dans le jeu animé,
  c'est donc la version fixe, à laquelle le CSS ajoute une respiration (`.svg-art.elephant`).
- Lecteur d'animations : [lottie-web](https://github.com/airbnb/lottie-web), licence MIT (`js/vendor/LICENSE-lottie-web.md`).
- Sons : [Kenney](https://kenney.nl), licence CC0.
- Polices : Nunito et Lilita One, licence SIL Open Font License (`fonts/OFL.txt`).
- Moteur sonore adapté du projet HOMIES ; thème sombre et effets repris du kit d'interface.
