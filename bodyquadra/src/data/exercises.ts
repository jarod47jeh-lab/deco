// Catalogue d'exercices, séances et repères, repris de l'artefact "Maison 15"
// et enrichi (contraintes articulaires, équipement) pour la personnalisation.

export type Group = 'jambes' | 'pousser' | 'tirer' | 'bras' | 'gainage' | 'cardio'
export type Equip = 'Aucun' | 'Tapis' | 'Chaise' | 'Table' | 'Sac à dos' | 'TRX'
export type Limit = 'genoux' | 'dos' | 'epaules' | 'poignets'

export interface Exercise {
  n: string
  m: string[]
  g: Group
  e: Equip
  c: string[]
  up?: { n: string; c: string[] }
  stress?: Limit[]
}

export const EXERCISES: Record<string, Exercise> = {
  squat: { n: 'Squat', m: ['Cuisses', 'Fessiers'], g: 'jambes', e: 'Aucun', c: ["Pieds largeur d'épaules", "Descends comme pour t'asseoir, dos droit", 'Genoux dans l\'axe des pieds'], up: { n: 'Squat lent (3 s)', c: ['Descends en comptant 3 secondes', 'Marque une pause en bas', 'Remonte en poussant dans les talons'] } },
  squat_trx: { n: 'Squat assisté TRX', m: ['Cuisses', 'Fessiers'], g: 'jambes', e: 'TRX', c: ['Attrape les poignées, bras tendus devant toi', "Les bras aident juste à l'équilibre", 'Descends profond, buste droit'], up: { n: 'Squat une jambe assisté TRX', c: ['Une jambe tendue devant toi', "Descends en contrôle en t'aidant des sangles", 'Change de jambe à mi-temps'] } },
  fente: { n: 'Fente arrière alternée', m: ['Cuisses', 'Fessiers'], g: 'jambes', e: 'Aucun', stress: ['genoux'], c: ['Un grand pas en arrière', 'Le genou arrière frôle le sol', 'Buste droit, regard devant'], up: { n: 'Fente arrière lente (3 s)', c: ['Descends en comptant 3 secondes', 'Reste stable, ne penche pas le buste', 'Pousse dans le talon avant pour remonter'] } },
  pont: { n: 'Pont fessier', m: ['Fessiers', 'Ischios'], g: 'jambes', e: 'Tapis', c: ['Allongé, pieds près des fesses', 'Monte le bassin en serrant les fessiers', 'Reste 1 seconde en haut'], up: { n: 'Pont fessier une jambe', c: ["Une jambe tendue en l'air", 'Bassin bien aligné, sans tourner', 'Change de jambe à mi-temps'] } },
  patineur: { n: 'Patineur latéral', m: ['Jambes', 'Cardio'], g: 'cardio', e: 'Aucun', stress: ['genoux'], c: ["Saute d'un pied sur l'autre en latéral", 'Pose la jambe arrière derrière toi', 'Reste léger, genoux souples'] },
  pompes_genoux: { n: 'Pompe sur les genoux', m: ['Pectoraux', 'Triceps'], g: 'pousser', e: 'Tapis', stress: ['poignets'], c: ['Mains sous les épaules', 'Corps aligné des genoux à la tête', 'Poitrine proche du sol, coudes à 45°'], up: { n: 'Pompe classique', c: ['Corps droit sur la pointe des pieds', "Si c'est trop dur, repose les genoux", 'Descends en contrôle'] } },
  pompe_trx: { n: 'Pompe TRX debout', m: ['Pectoraux', 'Épaules'], g: 'pousser', e: 'TRX', c: ['Poignées à hauteur de poitrine, corps incliné', "Plus tu es debout, plus c'est facile", 'Descends en contrôle, corps gainé'], up: { n: 'Pompe TRX inclinée', c: ['Recule les pieds pour plus de difficulté', 'Corps bien droit', 'Pousse fort pour remonter'] } },
  rowing_trx: { n: 'Rowing TRX', m: ['Dos', 'Biceps'], g: 'tirer', e: 'TRX', c: ["Corps droit incliné vers l'arrière, bras tendus", 'Tire les coudes vers les côtes', 'Serre les omoplates en haut'], up: { n: 'Rowing TRX pieds avancés', c: ['Avance les pieds pour être plus horizontal', 'Garde le corps droit comme une planche', 'Contrôle la descente'] } },
  triceps_trx: { n: 'Extension triceps TRX', m: ['Triceps'], g: 'bras', e: 'TRX', c: ["Face à l'ancrage, bras tendus devant, corps incliné", 'Plie les coudes, mains vers le front', 'Les coudes ne bougent pas'], up: { n: 'Extension triceps TRX inclinée', c: ['Avance les pieds pour plus de difficulté', 'Garde le corps gainé', 'Tends bien les bras en haut'] } },
  curl_trx: { n: 'Curl biceps TRX', m: ['Biceps'], g: 'bras', e: 'TRX', c: ["Face à l'ancrage, paumes vers le haut", 'Corps incliné, coudes hauts', 'Ramène les mains vers le front'], up: { n: 'Curl biceps TRX pieds avancés', c: ['Avance les pieds pour plus de difficulté', 'Coudes hauts et fixes', 'Descends lentement'] } },
  face_trx: { n: 'Oiseau TRX', m: ["Arrière d'épaules", 'Haut du dos'], g: 'tirer', e: 'TRX', c: ['Bras tendus devant, corps incliné', 'Ouvre les bras en T, coudes légèrement pliés', 'Serre les omoplates'] },
  superman: { n: 'Superman', m: ['Bas du dos', 'Fessiers'], g: 'tirer', e: 'Tapis', stress: ['dos'], c: ['À plat ventre, bras tendus devant', 'Lève bras et jambes en même temps', 'Regarde le sol, nuque neutre'], up: { n: 'Superman avec pause 2 s', c: ['Lève bras et jambes ensemble', 'Tiens 2 secondes en haut', 'Redescends doucement'] } },
  bird_dog: { n: 'Bird dog', m: ['Abdos', 'Bas du dos'], g: 'gainage', e: 'Tapis', c: ['À quatre pattes, dos plat', 'Tends le bras droit et la jambe gauche', 'Ne tourne pas les hanches'] },
  planche_g: { n: 'Gainage sur les genoux', m: ['Abdos', 'Épaules'], g: 'gainage', e: 'Tapis', c: ['Avant-bras au sol, coudes sous les épaules', 'Corps droit des genoux à la tête', 'Serre le ventre et les fessiers'], up: { n: 'Planche sur les pieds', c: ['Corps droit des talons à la tête', 'Ne creuse pas le bas du dos', 'Si ça lâche, repose les genoux'] } },
  dead_bug: { n: 'Dead bug', m: ['Abdos profonds'], g: 'gainage', e: 'Tapis', c: ['Sur le dos, bras vers le plafond, genoux à 90°', 'Descends bras et jambe opposés', 'Le bas du dos reste collé au sol'] },
  lateral: { n: 'Gainage latéral', m: ['Obliques'], g: 'gainage', e: 'Tapis', c: ["Sur l'avant-bras, genoux pliés", 'Hanche haute, corps aligné', 'Change de côté à mi-temps'], up: { n: 'Gainage latéral jambes tendues', c: ['Jambes tendues, pieds empilés', 'Hanche bien haute', 'Change de côté à mi-temps'] } },
  jacks: { n: 'Jumping jacks', m: ['Corps entier'], g: 'cardio', e: 'Aucun', stress: ['genoux'], c: ['Saute en écartant jambes et bras', 'Reviens pieds joints', 'Garde un rythme régulier'] },
  mountain: { n: 'Mountain climbers', m: ['Abdos', 'Cardio'], g: 'cardio', e: 'Tapis', stress: ['poignets'], c: ['Position de pompe, mains sous les épaules', 'Ramène les genoux vers la poitrine en alternance', 'Hanches basses, rythme soutenu'] },
  genoux_hauts: { n: 'Montées de genoux', m: ['Cuisses', 'Cardio'], g: 'cardio', e: 'Aucun', stress: ['genoux'], c: ['Cours sur place', 'Genoux à hauteur de hanches', 'Bras actifs, buste droit'] },
  burpee: { n: 'Burpee sans saut', m: ['Corps entier'], g: 'cardio', e: 'Tapis', stress: ['genoux', 'dos', 'epaules', 'poignets'], c: ['Descends en appui au sol', "Recule les pieds l'un après l'autre", 'Reviens debout, bras en l\'air'], up: { n: 'Burpee classique', c: ['Ajoute une pompe et un petit saut', 'Garde le dos droit', 'Va à ton rythme, repose-toi si besoin'] } },
  squat_sumo: { n: 'Squat sumo', m: ['Cuisses', 'Fessiers'], g: 'jambes', e: 'Aucun', c: ["Pieds très écartés, pointes vers l'extérieur", 'Descends en gardant le dos droit', 'Pousse dans les talons'], up: { n: 'Squat sumo lent (3 s)', c: ['Descends en comptant 3 secondes', 'Genoux dans l\'axe des pieds', 'Serre les fessiers en haut'] } },
  pompe_inclinee: { n: 'Pompe mains surélevées', m: ['Pectoraux', 'Épaules'], g: 'pousser', e: 'Chaise', stress: ['poignets'], c: ["Mains sur le bord d'un canapé ou d'une chaise stable", 'Corps droit de la tête aux talons', 'Poitrine vers le support, coudes à 45°'], up: { n: 'Pompe mains surélevées lente (3 s)', c: ['Descends en comptant 3 secondes', 'Corps gainé, sans creuser le dos', 'Pousse fort pour remonter'] } },
  pompe_serree: { n: 'Pompe serrée sur les genoux', m: ['Triceps', 'Pectoraux'], g: 'bras', e: 'Tapis', stress: ['poignets'], c: ['Mains rapprochées sous la poitrine', 'Coudes le long du corps', 'Descends en contrôle'], up: { n: 'Pompe serrée classique', c: ['Sur la pointe des pieds, mains rapprochées', "Repose les genoux si c'est trop dur", 'Coudes le long du corps'] } },
  dips_chaise: { n: 'Dips sur chaise', m: ['Triceps', 'Épaules'], g: 'bras', e: 'Chaise', stress: ['epaules', 'poignets'], c: ["Mains sur le bord d'une chaise stable, dos au siège", "Plie les coudes vers l'arrière", 'Reste proche de la chaise'], up: { n: 'Dips jambes tendues', c: ['Jambes tendues devant toi', 'Descends en contrôle', 'Ne monte pas les épaules vers les oreilles'] } },
  nage: { n: 'Nage au sol', m: ['Dos', 'Fessiers'], g: 'tirer', e: 'Tapis', stress: ['dos'], c: ['À plat ventre, bras et jambes décollés', 'Bats des bras et des jambes en alternance', 'Regarde le sol, nuque neutre'] },
  y_t: { n: 'Élévation en Y', m: ['Haut du dos', 'Épaules'], g: 'tirer', e: 'Tapis', c: ['À plat ventre, bras tendus en Y', 'Lève les bras en serrant les omoplates', 'Redescends lentement'] },
  rowing_table: { n: 'Rowing sous la table', m: ['Dos', 'Biceps'], g: 'tirer', e: 'Table', c: ['Table lourde et stable, vérifie-la avant de commencer', 'Allongé dessous, mains sur le bord, corps droit, talons au sol', 'Tire la poitrine vers le bord en serrant les omoplates'], up: { n: 'Rowing sous la table pieds surélevés', c: ['Pose les talons sur une chaise', 'Corps droit comme une planche', 'Tire la poitrine vers le bord, descends lentement'] } },
  rowing_sac: { n: 'Rowing avec sac chargé', m: ['Dos', 'Biceps'], g: 'tirer', e: 'Sac à dos', stress: ['dos'], c: ["Sac à dos chargé (livres ou bouteilles d'eau), tenu par les anses", 'Buste penché, dos plat, genoux légèrement pliés', 'Tire le sac vers le nombril, coudes près du corps'], up: { n: 'Rowing sac chargé lent (3 s)', c: ['Même position, dos bien plat', 'Tire en 1 seconde, descends en 3 secondes', 'Serre les omoplates en haut'] } },
  planche_taps: { n: "Planche, touche d'épaule", m: ['Abdos', 'Épaules'], g: 'gainage', e: 'Tapis', stress: ['poignets'], c: ['Position de pompe, mains sous les épaules, jambes écartées', 'Touche une épaule avec la main opposée, en alternance', 'Les hanches ne bougent pas'] },
  hollow: { n: 'Gainage ventre creux', m: ['Abdos profonds'], g: 'gainage', e: 'Tapis', stress: ['dos'], c: ['Sur le dos, bras tendus derrière la tête', 'Lève épaules et jambes tendues du sol', 'Bas du dos collé au sol, sinon plie les genoux'], up: { n: 'Gainage ventre creux jambes basses', c: ['Jambes tendues plus basses, sans cambrer', 'Bas du dos toujours collé au sol', 'Respire sans relâcher'] } },
  curl_sac: { n: 'Curl avec sac chargé', m: ['Biceps'], g: 'bras', e: 'Sac à dos', c: ['Sac à dos chargé tenu par les anses, paumes vers le haut', 'Coudes collés au corps, dos droit', 'Monte le sac vers les épaules, descends en 3 secondes'], up: { n: 'Curl sac chargé avec pause', c: ['Monte en 1 seconde', 'Tiens 2 secondes en haut, coudes fixes', 'Descends en 3 secondes'] } },
  rowing_table_supi: { n: 'Rowing sous la table, paumes vers toi', m: ['Biceps', 'Dos'], g: 'bras', e: 'Table', c: ['Table lourde et stable, vérifie-la avant de commencer', 'Allongé dessous, paumes vers toi, corps droit', 'Tire la poitrine vers le bord, coudes près du corps'] },
  triceps_sac: { n: 'Extension triceps avec sac', m: ['Triceps'], g: 'bras', e: 'Sac à dos', stress: ['epaules'], c: ['Assis ou debout, sac tenu à deux mains derrière la nuque', 'Tends les bras vers le plafond', 'Coudes serrés, seuls les avant-bras bougent'], up: { n: 'Extension triceps sac lente (3 s)', c: ['Monte en 1 seconde', 'Descends en 3 secondes', 'Coudes toujours serrés'] } },
  pompe_diamant: { n: 'Pompe diamant sur les genoux', m: ['Triceps', 'Pectoraux'], g: 'bras', e: 'Tapis', stress: ['poignets', 'epaules'], c: ['Mains jointes sous la poitrine, pouces et index en losange', 'Coudes proches du corps', 'Descends en contrôle'], up: { n: 'Pompe diamant classique', c: ['Sur la pointe des pieds', "Repose les genoux si c'est trop dur", 'Coudes proches du corps'] } },
  pompe_large: { n: 'Pompe large sur les genoux', m: ['Pectoraux', 'Épaules'], g: 'pousser', e: 'Tapis', stress: ['poignets', 'epaules'], c: ['Mains plus larges que les épaules', 'Corps aligné des genoux à la tête', 'Poitrine vers le sol, coudes à 45°'], up: { n: 'Pompe large classique', c: ['Sur la pointe des pieds', 'Mains plus larges que les épaules', 'Descends en contrôle'] } },
}

