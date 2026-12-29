<template>
  <div class="p5">
    <PhaseHeader :phase="5" />

    <div
      v-if="isLoading"
      class="p5__loading"
    >
      <v-progress-circular
        indeterminate
        color="primary"
      />
    </div>

    <!-- Pas de résultats avant la remise des prix : la cérémonie peut commencer un peu en retard -->
    <nav
      v-else-if="isLive"
      class="p5-links"
      aria-label="Suivre la cérémonie"
    >
      <LinkCard
        :href="`/agpa/ceremony/${year}`"
        icon="fas fa-tv"
        title="Rejoindre la cérémonie"
        desc="Les résultats s'afficheront ici une fois la cérémonie terminée."
        featured
      />
    </nav>

    <template v-else-if="hasResults">
      <!-- Grands prix -->
      <h2 class="p5__heading">
        Les grands prix
      </h2>
      <GrandsPrix
        :photographer="photographerPrize"
        :photo="bestPhoto"
        :title="bestTitle"
        :categories="categoriesForTitles"
      />

      <!-- Lauréats par catégorie -->
      <h2
        v-if="winners.length"
        class="p5__heading"
      >
        Les lauréats par catégorie
      </h2>
      <section class="p5-winners">
        <LaureatCard
          v-for="w in winners"
          :key="w.categoryId"
          :category-id="w.categoryId"
          :title="w.title"
          :photo="w.photo"
          :to="`/agpa/archives/${year}/${w.categoryId}`"
        />
      </section>
    </template>

    <nav
      v-if="!isLoading && !isLive"
      class="p5-links"
      aria-label="Après la cérémonie"
    >
      <LinkCard
        :to="`/agpa/ceremony/${year}`"
        icon="fas fa-tv"
        title="Revivre la cérémonie"
        desc="La remise des prix, diapositive par diapositive."
        featured
      />
      <LinkCard
        :to="`/agpa/archives/${year}`"
        icon="fas fa-images"
        title="Voir toutes les photos"
        desc="Toutes les photos de l'édition, catégorie par catégorie."
      />
      <LinkCard
        to="/agpa/palmares"
        icon="fas fa-trophy"
        title="Le palmarès complet"
        desc="Le classement de tous les photographes, toutes éditions confondues."
      />
    </nav>
  </div>
</template>


<script>
import axios from 'axios';
import { mapState } from '../../stores/helpers';
import store from '../../stores/helpers';
import { fetchCeremonyLive } from '../../middleware/CeremonyLive';

import GrandsPrix from './components/GrandsPrix.vue';
import LaureatCard from './components/LaureatCard.vue';
import LinkCard from './components/LinkCard.vue';
import PhaseHeader from './components/PhaseHeader.vue';

// Rang des récompenses, de la plus haute à la plus basse
const AWARD_RANK = { diamond: 5, gold: 4, sylver: 3, bronze: 2, nominated: 1, honor: 0 };

// Le lauréat d'une catégorie : la récompense la plus haute
function topNominee(category) {
    if (!category || !Array.isArray(category.nominated) || category.nominated.length === 0) {
        return null;
    }
    return [...category.nominated].sort((a, b) => (AWARD_RANK[b.award] ?? -1) - (AWARD_RANK[a.award] ?? -1))[0];
}

