<template>
  <v-dialog
    v-model="show"
    max-width="1100px"
    :fullscreen="isMobile"
    :transition="isMobile ? 'dialog-bottom-transition' : undefined"
    class="gala-dialog-blur success-dialog-overlay"
    scrollable
  >
    <v-card class="success-dialog">
      <!-- En-tête -->
      <header class="success-dialog__header">
        <span class="success-dialog__badge">
          <i class="fas fa-award" />
        </span>
        <div class="success-dialog__heading">
          <div class="success-dialog__kicker">
            A.G.P.A.
          </div>
          <h2 class="success-dialog__title">
            {{ title }}
          </h2>
        </div>
        <button
          v-if="!readonly"
          type="button"
          class="success-dialog__gallery-btn"
          aria-label="Livre de famille"
          @click="$emit('open-book')"
        >
          <i class="fas fa-book-open" />
          <span class="success-dialog__gallery-label">Livre de famille</span>
        </button>
        <button
          v-if="isAdmin && !readonly"
          type="button"
          class="success-dialog__gallery-btn"
          aria-label="Galerie des badges (admin)"
          @click="$emit('open-gallery')"
        >
          <i class="fas fa-images" />
          <span class="success-dialog__gallery-label">Galerie des badges</span>
          <span class="admin-tag">Admin</span>
        </button>
        <button
          type="button"
          class="gala-icon-btn success-dialog__close"
          aria-label="Fermer"
          @click="show = false"
        >
          <i class="fas fa-times" />
        </button>
      </header>

      <div class="success-dialog__body">
        <!-- Navigation dans le temps -->
        <section
          v-if="hasYears"
          class="period-nav"
        >
          <div class="period-nav__row">
            <button
              type="button"
              class="gala-icon-btn"
              aria-label="Période précédente"
              :disabled="yearTo <= minYearTo"
              @click="setYearTo(yearTo - 1)"
            >
              <i class="fas fa-chevron-left" />
            </button>
            <div class="period-nav__current">
              <div class="period-nav__years">
                {{ yearFrom }} – {{ yearTo }}
              </div>
              <div class="period-nav__caption">
                Période glissante de 3 éditions
              </div>
            </div>
            <button
              type="button"
              class="gala-icon-btn"
              aria-label="Période suivante"
              :disabled="yearTo >= lastYear"
              @click="setYearTo(yearTo + 1)"
            >
              <i class="fas fa-chevron-right" />
            </button>
          </div>

          <!-- Frise de toutes les éditions -->
          <div
            ref="track"
            class="period-track"
            role="slider"
            tabindex="0"
            :aria-valuemin="minYearTo"
            :aria-valuemax="lastYear"
            :aria-valuenow="yearTo"
            :aria-valuetext="`${yearFrom} – ${yearTo}`"
            aria-label="Période affichée"
            @pointerdown="onTrackDown"
            @pointermove="onTrackMove"
            @pointerup="onTrackUp"
            @pointercancel="onTrackUp"
            @keydown.left.prevent="setYearTo(yearTo - 1)"
            @keydown.right.prevent="setYearTo(yearTo + 1)"
          >
            <span
              class="period-track__window"
              :style="windowStyle"
            />
            <span class="period-track__line" />
            <span
              v-for="year in years"
              :key="year"
              class="period-track__year"
              :class="{
                'is-in': year >= yearFrom && year <= yearTo,
                'is-labelled': isLabelled(year)
              }"
            >
              <span class="period-track__dot" />
              <span class="period-track__label">{{ year }}</span>
            </span>
          </div>
        </section>

        <!-- Compteurs -->
        <section class="success-counters">
          <div class="success-counter success-counter--gold">
            <span class="success-counter__value">{{ split.active.length }}</span>
            <span class="success-counter__label">badge{{ split.active.length > 1 ? 's' : '' }} actif{{ split.active.length > 1 ? 's' : '' }}</span>
          </div>
          <div class="success-counter">
            <span class="success-counter__value">{{ split.earned }}</span>
            <span class="success-counter__label">badge{{ split.earned > 1 ? 's' : '' }} gagné{{ split.earned > 1 ? 's' : '' }}</span>
          </div>
          <div class="success-counter">
            <span class="success-counter__value">{{ split.locked.length }}</span>
            <span class="success-counter__label">à débloquer sur {{ split.total }}</span>
          </div>
        </section>

        <!-- Badges actifs sur la période -->
        <h3 class="success-heading">
          Actifs sur la période {{ yearFrom }} – {{ yearTo }}
        </h3>
        <div
          v-if="split.active.length"
          class="success-grid"
        >
          <article
            v-for="entry in split.active"
            :key="entry.badge.badge"
            class="success-card"
            :style="{ '--badge-color': entry.badge.color }"
          >
            <BadgeMedallion
              :icon="entry.badge.icon"
              :color="entry.badge.color"
              :size="isMobile ? 56 : 68"
            />
            <div class="success-card__name">
              {{ displayName(entry.badge.badge) }}
            </div>
            <div class="success-card__motto">
              {{ entry.badge.description }}
            </div>
            <div class="success-card__years">
              <span
                v-for="year in entry.years"
                :key="year"
                class="year-pill"
                :class="{ 'year-pill--in': year >= yearFrom && year <= yearTo }"
              >{{ year }}</span>
            </div>
          </article>
        </div>
        <p
          v-else
          class="success-empty"
        >
          Aucun badge obtenu sur cette période.
        </p>

        <!-- Badges gagnés avant la période -->
        <template v-if="split.before.length">
          <h3 class="success-heading">
            Gagnés avant {{ yearFrom }}
          </h3>
          <div class="success-grid">
            <article
              v-for="entry in split.before"
              :key="entry.badge.badge"
              class="success-card success-card--past"
              :style="{ '--badge-color': entry.badge.color }"
            >
              <BadgeMedallion
                :icon="entry.badge.icon"
                :color="entry.badge.color"
                :size="isMobile ? 50 : 58"
              />
              <div class="success-card__name">
                {{ displayName(entry.badge.badge) }}
              </div>
              <div class="success-card__motto">
                {{ entry.badge.description }}
              </div>
              <div class="success-card__years">
                <span
                  v-for="year in entry.years"
                  :key="year"
                  class="year-pill"
                >{{ year }}</span>
              </div>
            </article>
          </div>
        </template>

        <!-- Badges à débloquer -->
        <section
          v-if="split.locked.length"
          class="success-locked"
        >
          <div class="success-locked__row">
            <BadgeMedallion
              v-for="n in Math.min(split.locked.length, 5)"
              :key="n"
              mystery
              :size="isMobile ? 40 : 48"
            />
          </div>
          <p class="success-locked__text">
            <strong>{{ split.locked.length }} badge{{ split.locked.length > 1 ? 's' : '' }}</strong>
            reste{{ split.locked.length > 1 ? 'nt' : '' }} à débloquer
          </p>
          <div
            class="success-gauge"
            role="progressbar"
            :aria-valuenow="split.earned"
            aria-valuemin="0"
            :aria-valuemax="split.total"
          >
            <span
              class="success-gauge__fill"
              :style="{ width: `${(100 * split.earned) / (split.total || 1)}%` }"
            />
          </div>
          <div class="success-locked__count">
            {{ split.earned }} / {{ split.total }} découverts
          </div>
          <div class="success-locked__types">
            <span
              v-for="type in lockedTypes"
              :key="type.key"
            >
              <BadgeTypePill
                :type="type.key"
                with-icon
              />
              <span class="success-locked__type-count">{{ type.count }} secret{{ type.count > 1 ? 's' : '' }}</span>
            </span>
          </div>
        </section>
      </div>

      <!-- Pied -->
      <footer class="success-dialog__footer">
        <p class="success-dialog__note">
          Les badges actifs sont ceux obtenus lors des 3 dernières éditions : ce sont eux qui comptent dans le palmarès glissant.
        </p>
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
import BadgeMedallion from './badges/BadgeMedallion.vue';
import BadgeTypePill from './badges/BadgeTypePill.vue';
import { BADGES_METADATA, badgeDisplayName } from '../middleware/badgesMetadata';
import { PERIOD_LENGTH, clampPeriod, splitBadgesForPeriod } from '../middleware/badgesPeriod';