export const AVOID: Record<string, string> = {
  squat: "Les genoux qui rentrent vers l'intérieur ou le dos qui s'arrondit.",
  squat_trx: 'Tirer sur les sangles avec les bras au lieu de pousser avec les jambes.',
  squat_sumo: "Genoux qui s'effondrent vers l'intérieur : ils suivent la direction des pieds.",
  fente: 'Le genou avant qui dépasse largement les orteils ou le buste qui bascule en avant.',
  pont: 'Cambrer le bas du dos : monte avec les fessiers, pas avec les lombaires.',
  patineur: 'Atterrir jambe raide : amortis toujours avec le genou plié.',
  pompes_genoux: "Le bassin qui s'affaisse ou les coudes écartés à 90 degrés.",
  pompe_large: "Mains trop larges : elles restent à peine plus larges que les épaules, sinon l'épaule souffre.",
  pompe_serree: "Les coudes qui s'écartent : ils frôlent les côtes.",
  pompe_diamant: "Pousser avec les poignets tordus : si ça tire, écarte un peu les mains.",
  pompe_trx: 'Le bassin qui part en arrière : corps droit comme une planche.',
  rowing_trx: 'Hausser les épaules vers les oreilles : garde-les basses et loin des oreilles.',
  triceps_trx: "Les coudes qui s'ouvrent ou montent : ils restent fixes.",
  curl_trx: 'Balancer le corps pour aider : seuls les avant-bras bougent.',
  face_trx: 'Cambrer le dos pour compenser : garde le ventre serré.',
  superman: 'Relever la tête en arrière : la nuque reste dans le prolongement du dos.',
  nage: 'Forcer sur la nuque : regarde le sol et bouge doucement.',
  y_t: 'Monter les épaules vers les oreilles : tire-les vers le bas et vers le dos.',
  bird_dog: 'Tourner les hanches ou cambrer : le dos reste plat, comme une table.',
  planche_g: 'Le bassin qui monte ou descend : épaules, hanches et genoux alignés.',
  dead_bug: "Le bas du dos qui se décolle du sol : arrête-toi avant que ça arrive.",
  lateral: "Le bassin qui bascule vers l'avant ou l'arrière : reste bien dans l'axe.",
  jacks: 'Atterrir sur des jambes tendues : genoux souples à chaque saut.',
  mountain: 'Les hanches qui montent en l\'air : garde le corps en ligne.',
  genoux_hauts: 'Se pencher en arrière : buste droit et abdos serrés.',
  burpee: 'Laisser le dos se creuser en planche : serre le ventre avant de reculer les pieds.',
  pompe_inclinee: "Un support qui glisse : vérifie qu'il est stable et bloqué contre un mur.",
  dips_chaise: "Descendre trop bas : s'arrêter à 90 degrés au niveau des coudes, sinon l'épaule souffre.",
  rowing_table: 'Une table instable : elle doit être lourde et fixe avant de commencer.',
  rowing_table_supi: 'Une table instable : elle doit être lourde et fixe avant de commencer.',
  rowing_sac: 'Arrondir le bas du dos : dos plat, regard vers le sol.',
  curl_sac: 'Se pencher en arrière en montant : garde les coudes collés au corps.',
  triceps_sac: "Les coudes qui s'écartent : garde-les serrés près de la tête.",
  hollow: 'Le bas du dos qui se creuse : si ça décolle, plie les genoux.',
  planche_taps: 'Les hanches qui se balancent : écarte les pieds pour rester stable.',
}

