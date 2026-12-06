<template>
  <v-card class="family-book">
    <!-- En-tête -->
    <header class="family-book__header">
      <span class="family-book__badge">
        <i class="fas fa-book-open" />
      </span>
      <div class="family-book__heading">
        <div class="family-book__kicker">
          A.G.P.A. · Galerie des badges
        </div>
        <h2 class="family-book__title">
          Le livre de famille
        </h2>
      </div>
      <button
        type="button"
        class="gala-icon-btn"
        aria-label="Fermer"
        @click="$emit('close')"
      >
        <i class="fas fa-times" />
      </button>
    </header>

    <!-- Filtres -->
    <div class="family-book__filters">
      <div
        v-if="showViewToggle"
        class="family-book__seg family-book__views"
        role="group"
        aria-label="Vue de la galerie"
      >
        <button
          type="button"
          :aria-pressed="false"
          @click="$emit('update:view', 'all')"
        >
          Tous les badges
        </button>
        <button
          type="button"
          class="is-active"
          :aria-pressed="true"
        >
          Livre de famille
        </button>
      </div>
      <div
        class="family-book__seg family-book__families"
        role="group"
        aria-label="Famille"
      >
        <button
          v-for="option in families"
          :key="option.value"
          type="button"
          :class="{ 'is-active': family === option.value }"
          :aria-pressed="family === option.value"
          @click="selectFamily(option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <!-- Livre -->
    <div
      ref="body"
      class="family-book__body"
    >
      <div class="family-book__intro">
        <h3 class="family-book__family">
          La famille {{ familyName }}
        </h3>
        <p class="family-book__subtitle">
          Chacun avec son titre principal : le badge le plus rare obtenu sur les 3 dernières éditions
        </p>
      </div>

      <!-- Chargement : squelettes de portraits -->
      <div
        v-if="loading"
        class="family-book__skeleton"
        aria-busy="true"
        aria-label="Ouverture du livre"
      >
        <section
          v-for="row in 2"
          :key="row"
          class="generation"
        >
          <div class="generation__heading">
            <span class="generation__line" />
            <span class="generation__medal skeleton-shimmer" />
            <span class="skeleton-bar skeleton-shimmer" />
            <span class="generation__line" />
          </div>
          <div class="generation__households">
            <div
              v-for="n in 5"
              :key="n"
              class="skeleton-portrait"
            >
              <span class="skeleton-portrait__oval skeleton-shimmer" />
              <span class="skeleton-bar skeleton-shimmer" />
              <span class="skeleton-bar skeleton-bar--short skeleton-shimmer" />
            </div>
          </div>
        </section>
      </div>

      <!-- Erreur -->
      <div
        v-else-if="error"
        class="family-book__state"
      >
        <i class="fas fa-book family-book__state-icon" />
        {{ error }}
        <v-btn
          class="gala-btn gala-btn--secondary"
          @click="load"
        >
          Réessayer
        </v-btn>
      </div>

      <!-- Famille vide -->
      <div
        v-else-if="book && !sections.length"
        class="family-book__state family-book__state--empty"
      >
        <img
          src="/img/zaffa-notfound.png"
          alt=""
          class="family-book__zaffa"
        >
        <p>
          Le livre de la famille {{ familyName }} est encore vierge :
          personne n'y a encore sa place.
        </p>
      </div>

      <template v-else-if="book">
        <section
          v-for="section in sections"
          :key="section.key"
          class="generation"
        >
          <h4 class="generation__heading">
            <span class="generation__line" />
            <span class="generation__medal">
              <i
                v-if="section.icon"
                :class="section.icon"
              />
              <template v-else>{{ section.roman }}</template>
            </span>
            <span class="generation__label">{{ section.label }}</span>
            <span class="generation__line" />
          </h4>
          <div class="generation__households">
            <div
              v-for="household in section.households"
              :key="household.members.map(m => m.id).join('-')"
              class="household"
              :class="{ 'household--couple': household.members.length > 1 }"
            >
              <template
                v-for="(member, i) in household.members"
                :key="member.id"
              >
                <span
                  v-if="i > 0"
                  class="household__ring"
                  aria-hidden="true"
                >
                  <i class="fas fa-ring" />
                </span>
                <FamilyPortrait
                  :person="member"
                  :recent-from="recentFrom"
                  @select="$emit('select', $event)"
                />
              </template>
            </div>
          </div>
        </section>
      </template>
    </div>
  </v-card>
</template>

<script>
import axios from 'axios';
import FamilyPortrait from './FamilyPortrait.vue';
import { mapState } from '../../stores/helpers';
import { parseAxiosResponse } from '../../middleware/CommonHelper';
import { FAMILY_BOOK_FAMILIES, defaultFamily, familyLabel, generationLabel, toRoman } from '../../middleware/familyBook';

// Livres déjà chargés, par famille (le temps de la session : les titres ne changent qu'une fois par an)
const cache = new Map();

