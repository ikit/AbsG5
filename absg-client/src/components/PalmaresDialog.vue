<template>
  <v-dialog
    v-model="show"
    max-width="1200px"
    :fullscreen="isMobile"
    :transition="isMobile ? 'dialog-bottom-transition' : undefined"
    class="gala-dialog-blur palmares-dialog-overlay"
    scrollable
  >
    <v-card class="palmares-dialog">
      <!-- En-tête -->
      <header class="palmares-dialog__header">
        <span class="palmares-dialog__badge">
          <i class="fas fa-trophy" />
        </span>
        <div class="palmares-dialog__heading">
          <div class="palmares-dialog__kicker">
            A.G.P.A.
          </div>
          <h2 class="palmares-dialog__title">
            Le palmarès complet
          </h2>
        </div>
        <button
          type="button"
          class="gala-icon-btn palmares-dialog__close"
          aria-label="Fermer"
          @click="close"
        >
          <i class="fas fa-times" />
        </button>
      </header>

      <!-- Filtres -->
      <div class="palmares-dialog__filters">
        <v-text-field
          v-model="searchText"
          prepend-inner-icon="fas fa-search"
          placeholder="Rechercher"
          variant="solo"
          flat
          single-line
          hide-details
          clearable
          density="compact"
          class="palmares-dialog__field palmares-dialog__search"
        />
        <v-select
          v-model="familyFilter"
          :items="familyOptions"
          placeholder="Famille"
          prepend-inner-icon="fas fa-users"
          variant="solo"
          flat
          clearable
          hide-details
          density="compact"
          class="palmares-dialog__field palmares-dialog__family-select"
        />
        <!-- Sélecteur de période glissante -->
        <v-menu
          v-model="showPeriodMenu"
          :close-on-content-click="false"
          :disabled="mode !== 'sliding'"
          location="bottom"
        >
          <template #activator="{ props }">
            <button
              v-bind="props"
              type="button"
              class="palmares-dialog__pill"
              :disabled="mode !== 'sliding'"
            >
              <i class="fas fa-calendar-alt palmares-dialog__pill-icon" />
              <span v-if="singleYear">
                Édition {{ singleYear }}
              </span>
              <span v-else-if="slidingYearFrom && slidingYearTo">
                {{ slidingYearFrom }} – {{ slidingYearTo }}
              </span>
              <span v-else>Période</span>
              <i class="fas fa-caret-down palmares-dialog__pill-icon" />
            </button>
          </template>
          <v-card class="palmares-dialog__period-card">
            <div class="palmares-dialog__period-label">
              Période glissante (3 ans)
            </div>
            <v-slider
              v-model="localSliderYear"
              :min="sliderMin"
              :max="sliderMax"
              :step="1"
              show-ticks="always"
              thumb-label="always"
              color="#e2c06b"
              hide-details
              @update:model-value="onSliderInput"
              @end="onSliderEnd"
            >
              <template #thumb-label="{ modelValue }">
                {{ modelValue - 2 }}-{{ modelValue }}
              </template>
            </v-slider>
            <div class="palmares-dialog__period-range">
              <span>{{ sliderMin - 2 }}</span>
              <span>{{ sliderMax }}</span>
            </div>
          </v-card>
        </v-menu>

        <div
          class="palmares-dialog__seg"
          role="group"
          aria-label="Mode de classement"
        >
          <button
            type="button"
            :class="{ 'is-active': mode === 'sliding' }"
            :aria-pressed="mode === 'sliding'"
            @click="mode = 'sliding'"
          >
            <i class="fas fa-chart-line" />
            Glissant
          </button>
          <button
            type="button"
            :class="{ 'is-active': mode === 'global' }"
            :aria-pressed="mode === 'global'"
            @click="mode = 'global'"
          >
            <i class="fas fa-history" />
            Global
          </button>
        </div>
      </div>

      <!-- Classement : tableau sur ordinateur -->
      <div
        v-if="!isMobile"
        class="palmares-dialog__table-container"
      >
        <v-data-table
          :headers="headers"
          :items="filteredItems"
          :items-per-page="-1"
          :loading="loading"
          :row-props="rowProps"
          loading-text="Récupération des données..."
          no-data-text="Aucun palmarès disponible."
          no-results-text="Aucune personne trouvée."
          disable-sort
          fixed-header
          hide-default-footer
          class="palmares-table"
        >
          <template #[`item.rank`]="{ item }">
            <span
              class="rank-medal"
              :class="rankClass(item)"
            >{{ rankOf(item) }}</span>
          </template>

          <template #[`item.photographe`]="{ item }">
            <div class="palmares-dialog__photographer">
              <img
                :src="item.url"
                class="palmares-dialog__avatar"
                :alt="item.username"
              >
              <span class="palmares-dialog__username">{{ item.username }}</span>
              <v-tooltip
                v-if="rankChangeInfo(item)"
                location="top"
              >
                <template #activator="{ props }">
                  <span
                    v-bind="props"
                    class="rank-change"
                    :class="`rank-change--${rankChangeInfo(item).kind}`"
                  >
                    <i :class="rankChangeInfo(item).icon" />
                    <span v-if="rankChangeInfo(item).value">{{ rankChangeInfo(item).value }}</span>
                  </span>
                </template>
                <span>{{ rankChangeInfo(item).label }}</span>
              </v-tooltip>
            </div>
          </template>

          <template #[`item.awards`]="{ item }">
            <AwardBadges :awards="item.awards || {}" />
          </template>

          <template #[`item.score`]="{ item }">
            <span class="palmares-dialog__score">{{ item.totalPoints }}</span>
            <span class="palmares-dialog__pts">{{ item.totalPoints > 1 ? 'pts' : 'pt' }}</span>
          </template>

          <template #[`item.bestYear`]="{ item }">
            <v-tooltip
              v-if="item.bestYear && item.bestYear.stats && item.bestYear.stats[7] > 0"
              location="right"
            >
              <template #activator="{ props }">
                <span
                  v-bind="props"
                  class="palmares-dialog__best"
                >{{ item.bestYear.year }}
                  <span class="palmares-dialog__muted">({{ item.bestYear.stats[6] }} awards - {{ item.bestYear.stats[7] }} pts)</span>
                </span>
              </template>
              <AwardBadges
                :awards="{
                  diamond: item.bestYear.stats[5],
                  gold: item.bestYear.stats[4],
                  sylver: item.bestYear.stats[3],
                  bronze: item.bestYear.stats[2],
                  honor: item.bestYear.stats[0]
                }"
              />
            </v-tooltip>
          </template>

          <template #[`item.bestCat`]="{ item }">
            <v-tooltip
              v-if="item.bestCat && item.bestCat.stats && item.bestCat.stats[6] > 0"
              location="right"
            >
              <template #activator="{ props }">
                <span
                  v-bind="props"
                  class="palmares-dialog__best"
                >{{ item.bestCat.title }}
                  <span class="palmares-dialog__muted">({{ item.bestCat.stats[5] }} awards - {{ item.bestCat.stats[6] }} pts)</span>
                </span>
              </template>
              <AwardBadges
                :awards="{
                  diamond: item.bestCat.stats[4],
                  gold: item.bestCat.stats[3],
                  sylver: item.bestCat.stats[2],
                  bronze: item.bestCat.stats[1],
                  nominated: item.bestCat.stats[0]
                }"
              />
            </v-tooltip>
          </template>
        </v-data-table>
      </div>

      <!-- Classement : liste de cartes sur téléphone -->
      <div
        v-else
        class="palmares-dialog__list"
      >
        <div
          v-if="loading"
          class="palmares-dialog__state"
        >
          <v-progress-circular
            indeterminate
            color="#e2c06b"
          />
          Récupération des données...
        </div>
        <div
          v-else-if="filteredItems.length === 0"
          class="palmares-dialog__state"
        >
          {{ currentPalmares.length === 0 ? 'Aucun palmarès disponible.' : 'Aucune personne trouvée.' }}
        </div>
        <article
          v-for="item in filteredItems"
          v-else
          :key="item.userId || item.username"
          class="palmares-row"
          :class="{ 'is-me': isMe(item) }"
        >
          <span
            class="rank-medal"
            :class="rankClass(item)"
          >{{ rankOf(item) }}</span>
          <img
            :src="item.url"
            class="palmares-dialog__avatar"
            :alt="item.username"
          >
          <div class="palmares-row__main">
            <div class="palmares-row__name">
              <span class="palmares-dialog__username">{{ item.username }}</span>
              <span
                v-if="rankChangeInfo(item)"
                class="rank-change"
                :class="`rank-change--${rankChangeInfo(item).kind}`"
                :title="rankChangeInfo(item).label"
              >
                <i :class="rankChangeInfo(item).icon" />
                <span v-if="rankChangeInfo(item).value">{{ rankChangeInfo(item).value }}</span>
              </span>
            </div>
            <AwardBadges
              :awards="item.awards || {}"
              class="palmares-row__awards"
            />
          </div>
          <div class="palmares-row__score">
            <span class="palmares-dialog__score">{{ item.totalPoints }}</span>
            <span class="palmares-dialog__pts">{{ item.totalPoints > 1 ? 'pts' : 'pt' }}</span>
          </div>
        </article>
      </div>

      <!-- Pied -->
      <footer class="palmares-dialog__footer">
        <AwardBadges
          legend
          class="palmares-dialog__legend"
        />
        <v-btn
          class="gala-btn"
          @click="close"
        >
          Fermer
        </v-btn>
      </footer>
    </v-card>
  </v-dialog>