// Dialogue « Mes succès » : badges de la personne sur une période glissante de 3 éditions,
// navigable dans le temps. Tout est calculé à partir de l'historique déjà chargé.
export default {
    name: 'MySuccessDialog',
    components: { BadgeMedallion, BadgeTypePill },
    props: {
        modelValue: { type: Boolean, default: false },
        badgesHistory: { type: Object, default: () => ({}) },
        badgeTitles: { type: Object, default: () => ({}) },
        badgeRarity: { type: Object, default: () => ({}) },
        // Toutes les éditions, de la première à la dernière
        years: { type: Array, default: () => [] },
        // Dernière année de la période affichée à l'ouverture
        initialYearTo: { type: Number, default: null },
        isAdmin: { type: Boolean, default: false },
        title: { type: String, default: 'Mes succès' },
        // Succès d'une autre personne, ouverts depuis le livre de famille : sans accès aux galeries
        readonly: { type: Boolean, default: false }
    },
    emits: ['update:modelValue', 'open-gallery', 'open-book'],
    data: () => ({
        yearTo: null,
        dragging: false
    }),
    computed: {
        show: {
            get() { return this.modelValue; },
            set(value) { this.$emit('update:modelValue', value); }
        },
        isMobile() {
            return this.$vuetify.display.smAndDown;
        },
        hasYears() {
            return this.years.length > 0;
        },
        firstYear() {
            return this.years[0];
        },
        lastYear() {
            return this.years[this.years.length - 1];
        },
        minYearTo() {
            return clampPeriod(this.firstYear, this.firstYear, this.lastYear);
        },
        yearFrom() {
            return Math.max(this.firstYear, this.yearTo - PERIOD_LENGTH + 1);
        },
        split() {
            return splitBadgesForPeriod(this.badgesHistory, BADGES_METADATA, this.yearFrom, this.yearTo, this.badgeRarity);
        },
        lockedTypes() {
            return ['voter', 'photographer', 'combo']
                .map(key => ({ key, count: this.split.lockedByType[key] || 0 }))
                .filter(type => type.count > 0);
        },
        // Fenêtre dorée de la frise, sur les années de la période
        windowStyle() {
            const n = this.years.length || 1;
            const start = this.years.indexOf(this.yearFrom);
            const size = this.yearTo - this.yearFrom + 1;
            return {
                left: `${(100 * Math.max(start, 0)) / n}%`,
                width: `${(100 * size) / n}%`
            };
        }
    },
    watch: {
        modelValue: {
            immediate: true,
            handler(open) {
                if (open && this.hasYears) {
                    this.setYearTo(this.initialYearTo || this.lastYear);
                }
            }
        },
        years() {
            if (this.hasYears) this.setYearTo(this.yearTo || this.initialYearTo || this.lastYear);
        }
    },
    methods: {
        displayName(name) {
            return badgeDisplayName(name, this.badgeTitles);
        },
        // Années écrites sous la frise sur téléphone : bornes de la période, et extrémités si elles ne les touchent pas
        isLabelled(year) {
            if (year === this.yearFrom || year === this.yearTo) return true;
            if (year === this.firstYear) return this.yearFrom - year >= 2;
            if (year === this.lastYear) return year - this.yearTo >= 2;
            return false;
        },
        setYearTo(value) {
            this.yearTo = clampPeriod(value, this.firstYear, this.lastYear);
        },
        // Année de la frise sous le pointeur : la période est centrée dessus
        yearAt(event) {
            const rect = this.$refs.track.getBoundingClientRect();
            const ratio = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 0.9999);
            return this.years[Math.floor(ratio * this.years.length)];
        },
        onTrackDown(event) {
            this.dragging = true;
            event.currentTarget.setPointerCapture?.(event.pointerId);
            this.setYearTo(this.yearAt(event) + 1);
        },
        onTrackMove(event) {
            if (this.dragging) this.setYearTo(this.yearAt(event) + 1);
        },
        onTrackUp() {
            this.dragging = false;
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

// ---------------------------------------------------------------------------
// Carte du dialogue
// ---------------------------------------------------------------------------
.success-dialog {
    @include gala-dialog;
    display: flex;
    flex-direction: column;
    max-height: 90vh;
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
        // « Les succès de … » : un prénom long ne doit pas déborder
        overflow: hidden;
        text-overflow: ellipsis;
    }

    &__gallery-btn {
        @include gala-pill(40px);
        cursor: pointer;
        flex: 0 0 auto;
        transition: border-color .2s ease, box-shadow .2s ease;

        i {
            color: $gala-gold;
            font-size: 14px;
        }

        &:hover {
            border-color: $gala-border-strong;
            box-shadow: 0 0 8px rgba(226, 192, 107, .3);
        }
    }

    &__close {
        flex: 0 0 auto;
    }

    &__body {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        padding: 16px 26px 22px;
        position: relative;
        z-index: 1;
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
        max-width: 620px;
        font-family: $gala-font-serif;
        font-style: italic;
        font-size: 16px;
        color: $gala-silver;
        line-height: 1.35;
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
    text-transform: uppercase;
}

// ---------------------------------------------------------------------------
// Navigation dans le temps
// ---------------------------------------------------------------------------
.period-nav {
    max-width: 720px;
    margin: 0 auto 18px;

    &__row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 22px;

        .gala-icon-btn:disabled {
            opacity: .3;
            cursor: default;
            box-shadow: none;
            background: transparent;
        }
    }

    &__current {
        text-align: center;
        min-width: 0;
    }

    &__years {
        @include gala-gold-text;
        font-family: $gala-font-serif;
        font-weight: 700;
        font-size: 30px;
        line-height: 1.1;
        font-variant-numeric: lining-nums;
    }

    &__caption {
        @include gala-smallcaps(11px, .2em);
        color: $gala-silver;
        margin-top: 2px;
    }
}

.period-track {
    position: relative;
    display: flex;
    margin-top: 14px;
    height: 46px;
    cursor: pointer;
    touch-action: none;
    user-select: none;
    outline: none;

    &:focus-visible .period-track__window {
        box-shadow: 0 0 0 1px $gala-gold, 0 0 14px rgba(226, 192, 107, .5);
    }

    &__line {
        position: absolute;
        left: 0;
        right: 0;
        top: 13px;
        height: 1px;
        background: rgba(226, 192, 107, .3);
    }

    &__window {
        position: absolute;
        top: 2px;
        height: 24px;
        border-radius: 999px;
        border: 1px solid $gala-gold;
        background: linear-gradient(180deg, rgba(246, 220, 142, .28), rgba(212, 167, 60, .18));
        box-shadow: 0 0 10px rgba(226, 192, 107, .35);
        transition: left .2s ease, width .2s ease;
    }

    &__year {
        position: relative;
        flex: 1 1 0;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding-top: 9px;
    }

    &__dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: #4a4b52;
        border: 1px solid rgba(226, 192, 107, .45);
        position: relative;

        .is-in & {
            background: $gala-gold-light;
            border-color: $gala-gold-light;
            box-shadow: 0 0 6px rgba(246, 220, 142, .8);
        }
    }

    &__label {
        font-size: 11px;
        color: $gala-muted;
        font-variant-numeric: lining-nums;

        .is-in & {
            color: $gala-gold-light;
            font-weight: 600;
        }
    }
}

