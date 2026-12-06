<template>
  <v-dialog
    v-model="show"
    max-width="1320px"
    :fullscreen="isMobile"
    :transition="isMobile ? 'dialog-bottom-transition' : undefined"
    class="gala-dialog-blur honors-dialog-overlay"
    scrollable
  >
    <v-card class="honors-dialog">
      <!-- En-tête -->
      <header class="honors-dialog__header">
        <span class="honors-dialog__badge">
          <i class="fas fa-landmark" />
        </span>
        <div class="honors-dialog__heading">
          <div class="honors-dialog__kicker">
            A.G.P.A.
          </div>
          <h2 class="honors-dialog__title">
            Salle des honneurs
          </h2>
          <div
            v-if="participantName"
            class="honors-dialog__name"
          >
            {{ participantName }}
          </div>
        </div>
        <v-autocomplete
          v-model="selectedId"
          :items="participants"
          item-title="username"
          item-value="id"
          placeholder="Participant"
          prepend-inner-icon="fas fa-user"
          variant="solo"
          flat
          hide-details
          density="compact"
          aria-label="Choisir un participant"
          class="honors-dialog__field"
        >
          <template #item="{ props, item }">
            <v-list-item
              v-bind="props"
              :title="item.raw.username"
            >
              <template #prepend>
                <img
                  :src="avatarUrl(item.raw.id)"
                  alt=""
                  class="honors-dialog__avatar"
                >
              </template>
            </v-list-item>
          </template>
          <template #selection="{ item }">
            <span class="honors-dialog__selection">
              <img
                :src="avatarUrl(item.raw.id)"
                alt=""
                class="honors-dialog__avatar honors-dialog__avatar--small"
              >
              {{ item.raw.username }}
            </span>
          </template>
        </v-autocomplete>
        <button
          type="button"
          class="gala-icon-btn honors-dialog__close"
          aria-label="Fermer"
          @click="show = false"
        >
          <i class="fas fa-times" />
        </button>
      </header>

      <div class="honors-dialog__body">
        <div
          v-if="loading"
          class="honors-dialog__state"
        >
          <v-progress-circular
            indeterminate
            color="#e2c06b"
          />
        </div>
        <div
          v-else-if="error"
          class="honors-dialog__state"
        >
          <i class="fas fa-exclamation-triangle" />
          {{ error }}
        </div>
        <div
          v-else-if="!editions.length"
          class="honors-dialog__state"
        >
          <i class="far fa-smile" />
          Pas encore de photo primée ni nominée.
        </div>
        <template v-else>
          <section
            v-for="edition in editions"
            :key="edition.year"
            class="honors-edition"
          >
            <header class="honors-edition__head">
              <span class="honors-edition__year">{{ edition.year }}</span>
              <span class="honors-edition__summary">
                <span class="honors-edition__points">
                  {{ edition.points }} point{{ edition.points > 1 ? 's' : '' }}
                </span>
                <AwardBadges :awards="edition.medals" />
              </span>
            </header>
            <div class="honors-edition__photos">
              <HonorsFigure
                v-for="(photo, index) in edition.photos"
                :key="photo.id"
                :photo="photo"
                :featured="index === 0"
                @open="openPhoto(edition, index)"
              />
            </div>
          </section>
        </template>
      </div>

      <footer class="honors-dialog__footer">
        <p class="honors-dialog__note">
          Une ligne par édition, de la plus récente à la plus ancienne ; dans chaque ligne, de la photo la plus primée à la moins primée.
        </p>
        <v-btn
          class="gala-btn--secondary"
          @click="show = false"
        >
          Fermer
        </v-btn>
      </footer>
    </v-card>
  </v-dialog>
</template>

<script>
import store from '../stores/helpers';
import AwardBadges from './AwardBadges.vue';
import HonorsFigure from './honors/HonorsFigure.vue';
import { fetchHonors, fetchHonorsParticipants, honorsPhotoUrl, honorsThumbUrl } from '../services/agpaHonors';