export const GROUP_FILTERS: [string, string][] = [
  ['tous', 'Tous'], ['jambes', 'Jambes'], ['pousser', 'Pousser'], ['tirer', 'Tirer'],
  ['bras', 'Bras'], ['gainage', 'Gainage'], ['cardio', 'Cardio'],
]

export const ZONE_LABEL: Record<Group, string> = {
  jambes: 'Jambes', pousser: 'Pectoraux', tirer: 'Dos', gainage: 'Abdos', bras: 'Bras', cardio: 'Cardio',
}
export const ALL_GROUPS: Group[] = ['jambes', 'pousser', 'tirer', 'gainage', 'bras', 'cardio']

export interface Step { n: string; c: string[] }

export const WARMUP: Step[] = [
  { n: 'Jumping jacks lents', c: ['Monte le rythme progressivement', 'Respire tranquillement'] },
  { n: 'Cercles de bras', c: ["Grands cercles vers l'arrière puis l'avant", 'Épaules relâchées'] },
  { n: 'Squats lents', c: ['Descente et remontée contrôlées', 'Réveille les cuisses'] },
  { n: 'Chat-vache', c: ['À quatre pattes', 'Arrondis puis creuse le dos en respirant'] },
  { n: 'Rotations du tronc', c: ['Debout, bras écartés', "Tourne le buste d'un côté puis de l'autre", 'Hanches de face, mouvement fluide'] },
]
export const WARMUP_LOW_IMPACT: Step = { n: 'Marche active sur place', c: ['Lève les genoux sans sauter', 'Balance les bras, respire tranquillement'] }

