const l = s => s.trim().split('\n').flatMap(x => x.split('|')).map(x => x.trim()).filter(Boolean);
export const PACKS = {
  stars: { nom: 'Célébrités', mots: l(`
Zinédine Zidane|Céline Dion|Johnny Hallyday|Jamel Debbouze|Omar Sy|Florence Foresti|Gad Elmaleh|Jean Dujardin
Britney Spears|Michael Jackson|Madonna|Beyoncé|Lady Gaga|Shakira|Eminem|Rihanna|Mariah Carey|Freddie Mercury
Brad Pitt|Angelina Jolie|Leonardo DiCaprio|Julia Roberts|Will Smith|Arnold Schwarzenegger|Sylvester Stallone|Jean-Claude Van Damme
Bruce Willis|George Clooney|Tom Cruise|Jennifer Lopez|Pamela Anderson|Jackie Chan|Mike Tyson|Usain Bolt
Kylian Mbappé|Teddy Riner|Éric Cantona|Fabien Barthez|Thierry Henry|Rafael Nadal|Michael Jordan|David Beckham
Mylène Farmer|Patrick Bruel|Jean-Jacques Goldman|MC Solaar|Joey Starr|Diam's|Aya Nakamura|Stromae|Francis Cabrel|Claude François
Louis de Funès|Coluche|Gérard Depardieu|Sophie Marceau|Christian Clavier|Marion Cotillard|Franck Dubosc|Élie Semoun|Dany Boon|Valérie Lemercier
Jean-Pierre Foucault|Nikos Aliagas|Denis Brogniart|Cyril Lignac|Philippe Etchebest|Stéphane Plaza|Karine Le Marchand|Nabilla|Loana|Évelyne Dhéliat
Jacques Chirac|Napoléon|Cléopâtre|Louis XIV|Jeanne d'Arc|Albert Einstein|Lady Di|La reine Élisabeth II|Barack Obama|Nelson Mandela
Léonard de Vinci|Marilyn Monroe|Elvis Presley|Bob Marley|Charlie Chaplin|Mozart|Thomas Pesquet|Karl Lagerfeld|Kim Kardashian|Mister Bean`) },
  ecran: { nom: 'Films, séries, héros', mots: l(`
Titanic|Dirty Dancing|Les Visiteurs|La Cité de la peur|Le Père Noël est une ordure|Les Bronzés font du ski|Le Dîner de cons|Taxi
Intouchables|Bienvenue chez les Ch'tis|OSS 117|Brice de Nice|Astérix et Obélix : Mission Cléopâtre|Le Grand Bleu|Amélie Poulain|Camping
Pretty Woman|Ghost|Matrix|Terminator|Rocky|Rambo|Jurassic Park|Retour vers le futur|Maman, j'ai raté l'avion|SOS Fantômes|E.T.|Les Dents de la mer
Forrest Gump|Gladiator|Pulp Fiction|Scream|Sixième Sens|Avatar|Star Wars|Le Seigneur des anneaux|Indiana Jones|Mission impossible|Fast and Furious
Le Roi lion|La Reine des neiges|Shrek|Le Monde de Nemo|Toy Story|Aladdin|Pinocchio|Bambi
Friends|Buffy contre les vampires|Alerte à Malibu|Le Prince de Bel-Air|Docteur House|Prison Break|Desperate Housewives|Sex and the City
Game of Thrones|Breaking Bad|La Casa de Papel|Squid Game|Kaamelott|Un gars, une fille|H|Caméra Café|Plus belle la vie|Hélène et les garçons|Lost|24 heures chrono
Koh-Lanta|Fort Boyard|Le Père Fouras|Star Academy|Loft Story|Les Guignols|Intervilles|Top Chef|L'amour est dans le pré|Question pour un champion
James Bond|Harry Potter|Batman|Spider-Man|Superman|Hulk|Dark Vador|Maître Yoda|King Kong|Zorro|Tarzan|MacGyver|Columbo|Sherlock Holmes
Sangoku|Nicky Larson|Les Chevaliers du Zodiaque|Les Tortues Ninja|Super Mario|Pikachu|Homer Simpson|Bob l'éponge|Barbie|Dracula`) },
  retro: { nom: 'Nostalgie 80-2000', mots: l(`
Le Minitel|Le walkman|La cassette vidéo|Rembobiner une cassette au stylo|Le Tamagotchi|Les pogs|La Game Boy|Le Nokia 3310|Snake|MSN Messenger
Le Skyblog|Le modem qui grésille|La cabine téléphonique|La télécarte|Le fax|La disquette|Le Discman|La PlayStation 1|Tetris|Le Rubik's Cube
Les billes|Le yo-yo|La boum|Le slow|La Macarena|La danse des canards|Le jean taille basse|Le string qui dépasse|La banane autour de la taille|Les chaussures Buffalo
Les rollers|Le scooter|La mobylette|Les Spice Girls|Les 2Be3|Les Worlds Apart|La Lambada|I Will Survive|Le bug de l'an 2000|L'éclipse de 1999
La Coupe du monde 1998|Le coup de boule de Zidane|Le passage à l'euro|Les francs|Le Club Dorothée|Les Minikeums|Les Bisounours|Les Polly Pocket|Les Playmobil|Les cartes Pokémon
Les Carambar|Le Malabar et son tatouage|Les roudoudous|Le Tang|La raclette à la ferme en classe de neige|Le cartable à roulettes|Le stylo quatre couleurs|L'équerre au tableau|La cantine|Le trombinoscope
Le service militaire|Le bal du 14 Juillet|L'agenda décoré de photos|Le poster au-dessus du lit|Le walkman jaune étanche|Les mèches blondes|La coupe mulet|Le gel dans les cheveux|Le journal intime|Le premier SMS`) },
  vie: { nom: 'La vie d\'adulte', mots: l(`
La gueule de bois|La crise de la quarantaine|Le premier cheveu blanc|Se bloquer le dos en ramassant une chaussette|Les réunions Zoom|Le groupe WhatsApp des parents|Monter un meuble IKEA|Le contrôle technique
La belle-mère|Le barbecue entre voisins|L'apéro dînatoire|La raclette|Le karaoké|La chenille au mariage|Le discours du témoin|L'enterrement de vie de garçon|L'enterrement de vie de jeune fille|Le videur de boîte
Le premier rendez-vous|Tinder|Le râteau|Le texto envoyé à la mauvaise personne|L'ex qui like une vieille photo|Ronfler|Voler la couette|Faire semblant de dormir|Les abdos Kronenbourg|Le régime du lundi
L'épilation à la cire|La cabine d'essayage|Le cours de yoga|La salle de sport en janvier|Le coup de soleil|La plage naturiste|Le maillot de bain moulant|Le massage thaïlandais|Le jacuzzi|Le strip-tease
La coloscopie|Le dentiste|La vasectomie|La baby-sitter|La poussette impossible à plier|Marcher sur un Lego|La réunion parents-profs|Le créneau raté|Le GPS qui se trompe|La panne d'essence
L'amende de stationnement|La déclaration d'impôts|Le banquier|Le collègue lourd|La photocopieuse en panne|Le pot de départ|La sieste au bureau|La grève de la SNCF|Le vol Ryanair|Perdre sa valise
Le camping sous la pluie|Le moustique la nuit|La pétanque|Le pastis|Le tire-bouchon oublié|La fondue|Le fromage qui pue|Les huîtres|La file d'attente aux toilettes|Le selfie raté`) }
};
