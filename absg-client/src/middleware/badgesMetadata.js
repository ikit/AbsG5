/**
 * Métadonnées des badges AGPA
 * Définit les propriétés de chaque badge: type (direct/progressif), prérequis pour les combos, etc.
 */

export const BADGES_METADATA = [
    // ===== BADGES VOTANT (11) =====
    {
        badge: 'Le Patriote',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-flag',
        description: 'Vote principalement pour sa famille',
        condition: 'Plus de 70 % des points donnés vont à des membres de sa famille.',
        color: '#3f51b5'
    },
    {
        badge: 'L\'Amoureux Transi',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-heart',
        description: 'Vote beaucoup pour son/sa conjoint(e)',
        condition: 'Donne 2 points à toutes les photos de son conjoint.',
        color: '#e91e63'
    },
    {
        badge: 'Le Parent Fier',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-baby',
        description: 'Vote beaucoup pour ses enfants',
        condition: 'Plus de la moitié des points donnés vont à ses enfants.',
        color: '#ff9800'
    },
    {
        badge: 'Le Sniper',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-bullseye',
        description: 'J\'ai mes favoris et je m\'y tiens',
        condition: 'Plus de 60 % des points donnés vont à deux personnes seulement.',
        color: '#f44336'
    },
    {
        badge: 'Féministe Convaincu',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-fist-raised',
        description: 'Les femmes d\'abord !',
        condition: 'Au moins 70 % des points donnés vont à des photographes femmes, en donnant au moins la moitié (55 %) des points d\'un votant typique de l\'édition (médiane des votes).',
        color: '#9c27b0'
    },
    {
        badge: 'Le Philanthrope',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-hand-holding-heart',
        description: 'Il y a du talent partout !',
        condition: 'A voté pour tous les photographes de plus de 12 ans.',
        color: '#9c27b0'
    },
    {
        badge: 'L\'Anticonformiste',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-star-of-life',
        description: 'L\'herbe est plus verte ailleurs',
        condition: 'Moins de 30 % des points donnés vont à sa propre famille, en donnant au moins la moitié (55 %) des points d\'un votant typique de l\'édition (médiane des votes).',
        color: '#00bcd4'
    },
    {
        badge: 'Le Diplomate',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-handshake',
        description: 'Un vote pour chacun, équité pour tous',
        condition: 'Répartit ses points de façon équilibrée entre les familles et vote pour au moins 5 personnes.',
        color: '#4caf50'
    },
    {
        badge: 'Le Radin',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-piggy-bank',
        description: 'Faut le mériter !',
        condition: 'Donne nettement moins de points que les autres : moins de 80 % des points d\'un votant typique de l\'édition (médiane des votes).',
        color: '#795548'
    },
    {
        badge: 'Le Mécène',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-gift',
        description: 'Tout le monde est talentueux !',
        condition: 'Distribue tous les points disponibles, avec au plus un vote à 2 points par catégorie.',
        color: '#ffd700'
    },
    {
        badge: 'Le Modéré',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-balance-scale',
        description: 'Ni trop, ni trop peu',
        condition: 'Dans chaque catégorie, donne un nombre de points proche de la moyenne (à 5 points près), et au plus la moitié de ses votes sont à 2 points.',
        color: '#607d8b'
    },

    // ===== BADGES PHOTOGRAPHE (10) =====
    {
        badge: 'Le Phénomène',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-rocket',
        description: 'Populaire et reconnu',
        condition: 'Fait partie des 10 % de photographes qui ont reçu le plus de points, avec des votes d\'au moins la moitié des votants. Une seule personne par édition.',
        color: '#ff6f00'
    },
    {
        badge: 'La Star',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-star',
        description: 'Très apprécié par beaucoup',
        condition: 'Fait partie des 25 % de photographes qui ont reçu des votes du plus grand nombre de personnes. Une seule personne par édition.',
        color: '#ffd700'
    },
    {
        badge: 'Le Chéri(e) de Mon Cœur',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-heart-pulse',
        description: 'Mon conjoint me soutient inconditionnellement',
        condition: 'Son conjoint a donné 2 points à toutes ses photos.',
        color: '#e91e63'
    },
    {
        badge: 'Le Chouchou de Famille',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-home',
        description: 'Très apprécié par sa famille',
        condition: 'Plus de 70 % des points reçus viennent de sa famille, avec au moins la moitié des points d\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#3f51b5'
    },
    {
        badge: 'Le Transfuge',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-exchange-alt',
        description: 'Apprécié hors de sa famille',
        condition: 'Moins de 30 % des points reçus viennent de sa famille, avec au moins les trois quarts des points d\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#00bcd4'
    },
    {
        badge: 'Le Protégé',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-crown',
        description: 'J\'ai mes champions',
        condition: 'Les points reçus viennent de très peu de votants (3 personnes, ou au plus 15 % des votants), tout en atteignant les trois quarts des points d\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#e91e63'
    },
    {
        badge: 'La Coqueluche des Dames',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-heart',
        description: 'Apprécié par les femmes',
        condition: 'Au moins 70 % des points reçus viennent de votantes, avec au moins la moitié des points d\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#e91e63'
    },
    {
        badge: 'L\'Équilibré',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-balance-scale',
        description: 'Je plais à tout le monde modérément',
        condition: 'Les points reçus viennent de façon équilibrée d\'au moins 3 familles différentes.',
        color: '#4caf50'
    },
    {
        badge: 'L\'Inconnu',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-ghost',
        description: 'Qui suis-je ?',
        condition: 'A reçu très peu de points : moins d\'un tiers (35 %) des points d\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#9e9e9e'
    },

    // ===== BADGES COMBO - Directs (14) =====
    {
        badge: 'Le Solitaire',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-umbrella-beach',
        description: 'Discret en tout point',
        condition: 'Donne peu de points : à peine plus de la moitié au maximum (55 %) des points d\'un votant typique de l\'édition (médiane des votes). En reçoit peu aussi : moins de la moitié des points d\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#607d8b'
    },
    {
        badge: 'L\'Égoïste',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-sack-dollar',
        description: 'Je reçois plus que je ne donne',
        condition: 'A le badge « Le Radin » mais reçoit beaucoup de points : plus d\'une fois et quart (125 %) les points d\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#9c27b0',
        requires: ['Le Radin']
    },
    {
        badge: 'Le Robin des Bois',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-hand-holding-dollar',
        description: 'Généreux malgré l\'oubli',
        condition: 'Fait partie des 25 % de votants les plus généreux, mais reçoit moins des trois quarts des points d\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#4caf50'
    },
    {
        badge: 'L\'Influenceur',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-bullhorn',
        description: 'Populaire et généreux',
        condition: 'A le badge « La Star » et fait partie de la moitié des votants les plus généreux.',
        color: '#ff9800',
        requires: ['La Star']
    },
    {
        badge: 'Le Clan',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-users',
        description: 'Ma famille et moi, c\'est pour la vie',
        condition: 'A à la fois les badges « Le Patriote » et « Le Chouchou de Famille ».',
        color: '#3f51b5',
        requires: ['Le Patriote', 'Le Chouchou de Famille']
    },
    {
        badge: 'Le Rebelle',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-dragon',
        description: 'Loin de ma famille, dans les deux sens',
        condition: 'A à la fois les badges « L\'Anticonformiste » et « Le Transfuge ».',
        color: '#00bcd4',
        requires: ['L\'Anticonformiste', 'Le Transfuge']
    },
    {
        badge: 'Le Fan Club',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-crown',
        description: 'J\'ai mes favoris et ils me le rendent',
        condition: 'A à la fois les badges « Le Sniper » et « Le Protégé ».',
        color: '#e91e63',
        requires: ['Le Sniper', 'Le Protégé']
    },
    {
        badge: 'Le Politique',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-balance-scale-right',
        description: 'Équilibre parfait donné/reçu',
        condition: 'A à la fois les badges « Le Diplomate » et « L\'Équilibré ».',
        color: '#4caf50',
        requires: ['Le Diplomate', 'L\'Équilibré']
    },
    {
        badge: 'Le Phénomène Total',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-meteor',
        description: 'La légende absolue des AGPA',
        condition: 'A le badge « Le Phénomène » et donne aussi beaucoup de points (badge « Le Mécène » ou parmi les 25 % de votants les plus généreux). Une seule personne par édition.',
        color: '#ffd700',
        requires: ['Le Phénomène']
    },
    {
        badge: 'Le Couple Parfait',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-ring',
        description: 'Amour inconditionnel et réciproque',
        condition: 'Vous et votre conjoint avez donné 2 points à toutes les photos de l\'autre. Le badge revient aux deux, en plus de vos autres badges.',
        color: '#e91e63',
        requires: ['L\'Amoureux Transi', 'Le Chéri(e) de Mon Cœur']
    },
    {
        badge: 'L\'Incompris',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-sad-tear',
        description: 'Je donne à tous mais personne ne me voit',
        condition: 'A le badge « Le Philanthrope » mais reçoit très peu de points : soit le badge « L\'Inconnu », soit moins d\'un tiers (35 %) des points d\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#9e9e9e',
        requires: ['Le Philanthrope']
    },
    {
        badge: 'Le Revenant',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-ghost',
        description: 'Peu présent mais marquant',
        condition: 'Vote très peu, moins d\'un tiers (35 %) des points d\'un votant typique de l\'édition (médiane des votes), mais reçoit plus de points qu\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#673ab7'
    },
    {
        badge: 'La Superstar',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-wand-magic-sparkles',
        description: 'Excellence en tout point',
        condition: 'Fait partie des 25 % qui donnent le plus de points et des 25 % qui en reçoivent le plus. Une seule personne par édition.',
        color: '#ff6f00'
    },
    {
        badge: 'Girl Power',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-venus',
        description: 'Engagement féministe total',
        condition: 'A à la fois les badges « Féministe Convaincu » et « La Coqueluche des Dames ».',
        color: '#9c27b0',
        requires: ['Féministe Convaincu', 'La Coqueluche des Dames']
    },

    // ===== BADGES COMBO - Progressifs (27 badges basés sur 3 ans) =====
    {
        badge: 'La Fusée',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-shuttle-space',
        description: 'Décollage spectaculaire',
        condition: 'Ses points ont au moins triplé en 3 ans.',
        color: '#ff5722'
    },
    {
        badge: 'Le Régulier',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-chart-line',
        description: 'Performance stable et constante',
        condition: 'Sur 3 ans, ses points varient de moins de 15 %, avec une moyenne d\'au moins 30 points par an.',
        color: '#4caf50'
    },
    {
        badge: 'Le Dinosaure',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-dragon',
        description: 'Les beaux jours sont derrière',
        condition: 'Ses points baissent chaque année pendant 3 ans, en partant d\'au moins 40 points.',
        color: '#795548'
    },
    {
        badge: 'Le Yoyo',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-arrows-up-down',
        description: 'Performance en montagnes russes',
        condition: 'Ses points alternent hausse et baisse d\'une année sur l\'autre, avec des écarts de plus de 50 %.',
        color: '#ff9800'
    },
    {
        badge: 'La Révélation',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-sun',
        description: 'De l\'ombre à la lumière',
        condition: 'Aucun point la première année, puis une forte progression les deux années suivantes.',
        color: '#9c27b0'
    },
    {
        badge: 'Le Vétéran',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-medal',
        description: 'Sur le podium tous les ans',
        condition: 'Au moins un podium chaque année pendant 3 ans.',
        color: '#ff6f00'
    },
    {
        badge: 'Le Sniper Temporel',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-bullseye',
        description: 'Spécialiste d\'une catégorie',
        condition: 'A gagné 2 ou 3 fois la même catégorie en 3 ans.',
        color: '#f44336'
    },
    {
        badge: 'Le Phoenix',
        type: 'combo',
        timing: 'progressive',
        icon: 'fab fa-phoenix-squadron',
        description: 'Renaît de ses cendres',
        condition: 'Ses points chutent de plus de moitié, puis remontent au-delà de 120 % du niveau de la première année.',
        color: '#e91e63'
    },
    {
        badge: 'Le Tsunami',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-water',
        description: 'Arrivée fracassante',
        condition: 'Aucun point la première année, puis au moins 2 AGPA d\'or l\'année suivante.',
        color: '#00bcd4'
    },
    {
        badge: 'Le Fidèle',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-handshake',
        description: 'Toujours présent, toujours actif',
        condition: 'Au moins 15 points chaque année pendant 3 ans.',
        color: '#607d8b'
    },
    {
        badge: 'Le Podium Addict',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-trophy',
        description: '5+ podiums sur 3 ans',
        condition: 'Au moins 5 podiums au total en 3 ans.',
        color: '#cddc39'
    },
    {
        badge: 'L\'Éclair',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-bolt',
        description: 'Retour fracassant',
        condition: 'Aucun point les deux premières années, puis au moins 40 points la troisième.',
        color: '#ffeb3b'
    },
    {
        badge: 'Le Collectionneur',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-medal',
        description: 'Collection complète',
        condition: 'Exactement un AGPA d\'or, un d\'argent et un de bronze dans la même édition.',
        color: '#9c27b0'
    },
    {
        badge: 'Le Perfectionniste',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-crown',
        description: 'Ors purs',
        condition: 'Au moins 2 AGPA d\'or, et aucune autre récompense, dans la même édition.',
        color: '#ffd700'
    },
    {
        badge: 'Le Monopole',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-chess-king',
        description: 'Quasi monopole',
        condition: 'Au moins 6 AGPA d\'or sur les 8 catégories dans la même édition.',
        color: '#ff6f00'
    },
    {
        badge: 'La Razzia',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-bullseye',
        description: 'Catégories dominées',
        condition: 'Une récompense dans au moins 4 catégories dans la même édition.',
        color: '#e91e63'
    },
    {
        badge: 'Le Triplé',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-fire',
        description: 'Triple or',
        condition: 'Au moins 3 AGPA d\'or dans la même édition.',
        color: '#ff9800'
    },
    {
        badge: 'Le Doublé',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-gem',
        description: 'Double argent',
        condition: 'Exactement 2 AGPA d\'argent dans la même édition.',
        color: '#c0c0c0'
    },
    {
        badge: 'Le Balayage Bronze',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-broom',
        description: 'Collection de bronze',
        condition: 'Au moins 4 AGPA de bronze dans la même édition.',
        color: '#cd7f32'
    },
    {
        badge: 'L\'Arc-en-ciel',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-rainbow',
        description: 'Palette complète',
        condition: 'Au moins 2 AGPA de chaque métal (or, argent et bronze) dans la même édition.',
        color: '#00bcd4'
    },
    {
        badge: 'L\'Alpiniste',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-mountain',
        description: 'Progression parfaite',
        condition: 'Bronze, puis argent, puis or dans la même catégorie, sur 3 années consécutives.',
        color: '#2196f3'
    },
    {
        badge: 'Le Constant',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-check-double',
        description: 'Régularité exemplaire',
        condition: 'Le même nombre d\'AGPA (au moins un) chaque année pendant 3 ans.',
        color: '#4caf50'
    },
    {
        badge: 'La Rédemption',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-redo',
        description: 'Retour victorieux',
        condition: 'Aucun AGPA une année, puis l\'or dans la même catégorie l\'année suivante.',
        color: '#ff5722'
    },
    {
        badge: 'La Pyramide',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-caret-up',
        description: 'Pattern parfait',
        condition: '1 AGPA d\'or, 2 d\'argent et 3 de bronze dans la même édition.',
        color: '#607d8b'
    },
    {
        badge: 'La Pyramide Inversée',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-caret-down',
        description: 'Pattern renversant',
        condition: '3 AGPA d\'or, 2 d\'argent et 1 de bronze dans la même édition.',
        color: '#3f51b5'
    },
    {
        badge: 'Le Symétrique',
        type: 'combo',
        timing: 'progressive',
        icon: 'fas fa-balance-scale',
        description: 'Équilibre parfait',
        condition: 'Autant d\'AGPA d\'or, d\'argent et de bronze dans la même édition.',
        color: '#009688'
    },

    // ===== BADGES COMPLÉMENTAIRES (31) : petits participants, comportements étonnants, titres, âge, famille, fidélité =====
    {
        badge: 'Le Spectateur',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-eye',
        description: 'Je ne participe pas, mais je soutiens !',
        condition: 'A voté sans soumettre de photos cette année.',
        color: '#78909c'
    },
    {
        badge: 'Le Pressé',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-stopwatch',
        description: 'Deux catégories, et au lit',
        condition: 'N\'a voté que dans une ou deux catégories.',
        color: '#8d6e63'
    },
    {
        badge: 'L\'Exigeant',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-gavel',
        description: 'Les 2 points, ça se mérite',
        condition: 'Au plus 10 % de ses votes sont à 2 points, tout en votant au moins autant qu\'un votant typique de l\'édition (médiane des votes).',
        color: '#5d4037'
    },
    {
        badge: 'Le Curieux',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-search',
        description: 'Un petit point pour tout le monde',
        condition: 'Fait partie des 25 % qui votent pour le plus de photographes différents, sans donner plus de points qu\'un votant typique de l\'édition (médiane des votes).',
        color: '#26a69a'
    },
    {
        badge: 'Le Visionnaire',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-binoculars',
        description: 'Je savais qui allait gagner',
        condition: 'Au moins la moitié de ses votes à 2 points (et au moins 3 votes) sont allés à des photos qui ont fini sur le podium.',
        color: '#7e57c2'
    },
    {
        badge: 'L\'Iconoclaste',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-random',
        description: 'J\'aime ce que les autres n\'aiment pas',
        condition: 'Fait partie des 10 % de votants qui ont le plus voté pour les photos que les autres ont le moins aimées.',
        color: '#ef6c00'
    },
    {
        badge: 'Le Défricheur',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-seedling',
        description: 'J\'ai vu ce que personne n\'a vu',
        condition: 'Seule personne à avoir voté pour au moins une photo.',
        color: '#66bb6a'
    },
    {
        badge: 'L\'Arbitre',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-balance-scale-left',
        description: 'Mon vote a fait la médaille',
        condition: 'Sans ses points, une photo médaillée serait passée derrière la suivante de sa catégorie.',
        color: '#3949ab'
    },
    {
        badge: 'L\'Obstiné',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-redo',
        description: 'Mes 2 points vont toujours au même endroit',
        condition: 'Concentre au moins 40 % de ses votes à 2 points (et au moins 4 votes) dans une même catégorie.',
        color: '#6d4c41'
    },
    {
        badge: 'L\'Impartial',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-hand-paper',
        description: 'Même mon conjoint n\'a pas eu de points',
        condition: 'Les photos de son conjoint reçoivent moins de la moitié de ses points habituels par photo.',
        color: '#455a64'
    },
    {
        badge: 'Le Traître',
        type: 'voter',
        timing: 'direct',
        icon: 'fas fa-mask',
        description: 'Ma famille ? Connais pas',
        condition: 'Donne plus de points à une autre famille qu\'à la sienne.',
        color: '#b71c1c'
    },
    {
        badge: 'Le Discret',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-user-secret',
        description: 'Peu de photos, mais remarquées',
        condition: 'Une ou deux photos seulement, qui ont reçu des votes.',
        color: '#90a4ae'
    },
    {
        badge: 'L\'Efficace',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-bolt',
        description: 'Peu de photos, beaucoup de points',
        condition: 'Au plus 4 photos, avec une moyenne de points par photo parmi les 25 % meilleures de l\'édition.',
        color: '#fbc02d'
    },
    {
        badge: 'Le Spécialiste',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-crosshairs',
        description: 'Une seule catégorie, la mienne',
        condition: 'Toutes ses photos sont dans la même catégorie.',
        color: '#00897b'
    },
    {
        badge: 'La Pépite',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-gem',
        description: 'Rare mais précieux',
        condition: 'Au plus 4 photos, dont une dans le premier quart du classement général.',
        color: '#00acc1'
    },
    {
        badge: 'Le Courageux',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-shield-alt',
        description: 'L\'important, c\'est de participer',
        condition: 'A participé en recevant moins de points qu\'un photographe typique de l\'édition (médiane des points reçus).',
        color: '#8e24aa'
    },
    {
        badge: 'Le Poète',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-feather-alt',
        description: 'Le roi des titres',
        condition: 'A reçu le plus de votes pour ses titres. Une seule personne par édition.',
        color: '#d81b60'
    },
    {
        badge: 'Le Conteur',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-book-open',
        description: 'Un titre vaut mille photos',
        condition: 'Une photo dans la seconde moitié du classement, mais dont le titre est dans le premier quart des titres les plus votés.',
        color: '#c2185b'
    },
    {
        badge: 'Le Laconique',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-comment-slash',
        description: 'Un titre, un mot',
        condition: 'Au moins la moitié de ses titres tiennent en un seul mot (avec au moins 2 photos).',
        color: '#757575'
    },
    {
        badge: 'Le Surdoué',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-child',
        description: 'Jeune et déjà au sommet',
        condition: 'Le photographe de moins de 18 ans qui a reçu le plus de points.',
        color: '#43a047'
    },
    {
        badge: 'Le Sage',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-hat-wizard',
        description: 'L\'expérience parle',
        condition: 'Le photographe de 60 ans ou plus qui a reçu le plus de points.',
        color: '#6a1b9a'
    },
    {
        badge: 'L\'Héritier',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-baby-carriage',
        description: 'L\'élève a dépassé le maître',
        condition: 'A reçu plus de points que ses parents qui participent.',
        color: '#f57c00'
    },
    {
        badge: 'Le Bizut',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-user-plus',
        description: 'Bienvenue aux AGPA !',
        condition: 'Première participation aux AGPA.',
        color: '#29b6f6'
    },
    {
        badge: 'Le Prodigue',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-undo',
        description: 'Le retour tant attendu',
        condition: 'Revient après au moins 2 ans sans participer.',
        color: '#5c6bc0'
    },
    {
        badge: 'Le Semi-Marathonien',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-running',
        description: '21 éditions sans en rater une',
        condition: 'A participé à 21 éditions d\'affilée. Tous ceux qui le remplissent le reçoivent.',
        color: '#ff7043'
    },
    {
        badge: 'Le Marathonien',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-medal',
        description: '42 éditions sans en rater une',
        condition: 'A participé à 42 éditions d\'affilée. Tous ceux qui le remplissent le reçoivent.',
        color: '#ffd700'
    },
    {
        badge: 'Le Dauphin',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-fish',
        description: 'Toujours l\'argent, jamais l\'or',
        condition: 'Au moins 2 AGPA d\'argent et aucun AGPA d\'or dans la même édition.',
        color: '#b0bec5'
    },
    {
        badge: 'L\'Éclectique',
        type: 'photographer',
        timing: 'direct',
        icon: 'fas fa-palette',
        description: 'Récompensé partout',
        condition: 'Des récompenses dans au moins 6 catégories différentes au fil des années, dont une cette année.',
        color: '#ab47bc'
    },
    {
        badge: 'Le Complice',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-user-friends',
        description: 'Tu me votes, je te vote',
        condition: 'Vous êtes chacun la personne à qui l\'autre donne le plus de points. Le badge revient aux deux, en plus de vos autres badges.',
        color: '#ec407a'
    },
    {
        badge: 'L\'Inséparable',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-link',
        description: 'Un couple de talent',
        condition: 'Vous et votre conjoint recevez chacun au moins autant de points qu\'un photographe typique de l\'édition (médiane des points reçus). Le badge revient aux deux, en plus de vos autres badges.',
        color: '#e91e63'
    },
    {
        badge: 'Le Patriarche',
        type: 'combo',
        timing: 'direct',
        icon: 'fas fa-tree',
        description: 'Trois générations sous mon aile',
        condition: 'Trois générations de sa famille participent la même année : ses enfants et ses petits-enfants. Tous les grands-parents concernés le reçoivent, en plus de leurs autres badges.',
        color: '#795548'
    }
];

/**
 * Récupère les métadonnées d'un badge par son nom
 */
export function getBadgeMetadata(badgeName) {
    return BADGES_METADATA.find(b => b.badge === badgeName);
}

/**
 * Titre affiché d'un badge, accordé au sexe de la personne
 * @param {string} badgeName nom du badge (forme masculine, qui sert d'identifiant)
 * @param {Record<string, string>} titles table nom masculin → titre affiché, fournie par l'API (badgeTitles)
 */
export function badgeDisplayName(badgeName, titles) {
    return titles?.[badgeName] ?? badgeName;
}

/**
 * Récupère tous les badges d'un type donné
 */
export function getBadgesByType(type) {
    return BADGES_METADATA.filter(b => b.type === type);
}

/**
 * Récupère tous les badges directs ou progressifs
 */
export function getBadgesByTiming(timing) {
    return BADGES_METADATA.filter(b => b.timing === timing);
}
