<template>
  <div
    class="home-hero"
    :class="{ 'is-mobile': !isDesktop, 'is-zoomed': zoomed }"
  >
    <!-- Téléphone : la même photo, très floutée, en fond -->
    <div
      v-if="agpaPhoto && !isDesktop"
      class="hero-bg"
      :style="{ backgroundImage: `url('${agpaPhoto.url}')` }"
    />

    <!-- Photo AGPA -->
    <div
      v-if="agpaPhoto"
      class="hero-frame"
    >
      <img
        ref="photo"
        :src="agpaPhoto.url"
        :alt="agpaPhoto.title"
        class="hero-photo"
        @load="onPhotoLoaded"
        @click="onPhotoTap"
      >
    </div>

    <!-- Fallback si pas de photo -->
    <div
      v-else
      class="hero-empty"
    >
      <v-icon
        size="64"
        class="hero-empty-icon"
      >
        fas fa-camera-retro
      </v-icon>
    </div>

    <!-- Légende en bas (survol sur ordinateur, toucher sur téléphone) -->
    <div
      v-if="agpaPhoto"
      class="hero-legend"
      :class="{ 'is-shown': legendShown && !zoomed }"
    >
      <span class="hero-legend-title">{{ agpaPhoto.title }}</span>
      <span class="hero-legend-sep">&middot;</span>
      <span class="hero-legend-author">{{ agpaPhoto.author }}</span>
      <span class="hero-legend-sep">&middot;</span>
      <span class="hero-legend-edition">AGPA {{ agpaPhoto.year }}</span>
      <template v-if="agpaPhoto.category">
        <span class="hero-legend-sep">&middot;</span>
        <span class="hero-legend-category">{{ agpaPhoto.category }}</span>
      </template>
      <span
        v-if="agpaPhoto.award"
        class="hero-award"
      >
        <v-icon
          size="small"
          class="mr-1"
        >fas fa-trophy</v-icon>
        {{ awardLabel }}
      </span>
    </div>

    <!-- Navigation icônes à droite -->
    <div class="hero-nav">
      <button
        class="hero-nav-btn"
        :class="{ active: visibleWidget === 'events' }"
        aria-label="Événements à venir"
        @mouseenter="onIconEnter('events')"
        @mouseleave="onIconLeave()"
        @click="onIconClick('events')"
      >
        <v-icon>fas fa-calendar-alt</v-icon>
      </button>
      <button
        class="hero-nav-btn"
        :class="{ active: visibleWidget === 'citation' }"
        aria-label="Citation"
        @mouseenter="onIconEnter('citation')"
        @mouseleave="onIconLeave()"
        @click="onIconClick('citation')"
      >
        <v-icon>fas fa-quote-left</v-icon>
      </button>
      <button
        class="hero-nav-btn"
        :class="{ active: visibleWidget === 'onThisDay' }"
        aria-label="Culture G"
        @mouseenter="onIconEnter('onThisDay')"
        @mouseleave="onIconLeave()"
        @click="onIconClick('onThisDay')"
      >
        <v-icon>fas fa-landmark</v-icon>
      </button>
    </div>

    <!-- Widget overlay -->
    <transition name="slide-right">
      <div
        v-if="visibleWidget"
        :key="visibleWidget"
        class="hero-widget-panel"
        @mouseenter="onPanelEnter()"
        @mouseleave="onPanelLeave()"
      >
        <UpcomingEventsWidget
          v-if="visibleWidget === 'events'"
          :events="upcomingEvents"
        />
        <CitationWidget
          v-if="visibleWidget === 'citation'"
          :citation="citation"
        />
        <OnThisDayWidget
          v-if="visibleWidget === 'onThisDay'"
          :events="onThisDay"
        />
      </div>
    </transition>

    <!-- Fond cliquable pour fermer un widget verrouillé -->
    <div
      v-if="lockedWidget"
      class="hero-backdrop"
      @click="lockedWidget = null"
    />
  </div>
</template>


<script>
import axios from 'axios';
import Panzoom from '@panzoom/panzoom';
import { parseAxiosResponse } from '../middleware/CommonHelper';
import UpcomingEventsWidget from '../components/widgets/UpcomingEventsWidget.vue';
import CitationWidget from '../components/widgets/CitationWidget.vue';
import OnThisDayWidget from '../components/widgets/OnThisDayWidget.vue';

const awardLabels = {
    diamond: "Diamant",
    gold: "Or",
    sylver: "Argent",
    bronze: "Bronze",
    nominated: "Nommé",
    honor: "Mention"
};

