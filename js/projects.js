/*
  PROJETS — c'est ici que tu ajoutes chaque nouveau projet.
  Copie un bloc { ... }, colle-le en haut de la liste et change les textes.
  - image : chemin vers une image dans assets/img/ (laisse "" si tu n'en as pas encore)
  - lien  : lien vers la vidéo (YouTube, Vimeo…) ou "" si rien
  - youtube / debut (facultatif) : identifiant YouTube + seconde de départ,
    la vidéo s'ouvre alors directement dans le site
  - video (facultatif) : chemin vers un fichier .mp4 dans assets/video/,
    il s'ouvre dans le lecteur du site
*/
window.PROJECTS = [
  {
    titre: "Court métrage de fiction",
    type: "Option cinéma",
    annee: "2025 – 2026",
    role: "Montage, prise de son, prise de vue",
    image: "assets/video/court-metrage-fiction.jpg",
    lien: "",
    video: "assets/video/court-metrage-fiction.mp4",
    vedette: true, // affiché en grand en haut des projets, pas dans la liste
    videoComplete: "https://lnkd.in/p/e2DTKV4Z" // lien LinkedIn vers la vidéo entière
  },
  {
    titre: "Film expérimental",
    type: "Option cinéma",
    annee: "2025 – 2026",
    role: "Montage, prise de son, prise de vue",
    image: "",
    lien: ""
  },
  {
    titre: "Le jeu vidéo à l'écran",
    type: "Option cinéma",
    annee: "2024 – 2025",
    role: "Montage, prise de son, prise de vue",
    image: "",
    lien: ""
  },
  {
    titre: "Série de fiction",
    type: "Option cinéma",
    annee: "2024 – 2025",
    role: "Montage, prise de son, prise de vue",
    image: "",
    lien: ""
  },
  {
    titre: "Projection publique en salle",
    type: "Salle Concorde, La Roche-sur-Yon",
    annee: "Mars 2026",
    role: "Communication, choix des films, animation du débat",
    image: "",
    lien: ""
  },
  {
    titre: "Ma première vidéo",
    type: "YouTube, une prise de son faite maison",
    annee: "Chaîne YouTube",
    role: "Tournage, prise de son, montage",
    image: "",
    lien: "https://www.youtube.com/watch?v=m2iqmgDBlBU",
    youtube: "m2iqmgDBlBU", // identifiant de la vidéo : la miniature et le lecteur se font tout seuls
    debut: 3                // seconde à laquelle la vidéo démarre
  }
];

/*
  ÉTALONNAGE — tes vidéos étalonnées (rangée du haut), sans le son.
  « affiche » = l'image montrée avant que la vidéo démarre.
  « auteur » = qui a filmé ou photographié : s'affiche « Pris par … » en haut à gauche.
*/
window.GRADE_VIDEOS = [
  { video: "assets/video/grade-temple.mp4", affiche: "assets/img/grade-temple-poster.webp", legende: "Temple antique, du contre-jour au plein soleil", auteur: "Nodez" },
  { video: "assets/video/grade-metro.mp4", affiche: "assets/img/grade-metro-poster.webp", legende: "Métro, heure de pointe", auteur: "Nodez" }
];

/*
  ÉTALONNAGE — tes photos étalonnées (rangée du bas, galerie séparée du comparateur log / étalonné).
*/
window.GRADES = [
  { image: "assets/img/grade-concert.webp", legende: "Concert, lumières de scène", auteur: "Naïl Bekdas" },
  { image: "assets/img/grade-marseille.webp", legende: "Marseille depuis les collines", auteur: "Naïl Bekdas" },
  { image: "assets/img/grade-calanque.webp", legende: "Calanque, fin de journée", auteur: "Naïl Bekdas" }
];
