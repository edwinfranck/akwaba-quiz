/* AKWABA QUIZ : le journal des versions.
   Au premier lancement qui suit une mise à jour, l'entrée du haut devient une
   notification « Quoi de neuf » : plus personne n'a à deviner ce qui a changé,
   ni à se demander si l'application s'est bien mise à jour.

   Ajouter une version = ajouter une entrée EN HAUT de la liste.
   `v` est la clé de lecture : elle doit être unique et plus récente que la précédente. */
const NEWS = [
  {
    v: '2026.12.22-b',
    fr: {
      t: 'Réglages, flamme et notifications',
      l: [
        'Voici les notifications : à chaque mise à jour, tu sais ce qui a changé.',
        'La flamme de série change de couleur à 3, 5, 7 et 10 jours.',
        'Les barres de progression coulent comme un liquide.',
        'Les cartes Réglages et Mes données sont remises d’aplomb.',
        'Changer de langue ne recharge plus la page et ne te renvoie plus en haut.',
        'Plus de bandeau orange sous la barre de navigation.',
      ],
    },
    en: {
      t: 'Settings, flame and notifications',
      l: [
        'Notifications are here: every update now tells you what changed.',
        'The streak flame changes colour at 3, 5, 7 and 10 days.',
        'Progress bars flow like liquid.',
        'The Settings and My data cards are properly laid out again.',
        'Switching language no longer reloads the page or sends you back to the top.',
        'No more orange band under the navigation bar.',
      ],
    },
  },
  {
    v: '2026.12.22-a',
    fr: {
      t: 'En-têtes fixes et interface recollée',
      l: [
        'Les en-têtes restent en haut quand tu fais défiler.',
        'Le contenu se dissout dans un flou avant la barre du bas.',
        '20 thèmes, 1 364 questions, et le compte affiché sur chaque thème.',
        '36 badges répartis sur 6 paliers, de « de base » à « mythique ».',
        'Une version anglaise complète, questions comprises.',
      ],
    },
    en: {
      t: 'Fixed headers and a tidier interface',
      l: [
        'Headers stay put while you scroll.',
        'Content dissolves into a blur before the bottom bar.',
        '20 topics, 1,364 questions, and the count shown on every topic.',
        '36 badges across 6 tiers, from “basic” to “mythic”.',
        'A full English version, questions included.',
      ],
    },
  },
];