export default {
    components: {
        UpcomingEventsWidget,
        CitationWidget,
        OnThisDayWidget
    },
    data: () => ({
        upcomingEvents: [],
        citation: null,
        onThisDay: [],
        agpaPhoto: null,
        hoveredWidget: null,
        lockedWidget: null,
        closeTimer: null,
        // Téléphone : légende affichée au toucher, zoom par pincement
        legendShown: false,
        zoomed: false,
        panzoom: null
    }),
    computed: {
        awardLabel() {
            return this.agpaPhoto?.award ? awardLabels[this.agpaPhoto.award] || this.agpaPhoto.award : null;
        },
        visibleWidget() {
            return this.lockedWidget || this.hoveredWidget;
        },
        isDesktop() {
            return this.$vuetify.display.mdAndUp;
        }
    },
    watch: {
        isDesktop() {
            // Changement de mise en page : le zoom n'existe que sur téléphone
            this.legendShown = false;
            this.$nextTick(() => this.setupPanzoom());
        }
    },
    mounted() {
        this.getHomeData();
    },
    beforeUnmount() {
        this.clearTimer();
        this.destroyPanzoom();
    },
    methods: {
        getHomeData() {
            axios.get(`/api/homepage`).then(response => {
                const data = parseAxiosResponse(response);
                if (data) {
                    if (data.upcomingEvents) this.upcomingEvents = data.upcomingEvents;
                    if (data.citation) this.citation = data.citation;
                    if (data.onThisDay) this.onThisDay = data.onThisDay;
                    if (data.agpaPhoto) this.agpaPhoto = data.agpaPhoto;
                }
            });
        },
        onPhotoLoaded() {
            this.setupPanzoom();
        },
        onPhotoTap() {
            // Sur téléphone, un toucher affiche ou masque la légende (sauf pendant un zoom)
            if (!this.isDesktop && !this.zoomed) {
                this.legendShown = !this.legendShown;
            }
        },
        setupPanzoom() {
            this.destroyPanzoom();
            const img = this.$refs.photo;
            if (!img || this.isDesktop) {
                return;
            }
            this.panzoom = Panzoom(img, {
                minScale: 1,
                maxScale: 5,
                startScale: 1,
                panOnlyWhenZoomed: true,
                cursor: 'default'
            });
            img.addEventListener('panzoomchange', this.onPanzoomChange);
        },
        destroyPanzoom() {
            const img = this.$refs.photo;
            if (img) {
                img.removeEventListener('panzoomchange', this.onPanzoomChange);
            }
            if (this.panzoom) {
                this.panzoom.destroy();
                this.panzoom = null;
            }
            this.zoomed = false;
        },
        onPanzoomChange(event) {
            const zoomed = event.detail.scale > 1.01;
            if (zoomed && !this.zoomed) {
                this.legendShown = false;
            }
            if (!zoomed && this.zoomed && this.panzoom) {
                // Retour à l'échelle 1 : on recentre la photo
                this.panzoom.pan(0, 0, { animate: true });
            }
            this.zoomed = zoomed;
        },
        clearTimer() {
            if (this.closeTimer) {
                clearTimeout(this.closeTimer);
                this.closeTimer = null;
            }
        },
        onIconEnter(widget) {
            this.clearTimer();
            if (!this.lockedWidget) {
                this.hoveredWidget = widget;
            }
        },
        onIconLeave() {
            if (!this.lockedWidget) {
                this.closeTimer = setTimeout(() => {
                    this.hoveredWidget = null;
                }, 300);
            }
        },
        onIconClick(widget) {
            this.clearTimer();
            if (this.lockedWidget === widget) {
                // Clic sur le même icône verrouillé → déverrouille
                this.lockedWidget = null;
                this.hoveredWidget = null;
            } else {
                // Verrouille ce widget
                this.lockedWidget = widget;
                this.hoveredWidget = null;
            }
        },
        onPanelEnter() {
            this.clearTimer();
        },
        onPanelLeave() {
            if (!this.lockedWidget) {
                this.closeTimer = setTimeout(() => {
                    this.hoveredWidget = null;
                }, 300);
            }
        }
    }
};
</script>


<style lang="scss" scoped>
@use '@/themes/gala' as *;

.home-hero {
  height: calc(100vh - var(--gala-appbar-h));
  height: calc(100dvh - var(--gala-appbar-h));
  position: relative;
  overflow: hidden;
  background: #000;
}

