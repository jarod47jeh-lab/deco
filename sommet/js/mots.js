// Banque de mots. Niveau 1 : enfant, 2 : normal, 3 : expert.

export const THEMES = [
  {
    id: 'animaux', nom: 'Animaux',
    mots: {
      1: ['chat', 'chien', 'lapin', 'vache', 'cochon', 'poule', 'canard', 'cheval', 'lion', 'éléphant', 'girafe', 'poisson'],
      2: ['hérisson', 'perroquet', 'kangourou', 'dauphin', 'écureuil', 'crocodile', 'chameau', 'hibou', 'abeille', 'tortue', 'requin', 'pingouin'],
      3: ['ornithorynque', 'caméléon', 'salamandre', 'cachalot', 'mante religieuse', 'suricate', 'paresseux', 'hippocampe', 'tatou', 'lynx'],
    },
  },
  {
    id: 'cuisine', nom: 'Cuisine',
    mots: {
      1: ['pomme', 'pain', 'gâteau', 'pizza', 'banane', 'fromage', 'glace', 'lait', 'carotte', 'chocolat', 'œuf', 'frites'],
      2: ['casserole', 'fourchette', 'omelette', 'crêpe', 'couscous', 'tajine', 'salade', 'soupe', 'poivre', 'four', 'recette', 'croissant'],
      3: ['spatule', 'cocotte-minute', 'vinaigrette', 'ratatouille', 'blanquette', 'mandoline', 'béchamel', 'flambé', 'julienne', 'marinade'],
    },
  },
  {
    id: 'maison', nom: 'Maison',
    mots: {
      1: ['lit', 'porte', 'fenêtre', 'table', 'chaise', 'télé', 'lampe', 'douche', 'toit', 'clé', 'canapé', 'jardin'],
      2: ['escalier', 'cheminée', 'grenier', 'placard', 'oreiller', 'rideau', 'aspirateur', 'baignoire', 'balcon', 'garage', 'couette', 'tapis'],
      3: ['véranda', 'interphone', 'plinthe', 'buanderie', 'lucarne', 'serrure', 'volet', 'cellier', 'parquet', 'radiateur'],
    },
  },
  {
    id: 'metiers', nom: 'Métiers',
    mots: {
      1: ['docteur', 'pompier', 'policier', 'boulanger', 'maîtresse', 'facteur', 'cuisinier', 'pilote', 'chanteur', 'fermier'],
      2: ['dentiste', 'plombier', 'coiffeur', 'journaliste', 'architecte', 'vétérinaire', 'mécanicien', 'avocat', 'infirmier', 'caissier', 'électricien', 'livreur'],
      3: ['notaire', 'ébéniste', 'anesthésiste', 'cartographe', 'orthophoniste', 'huissier', 'apiculteur', 'chorégraphe', 'luthier', 'sommelier'],
    },
  },
  {
    id: 'sports', nom: 'Sports',
    mots: {
      1: ['football', 'vélo', 'piscine', 'ballon', 'course', 'tennis', 'danse', 'ski', 'judo', 'basket', 'but', 'médaille'],
      2: ['arbitre', 'rugby', 'handball', 'gymnastique', 'marathon', 'karaté', 'surf', 'escalade', 'équitation', 'boxe', 'pétanque', 'trampoline'],
      3: ['biathlon', 'escrime', 'aviron', 'décathlon', 'curling', 'haltérophilie', 'parapente', 'water-polo', 'triathlon', 'plongeon'],
    },
  },
  {
    id: 'nature', nom: 'Nature',
    mots: {
      1: ['soleil', 'lune', 'arbre', 'fleur', 'mer', 'montagne', 'pluie', 'neige', 'étoile', 'nuage', 'rivière', 'herbe'],
      2: ['volcan', 'forêt', 'désert', 'arc-en-ciel', 'cascade', 'orage', 'plage', 'champignon', 'rocher', 'tempête', 'île', 'grotte'],
      3: ['glacier', 'marécage', 'stalactite', 'aurore boréale', 'falaise', 'geyser', 'mousson', 'delta', 'tornade', 'savane'],
    },
  },
  {
    id: 'transports', nom: 'Transports',
    mots: {
      1: ['voiture', 'bus', 'train', 'avion', 'bateau', 'moto', 'camion', 'fusée', 'taxi', 'métro', 'hélicoptère', 'tracteur'],
      2: ['ambulance', 'péage', 'autoroute', 'sous-marin', 'tramway', 'montgolfière', 'paquebot', 'trottinette', 'gare', 'aéroport', 'caravane', 'téléphérique'],
      3: ['aiguillage', 'catamaran', 'dirigeable', 'locomotive', 'embouteillage', 'rond-point', 'pédalo', 'draisienne', 'passerelle', 'péniche'],
    },
  },
  {
    id: 'corps', nom: 'Corps humain',
    mots: {
      1: ['main', 'pied', 'nez', 'bouche', 'œil', 'oreille', 'dent', 'cheveux', 'ventre', 'genou', 'bras', 'doigt'],
      2: ['coude', 'épaule', 'cheville', 'sourcil', 'poumon', 'cœur', 'cerveau', 'squelette', 'nombril', 'langue', 'menton', 'poignet'],
      3: ['rotule', 'omoplate', 'clavicule', 'tympan', 'pupille', 'diaphragme', 'tendon', 'vertèbre', 'œsophage', 'rein'],
    },
  },
  {
    id: 'fete', nom: 'Fête et loisirs',
    mots: {
      1: ['anniversaire', 'cadeau', 'bougie', 'guirlande', 'musique', 'clown', 'déguisement', 'jouet', 'dessin', 'cinéma', 'manège', 'bonbon'],
      2: ['karaoké', 'piñata', "feu d'artifice", 'mariage', 'carnaval', 'magicien', 'bowling', 'pique-nique', 'puzzle', 'confettis', 'cirque', 'barbecue'],
      3: ['mascarade', 'kermesse', 'ventriloque', 'origami', 'jongleur', 'fanfare', 'accordéon', 'réveillon', 'tombola', 'karting'],
    },
  },
  {
    id: 'ecole', nom: 'École',
    mots: {
      1: ['crayon', 'cahier', 'cartable', 'livre', 'récréation', 'tableau', 'gomme', 'règle', 'ciseaux', 'colle', 'cantine', 'classe'],
      2: ['dictée', 'calculatrice', 'bibliothèque', 'compas', 'devoirs', 'bulletin', 'trousse', 'vacances', 'diplôme', 'alphabet', 'géographie', 'uniforme'],
      3: ['rapporteur', 'conjugaison', 'proviseur', 'internat', 'baccalauréat', 'équerre', 'surligneur', 'photocopie', 'encyclopédie', 'orthographe'],
    },
  },
  {
    id: 'vetements', nom: 'Vêtements',
    mots: {
      1: ['chapeau', 'chaussure', 'pantalon', 'robe', 'pull', 'chaussette', 'manteau', 'pyjama', 'bonnet', 'écharpe', 'gants', 'maillot'],
      2: ['cravate', 'ceinture', 'lunettes', 'jupe', 'sandale', 'casquette', 'imperméable', 'bottes', 'tablier', 'short', 'gilet', 'collant'],
      3: ['bretelles', 'nœud papillon', 'espadrille', 'smoking', 'kimono', 'poncho', 'mocassin', 'salopette', 'béret', 'djellaba'],
    },
  },
  {
    id: 'ville', nom: 'En ville',
    mots: {
      1: ['rue', 'école', 'magasin', 'parc', 'boulangerie', 'hôpital', 'feu rouge', 'pont', 'église', 'mairie', 'pharmacie', 'voisin'],
      2: ['trottoir', 'supermarché', 'musée', 'stade', 'gratte-ciel', 'fontaine', 'marché', 'banque', 'commissariat', 'parking', 'statue', 'poubelle'],
      3: ['lampadaire', 'égout', 'préfecture', 'boulevard', 'quartier', 'passage piéton', 'mosquée', 'cathédrale', 'panneau', 'banlieue'],
    },
  },
];