export const STRETCHES: Record<string, Step> = {
  cuisses: { n: 'Étirement des cuisses', c: ['Debout, talon vers la fesse', 'Genoux serrés, bassin avancé', 'Change de jambe à mi-temps'] },
  fessiers: { n: 'Étirement des fessiers', c: ['Allongé, cheville sur le genou opposé', 'Tire la cuisse vers toi', 'Change de jambe à mi-temps'] },
  enfant: { n: "Posture de l'enfant", c: ['Assis sur les talons, bras tendus devant', 'Respire lentement, relâche le dos', 'Le front vers le sol'] },
  pecs: { n: 'Étirement des pectoraux', c: ["Avant-bras contre un mur ou un encadrement de porte", "Tourne doucement le buste à l'opposé", 'Change de bras à mi-temps'] },
  epaules: { n: 'Étirement des épaules', c: ['Bras tendu en travers de la poitrine', "L'autre bras le tire vers toi", 'Change de bras à mi-temps'] },
  ischios: { n: 'Étirement des ischios', c: ['Assis, une jambe tendue devant', 'Penche le buste, dos long', 'Change de jambe à mi-temps'] },
  triceps: { n: 'Étirement des triceps', c: ['Une main derrière la nuque, coude vers le plafond', "L'autre main pousse doucement le coude", 'Change de bras à mi-temps'] },
  dos: { n: 'Étirement du haut du dos', c: ['Mains jointes devant toi, bras tendus', 'Arrondis le haut du dos, tête relâchée', 'Respire lentement'] },
  hanche: { n: 'Étirement des hanches', c: ['Fente basse, genou arrière au sol', 'Pousse le bassin vers l\'avant', 'Change de jambe à mi-temps'] },
}