// ---------------------------------------------------------------------------
// Ordinateur : la photo occupe toute la hauteur, l'excédent en largeur est coupé
// ---------------------------------------------------------------------------
.hero-frame {
  position: absolute;
  top: 0;
  left: 50%;
  height: 100%;
  transform: translateX(-50%);
}

.hero-photo {
  display: block;
  height: 100%;
  width: auto;
  max-width: none;
}

.hero-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero-empty-icon {
  color: $gala-muted;
}

// Légende : bandeau en dégradé noir, masqué par défaut
.hero-legend {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 3;
  background: linear-gradient(transparent, rgba(0, 0, 0, .88));
  padding: 40px 24px 18px;
  color: $gala-ivory;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: .95em;
  font-variant-numeric: lining-nums;
  opacity: 0;
  pointer-events: none;
  transition: opacity .3s ease;
}

.hero-frame:hover + .hero-legend,
.hero-legend.is-shown {
  opacity: 1;
}

.hero-legend-title {
  font-family: $gala-font-serif;
  font-style: italic;
  font-weight: 600;
  font-size: 1.3em;
}

.hero-legend-sep {
  color: $gala-gold;
  opacity: .7;
}

.hero-legend-author,
.hero-legend-edition,
.hero-legend-category {
  color: $gala-silver;
}

.hero-award {
  display: inline-flex;
  align-items: center;
  background: rgba(226, 192, 107, .16);
  border: 1px solid $gala-border;
  color: $gala-gold-light;
  padding: 2px 12px;
  border-radius: 999px;
  @include gala-smallcaps(12px, .16em);
}

// ---------------------------------------------------------------------------
// Boutons ronds à droite
// ---------------------------------------------------------------------------
.hero-nav {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  gap: 12px;
  z-index: 5;
  transition: opacity .3s ease;
}

.hero-nav-btn {
  @include gala-icon-btn(48px);
  background: rgba(10, 10, 11, .55);
  backdrop-filter: blur(4px);

  &.active {
    background: rgba(226, 192, 107, .18);
    box-shadow: 0 0 12px 1px rgba(226, 192, 107, .52);
    color: $gala-gold-light;
  }
}

// Backdrop pour fermer un widget verrouillé
.hero-backdrop {
  position: absolute;
  inset: 0;
  z-index: 4;
}

// Widget panel slide-in
.hero-widget-panel {
  position: absolute;
  top: 50%;
  right: 80px;
  transform: translateY(-50%);
  width: 420px;
  max-height: 70vh;
  overflow-y: auto;
  z-index: 10;
  border-radius: $gala-radius;
  box-shadow: 0 8px 32px rgba(0, 0, 0, .5);
}

// Transition slide depuis la droite
.slide-right-enter-active,
.slide-right-leave-active {
  transition: transform .3s ease, opacity .3s ease;
}

.slide-right-enter-from,
.slide-right-leave-to {
  transform: translateY(-50%) translateX(60px);
  opacity: 0;
}

// ---------------------------------------------------------------------------
// Téléphone : photo entière sur fond flouté, légende au toucher, zoom
// ---------------------------------------------------------------------------
.home-hero.is-mobile {
  .hero-bg {
    position: absolute;
    inset: 0;
    background-size: cover;
    background-position: center;
    filter: blur(26px) brightness(.5) saturate(1.1);
    transform: scale(1.15);
  }

  .hero-frame {
    inset: 0;
    left: 0;
    transform: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .hero-photo {
    width: auto;
    height: auto;
    max-width: 100%;
    max-height: 100%;
    box-shadow: 0 18px 40px rgba(0, 0, 0, .6);
    touch-action: none;
  }

  .hero-legend {
    font-size: .85em;
    padding: 32px 16px 14px;
  }

  // La légende ne s'affiche qu'au toucher (pas au survol émulé)
  .hero-frame:hover + .hero-legend:not(.is-shown) {
    opacity: 0;
  }

  .hero-nav {
    right: 8px;
    gap: 8px;
  }

  .hero-nav-btn {
    width: 40px;
    height: 40px;
    min-width: 40px;
  }

  .hero-widget-panel {
    right: 8px;
    left: 8px;
    width: auto;
    max-height: 60vh;
  }

  // Pendant le zoom, la légende et les boutons s'effacent
  &.is-zoomed .hero-nav {
    opacity: 0;
    pointer-events: none;
  }
}
</style>
