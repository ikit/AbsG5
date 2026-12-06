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

    <template v-else-if="hasResults">
      <!-- Grands prix -->
      <h2 class="p5__heading">
        Les grands prix
      </h2>
      <section class="p5-podium">
        <!-- Meilleur photographe -->
        <article
          v-if="bestPhotographer"
          class="p5-prize p5-prize--side p5-prize--photographer"
        >
          <div class="p5-prize__kicker">
            {{ categoryTitle(-1, "Meilleur photographe") }}
          </div>
          <img
            :src="avatarUrl(bestPhotographer.userId)"
            :alt="bestPhotographer.username"
            class="p5-prize__avatar"
          >
          <div class="p5-prize__name">
            {{ bestPhotographer.username }}
          </div>
          <div
            v-if="photographerPoints !== null"
            class="p5-prize__points"
          >
            <span class="p5-prize__points-value">{{ photographerPoints }}</span> points
          </div>
        </article>

        <!-- Meilleure photo -->
        <article
          v-if="bestPhoto"
          class="p5-prize p5-prize--center"
        >
          <div class="p5-prize__kicker">
            {{ categoryTitle(-2, "Meilleure photo") }}
          </div>
          <div class="p5-prize__photo">
            <img
              :src="photoUrl(bestPhoto)"
              :alt="bestPhoto.title"
            >
          </div>
          <div class="p5-prize__title">
            {{ bestPhoto.title }}
          </div>
          <div class="p5-prize__meta">
            <span class="p5-prize__author">{{ bestPhoto.username }}</span>
            <span
              v-if="bestPhoto.categoryId > 0"
              class="p5-prize__cat"
              :class="`gala-cat-${bestPhoto.categoryId}`"
            >{{ categoryTitle(bestPhoto.categoryId) }}</span>
          </div>
        </article>

        <!-- Meilleur titre -->
        <article
          v-if="bestTitle"
          class="p5-prize p5-prize--side p5-prize--title"
        >
          <div class="p5-prize__kicker">
            {{ categoryTitle(-3, "Meilleur titre") }}
          </div>
          <blockquote class="p5-prize__quote">
            «&nbsp;{{ bestTitle.title }}&nbsp;»
          </blockquote>
          <div class="p5-prize__name">
            {{ bestTitle.username }}
          </div>
        </article>
      </section>

      <!-- Lauréats par catégorie -->
      <h2
        v-if="winners.length"
        class="p5__heading"
      >
        Les lauréats par catégorie
      </h2>
      <section class="p5-winners">
        <router-link
          v-for="w in winners"
          :key="w.categoryId"
          :to="`/agpa/archives/${year}/${w.categoryId}`"
          class="p5-winner"
        >
          <img
            :src="`/img/agpa/cupesMaxi/c${w.categoryId}.png`"
            alt=""
            class="p5-winner__cup"
          >
          <div class="p5-winner__photo">
            <img
              :src="photoUrl(w.photo)"
              :alt="w.photo.title"
              loading="lazy"
            >
          </div>
          <div class="p5-winner__body">
            <div
              class="p5-winner__cat"
              :class="`gala-cat-${w.categoryId}`"
            >
              {{ w.title }}
            </div>
            <div class="p5-winner__title">
              {{ w.photo.title }}
            </div>
            <div class="p5-winner__author">
              {{ w.photo.username }}
            </div>
          </div>
        </router-link>
      </section>
    </template>

    <nav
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
        LinkCard,
        PhaseHeader
    },
    store,
    data: () => ({
        isLoading: false,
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
    },
    methods: {
        refresh() {
            axios.get(`/api/agpa/close-edition`);
            this.loadResults();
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
        },
        photoUrl(photo) {
            return `/files/agpa/${photo.year}/mini/${photo.filename}`;
        },
        avatarUrl(userId) {
            return `/files/avatars/${String(userId).padStart(3, "0")}.png`;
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
// Podium des grands prix
// ---------------------------------------------------------------------------
.p5-podium {
    max-width: 1136px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.45fr) minmax(0, 1fr);
    grid-template-areas: "left center right";
    gap: 22px;
    // Les cartes latérales s'étirent sur la même hauteur, plus basse que le centre
    align-items: stretch;
}

.p5-prize {
    @include gala-card(false);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 24px 22px;
    min-width: 0;
}

.p5-prize--side {
    margin-top: 56px;
    justify-content: center;
}

.p5-prize--photographer {
    grid-area: left;
}

.p5-prize--center {
    @include gala-double-frame;
    grid-area: center;
    border-color: $gala-border-strong;
    box-shadow: $gala-card-shadow, 0 0 26px rgba(226, 192, 107, .3);
    padding: 26px 26px 24px;
}

.p5-prize--title {
    grid-area: right;
}

.p5-prize__kicker {
    @include gala-smallcaps(13px, .24em);
    color: $gala-gold;
    margin-bottom: 16px;
}

.p5-prize--center .p5-prize__kicker {
    font-size: 15px;
}

.p5-prize__avatar {
    width: 96px;
    height: 96px;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid $gala-gold;
    box-shadow: 0 0 0 4px rgba(226, 192, 107, .18), 0 0 18px rgba(226, 192, 107, .4);
    background: $gala-field-bg;
}

.p5-prize__name {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 26px;
    line-height: 1.2;
    color: $gala-ivory;
    margin-top: 14px;
}

.p5-prize__points {
    @include gala-smallcaps(12px, .2em);
    color: $gala-muted;
    margin-top: 4px;
}

.p5-prize__points-value {
    @include gala-gold-text;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 30px;
    letter-spacing: 0;
    font-variant-numeric: lining-nums;
}

.p5-prize__photo {
    position: relative;
    z-index: 1;
    width: 100%;
    aspect-ratio: 4 / 3;
    background: $gala-photo-bg;
    border: 1px solid $gala-border-soft;
    border-radius: 4px;
    overflow: hidden;

    img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
    }
}

.p5-prize__title {
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 600;
    font-size: 28px;
    line-height: 1.2;
    color: $gala-ivory;
    margin-top: 16px;
}

.p5-prize__meta {
    display: flex;
    align-items: baseline;
    justify-content: center;
    flex-wrap: wrap;
    gap: 4px 14px;
    margin-top: 4px;
}

.p5-prize__author {
    @include gala-smallcaps(13px, .2em);
    color: $gala-silver-2;
}

.p5-prize__cat {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 30px;
    line-height: 1;
}

.p5-prize__quote {
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 500;
    font-size: 30px;
    line-height: 1.25;
    color: $gala-gold-light;
    margin: 0;
    overflow-wrap: anywhere;
}

// ---------------------------------------------------------------------------
// Lauréats par catégorie
// ---------------------------------------------------------------------------
.p5-winners {
    max-width: 1136px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 34px 22px;
    // Place pour les coupes qui débordent du haut des cartes
    padding-top: 14px;
}

.p5-winner {
    @include gala-card(true);
    position: relative;
    display: flex;
    flex-direction: column;
    color: $gala-ivory;
    text-decoration: none;
    padding: 8px;
}

// La coupe déborde du coin supérieur droit de la carte
.p5-winner__cup {
    position: absolute;
    z-index: 2;
    top: -22px;
    right: -14px;
    width: 64px;
    height: auto;
    filter: drop-shadow(0 4px 8px rgba(0, 0, 0, .6));
    pointer-events: none;
}

.p5-winner__photo {
    aspect-ratio: 4 / 3;
    background: $gala-photo-bg;
    border-radius: 3px;
    overflow: hidden;

    img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        transition: transform .3s ease;
    }
}