export default {
    components: {
        GrandsPrix,
        LaureatCard,
        LinkCard,
        PhaseHeader
    },
    store,
    data: () => ({
        isLoading: false,
        isLive: false,
        ceremony: null,
        photographerPoints: null
    }),
    computed: {
        ...mapState([
            'agpaMeta'
        ]),
        year() {
            return this.agpaMeta ? this.agpaMeta.year : new Date().getFullYear();
        },
        categories() {
            return this.ceremony && this.ceremony.categories ? this.ceremony.categories : {};
        },
        bestPhotographer() {
            return topNominee(this.categories[-1]);
        },
        bestPhoto() {
            return topNominee(this.categories[-2]);
        },
        bestTitle() {
            return topNominee(this.categories[-3]);
        },
        photographerPrize() {
            const w = this.bestPhotographer;
            return w ? { userId: w.userId, username: w.username, points: this.photographerPoints } : null;
        },
        // Titres des catégories : ceux de la cérémonie, sinon ceux des métadonnées
        categoriesForTitles() {
            const meta = this.agpaMeta && this.agpaMeta.categories ? this.agpaMeta.categories : {};
            return { ...meta, ...this.categories };
        },
        winners() {
            const order = this.ceremony && Array.isArray(this.ceremony.categoriesOrders) ? this.ceremony.categoriesOrders : [];
            return order
                .map(id => ({ categoryId: id, title: this.categoryTitle(id), photo: topNominee(this.categories[id]) }))
                .filter(w => w.photo);
        },
        hasResults() {
            return !!(this.bestPhotographer || this.bestPhoto || this.bestTitle || this.winners.length);
        }
    },
    watch: {
        $route() {
            this.refresh();
        },
        'agpaMeta': function () {
            this.refresh();
        }
    },
    mounted () {
        if (this.agpaMeta) {
            this.refresh();
        } else {
            store.dispatch('initAGPA');
        }
        window.addEventListener('focus', this.onFocus);
    },
    beforeUnmount() {
        window.removeEventListener('focus', this.onFocus);
    },
    methods: {
        async refresh() {
            axios.get(`/api/agpa/close-edition`);
            this.isLoading = !this.ceremony;
            this.isLive = !!(await fetchCeremonyLive(this.year))?.live;
            if (this.isLive) {
                this.isLoading = false;
            } else {
                this.loadResults();
            }
        },
        // De retour de la cérémonie, ouverte dans un autre onglet
        onFocus() {
            if (this.isLive) {
                this.refresh();
            }
        },
        loadResults() {
            const year = this.year;
            this.isLoading = true;
            axios.get(`/api/agpa/ceremony/${year}`)
                .then(response => {
                    this.ceremony = response.data;
                    this.isLoading = false;
                    this.loadPhotographerPoints(year);
                })
                .catch(() => {
                    this.ceremony = null;
                    this.isLoading = false;
                });
        },
        // Points du meilleur photographe sur cette seule édition (palmarès glissant d'un an)
        loadPhotographerPoints(year) {
            const winner = this.bestPhotographer;
            this.photographerPoints = null;
            if (!winner) {
                return;
            }
            axios.get(`/api/agpa/palmares/sliding`, { params: { yearFrom: year, yearTo: year } })
                .then(response => {
                    const list = response.data && Array.isArray(response.data.palmares) ? response.data.palmares : [];
                    const entry = list.find(e => e.userId === winner.userId);
                    this.photographerPoints = entry ? entry.totalPoints : null;
                })
                .catch(() => {
                    this.photographerPoints = null;
                });
        },
        categoryTitle(id, fallback = "") {
            const cat = this.categories[id] || (this.agpaMeta && this.agpaMeta.categories ? this.agpaMeta.categories[id] : null);
            return cat && cat.title ? cat.title : fallback;
        }
    }
};
</script>


<style lang="scss" scoped>
@use '@/themes/gala' as *;

.p5 {
    padding-bottom: 48px;
}

.p5__loading {
    display: flex;
    justify-content: center;
    padding: 60px 0;
}

.p5__heading {
    @include gala-smallcaps(15px, .3em);
    display: flex;
    align-items: center;
    gap: 18px;
    max-width: 1136px;
    margin: 28px auto 22px;
    color: $gala-gold;
    font-weight: 500;

    &::before,
    &::after {
        content: '';
        flex: 1 1 auto;
        height: 1px;
        background: $gala-gold-line;
    }
}

// ---------------------------------------------------------------------------
// Lauréats par catégorie
// ---------------------------------------------------------------------------
.p5-winners {
    max-width: 1136px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 20px;
}

// ---------------------------------------------------------------------------
// Cartes de liens
// ---------------------------------------------------------------------------
.p5-links {
    max-width: 1136px;
    margin: 40px auto 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 20px;
}

// ---------------------------------------------------------------------------
// Largeurs intermédiaires et téléphone
// ---------------------------------------------------------------------------
@media (max-width: 1199.98px) {
    .p5__heading,
    .p5-winners,
    .p5-links {
        margin-left: 32px;
        margin-right: 32px;
    }
}

@include gala-mobile {
    .p5__heading {
        margin: 22px 16px 16px;
        font-size: 12px;
        gap: 12px;
    }

    .p5-winners {
        margin: 0 16px;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px 12px;
    }

    .p5-links {
        margin: 28px 16px 0;
        grid-template-columns: 1fr;
        gap: 12px;
    }
}
</style>