</template>

<script>
import AwardBadges from './AwardBadges.vue';
import { mapState } from '../stores/helpers';

// Délai avant d'appliquer une période choisie au clavier sur le curseur (ms)
const SLIDER_APPLY_DELAY_MS = 400;

export default {
  name: 'PalmaresDialog',
  components: { AwardBadges },
  props: {
    modelValue: {
      type: Boolean,
      default: false
    },
    slidingPalmares: {
      type: Array,
      default: () => []
    },
    globalPalmares: {
      type: Array,
      default: () => []
    },
    slidingYearFrom: {
      type: Number,
      default: null
    },
    slidingYearTo: {
      type: Number,
      default: null
    },
    // Classement d'une seule édition (le curseur ramène à une période glissante de 3 ans)
    singleYear: {
      type: Number,
      default: null
    },
    loading: {
      type: Boolean,
      default: false
    },
    initialMode: {
      type: String,
      default: 'sliding'
    },
    sliderMin: {
      type: Number,
      default: 2008
    },
    sliderMax: {
      type: Number,
      default: () => new Date().getFullYear()
    }
  },
  emits: ['update:modelValue', 'update:slidingPeriod'],
  data() {
    return {
      mode: 'sliding',
      searchText: '',
      familyFilter: null,
      showPeriodMenu: false,
      localSliderYear: null,
      headers: [
        { title: 'Rang', key: 'rank', width: 72, align: 'center' },
        { title: 'Photographe', key: 'photographe' },
        { title: 'Score', key: 'score' },
        { title: 'Récompenses', key: 'awards' },
        { title: 'Meilleure année', key: 'bestYear' },
        { title: 'Meilleure catégorie', key: 'bestCat' },
      ],
      familyOptions: [
        { title: 'Gueudelot', value: 'gueudelot' },
        { title: 'Guibert', value: 'guibert' },
        { title: 'Guyomard', value: 'guyomard' },
        { title: 'Autre', value: 'autre' }
      ]
    };
  },
  computed: {
    ...mapState(['user']),
    show: {
      get() {
        return this.modelValue;
      },
      set(value) {
        this.$emit('update:modelValue', value);
      }
    },
    isMobile() {
      return this.$vuetify.display.smAndDown;
    },
    currentPalmares() {
      return this.mode === 'sliding' ? this.slidingPalmares : this.globalPalmares;
    },
    // Rang de chaque personne dans le classement complet (indépendant des filtres)
    rankMap() {
      const ranks = new Map();
      this.currentPalmares.forEach((p, index) => ranks.set(p.userId ?? p.username, index + 1));
      return ranks;
    },
    filteredItems() {
      let result = this.currentPalmares;

      // Filtre par famille
      if (this.familyFilter) {
        result = result.filter(p => {
          const family = (p.rootFamily || 'autre').toLowerCase();
          return family === this.familyFilter.toLowerCase();
        });
      }

      // Filtre par recherche
      if (this.searchText && this.searchText.trim() !== '') {
        const search = this.searchText.toLowerCase();
        result = result.filter(p => {
          return (p.username || '').toLowerCase().includes(search) ||
                 (p.rootFamily || '').toLowerCase().includes(search);
        });
      }

      return result;
    }
  },
  watch: {
    modelValue(newVal) {
      if (newVal) {
        this.mode = this.initialMode;
        this.localSliderYear = this.slidingYearTo || this.sliderMax;
      }
    }
  },
  beforeUnmount() {
    clearTimeout(this._sliderTimer);
  },
  methods: {
    close() {
      this.show = false;
    },
    // Au clavier (flèches), le curseur ne déclenche pas « end » : on applique la période
    // après un court délai sans nouveau mouvement, pour ne pas recharger à chaque cran
    onSliderInput(value) {
      clearTimeout(this._sliderTimer);
      this._sliderTimer = setTimeout(() => this.applySliderYear(value), SLIDER_APPLY_DELAY_MS);
    },
    onSliderEnd(value) {
      this.applySliderYear(value);
    },
    applySliderYear(value) {
      clearTimeout(this._sliderTimer);
      if (!value || (value === this.slidingYearTo && !this.singleYear)) return;
      this.$emit('update:slidingPeriod', { from: value - 2, to: value });
    },
    rankOf(item) {
      return this.rankMap.get(item.userId ?? item.username);
    },
    rankClass(item) {
      const rank = this.rankOf(item);
      return rank <= 3 ? `rank-medal--${['gold', 'silver', 'bronze'][rank - 1]}` : '';
    },
    isMe(item) {
      if (!this.user) return false;
      if (item.userId && this.user.id) return item.userId === this.user.id;
      return item.username === this.user.username;
    },
    rowProps({ item }) {
      return this.isMe(item) ? { class: 'is-me' } : {};
    },
    // Variation de rang (mode glissant) : montée, descente, stable ou nouveau
    rankChangeInfo(item) {
      if (this.mode !== 'sliding' || item.rankChange === undefined) return null;
      const change = item.rankChange;
      if (change === null) {
        return { kind: 'new', icon: 'fas fa-star', value: '', label: 'Nouveau dans le classement' };
      }
      if (change < 0) {
        const n = Math.abs(change);
        return { kind: 'up', icon: 'fas fa-arrow-up', value: n, label: `Montée de ${n} place${n > 1 ? 's' : ''}` };
      }
      if (change > 0) {
        return { kind: 'down', icon: 'fas fa-arrow-down', value: change, label: `Descente de ${change} place${change > 1 ? 's' : ''}` };
      }
      return { kind: 'stable', icon: 'fas fa-equals', value: '', label: 'Position stable' };
    }
  }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

// ---------------------------------------------------------------------------
// Carte du dialogue
// ---------------------------------------------------------------------------
.palmares-dialog {
  @include gala-dialog;
  display: flex;
  flex-direction: column;
  height: min(880px, 90vh);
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
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__close {
    flex: 0 0 auto;
  }

  // --- Filtres ---------------------------------------------------------------
  &__filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 12px;
    padding: 14px 22px 10px;
    position: relative;
    z-index: 1;
  }

  &__field {
    :deep(.v-field) {
      border-radius: 999px;
      border: 1px solid $gala-border-soft;
      background: linear-gradient(180deg, #26272b, #1c1d21);
      height: 40px;
      --v-input-control-height: 40px;
    }

    :deep(.v-field__input) {
      min-height: 38px;
      padding-top: 0;
      padding-bottom: 0;
      align-items: center;
      color: $gala-ivory;
    }

    :deep(.v-select__selection),
    :deep(.v-field__input input) {
      align-self: center;
      margin: 0;
    }

    :deep(.v-field__append-inner),
    :deep(.v-field__prepend-inner),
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
    flex: 1 1 220px;
    min-width: 0;
  }

  &__family-select {
    flex: 0 1 190px;
    min-width: 150px;
  }

  &__pill {
    @include gala-pill(40px);
    cursor: pointer;

    &:disabled {
      opacity: .4;
      cursor: default;
    }
  }

  &__pill-icon {
    color: $gala-gold;
    font-size: 13px;
  }

  &__seg {
    @include gala-segmented(40px);
  }

  &__period-card {
    min-width: 320px;
    padding: 16px 24px 8px;

    :deep(.v-slider-thumb__label) {
      color: $gala-btn-text !important;
      font-weight: 600;
    }
  }

  &__period-label {
    @include gala-smallcaps(12px, .18em);
    color: $gala-gold;
    margin-bottom: 30px;
  }

  &__period-range {
    display: flex;
    justify-content: space-between;
    font-size: .75em;
    color: $gala-muted;
    margin-top: -4px;
    padding: 0 2px;
  }

  // --- Tableau ---------------------------------------------------------------
  &__table-container {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding: 0 16px;
    position: relative;
    z-index: 1;
  }

  &__photographer {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  &__avatar {
    width: 42px;
    height: 42px;
    flex: 0 0 auto;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid $gala-gold;
    box-shadow: 0 0 8px rgba(226, 192, 107, .35);
    background: #18191c;
  }

  &__username {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 18px;
    color: $gala-ivory;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__score {
    font-family: $gala-font-serif;
    font-weight: 700;
    font-size: 22px;
    color: $gala-gold-light;
    font-variant-numeric: lining-nums tabular-nums;
  }

  &__pts {
    margin-left: 4px;
    font-size: 13px;
    color: $gala-muted;
  }

  &__best {
    color: $gala-silver;
    font-size: 14px;
  }

  &__muted {
    font-style: italic;
    color: $gala-muted;
    font-size: 12px;
  }

  // --- Liste (téléphone) -------------------------------------------------------
  &__list {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    padding: 4px 12px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    position: relative;
    z-index: 1;
  }

  &__state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 40px 0;
    color: $gala-muted;
    font-style: italic;
  }

  // --- Pied ------------------------------------------------------------------
  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px 20px;
    padding: 12px 22px 18px;
    border-top: 1px solid rgba(226, 192, 107, .22);
    position: relative;
    z-index: 1;
  }

  &__legend {
    min-width: 0;
  }
}

// ---------------------------------------------------------------------------
// Tableau en lignes-cartes, en-têtes collants
// ---------------------------------------------------------------------------
.palmares-table {
  flex: 1 1 auto;
  min-height: 0;
  background: transparent !important;
  color: $gala-ivory !important;

  :deep(table) {
    border-collapse: separate;
    border-spacing: 0 6px;
  }

  :deep(thead th) {
    @include gala-smallcaps(12px, .2em);
    color: $gala-gold !important;
    background: #26272c !important;
    border-bottom: 1px solid rgba(226, 192, 107, .3) !important;
    white-space: nowrap;
    height: 44px !important;
  }

  :deep(tbody tr td) {
    background: rgba(255, 255, 255, .035);
    border-top: 1px solid rgba(226, 192, 107, .12);
    border-bottom: 1px solid rgba(226, 192, 107, .12) !important;
    height: 60px !important;
    transition: background .2s ease;
  }

  :deep(tbody tr td:first-child) {
    border-left: 1px solid rgba(226, 192, 107, .12);
    border-radius: 8px 0 0 8px;
  }

  :deep(tbody tr td:last-child) {
    border-right: 1px solid rgba(226, 192, 107, .12);
    border-radius: 0 8px 8px 0;
  }

  :deep(tbody tr:hover td) {
    background: rgba(226, 192, 107, .06);
  }

  // Ligne de la personne connectée
  :deep(tbody tr.is-me td) {
    background: rgba(226, 192, 107, .16);
    border-color: rgba(226, 192, 107, .65) !important;
  }

  :deep(.v-table__wrapper) {
    background: transparent;
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
  }

  :deep(.v-data-table__td),
  :deep(.v-data-table__th) {
    padding: 0 12px !important;
  }
}

// ---------------------------------------------------------------------------
// Médaillon de rang
// ---------------------------------------------------------------------------
.rank-medal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  border-radius: 50%;
  border: 1px solid rgba(226, 192, 107, .35);
  color: $gala-silver;
  font-family: $gala-font-serif;
  font-weight: 700;
  font-size: 17px;
  font-variant-numeric: lining-nums;

  &--gold,
  &--silver,
  &--bronze {
    border: none;
    color: #1a1408;
    box-shadow: inset 0 1px 1px rgba(255, 255, 255, .5), 0 0 10px rgba(0, 0, 0, .4);
  }

  &--gold {
    background: radial-gradient(circle at 35% 30%, #fff2a8 0%, #ecce00 40%, #c68b00 100%);
    box-shadow: inset 0 1px 1px rgba(255, 255, 255, .5), 0 0 12px rgba(236, 206, 0, .45);
  }

  &--silver {
    background: radial-gradient(circle at 35% 30%, #f4f4f4 0%, #cfcfcf 40%, #8a8a8a 100%);
  }

  &--bronze {
    background: radial-gradient(circle at 35% 30%, #f0b27a 0%, #cd7f32 45%, #8a4f1c 100%);
  }
}

// ---------------------------------------------------------------------------
// Variation de rang
// ---------------------------------------------------------------------------
.rank-change {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  flex: 0 0 auto;

  i {
    font-size: 10px;
  }

  &--up {
    color: $gala-ok;
    background: rgba(127, 201, 122, .14);
  }

  &--down {
    color: $gala-ko;
    background: rgba(255, 138, 141, .14);
  }

  &--stable {
    color: $gala-muted;
    background: rgba(255, 255, 255, .06);
  }

  &--new {
    color: $gala-gold;
    background: rgba(226, 192, 107, .14);
  }
}

// ---------------------------------------------------------------------------
// Ligne en carte (téléphone)
// ---------------------------------------------------------------------------
.palmares-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(255, 255, 255, .035);
  border: 1px solid rgba(226, 192, 107, .14);

  &.is-me {
    background: linear-gradient(90deg, rgba(226, 192, 107, .22), rgba(226, 192, 107, .08));
    border-color: rgba(226, 192, 107, .65);
  }

  &__main {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__name {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  &__awards {
    gap: 4px 10px;

    :deep(.award-badges__count) {
      font-size: 15px;
    }
  }

  &__score {
    flex: 0 0 auto;
    text-align: right;
    line-height: 1.1;
  }

  .rank-medal {
    width: 32px;
    height: 32px;
    font-size: 15px;
  }

  .palmares-dialog__avatar {
    width: 38px;
    height: 38px;
  }
}

// ---------------------------------------------------------------------------
// Téléphone : plein écran sous la barre du haut
// ---------------------------------------------------------------------------
@include gala-mobile {
  .palmares-dialog {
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

    &__filters {
      padding: 10px 12px 8px;
      gap: 8px;
    }

    &__search {
      flex: 1 1 100%;
    }

    &__family-select {
      flex: 1 1 140px;
    }

    &__pill {
      flex: 1 1 auto;
      justify-content: center;
    }

    &__seg {
      flex: 1 1 100%;

      > button {
        flex: 1 1 50%;
      }
    }

    &__username {
      font-size: 17px;
    }

    &__score {
      font-size: 20px;
    }

    &__footer {
      padding: 10px 14px 14px;
      justify-content: center;
    }

    &__legend {
      justify-content: center;
      gap: 4px 12px;
    }
  }
}
</style>

<style lang="scss">
// Plein écran sous la barre du haut sur téléphone (le contenu est téléporté hors du composant)
.palmares-dialog-overlay.v-dialog--fullscreen > .v-overlay__content {
  top: var(--gala-appbar-h);
  height: calc(100% - var(--gala-appbar-h));
  max-height: calc(100% - var(--gala-appbar-h));
}
</style>
