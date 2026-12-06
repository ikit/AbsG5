<template>
  <div class="archives">
    <AgpaPageHeader
      title="Les archives"
      kicker="Depuis 2006"
      :name="editionsLabel"
      bubble="Vingt ans de photos de famille… En voilà, des souvenirs !"
    >
      <template #intro>
        <p>
          Chaque édition a sa page : les grands prix, les lauréats de chaque catégorie et toutes les photos,
          catégorie par catégorie.
        </p>
      </template>
    </AgpaPageHeader>

    <div
      v-if="isLoading"
      class="archives__loading"
    >
      <v-progress-circular
        indeterminate
        color="primary"
      />
    </div>

    <template v-else>
      <!-- Barre d'outils -->
      <div class="archives-toolbar">
        <div
          class="archives-toolbar__seg"
          role="group"
          aria-label="Éditions affichées"
        >
          <button
            type="button"
            :class="{ 'is-active': filter === 'all' }"
            :aria-pressed="filter === 'all'"
            @click="filter = 'all'"
          >
            Toutes
          </button>
          <button
            type="button"
            :class="{ 'is-active': filter === 'mine' }"
            :aria-pressed="filter === 'mine'"
            @click="filter = 'mine'"
          >
            Mes participations
          </button>
        </div>

        <div class="archives-toolbar__decades">
          <button
            v-for="d in decades"
            :key="d.decade"
            type="button"
            class="archives-toolbar__chip"
            :disabled="!d.visible"
            @click="scrollToDecade(d.decade)"
          >
            {{ d.decade }}s
          </button>
        </div>

        <div class="archives-toolbar__count">
          {{ plural(filtered.length, 'édition', 'éditions') }} · {{ plural(filteredPhotos, 'photo', 'photos') }}
        </div>
      </div>

      <p
        v-if="!filtered.length"
        class="archives__empty"
      >
        Aucune participation pour l'instant.
      </p>

      <!-- Grille des éditions -->
      <section class="archives-grid">
        <router-link
          v-for="edition in filtered"
          :id="decadeAnchors[edition.year] || undefined"
          :key="edition.year"
          :to="`/agpa/archives/${edition.year}`"
          class="edition-card"
        >
          <div class="edition-card__photo">
            <img
              v-if="edition.bestPhoto"
              :src="`/files/agpa/${edition.year}/mini/${edition.bestPhoto.filename}`"
              :alt="edition.bestPhoto.title"
              loading="lazy"
            >
            <span
              v-if="edition.year === latestYear"
              class="edition-card__new"
            >Nouvelle</span>
            <div class="edition-card__caption">
              <span class="edition-card__kicker">Édition</span>
              <span class="edition-card__year">{{ edition.year }}</span>
            </div>
          </div>

          <div class="edition-card__body">
            <div class="edition-card__row">
              <div
                class="edition-card__podium"
                aria-label="Meilleurs photographes"
              >
                <v-tooltip
                  v-for="(author, idx) in edition.authors.slice(0, 3)"
                  :key="author.id"
                  location="bottom"
                >
                  <template #activator="{ props }">
                    <img
                      v-bind="props"
                      :src="avatarUrl(author)"
                      :alt="author.firstname"
                      class="edition-card__avatar"
                      :class="`edition-card__avatar--${['gold', 'silver', 'bronze'][idx]}`"
                    >
                  </template>
                  <span>{{ places[idx] }} : {{ author.firstname }}</span>
                </v-tooltip>
              </div>
              <div class="edition-card__stats">
                <span :title="plural(edition.totalPhotos, 'photo', 'photos')">
                  <i class="far fa-image" /> {{ edition.totalPhotos }}
                </span>
                <span
                  class="edition-card__stat-users"
                  :title="plural(edition.totalAuthors, 'participant', 'participants')"
                >
                  <i class="far fa-user" /> {{ edition.totalAuthors }}
                </span>
              </div>
            </div>
            <div class="edition-card__mine">
              <AwardBadges
                v-if="hasMedals(edition.palmares)"
                :awards="edition.palmares"
              />
              <span
                v-else-if="!edition.myPhotos"
                class="edition-card__none"
              >Pas de participation</span>
              <span
                v-else
                class="edition-card__none"
              >{{ plural(edition.myPhotos, 'photo', 'photos') }} en lice</span>
            </div>
          </div>
        </router-link>
      </section>
    </template>
  </div>
</template>

