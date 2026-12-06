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

      <div
        v-if="loading"
        class="family-book__state"
      >
        <v-progress-circular
          indeterminate
          color="#e2c06b"
        />
        Ouverture du livre...
      </div>
      <div
        v-else-if="error"
        class="family-book__state"
      >
        {{ error }}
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
        gap: 12px;
        padding: 60px 0;
        color: $gala-muted;
        font-style: italic;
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
        width: 30px;
        height: 30px;
        // Centré sur la hauteur des cadres (148 + 2 × 7 px)
        margin-top: calc((148px + 14px) / 2 - 15px);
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
</style>