// Livre de famille : les membres de la famille par génération et par foyer, chacun avec son titre principal
export default {
    name: 'FamilyBook',
    components: { FamilyPortrait },
    props: {
        // Affiche la bascule « Tous les badges / Livre de famille » (admin)
        showViewToggle: { type: Boolean, default: false }
    },
    emits: ['close', 'update:view', 'select'],
    data: () => ({
        family: null,
        book: null,
        loading: false,
        error: ''
    }),
    computed: {
        ...mapState(['user']),
        families() {
            return FAMILY_BOOK_FAMILIES;
        },
        recentFrom() {
            return this.book?.last3Years?.[0] ?? null;
        },
        familyName() {
            return familyLabel(this.family);
        },
        sections() {
            if (!this.book) return [];
            const sections = this.book.generations.map(g => ({
                key: `g${g.index}`,
                roman: toRoman(g.index),
                label: generationLabel(g.index),
                households: g.households
            }));
            if (this.book.others?.length) {
                sections.push({ key: 'others', icon: 'fas fa-users', label: 'Autres membres', households: this.book.others });
            }
            return sections;
        }
    },
    created() {
        this.selectFamily(defaultFamily(this.user?.rootFamily));
    },
    methods: {
        selectFamily(family) {
            if (family === this.family) return;
            this.family = family;
            if (this.$refs.body) this.$refs.body.scrollTop = 0;
            this.load();
        },
        async load() {
            const family = this.family;
            this.error = '';
            if (cache.has(family)) {
                this.book = cache.get(family);
                return;
            }
            this.loading = true;
            this.book = null;
            try {
                const data = parseAxiosResponse(await axios.get(`/api/agpa/badges/family-book/${family}`));
                cache.set(family, data);
                // Ignore une réponse arrivée après un changement de famille
                if (family === this.family) this.book = data;
            } catch (err) {
                console.error('Erreur chargement du livre de famille:', err);
                if (family === this.family) this.error = 'Impossible d\'ouvrir le livre de cette famille.';
            } finally {
                if (family === this.family) this.loading = false;
            }
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.family-book {
    // Dimensions des portraits (cf. FamilyPortrait), réduites sur téléphone
    --portrait-frame-w: 118px;
    --portrait-frame-h: 148px;
    --portrait-frame-border: 7px;
    --portrait-title-size: 25px;
    --ring-size: 30px;
    @include gala-dialog;
    display: flex;
    flex-direction: column;
    height: min(900px, 92vh);
    overflow: hidden;

    &__header {
        @include gala-dialog-header;
    }

    &__badge {
        width: 46px;
        height: 46px;
        flex: 0 0 auto;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: $gala-gold-btn-gradient;
        color: $gala-btn-text;
        font-size: 19px;
        box-shadow: 0 0 12px rgba(226, 192, 107, .45);
    }

    &__heading {
        flex: 1 1 auto;
        min-width: 0;
    }

    &__kicker {
        @include gala-smallcaps(12px, .28em);
        color: $gala-gold;
    }

    &__title {
        @include gala-gold-text;
        font-family: $gala-font-script;
        font-weight: 700;
        font-size: 52px;
        line-height: 1;
        padding: .08em .1em .05em 0;
        white-space: nowrap;
    }

    &__filters {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px 12px;
        padding: 14px 22px 10px;
        position: relative;
        z-index: 1;
    }

    &__seg {
        @include gala-segmented(40px);
    }

    &__families {
        margin-left: auto;
    }

    &__body {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 8px 22px 28px;
        position: relative;
        z-index: 1;
    }

    &__intro {
        text-align: center;
        margin: 4px 0 10px;
    }

    &__family {
        @include gala-gold-text;
        font-family: $gala-font-script;
        font-weight: 700;
        font-size: 56px;
        line-height: 1.05;
        padding: 0 .1em;
    }

    &__subtitle {
        font-family: $gala-font-serif;
        font-style: italic;
        font-size: 17px;
        color: $gala-silver;
        margin: 2px auto 0;
        max-width: 560px;
    }

    &__state {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 14px;
        padding: 50px 0;
        color: $gala-muted;
        font-family: $gala-font-serif;
        font-style: italic;
        font-size: 18px;
        text-align: center;

        p {
            max-width: 420px;
            margin: 0;
        }
    }

    &__state-icon {
        font-size: 34px;
        color: rgba(226, 192, 107, .45);
    }

    &__zaffa {
        width: 150px;
        height: auto;
        filter: drop-shadow(0 8px 18px rgba(0, 0, 0, .5));
    }
}

// Squelettes de chargement : ovales dorés qui scintillent
.skeleton-shimmer {
    background: linear-gradient(100deg, rgba(226, 192, 107, .10) 30%, rgba(246, 220, 142, .28) 50%, rgba(226, 192, 107, .10) 70%);
    background-size: 220% 100%;
    animation: family-book-shimmer 1.4s ease-in-out infinite;

    @media (prefers-reduced-motion: reduce) {
        animation: none;
    }
}

@keyframes family-book-shimmer {
    from { background-position: 120% 0; }
    to { background-position: -120% 0; }
}

.skeleton-bar {
    display: block;
    width: 110px;
    height: 14px;
    border-radius: 4px;

    &--short {
        width: 60px;
        height: 10px;
    }
}

.skeleton-portrait {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    width: calc(var(--portrait-frame-w) + 2 * var(--portrait-frame-border) + 24px);

    &__oval {
        display: block;
        width: calc(var(--portrait-frame-w) + 2 * var(--portrait-frame-border));
        height: calc(var(--portrait-frame-h) + 2 * var(--portrait-frame-border));
        border-radius: 50%;
        border: 2px solid rgba(226, 192, 107, .3);
        margin-bottom: 4px;
    }
}

// Une génération : intertitre entre deux filets dorés, puis les foyers centrés
.generation {
    margin-top: 26px;

    &__heading {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 18px;
    }

    &__line {
        flex: 1 1 0;
        min-width: 16px;
        height: 1px;
        background: linear-gradient(90deg, transparent, rgba(226, 192, 107, .7));

        &:last-child {
            background: linear-gradient(90deg, rgba(226, 192, 107, .7), transparent);
        }
    }

    &__medal {
        width: 40px;
        height: 40px;
        flex: 0 0 auto;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: 1px solid $gala-border-strong;
        background: radial-gradient(circle at 50% 30%, #3a3c42, #1c1d21);
        box-shadow: 0 0 10px rgba(226, 192, 107, .3), inset 0 0 0 3px rgba(226, 192, 107, .12);
        color: $gala-gold-light;
        font-family: $gala-font-serif;
        font-weight: 700;
        font-size: 17px;
        font-variant-numeric: lining-nums;
        letter-spacing: .02em;

        i {
            font-size: 15px;
        }
    }

    &__label {
        flex: 0 1 auto;
        min-width: 0;
        font-family: $gala-font-serif;
        font-weight: 600;
        font-size: 20px;
        letter-spacing: .04em;
        color: $gala-ivory;
        text-align: center;
    }

    &__households {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        align-items: flex-start;
        gap: 22px 18px;
    }
}

// Un foyer ; un couple est réuni dans un cartouche léger, séparé par une alliance
.household {
    display: flex;
    align-items: flex-start;
    min-width: 0;
    padding: 14px 6px;

    &--couple {
        border: 1px solid rgba(226, 192, 107, .18);
        background: rgba(255, 255, 255, .025);
        border-radius: 12px;
    }

    &__ring {
        flex: 0 0 auto;
        width: var(--ring-size);
        height: var(--ring-size);
        // Centré sur la hauteur des cadres
        margin-top: calc((var(--portrait-frame-h) + 2 * var(--portrait-frame-border) - var(--ring-size)) / 2);
        margin-inline: -8px;
        position: relative;
        z-index: 1;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: $gala-gold-btn-gradient;
        color: $gala-btn-text;
        font-size: 12px;
        box-shadow: 0 0 0 1px #2a1d00, 0 0 10px rgba(226, 192, 107, .45);
    }
}

// Téléphone : plein écran, bascules sur toute la largeur, environ 3 portraits par ligne
@include gala-mobile {
    .family-book {
        --portrait-frame-w: 84px;
        --portrait-frame-h: 106px;
        --portrait-frame-border: 5px;
        --portrait-title-size: 20px;
        --portrait-plate-size: 12px;
        --portrait-gutter: 12px;
        --ring-size: 24px;
        height: 100%;
        border-radius: 0 !important;
        border-left: none !important;
        border-right: none !important;

        &::after {
            display: none;
        }

        &__header {
            padding: 12px 14px 10px;
            gap: 10px;
        }

        &__badge {
            width: 38px;
            height: 38px;
            font-size: 16px;
        }

        &__kicker {
            font-size: 10px;
            letter-spacing: .18em;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        &__title {
            font-size: 38px;
        }

        &__filters {
            padding: 10px 12px 6px;
            gap: 8px;
        }

        &__seg {
            flex: 1 1 100%;

            > button {
                flex: 1 1 0;
                min-width: 0;
                padding: 0 6px;
                font-size: 14px;
            }
        }

        &__families {
            margin-left: 0;
        }

        &__body {
            padding: 4px 10px 22px;
        }

        &__family {
            font-size: 42px;
        }

        &__subtitle {
            font-size: 15px;
        }
    }

    .generation {
        margin-top: 20px;

        &__heading {
            gap: 10px;
            margin-bottom: 12px;
        }

        &__medal {
            width: 34px;
            height: 34px;
            font-size: 15px;
        }

        &__label {
            font-size: 17px;
        }

        &__households {
            gap: 12px 6px;
        }
    }

    .household {
        padding: 10px 2px;

        &__ring {
            margin-inline: -6px;
            font-size: 10px;
        }
    }

    .skeleton-portrait {
        width: calc(var(--portrait-frame-w) + 2 * var(--portrait-frame-border) + 12px);

        &:nth-child(n + 4) {
            display: none;
        }
    }

    .skeleton-bar {
        width: 80px;
    }
}
</style>