// Salle des honneurs : pour un participant, une ligne par édition où il a été primé ou nominé,
// ses photos de la plus primée à la moins primée.
export default {
    name: 'HonorsDialog',
    components: { AwardBadges, HonorsFigure },
    props: {
        modelValue: { type: Boolean, default: false },
        // Participant affiché à l'ouverture (par défaut : l'utilisateur connecté)
        userId: { type: Number, default: null }
    },
    emits: ['update:modelValue'],
    data: () => ({
        participants: [],
        participantsLoaded: false,
        selectedId: null,
        honors: null,
        loading: false,
        error: ''
    }),
    computed: {
        show: {
            get() { return this.modelValue; },
            set(value) { this.$emit('update:modelValue', value); }
        },
        isMobile() {
            return this.$vuetify.display.smAndDown;
        },
        editions() {
            return this.honors?.editions || [];
        },
        participantName() {
            return this.honors?.user?.username
                || this.participants.find(p => p.id === this.selectedId)?.username
                || '';
        }
    },
    watch: {
        modelValue: {
            immediate: true,
            handler(open) {
                if (!open) return;
                this.loadParticipants();
                if (this.userId && this.selectedId !== this.userId) {
                    this.selectedId = this.userId;
                } else if (this.selectedId && !this.honors) {
                    this.load(this.selectedId);
                }
            }
        },
        selectedId(id) {
            if (id) this.load(id);
        }
    },
    methods: {
        async loadParticipants() {
            if (this.participantsLoaded) return;
            try {
                this.participants = await fetchHonorsParticipants();
                this.participantsLoaded = true;
            } catch (err) {
                console.error('Erreur chargement des participants:', err);
            }
        },
        async load(userId) {
            this.loading = true;
            this.error = '';
            try {
                const data = await fetchHonors(userId);
                // Ignore une réponse arrivée après un changement de participant
                if (userId === this.selectedId) this.honors = data;
            } catch (err) {
                console.error('Erreur chargement de la Salle des honneurs:', err);
                this.honors = null;
                this.error = 'Impossible de charger le palmarès de ce participant.';
            } finally {
                if (userId === this.selectedId) this.loading = false;
            }
        },
        openPhoto(edition, index) {
            const username = this.participantName;
            store.commit('photosGalleryReset', edition.photos.map(p => ({
                url: honorsPhotoUrl(p),
                thumb: honorsThumbUrl(p),
                title: p.title,
                username
            })));
            store.commit('photosGallerySetIndex', index);
            store.commit('photosGalleryDisplay');
        },
        avatarUrl(userId) {
            return `/files/avatars/${String(userId).padStart(3, '0')}.png`;
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.honors-dialog {
    @include gala-dialog;
    display: flex;
    flex-direction: column;
    max-height: 90vh;
    overflow: hidden;

    &__header {
        @include gala-dialog-header;
        flex-wrap: wrap;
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

    &__name {
        font-family: $gala-font-serif;
        font-style: italic;
        font-weight: 600;
        font-size: 19px;
        color: $gala-ivory;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    &__field {
        flex: 0 1 280px;
        min-width: 220px;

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
        :deep(.v-field__append-inner) {
            align-items: center;
            padding-top: 0;
        }

        :deep(.v-field__prepend-inner .v-icon) {
            color: $gala-gold;
            opacity: 1;
            font-size: 14px;
        }
    }

    &__avatar {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        object-fit: cover;
        border: 1px solid $gala-gold;
        margin-right: 10px;

        &--small {
            width: 22px;
            height: 22px;
            margin-right: 8px;
        }
    }

    &__selection {
        display: inline-flex;
        align-items: center;
        white-space: nowrap;
    }

    &__close {
        flex: 0 0 auto;
    }

    &__body {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 8px 26px 22px;
        position: relative;
        z-index: 1;
    }

    &__state {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 60px 0;
        font-family: $gala-font-serif;
        font-style: italic;
        font-size: 19px;
        color: $gala-silver;

        i {
            font-size: 36px;
            color: $gala-gold;
            opacity: .7;
        }
    }

    &__footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px 24px;
        padding: 12px 22px 18px;
        border-top: 1px solid rgba(226, 192, 107, .22);
        position: relative;
        z-index: 1;
    }

    &__note {
        margin: 0;
        max-width: 720px;
        font-family: $gala-font-serif;
        font-style: italic;
        font-size: 16px;
        color: $gala-silver;
        line-height: 1.35;
    }
}

.honors-edition {
    padding: 18px 0 26px;

    & + & {
        border-top: 1px solid rgba(226, 192, 107, .14);
    }

    &__head {
        display: flex;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 6px 18px;
        margin-bottom: 6px;
    }

    &__year {
        @include gala-gold-text;
        font-family: $gala-font-serif;
        font-weight: 700;
        font-size: 34px;
        line-height: 1;
        font-variant-numeric: lining-nums;
        padding-right: .05em;
    }

    &__summary {
        display: inline-flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px 16px;
    }

    &__points {
        @include gala-smallcaps(13px, .16em);
        color: $gala-silver;
        font-variant-numeric: lining-nums;
    }

    &__photos {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        align-items: flex-start;
        gap: 8px 22px;
    }
}

@include gala-mobile {
    .honors-dialog {
        max-height: none;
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
            font-size: 40px;
        }

        &__name {
            font-size: 16px;
        }

        &__field {
            order: 10;
            flex: 1 1 100%;
            min-width: 0;
        }

        &__body {
            padding: 4px 14px 18px;
        }

        &__footer {
            flex-direction: column;
            padding: 10px 14px 14px;
        }

        &__note {
            font-size: 14px;
        }
    }

    .honors-edition {
        &__photos {
            flex-direction: column;
            align-items: center;
            gap: 26px;
        }
    }
}
</style>

<style lang="scss">
// Plein écran sous la barre du haut sur téléphone (le contenu est téléporté hors du composant)
.honors-dialog-overlay.v-dialog--fullscreen > .v-overlay__content {
  top: var(--gala-appbar-h);
  height: calc(100% - var(--gala-appbar-h));
  max-height: calc(100% - var(--gala-appbar-h));
}
</style>
