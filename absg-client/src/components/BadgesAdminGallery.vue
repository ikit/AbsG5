<template>
  <v-dialog
    v-model="show"
    max-width="1200px"
    :fullscreen="isMobile"
    :transition="isMobile ? 'dialog-bottom-transition' : undefined"
    class="gala-dialog-blur gallery-overlay"
    scrollable
  >
    <FamilyBook
      v-if="currentView === 'book'"
      :show-view-toggle="isAdmin"
      @close="show = false"
      @update:view="currentView = $event"
      @select="$emit('select-person', $event)"
    />
    <v-card
      v-else
      class="gallery"
    >
      <!-- En-tête -->
      <header class="gallery__header">
        <span class="gallery__badge">
          <i class="fas fa-images" />
        </span>
        <div class="gallery__heading">
          <div class="gallery__kicker">
            A.G.P.A. <span class="admin-tag">Admin</span>
          </div>
          <h2 class="gallery__title">
            Galerie des badges
          </h2>
        </div>
        <button
          type="button"
          class="gala-icon-btn"
          aria-label="Fermer"
          @click="show = false"
        >
          <i class="fas fa-times" />
        </button>
      </header>

      <!-- Filtres -->
      <div class="gallery__filters">
        <div
          class="gallery__seg gallery__views"
          role="group"
          aria-label="Vue de la galerie"
        >
          <button
            type="button"
            class="is-active"
            :aria-pressed="true"
          >
            Tous les badges
          </button>
          <button
            type="button"
            :aria-pressed="false"
            @click="currentView = 'book'"
          >
            Livre de famille
          </button>
        </div>
        <v-text-field
          v-model="search"
          prepend-inner-icon="fas fa-search"
          placeholder="Mot-clé (nom, devise, condition)"
          variant="solo"
          flat
          single-line
          hide-details
          clearable
          density="compact"
          class="gallery__field gallery__search"
        />
        <v-autocomplete
          v-model="personId"
          :items="people"
          item-title="username"
          item-value="userId"
          placeholder="Personne"
          prepend-inner-icon="fas fa-user"
          variant="solo"
          flat
          clearable
          hide-details
          density="compact"
          class="gallery__field gallery__person"
        >
          <template #item="{ props, item }">
            <v-list-item
              v-bind="props"
              :title="item.raw.username"
            >
              <template #prepend>
                <img
                  :src="avatarUrl(item.raw.userId)"
                  alt=""
                  class="gallery__person-avatar"
                >
              </template>
            </v-list-item>
          </template>
          <template #selection="{ item }">
            <span class="gallery__person-selection">
              <img
                :src="avatarUrl(item.raw.userId)"
                alt=""
                class="gallery__person-avatar gallery__person-avatar--small"
              >
              {{ item.raw.username }}
            </span>
          </template>
        </v-autocomplete>
        <div
          class="gallery__seg"
          role="group"
          aria-label="Type de badge"
        >
          <button
            v-for="option in typeOptions"
            :key="option.value"
            type="button"
            :class="{ 'is-active': type === option.value }"
            :aria-pressed="type === option.value"
            @click="type = option.value"
          >
            {{ option.label }}
          </button>
        </div>
      </div>
      <div class="gallery__count">
        {{ counts.total }} badge{{ counts.total > 1 ? 's' : '' }}
        · {{ counts.obtained }} obtenu{{ counts.obtained > 1 ? 's' : '' }} au moins une fois
        · {{ counts.never }} jamais obtenu{{ counts.never > 1 ? 's' : '' }}
      </div>

      <!-- Grille -->
      <div class="gallery__body">
        <div
          v-if="loading"
          class="gallery__state"
        >
          <v-progress-circular
            indeterminate
            color="#e2c06b"
          />
          Chargement des badges...
        </div>
        <div
          v-else-if="error"
          class="gallery__state"
        >
          {{ error }}
        </div>
        <div
          v-else-if="!filteredBadges.length"
          class="gallery__state"
        >
          Aucun badge ne correspond à ces filtres.
        </div>
        <div
          v-else
          class="gallery__grid"
        >
          <BadgeCard
            v-for="badge in filteredBadges"
            :key="badge.badge"
            :badge="badge"
            :holders="holders[badge.badge] || []"
            :users="usersById"
            :feminine-titles="feminineTitles"
            :person-id="personId"
            :compact="isMobile"
          />
        </div>
      </div>

      <footer class="gallery__footer">
        <v-btn
          class="gala-btn"
          @click="show = false"
        >
          Fermer
        </v-btn>
      </footer>
    </v-card>
  </v-dialog>