// Catégories de la finale : celui qui fait deviner donne des exemples,
// son partenaire doit trouver la catégorie.
export const CATEGORIES = {
  1: [
    'Des animaux de la ferme', 'Des fruits', 'Des couleurs', 'Des choses froides',
    'Des choses qui volent', 'Des jouets', 'Des choses rondes', 'Des légumes',
    'Des animaux qui nagent', 'Des choses dans un cartable', 'Des choses qui piquent',
    'Des choses sucrées', "Des vêtements d'hiver", 'Des choses dans la salle de bain',
    'Des moyens de transport',
  ],
  2: [
    'Des choses qui font du bruit', "Des choses qu'on emporte à la plage",
    'Des choses qui ont des roues', 'Des choses qui collent', 'Des métiers en uniforme',
    "Des choses qu'on ouvre", 'Des choses qui brillent', 'Des choses dans un sac à main',
    "Des choses qu'on fait le matin", "Des pays d'Europe", 'Des choses qui ont des boutons',
    'Des instruments de musique', 'Des choses qui fondent', 'Des sports avec un ballon',
    "Des choses qu'on plie",
  ],
  3: [
    'Des choses qui se mesurent', 'Des excuses pour être en retard',
    "Des choses qu'on dit au téléphone", "Des choses qu'on fait en cachette",
    'Des choses qui ont une date limite', 'Des raisons de se lever tôt',
    'Des choses qui demandent de la patience', "Des choses qu'on collectionne",
    "Des choses qu'on dit à un bébé", 'Des choses qui se cassent facilement',
    "Des choses qu'on fait en vacances", 'Des choses qui ont des pages',
    'Des capitales du monde', 'Des choses qui sentent bon', "Des choses qu'on range au grenier",
  ],
};

export const DIFFICULTES = {
  enfant: { nom: 'Enfant', niveaux: [1] },
  normal: { nom: 'Normal', niveaux: [1, 2] },
  expert: { nom: 'Expert', niveaux: [2, 3] },
  melange: { nom: 'Mélange', niveaux: [1, 2, 3] },
};