<script>
import { useAgpaStore } from '../../stores/agpa';
import { mapState } from '../../stores/helpers';
import { getPeopleAvatar } from '../../middleware/CommonHelper';
import { numberToFrenchWords } from '../../middleware/frenchNumbers';
import AwardBadges from '../../components/AwardBadges.vue';
import AgpaPageHeader from './components/AgpaPageHeader.vue';

export default {
    name: 'ArchivesSummary',
    components: { AgpaPageHeader, AwardBadges },
    data: () => ({
        summary: [],
        isLoading: true,
        filter: 'all',
        places: ["1er", "2e", "3e"]
    }),
    computed: {
        ...mapState(['main']),
        editionsLabel() {
            const n = this.summary.length;
            if (!n) {
                return "";
            }
            const word = numberToFrenchWords(n, { feminine: true, capitalize: true });
            return `${word} ${n > 1 ? 'éditions' : 'édition'}`;
        },
        latestYear() {
            return this.summary.length ? Math.max(...this.summary.map(e => e.year)) : null;
        },
        filtered() {
            const list = [...this.summary].sort((a, b) => b.year - a.year);
            return this.filter === 'mine' ? list.filter(e => e.myPhotos > 0) : list;
        },
        filteredPhotos() {
            return this.filtered.reduce((sum, e) => sum + (e.totalPhotos || 0), 0);
        },
        // Décennies présentes dans les archives (2020, 2010, 2000), visibles ou non avec le filtre
        decades() {
            const all = [...new Set(this.summary.map(e => Math.floor(e.year / 10) * 10))].sort((a, b) => b - a);
            const visible = new Set(this.filtered.map(e => Math.floor(e.year / 10) * 10));
            return all.map(decade => ({ decade, visible: visible.has(decade) }));
        },
        // Ancre sur la première carte (la plus récente) de chaque décennie
        decadeAnchors() {
            const anchors = {};
            const seen = new Set();
            for (const e of this.filtered) {
                const decade = Math.floor(e.year / 10) * 10;
                if (!seen.has(decade)) {
                    seen.add(decade);
                    anchors[e.year] = `decade-${decade}`;
                }
            }
            return anchors;
        }
    },
    async mounted () {
        try {
            this.summary = await useAgpaStore().fetchArchivesSummary();
        } catch (err) {
            this.main.onError(err);
        } finally {
            this.isLoading = false;
        }
    },
    methods: {
        avatarUrl(author) {
            return getPeopleAvatar(author).url;
        },
        hasMedals(palmares) {
            return !!palmares && ['diamond', 'gold', 'sylver', 'bronze', 'nominated', 'honor'].some(k => palmares[k] > 0);
        },
        plural(n, one, many) {
            return `${n} ${n > 1 ? many : one}`;
        },
        scrollToDecade(decade) {
            const el = document.getElementById(`decade-${decade}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.archives {
    padding-bottom: 48px;
    overflow-x: clip;
}

.archives__loading {
    display: flex;
    justify-content: center;
    padding: 60px 0;
}

.archives__empty {
    max-width: 1136px;
    margin: 24px auto;
    padding: 0 32px;
    color: $gala-muted;
    font-style: italic;
}

// ---------------------------------------------------------------------------
// Barre d'outils
// ---------------------------------------------------------------------------
.archives-toolbar {
    max-width: 1136px;
    margin: 18px auto 26px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px 18px;
}

.archives-toolbar__seg {
    @include gala-segmented(38px);
}

.archives-toolbar__decades {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.archives-toolbar__chip {
    @include gala-pill(32px);
    padding: 0 14px;
    font-size: 15px;
    cursor: pointer;
    transition: box-shadow .2s ease, color .2s ease;

    &:hover:not(:disabled) {
        color: $gala-gold-light;
        box-shadow: 0 0 8px rgba(226, 192, 107, .35);
    }

    &:disabled {
        opacity: .4;
        cursor: default;
    }
}

.archives-toolbar__count {
    margin-left: auto;
    @include gala-smallcaps(13px, .16em);
    color: $gala-muted;
    white-space: nowrap;
}

// ---------------------------------------------------------------------------
// Grille des éditions
// ---------------------------------------------------------------------------
.archives-grid {
    max-width: 1136px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 22px;
}

.edition-card {
    @include gala-card(true);
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow: hidden;
    color: $gala-ivory;
    text-decoration: none;
    // Défilement vers une décennie : la carte ne passe pas sous l'app bar et les onglets
    scroll-margin-top: calc(var(--gala-appbar-h) + var(--gala-tabs-h) + 16px);

    &:focus-visible {
        outline: 1px solid $gala-gold;
        outline-offset: 2px;
    }
}

.edition-card__photo {
    position: relative;
    aspect-ratio: 3 / 2;
    background: $gala-photo-bg;
    overflow: hidden;

    img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        transition: transform .35s ease;
    }
}

.edition-card:hover .edition-card__photo img {
    transform: scale(1.04);
}

.edition-card__new {
    position: absolute;
    top: 10px;
    left: 10px;
    padding: 3px 10px;
    border-radius: 999px;
    background: $gala-gold-btn-gradient;
    color: $gala-btn-text;
    @include gala-smallcaps(11px, .16em);
    font-weight: 700;
    box-shadow: 0 2px 8px rgba(0, 0, 0, .45), 0 0 8px rgba(226, 192, 107, .4);
}

.edition-card__caption {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 30px 14px 6px;
    background: linear-gradient(180deg, transparent, rgba(0, 0, 0, .82));
    display: flex;
    flex-direction: column;
    line-height: 1;
}

.edition-card__kicker {
    @include gala-smallcaps(11px, .26em);
    color: $gala-silver;
}

.edition-card__year {
    @include gala-gold-text;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 46px;
    line-height: 1.05;
    font-variant-numeric: lining-nums;
}

.edition-card__body {
    padding: 12px 14px 12px;
}

.edition-card__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
}

.edition-card__podium {
    display: flex;
    min-height: 34px;
}

.edition-card__avatar {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    object-fit: cover;
    background: $gala-field-bg;
    border: 2px solid;
    box-shadow: 0 2px 6px rgba(0, 0, 0, .45);

    & + & {
        margin-left: -9px;
    }

    &--gold {
        border-color: $gala-gold;
        position: relative;
        z-index: 3;
    }

    &--silver {
        border-color: #c9ccd2;
        position: relative;
        z-index: 2;
    }

    &--bronze {
        border-color: #c47f45;
        position: relative;
        z-index: 1;
    }
}

.edition-card__stats {
    display: flex;
    gap: 12px;
    color: $gala-silver;
    font-size: 13px;
    font-variant-numeric: lining-nums;
    white-space: nowrap;

    i {
        color: $gala-gold;
        margin-right: 3px;
    }
}

.edition-card__mine {
    margin-top: 10px;
    padding-top: 9px;
    min-height: 32px;
    border-top: 1px solid transparent;
    border-image: $gala-gold-line 1;
    display: flex;
    align-items: center;
}

.edition-card__none {
    font-style: italic;
    font-size: 13px;
    color: $gala-muted;
}

// ---------------------------------------------------------------------------
// Largeurs intermédiaires et téléphone
// ---------------------------------------------------------------------------
@media (max-width: 1199.98px) {
    .archives-toolbar,
    .archives-grid {
        margin-left: 32px;
        margin-right: 32px;
    }

    .archives-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}

@include gala-phone {
    .archives-toolbar,
    .archives-grid {
        margin-left: 12px;
        margin-right: 12px;
    }

    .archives-toolbar {
        gap: 10px;
    }

    .archives-toolbar__seg {
        width: 100%;

        > button {
            flex: 1 1 0;
            padding: 0 10px;
        }
    }

    .archives-toolbar__count {
        margin-left: auto;
        font-size: 11px;
        letter-spacing: .1em;
    }

    .archives-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
    }

    .edition-card__year {
        font-size: 30px;
    }

    .edition-card__caption {
        padding: 20px 10px 5px;
    }

    .edition-card__kicker {
        font-size: 9.5px;
        letter-spacing: .2em;
    }

    .edition-card__new {
        top: 6px;
        left: 6px;
        font-size: 9.5px;
        padding: 2px 7px;
    }

    .edition-card__body {
        padding: 9px 9px 9px;
    }

    .edition-card__avatar {
        width: 28px;
        height: 28px;

        & + & {
            margin-left: -8px;
        }
    }

    .edition-card__podium {
        min-height: 28px;
    }

    .edition-card__stat-users {
        display: none;
    }

    .edition-card__mine {
        min-height: 26px;

        :deep(.award-badges) {
            flex-wrap: wrap;
        }
    }
}
</style>