export type SessionId = 'complet' | 'bas' | 'haut' | 'cardio'
export const COOLDOWN: Record<SessionId, string[]> = {
  complet: ['cuisses', 'pecs', 'enfant'],
  bas: ['cuisses', 'fessiers', 'ischios'],
  haut: ['pecs', 'epaules', 'triceps'],
  cardio: ['hanche', 'dos', 'enfant'],
}

export const SESSIONS: Record<SessionId, { n: string; sub: string; ex: string[] }> = {
  complet: { n: 'Corps complet', sub: 'Jambes, poussée, tirage et gainage.', ex: ['squat', 'pompe_trx', 'rowing_trx', 'fente', 'planche_g', 'rowing_table', 'curl_trx', 'dead_bug'] },
  bas: { n: 'Jambes & fessiers', sub: 'Cuisses, fessiers et un peu de cardio.', ex: ['squat', 'pont', 'fente', 'squat_trx', 'patineur', 'dead_bug', 'superman', 'lateral'] },
  haut: { n: 'Haut du corps', sub: 'Pectoraux, dos et bras.', ex: ['pompes_genoux', 'rowing_trx', 'pompe_large', 'triceps_trx', 'curl_trx', 'rowing_sac', 'pompe_serree', 'planche_taps'] },
  cardio: { n: 'Cardio & gainage', sub: 'Souffle, abdos et énergie.', ex: ['jacks', 'mountain', 'genoux_hauts', 'burpee', 'planche_g', 'hollow', 'superman', 'nage'] },
}
export const SESSION_IDS: SessionId[] = ['complet', 'bas', 'haut', 'cardio']

// Remplacements préférés quand le TRX n'est pas disponible
export const NO_TRX: Record<string, string> = {
  squat_trx: 'squat_sumo', pompe_trx: 'pompe_inclinee', rowing_trx: 'nage',
  triceps_trx: 'dips_chaise', curl_trx: 'curl_sac', face_trx: 'y_t',
}

export const LEVELS: Record<number, { w: number; r: number }> = {
  1: { w: 30, r: 30 }, 2: { w: 35, r: 25 }, 3: { w: 40, r: 20 }, 4: { w: 45, r: 15 },
}

export type Feel = 'facile' | 'bien' | 'dur'
export const FEEL: Record<Feel, string> = { facile: 'Trop facile', bien: 'Juste bien', dur: 'Très dur' }

export type Phase = 'ready' | 'warm' | 'work' | 'rest' | 'cool'
export const PHASE_LABEL: Record<Phase, string> = {
  ready: 'Prépare-toi', warm: 'Échauffement', work: 'Effort', rest: 'Repos', cool: 'Retour au calme',
}

export type Pose = 'face' | 'profil' | 'dos'
export const POSES: [Pose, string][] = [['face', 'Face'], ['profil', 'Profil'], ['dos', 'Dos']]