// ---------------------------------------------------------------------------
// Compteurs
// ---------------------------------------------------------------------------
.success-counters {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    margin-bottom: 8px;
}

.success-counter {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 12px 8px;
    border-radius: 8px;
    border: 1px solid rgba(226, 192, 107, .2);
    background: rgba(0, 0, 0, .18);
    text-align: center;

    &__value {
        font-family: $gala-font-serif;
        font-weight: 700;
        font-size: 40px;
        line-height: 1;
        color: $gala-ivory;
        font-variant-numeric: lining-nums;
    }

    &__label {
        margin-top: 4px;
        font-size: 13px;
        color: $gala-silver;
    }

    &--gold {
        border-color: rgba(226, 192, 107, .6);
        background: linear-gradient(180deg, rgba(226, 192, 107, .14), rgba(226, 192, 107, .04));
        box-shadow: 0 0 14px rgba(226, 192, 107, .2);

        .success-counter__value {
            @include gala-gold-text;
            padding: 0 .1em;
        }

        .success-counter__label {
            color: $gala-gold-light;
        }
    }
}

// ---------------------------------------------------------------------------
// Sections et cartes de badges
// ---------------------------------------------------------------------------
.success-heading {
    @include gala-smallcaps(13px, .24em);
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 26px 0 16px;
    color: $gala-gold;
    font-weight: 500;
    text-align: center;

    &::before,
    &::after {
        content: '';
        flex: 1 1 auto;
        min-width: 16px;
        height: 1px;
        background: $gala-gold-line;
    }
}