</template>

<script>
import axios from 'axios';
import BadgeCard from './BadgeCard.vue';
import FamilyBook from './badges/FamilyBook.vue';
import { BADGES_METADATA } from '../middleware/badgesMetadata';
import { parseAxiosResponse } from '../middleware/CommonHelper';

const TYPE_ORDER = { voter: 0, photographer: 1, combo: 2 };

// Normalise un texte pour la recherche : minuscules, sans accents
function normalize(text) {
    return (text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Galerie des badges, en deux vues :
// - « Tous les badges » (admin) : chaque badge, sa condition et qui l'a obtenu ;
// - « Livre de famille » (tous) : les membres d'une famille par génération, avec leur titre principal.
export default {
    name: 'BadgesAdminGallery',
    components: { BadgeCard, FamilyBook },
    props: {
        modelValue: { type: Boolean, default: false },
        // Vue affichée à l'ouverture : 'all' (tous les badges) ou 'book' (livre de famille)
        view: { type: String, default: 'all' },
        isAdmin: { type: Boolean, default: false }
    },
    emits: ['update:modelValue', 'select-person'],
    data: () => ({
        currentView: 'book',
        loading: false,
        loaded: false,
        error: '',
        search: '',
        personId: null,
        type: 'all',
        people: [],
        holders: {},
        feminineTitles: {},
        typeOptions: [
            { value: 'all', label: 'Tous' },
            { value: 'voter', label: 'Votant' },
            { value: 'photographer', label: 'Photographe' },
            { value: 'combo', label: 'Combo' }
        ]
    }),
    computed: {
        show: {
            get() { return this.modelValue; },
            set(value) { this.$emit('update:modelValue', value); }
        },
        isMobile() {
            return this.$vuetify.display.smAndDown;
        },
        usersById() {
            return Object.fromEntries(this.people.map(u => [u.userId, u]));
        },
        allBadges() {
            return [...BADGES_METADATA].sort((a, b) => TYPE_ORDER[a.type] - TYPE_ORDER[b.type]);
        },
        filteredBadges() {
            const words = normalize(this.search).split(/\s+/).filter(Boolean);
            return this.allBadges.filter(badge => {
                if (this.type !== 'all' && badge.type !== this.type) return false;
                if (this.personId && !(this.holders[badge.badge] || []).some(h => h.userId === this.personId)) return false;
                if (!words.length) return true;
                const haystack = normalize([badge.badge, this.feminineTitles[badge.badge], badge.description, badge.condition].join(' '));
                return words.every(word => haystack.includes(word));
            });
        },
        counts() {
            const obtained = this.filteredBadges.filter(b => (this.holders[b.badge] || []).length).length;
            return { total: this.filteredBadges.length, obtained, never: this.filteredBadges.length - obtained };
        }
    },
    watch: {
        modelValue: {
            immediate: true,
            handler(open) {
                // La vue « Tous les badges » est réservée aux admins
                if (open) this.currentView = this.isAdmin ? this.view : 'book';
                this.loadIfNeeded();
            }
        },
        currentView() {
            this.loadIfNeeded();
        }
    },
    methods: {
        loadIfNeeded() {
            if (this.modelValue && this.currentView === 'all' && this.isAdmin && !this.loaded && !this.loading) this.load();
        },
        async load() {
            this.loading = true;
            this.error = '';
            try {
                const data = parseAxiosResponse(await axios.get('/api/agpa/badges/holders'));
                this.people = data?.users || [];
                this.holders = data?.holders || {};
                this.feminineTitles = data?.feminineTitles || {};
                this.loaded = true;
            } catch (err) {
                console.error('Erreur chargement galerie des badges:', err);
                this.error = 'Impossible de charger les badges.';
            } finally {
                this.loading = false;
            }
        },
        avatarUrl(userId) {
            return `/files/avatars/${String(userId).padStart(3, '0')}.png`;
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.gallery {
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
        display: flex;
        align-items: center;
        gap: 8px;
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
        padding: 14px 22px 6px;
        position: relative;
        z-index: 1;
    }

    &__field {
        :deep(.v-field) {
            border-radius: 999px;
            border: 1px solid $gala-border-soft;
            background: linear-gradient(180deg, #26272b, #1c1d21);
            --v-input-control-height: 40px;
        }

        :deep(.v-field__input) {
            min-height: 38px;
            padding-top: 0;
            padding-bottom: 0;
            align-items: center;
            color: $gala-ivory;
        }

        :deep(.v-field__input input) {
            align-self: center;
            margin: 0;
        }

        :deep(.v-field__prepend-inner),
        :deep(.v-field__append-inner),
        :deep(.v-field__clearable) {
            align-items: center;
            padding-top: 0;
        }

        :deep(.v-field__prepend-inner .v-icon) {
            color: $gala-gold;
            opacity: 1;
            font-size: 14px;
        }
    }

    &__search {
        flex: 1 1 260px;
        min-width: 0;
    }

    &__person {
        flex: 0 1 240px;
        min-width: 180px;
    }

    &__person-avatar {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        object-fit: cover;
        border: 1px solid $gala-gold;
        margin-right: 10px;

        &--small {
            width: 22px;
            height: 22px;
            margin-right: 6px;
        }
    }

    &__person-selection {
        display: inline-flex;
        align-items: center;
        white-space: nowrap;
    }

    &__seg {
        @include gala-segmented(40px);
    }

    &__views {
        flex: 0 0 auto;
    }

    &__count {
        padding: 6px 22px 10px;
        font-size: 13px;
        color: $gala-silver;
        position: relative;
        z-index: 1;
    }

    &__body {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        padding: 6px 22px 18px;
        position: relative;
        z-index: 1;
    }

    &__grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
        align-items: start;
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

    &__footer {
        display: flex;
        justify-content: flex-end;
        padding: 12px 22px 18px;
        border-top: 1px solid rgba(226, 192, 107, .22);
        position: relative;
        z-index: 1;
    }
}

.admin-tag {
    display: inline-flex;
    align-items: center;
    height: 18px;
    padding: 0 7px;
    border-radius: 999px;
    background: $gala-gold-btn-gradient;
    color: $gala-btn-text;
    font-family: $gala-font-sans;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .1em;
}

@include gala-mobile {
    .gallery {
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

        &__title {
            font-size: 38px;
        }

        &__filters {
            padding: 10px 12px 4px;
            gap: 8px;
        }

        &__search,
        &__person {
            flex: 1 1 100%;
        }

        &__seg {
            flex: 1 1 100%;

            > button {
                flex: 1 1 auto;
                padding: 0 8px;
                font-size: 13px;
            }
        }

        &__count {
            padding: 4px 12px 8px;
            font-size: 12px;
        }

        &__body {
            padding: 4px 12px 14px;
        }

        &__grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 10px;
        }

        &__footer {
            justify-content: center;
            padding: 10px 14px 14px;
        }
    }
}
</style>

<style lang="scss">
// Plein écran sous la barre du haut sur téléphone (le contenu est téléporté hors du composant)
.gallery-overlay.v-dialog--fullscreen > .v-overlay__content {
  top: var(--gala-appbar-h);
  height: calc(100% - var(--gala-appbar-h));
  max-height: calc(100% - var(--gala-appbar-h));
}
</style>
