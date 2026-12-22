# Akwaba Quiz

Le quiz 100 % culture ivoirienne. Petite PWA en HTML, CSS et JavaScript, sans framework ni étape de build, qui fonctionne hors ligne une fois chargée.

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

- 300 questions sur la Côte d'Ivoire, en 15 thèmes de 20 : rap & urbain, nouchi, Babi, histoire, géographie,
  musique, cuisine, sport, traditions, vivre à Babi, peuples & langues, nature, économie, écrans & humour,
  arts & lettres. Une partie en tire 10, donc on ne refait jamais deux fois la même.
  Le thème « Vivre à Babi » est pensé pour quelqu'un qui débarque dans le pays.
- 3 vies, XP, série, niveaux, record local, étoiles par thème (1 à 3 selon le score).
- La flamme de série évolue par paliers : éteinte en dessous de 3 bonnes réponses d'affilée, puis
  Braise (orange) à 3, Brasier (rose) à 5, Fournaise (violet) à 7 et Plasma (bleu) à 10. Chaque palier
  déclenche une onde de choc et un changement de couleur, et le compteur à côté suit la même couleur.
  Les paliers se règlent dans `TIERS`, en haut de `js/flame.js`.
- Thème clair ou sombre : suit le système par défaut, bouton soleil/lune sur l'accueil.
- Combos : ×3 Super Combo, ×5 Power Mode (éclair, flash, XP doublé), ×10 Perfect Run.
- Un coffre à la fin de chaque partie. Sa rareté dépend du score, et il contient un badge à collectionner (15 badges).
- Labo secret : taper 5 fois sur le logo de l'accueil. On peut y changer l'XP et les vies, tester les cœurs, les combos, les effets et les coffres, ou tout effacer.
- Clavier : 1 à 4 ou A à D pour répondre, Entrée pour continuer, Échap pour fermer une fenêtre.

Les questions sont dans `js/data.js`. Dans chaque question, `correct` est l'index de la bonne réponse : les réponses sont mélangées à chaque partie.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html`, `manifest.webmanifest`, `sw.js` | Page, manifeste PWA, cache hors ligne (généré) |
| `css/style.css` | Thèmes clair et sombre, boutons en relief, animations |
| `js/data.js` | Questions, thèmes, badges, combos |
| `js/art.js` | Drapeau animé, dessins SVG, icônes, émojis animés |
| `js/flame.js` | Flamme de série animée (se rallume, grandit, s'éteint) |
| `js/feedback.js` | Panneau Correct / Raté et annonces (combo, Power mode, niveau) |
| `js/audio.js` | Sons (Web Audio) |
| `js/fx.js` | Confettis, éclair, flash, XP volant, bandeaux, compteurs |
| `js/app.js` | Écrans, règles du jeu, sauvegarde, labo |

## Crédits

- Émojis animés : [Noto Emoji Animation](https://googlefonts.github.io/noto-emoji-animation/) de Google, licence CC BY 4.0.
- Éléphant du badge légendaire : dessin Noto Emoji de Google. L'éléphant n'existe pas dans le jeu animé,
  c'est donc la version fixe, à laquelle le CSS ajoute une respiration (`.svg-art.elephant`).
- Lecteur d'animations : [lottie-web](https://github.com/airbnb/lottie-web), licence MIT (`js/vendor/LICENSE-lottie-web.md`).
- Sons : [Kenney](https://kenney.nl), licence CC0.
- Polices : Nunito et Lilita One, licence SIL Open Font License (`fonts/OFL.txt`).
- Moteur sonore adapté du projet HOMIES ; thème sombre et effets repris du kit d'interface.