.success-empty {
    margin: 0;
    text-align: center;
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 18px;
    color: $gala-muted;
}

.success-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 16px;
}

.success-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 18px 14px 14px;
    min-width: 0;
    text-align: center;
    border-radius: 10px;
    border: 1px solid color-mix(in srgb, var(--badge-color) 70%, transparent);
    background:
        radial-gradient(ellipse 90% 60% at 50% 0%, color-mix(in srgb, var(--badge-color) 34%, transparent), transparent 75%),
        linear-gradient(180deg, #2c2e33, #222327);
    box-shadow: 0 8px 20px rgba(0, 0, 0, .3), 0 0 14px color-mix(in srgb, var(--badge-color) 22%, transparent);

    &__name {
        margin-top: 6px;
        font-family: $gala-font-script;
        font-weight: 700;
        font-size: 34px;
        line-height: 1;
        padding-bottom: 2px;
        color: color-mix(in srgb, var(--badge-color) 65%, white);
        text-shadow: 0 0 12px color-mix(in srgb, var(--badge-color) 50%, transparent);
        max-width: 100%;
        overflow-wrap: anywhere;
    }

    &__motto {
        font-family: $gala-font-serif;
        font-style: italic;
        font-size: 16px;
        line-height: 1.25;
        color: $gala-silver;
    }

    &__years {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 5px;
        margin-top: auto;
        padding-top: 6px;
    }

    // Gagnés avant la période : un peu plus discrets, mais pas ternes
    &--past {
        border-color: color-mix(in srgb, var(--badge-color) 45%, transparent);
        background:
            radial-gradient(ellipse 90% 55% at 50% 0%, color-mix(in srgb, var(--badge-color) 20%, transparent), transparent 75%),
            linear-gradient(180deg, #2a2c31, #222327);
        box-shadow: 0 6px 16px rgba(0, 0, 0, .28);

        .success-card__name {
            font-size: 30px;
            text-shadow: none;
        }

        :deep(.badge-medallion) {
            box-shadow: 0 0 8px color-mix(in srgb, var(--badge-color) 40%, transparent), inset 0 -4px 8px rgba(0, 0, 0, .35);
        }
    }
}

.year-pill {
    display: inline-flex;
    align-items: center;
    height: 20px;
    padding: 0 8px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, .16);
    background: rgba(0, 0, 0, .25);
    color: $gala-silver;
    font-size: 11px;
    font-variant-numeric: lining-nums;

    &--in {
        border: none;
        background: $gala-gold-btn-gradient;
        color: $gala-btn-text;
        font-weight: 700;
    }
}