.p5-winner:hover .p5-winner__photo img {
    transform: scale(1.03);
}

.p5-winner__body {
    padding: 10px 6px 6px;
    min-width: 0;
}

.p5-winner__cat {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 32px;
    line-height: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.p5-winner__title {
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 600;
    font-size: 19px;
    line-height: 1.2;
    margin-top: 4px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.p5-winner__author {
    @include gala-smallcaps(11.5px, .2em);
    color: $gala-muted;
    margin-top: 2px;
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
    .p5-podium,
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

    // Le centre passe au-dessus, les deux cartes latérales côte à côte
    .p5-podium {
        margin: 0 16px;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        grid-template-areas:
            "center center"
            "left right";
        gap: 12px;
    }

    .p5-prize {
        padding: 18px 12px;
    }

    .p5-prize--side {
        margin-top: 0;
        justify-content: flex-start;
    }

    .p5-prize--center {
        padding: 18px 14px 16px;
    }

    .p5-prize__kicker {
        font-size: 10.5px;
        letter-spacing: .14em;
        margin-bottom: 12px;
    }

    .p5-prize--center .p5-prize__kicker {
        font-size: 12px;
    }

    .p5-prize__avatar {
        width: 72px;
        height: 72px;
    }

    .p5-prize__name {
        font-size: 21px;
        margin-top: 10px;
    }

    .p5-prize__title {
        font-size: 24px;
    }

    .p5-prize__quote {
        font-size: 22px;
    }

    .p5-winners {
        margin: 0 16px;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 26px 12px;
    }

    .p5-winner {
        padding: 6px;
    }

    .p5-winner__cup {
        width: 48px;
        top: -16px;
        right: -8px;
    }

    .p5-winner__body {
        padding: 8px 4px 4px;
    }

    .p5-winner__cat {
        font-size: 26px;
    }

    .p5-winner__title {
        font-size: 16px;
    }

    .p5-winner__author {
        font-size: 10px;
        letter-spacing: .14em;
    }

    .p5-links {
        margin: 28px 16px 0;
        grid-template-columns: 1fr;
        gap: 12px;
    }
}
</style>
