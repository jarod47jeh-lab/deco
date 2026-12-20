// Les écrans de l'émission. Chaque vue reçoit le contexte et renvoie du HTML.
// Les éléments marqués data-entree apparaissent en cascade (voir effets.js).

import { DIFFICULTES } from './mots.js';
import { NB_CASES, FORMATS, formatCorrespondant } from './regles.js';
import * as M from './moteur.js';
import {
  esc, pluriel, rangeeBriques, mur, pyramide, pyramideMini, nombre, entete, overlayPause, pupitres, bandeau,
} from './composants.js';
import { regie } from './vues-regie.js';
import { studio, studioTheme } from './vues-studio.js';

const nomTheme = (p, id) => M.themeParId(p, id)?.nom ?? '';

export const vues = {
  regie,
  studio,
  'studio-theme': studioTheme,

  accueil({ partie, son }) {
    const enCours = partie && partie.ecran !== 'fin';
    return `<section class="ecran accueil">
      <div class="projecteur" aria-hidden="true"></div>
      <button class="bouton-discret coin" data-action="son">${son ? 'Son activé' : 'Son coupé'}</button>
      <div class="accueil-scene">
        <div data-entree>${pyramideMini()}</div>
        <h1 class="titre-geant" data-entree>Sommet<span>!</span></h1>
        <p class="accroche" data-entree>Une brique, un mot. Misez juste, grimpez jusqu'au sommet.</p>
        <div class="pile accueil-boutons" data-entree>
          ${enCours ? '<button class="btn btn-ambre" data-action="reprendre">Reprendre l\'émission</button>' : ''}
          <button class="btn ${enCours ? 'btn-trait' : 'btn-ambre'}" data-action="regie">Nouvelle émission</button>
          <div class="duo">
            <button class="btn btn-trait" data-action="studio">Studio</button>
            <button class="btn btn-trait" data-action="regles">Règles</button>
          </div>
        </div>
      </div>
    </section>`;
  },

  regles({ son, reglages: r }) {
    const bareme = Array.from({ length: r.miseMax }, (_, k) => k + 1).map((n) => `
      <li>${rangeeBriques(n, n, 'petite')}<span>${pluriel(n, 'brique')}</span><b>${r.bareme[n]} pts</b></li>`).join('');
    return `${entete('Règles', son)}<section class="ecran texte">
      <h2 class="titre-moyen" data-entree>Le principe</h2>
      <p data-entree>On joue par équipes de deux. À chaque manche, l'un fait deviner, l'autre devine, puis les rôles s'inversent.</p>
      <h2 class="titre-moyen" data-entree>La mise de briques</h2>
      <ul data-entree>
        <li>Chaque manche donne un capital de briques. Un indice d'un seul mot coûte une brique.</li>
        <li>Avant chaque mot, celui qui fait deviner annonce sa mise : en combien d'indices il le fera trouver.</li>
        <li>Il touche <b>Indice</b> à chaque mot d'indice donné. Seules les briques utilisées sont retirées du capital.</li>
        <li>Mise épuisée sans bonne réponse : le mot est perdu. <b>Faute</b> : le mot est perdu, et des points peuvent être retirés selon le format. <b>Passer</b>, avant de miser : le mot revient plus tard.</li>
        <li>La manche s'arrête à la fin du chrono, quand tous les mots sont joués ou quand il n'y a plus de briques.</li>
      </ul>
      <h3 class="etiquette" data-entree>Barème de votre format</h3>
      <ul class="bareme" data-entree>${bareme}</ul>
      <h2 class="titre-moyen" data-entree>Ce qui est interdit</h2>
      <ul data-entree>
        <li>Dire le mot, une partie du mot ou un mot de la même famille.</li>
        <li>Le traduire, l'épeler, mimer ou montrer du doigt.</li>
      </ul>
      <h2 class="titre-moyen" data-entree>La finale</h2>
      <p data-entree>La pyramide compte ${NB_CASES} cases, chacune cache une catégorie, par exemple « Des choses qui piquent ».
      Celui qui fait deviner cite des exemples, son partenaire trouve la catégorie.</p>
      <h2 class="titre-moyen" data-entree>Au clavier</h2>
      <p data-entree>Chiffres : mise. I ou flèche haut : indice. Espace ou Entrée : trouvé. N : pas trouvé. P : passer. F : faute. Échap : pause.</p>
      <div class="pile" data-entree><button class="btn btn-ambre" data-action="regie">Préparer une émission</button></div>
    </section>`;
  },

  generique({ partie: p }) {
    const c = p.config;
    const format = FORMATS[formatCorrespondant(c)];
    return `<section class="ecran generique">
      <div class="projecteur" aria-hidden="true"></div>
      <div class="generique-scene">
        <p class="etiquette" data-entree>Ce soir sur le plateau</p>
        <h1 class="titre-geant" data-entree>Sommet<span>!</span></h1>
        ${pupitres(p.equipes)}
        <p class="generique-format" data-entree>${esc(format ? format.nom : 'Format personnalisé')} · ${esc(DIFFICULTES[c.difficulte].nom)} · ${c.duree} s par manche · ${c.briques} briques</p>
        <div class="pile etroite" data-entree><button class="btn btn-ambre btn-grand" data-action="ouvrir">Première manche</button></div>
      </div>
    </section>`;
  },

  tour({ partie: p, son, bumper }) {
    const t = M.tourCourant(p);
    const eq = M.equipeCourante(p);
    return `${entete(`Manche ${p.tour + 1} sur ${p.planning.length}`, son)}<section class="ecran tour" style="--c:${eq.couleur}">
      ${pupitres(p.equipes, { actif: t.equipe })}
      <div class="annonce" data-entree>
        <p class="etiquette">À vous de jouer</p>
        <div class="nom-equipe">${esc(eq.nom)}</div>
        <p><b>${esc(eq.joueurs[t.donneur])}</b> fait deviner à <b>${esc(eq.joueurs[1 - t.donneur])}</b></p>
      </div>
      <h2 class="etiquette centre" data-entree>Choisissez un thème</h2>
      <div class="cartes-choix">
        ${p.choix.map((id) => `<button class="carte-choix" data-action="theme" data-id="${esc(id)}" data-entree>
          <span class="carte-choix-nom">${esc(nomTheme(p, id))}</span></button>`).join('')}
      </div>
      ${bumper ? `<div class="bumper" aria-hidden="true"><div class="bumper-bande">
        <span class="bumper-titre">Manche ${p.tour + 1}</span><span class="bumper-sous">${esc(eq.nom)}</span></div></div>` : ''}
    </section>`;
  },

  pret({ partie: p, son }) {
    const t = M.tourCourant(p);
    const eq = M.equipeCourante(p);
    const m = p.manche;
    const passes = p.config.passes < 0 ? 'passes illimitées' : pluriel(p.config.passes, 'passe');
    return `${entete(nomTheme(p, m.theme), son)}<section class="ecran pret" style="--c:${eq.couleur}">
      <div class="consigne">
        <p class="grand" data-entree><b>${esc(eq.joueurs[1 - t.donneur])}</b>, tournez le dos à l'écran.</p>
        <p class="grand" data-entree><b>${esc(eq.joueurs[t.donneur])}</b>, placez-vous face à l'écran.</p>
        <div class="recap" data-entree>
          <span><b>${m.mots.length}</b> mots</span><span><b>${p.config.duree}</b> secondes</span><span><b>${m.capital}</b> briques</span>
        </div>
        <p class="doux" data-entree>Mise de 1 à ${p.config.miseMax}, ${passes}${p.config.penaliteFaute ? `, faute à − ${p.config.penaliteFaute} points` : ''}.</p>
      </div>
      <div class="pile etroite" data-entree><button class="btn btn-ambre btn-grand" data-action="top">Top départ</button></div>
      ${bandeau(eq.nom, `${eq.joueurs[t.donneur]} fait deviner · ${nomTheme(p, m.theme)}`)}
      <div id="decompte" class="voile decompte" hidden></div>
    </section>`;
  },

  jeu({ partie: p }) {
    const eq = M.equipeCourante(p);
    const m = p.manche;
    return `<section class="ecran jeu" style="--c:${eq.couleur}">
      <div class="jeu-haut">
        <span class="etiquette jeu-theme">${esc(nomTheme(p, m.theme))}</span>
        <span id="chrono" class="chrono">${Math.ceil(m.restant / 1000)}</span>
        <button class="bouton-discret" data-action="pause">Pause</button>
      </div>
      <div class="jauge"><div id="jauge"></div></div>
      <div class="jeu-etat">
        <div id="progression"></div>
        <div class="capital"><span id="mur"></span><span id="capital-txt"></span></div>
      </div>
      <div id="zone" class="zone"></div>
      ${overlayPause()}
    </section>`;
  },

  bilan({ partie: p, son, scoresAvant }) {
    const t = M.tourCourant(p);
    const eq = M.equipeCourante(p);
    const m = p.manche;
    const trouves = m.mots.filter((x) => x.etat === 'trouve').length;
    const detail = (x) => ({
      trouve: `Mise ${x.mise}, trouvé en ${x.indices}`,
      'rate-mise': `Mise ${x.mise} épuisée`,
      faute: 'Faute',
      'non-joue': 'Pas joué',
    }[x.etat]);
    return `${entete('Fin de la manche', son)}<section class="ecran bilan" style="--c:${eq.couleur}">
      <div class="annonce" data-entree>
        <div class="nom-equipe">${esc(eq.nom)}</div>
        <div class="gros-points">${m.points < 0 ? '−' : '+'}${nombre(Math.abs(m.points), 0)}</div>
        <p>${pluriel(trouves, 'mot trouvé', 'mots trouvés')} sur ${m.mots.length}${m.bonus ? `, bonus de ${p.config.bonusSansFaute} points` : ''}.
        ${m.capital <= 0 ? 'Toutes les briques ont été utilisées.' : `${pluriel(m.capital, 'brique restante', 'briques restantes')}.`}</p>
      </div>
      <ul class="liste-mots">
        ${m.mots.map((x) => `<li class="${x.etat}" data-entree>
          <span class="lm-mot">${esc(x.mot)}</span>
          <span class="lm-briques">${x.mise ? rangeeBriques(x.mise, x.indices, 'petite') : ''}</span>
          <span class="lm-detail">${detail(x)}</span>
          <b class="lm-pts">${x.points ? (x.points > 0 ? '+' : '−') + Math.abs(x.points) : ''}</b>
        </li>`).join('')}
      </ul>
      ${pupitres(p.equipes, { actif: t.equipe, scoresAvant })}
      <div class="pile" data-entree><button class="btn btn-ambre btn-grand" data-action="suivant">${M.derniereManche(p) ? 'Voir le classement' : 'Manche suivante'}</button></div>
    </section>`;
  },

  classement({ partie: p, son }) {
    const tri = M.classement(p);
    const max = tri[0].score;
    const egalite = tri.filter((e) => e.score === max).length > 1;
    const texte = p.config.finalistes === 'toutes'
      ? 'Toutes les équipes tentent la pyramide, de la dernière à la première. Le score total désignera le vainqueur.'
      : egalite ? 'Égalité en tête : chaque équipe à égalité tente la finale.' : `<b>${esc(tri[0].nom)}</b> part à l'assaut de la pyramide.`;
    return `${entete('Classement', son)}<section class="ecran classement">
      <h2 class="titre-moyen centre" data-entree>Fin des manches</h2>
      ${podium(tri, max)}
      <p class="centre" data-entree>${texte}</p>
      <div class="pile" data-entree><button class="btn btn-ambre btn-grand" data-action="finale">Place à la finale</button></div>
    </section>`;
  },

  'finale-intro'({ partie: p, son }) {
    const eq = p.equipes[M.finaliste(p)];
    return `${entete('Finale', son)}<section class="ecran finale-intro" style="--c:${eq.couleur}">
      <div data-entree>${pyramideMini()}</div>
      <div class="annonce" data-entree>
        <p class="etiquette">En finale</p>
        <div class="nom-equipe">${esc(eq.nom)}</div>
        <p>${NB_CASES} catégories à trouver en ${p.finale.duree} secondes, ${p.config.pointsCase} points chacune${p.config.bonusSommet ? `, ${p.config.bonusSommet} de bonus au sommet` : ''}.</p>
      </div>
      <h2 class="etiquette centre" data-entree>Qui fait deviner ?</h2>
      <div class="cartes-choix deux">
        ${eq.joueurs.map((j, k) => `<button class="carte-choix" data-action="donneur" data-k="${k}" data-entree><span class="carte-choix-nom">${esc(j)}</span></button>`).join('')}
      </div>
    </section>`;
  },

  'finale-pret'({ partie: p, son }) {
    const f = p.finale;
    const eq = p.equipes[M.finaliste(p)];
    return `${entete('Finale', son)}<section class="ecran pret" style="--c:${eq.couleur}">
      <div class="consigne">
        <p class="grand" data-entree><b>${esc(eq.joueurs[1 - f.donneur])}</b>, tournez le dos à l'écran.</p>
        <p class="grand" data-entree><b>${esc(eq.joueurs[f.donneur])}</b>, citez des exemples pour faire trouver chaque catégorie.</p>
        <p class="doux" data-entree>Pour « Des choses qui piquent », dites « cactus, aiguille, guêpe ». Interdit de dire les mots de la catégorie.</p>
      </div>
      <div class="pile etroite" data-entree><button class="btn btn-ambre btn-grand" data-action="top-finale">Top départ</button></div>
      ${bandeau('Finale', `${eq.nom} · ${eq.joueurs[f.donneur]} fait deviner`)}
      <div id="decompte" class="voile decompte" hidden></div>
    </section>`;
  },

  finale({ partie: p }) {
    const f = p.finale;
    const eq = p.equipes[M.finaliste(p)];
    return `<section class="ecran jeu finale" style="--c:${eq.couleur}">
      <div class="jeu-haut">
        <span class="etiquette jeu-theme">Finale</span>
        <span id="chrono" class="chrono">${f.duree}</span>
        <button class="bouton-discret" data-action="pause">Pause</button>
      </div>
      <div class="jauge"><div id="jauge"></div></div>
      <div id="pyramide">${pyramide(f.cases, f.file[0])}</div>
      <div class="scene"><div id="carte" class="carte categorie">${esc(M.caseCourante(p).cat)}</div></div>
      <div class="actions">
        <button class="btn-jeu faute" data-action="case" data-type="faute">Faute</button>
        <button class="btn-jeu passer" data-action="case" data-type="passe">Passer</button>
        <button class="btn-jeu trouve" data-action="case" data-type="trouve">Trouvé</button>
      </div>
      ${overlayPause()}
    </section>`;
  },

  'finale-bilan'({ partie: p, son }) {
    const f = p.finale;
    const r = f.resultats.at(-1);
    const eq = p.equipes[r.equipe];
    const encore = f.idx + 1 < f.finalistes.length;
    return `${entete('Finale', son)}<section class="ecran bilan" style="--c:${eq.couleur}">
      <div class="annonce" data-entree>
        <div class="nom-equipe">${esc(eq.nom)}</div>
        <div class="gros-points ${r.sommet ? 'rose' : ''}">${r.sommet ? 'Sommet atteint' : `${r.trouvees} sur ${NB_CASES}`}</div>
        <p>+${r.points} points${r.sommet && r.reste ? `, avec ${r.reste} secondes d'avance` : ''}.</p>
      </div>
      <div data-entree>${pyramide(r.cases, -1, true)}</div>
      <div class="pile" data-entree><button class="btn btn-ambre btn-grand" data-action="finaliste-suivant">${encore ? 'Finaliste suivant' : 'Résultat final'}</button></div>
    </section>`;
  },

  fin({ partie: p, son }) {
    const v = M.vainqueur(p);
    const eq = p.equipes[v.equipe];
    const tri = M.classement(p);
    return `${entete('Résultat', son)}<section class="ecran fin" style="--c:${eq.couleur}">
      <div class="projecteur" aria-hidden="true"></div>
      <div id="pluie" class="pluie" aria-hidden="true"></div>
      <div class="annonce" data-entree>
        <p class="etiquette">Victoire</p>
        <div class="nom-equipe geant">${esc(eq.nom)}</div>
        <p>${esc(eq.joueurs.join(' et '))}</p>
        <p class="doux">${v.sommet ? 'Sommet atteint en finale.' : `${pluriel(v.trouvees, 'case')} sur ${NB_CASES} en finale.`}</p>
      </div>
      ${podium(tri, tri[0].score)}
      <div class="pile">
        <button class="btn btn-ambre btn-grand" data-action="rejouer" data-entree>Rejouer avec les mêmes équipes</button>
        <div class="duo" data-entree>
          <button class="btn btn-trait" data-action="regie">Régie</button>
          <button class="btn btn-trait" data-action="accueil">Accueil</button>
        </div>
      </div>
    </section>`;
  },
};

function podium(tri, max) {
  return `<ol class="podium">${tri.map((e, r) => `
    <li style="--c:${e.couleur}" class="${e.score === max ? 'tete' : ''}" data-entree>
      <span class="rang">${r + 1}</span><span class="nom">${esc(e.nom)}</span><span class="pts">${nombre(e.score, 0)}</span>
    </li>`).join('')}</ol>`;
}

// ---------- Zone dynamique de la manche ----------

export function progressionHTML(m) {
  const trouves = m.mots.filter((x) => x.etat === 'trouve').length;
  return `<span class="pastilles">${m.mots.map((x) => `<i class="${x.etat}"></i>`).join('')}</span>
    <span class="etiquette">${trouves} sur ${m.mots.length}</span>`;
}

export function zoneMotHTML(p) {
  const mot = M.motCourant(p);
  if (!mot) return '';
  const { bareme, miseMax: limite } = p.config;
  const carte = `<div class="scene"><div id="carte" class="carte">${esc(mot.mot)}</div></div>`;

  if (mot.mise === null) {
    const max = M.miseMax(p);
    const passes = M.passesRestantes(p);
    const peutPasser = passes > 0 && p.manche.file.length > 1;
    return `${carte}
      <p class="question">${mot.passes ? '<span class="rose-txt">Mot déjà passé.</span> ' : ''}En combien d'indices ?</p>
      <div class="mises" style="--n:${limite}">${Array.from({ length: limite }, (_, k) => k + 1).map((n) => `
        <button class="mise" data-action="mot" data-type="mise" data-n="${n}" ${n > max ? 'disabled' : ''} aria-label="Miser ${pluriel(n, 'brique')} pour ${bareme[n]} points">
          <span class="mise-n">${n}</span>${rangeeBriques(n, n, 'mini')}<span class="mise-pts">${bareme[n]} pts</span>
        </button>`).join('')}</div>
      <div class="actions une"><button class="btn-jeu passer" data-action="mot" data-type="passe" ${peutPasser ? '' : 'disabled'}>Passer${Number.isFinite(passes) ? ` (${passes})` : ''}</button></div>`;
  }

  const epuise = mot.indices >= mot.mise;
  return `${carte}
    <div class="mise-en-cours">
      ${rangeeBriques(mot.mise, mot.indices, 'grande')}
      <p class="etiquette">Mise ${mot.mise}, ${bareme[mot.mise]} pts. ${pluriel(mot.indices, 'indice donné', 'indices donnés')}</p>
    </div>
    <div class="actions">
      <button class="btn-jeu faute" data-action="mot" data-type="faute">Faute</button>
      ${epuise
        ? '<button class="btn-jeu rate" data-action="mot" data-type="rate">Pas trouvé</button>'
        : `<button class="btn-jeu indice" data-action="mot" data-type="indice">Indice ${mot.indices + 1}</button>`}
      <button class="btn-jeu trouve" data-action="mot" data-type="trouve" ${mot.indices ? '' : 'disabled'}>Trouvé</button>
    </div>`;
}

export { mur, pyramide };