// ---------------------------------------------------------------------------
// Badges à débloquer
// ---------------------------------------------------------------------------
.success-locked {
    margin: 28px auto 0;
    max-width: 640px;
    padding: 20px 22px;
    border-radius: 12px;
    border: 1px dashed rgba(226, 192, 107, .55);
    background: rgba(0, 0, 0, .16);
    text-align: center;

    &__row {
        display: flex;
        justify-content: center;
        gap: 10px;
        margin-bottom: 12px;
    }

    &__text {
        margin: 0 0 12px;
        font-family: $gala-font-serif;
        font-size: 20px;
        color: $gala-silver;

        strong {
            color: $gala-gold-light;
            font-weight: 700;
        }
    }

    &__count {
        margin-top: 6px;
        font-size: 13px;
        color: $gala-muted;
        font-variant-numeric: lining-nums;
    }

    &__types {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px 18px;
        margin-top: 14px;

        > span {
            display: inline-flex;
            align-items: center;
            gap: 6px;
        }
    }

    &__type-count {
        font-size: 13px;
        color: $gala-silver;
    }
}

.success-gauge {
    height: 8px;
    border-radius: 999px;
    background: rgba(255, 255, 255, .08);
    border: 1px solid rgba(226, 192, 107, .25);
    overflow: hidden;

    &__fill {
        display: block;
        height: 100%;
        border-radius: 999px;
        background: $gala-gold-btn-gradient;
        box-shadow: 0 0 8px rgba(226, 192, 107, .6);
    }
}

// ---------------------------------------------------------------------------
// Téléphone
// ---------------------------------------------------------------------------
@include gala-mobile {
    .success-dialog {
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

        // Sur téléphone : icône et étiquette seulement
        &__gallery-btn {
            padding: 0 10px;
            gap: 6px;
        }

        &__gallery-label {
            display: none;
        }

        &__body {
            padding: 12px 14px 18px;
        }

        &__footer {
            flex-direction: column;
            padding: 10px 14px 14px;
        }

        &__note {
            font-size: 14px;
            text-align: center;
        }
    }

    .period-nav__row {
        gap: 12px;
    }

    .period-track__label {
        visibility: hidden;
        font-size: 10px;
    }

    .period-track__year.is-labelled .period-track__label {
        visibility: visible;
    }

    .success-heading {
        font-size: 11px;
        letter-spacing: .14em;
        white-space: nowrap;
        gap: 8px;
        margin: 22px 0 12px;
    }

    .success-counters {
        gap: 8px;
    }

    .success-counter {
        padding: 10px 4px;

        &__value {
            font-size: 32px;
        }

        &__label {
            font-size: 12px;
        }
    }

    .success-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
    }

    .success-card {
        padding: 14px 8px 10px;

        &__name {
            font-size: 28px;
        }

        &__motto {
            font-size: 14px;
        }

        &--past .success-card__name {
            font-size: 25px;
        }
    }

    .success-locked {
        padding: 16px 12px;

        &__text {
            font-size: 18px;
        }
    }
}
</style>

<style lang="scss">
// Plein écran sous la barre du haut sur téléphone (le contenu est téléporté hors du composant)
.success-dialog-overlay.v-dialog--fullscreen > .v-overlay__content {
  top: var(--gala-appbar-h);
  height: calc(100% - var(--gala-appbar-h));
  max-height: calc(100% - var(--gala-appbar-h));
}
</style>
