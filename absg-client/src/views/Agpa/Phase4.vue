<template>
  <div class="p4">
    <PhaseHeader :phase="4" />

    <section
      class="p4-countdown"
      aria-label="Compte à rebours avant la cérémonie"
    >
      <div class="p4-countdown__kicker">
        Cérémonie dans
      </div>
      <div
        class="p4-countdown__clock"
        role="timer"
      >
        <div class="p4-countdown__unit">
          <span class="p4-countdown__value">{{ countdown.hours }}</span>
          <span class="p4-countdown__label">heures</span>
        </div>
        <span class="p4-countdown__sep">:</span>
        <div class="p4-countdown__unit">
          <span class="p4-countdown__value">{{ countdown.minutes }}</span>
          <span class="p4-countdown__label">minutes</span>
        </div>
        <span class="p4-countdown__sep">:</span>
        <div class="p4-countdown__unit">
          <span class="p4-countdown__value">{{ countdown.seconds }}</span>
          <span class="p4-countdown__label">secondes</span>
        </div>
      </div>
      <div
        v-if="ceremonyDate"
        class="p4-countdown__date"
      >
        {{ ceremonyDate }}
      </div>

      <ul
        v-if="stats.length"
        class="p4-stats"
      >
        <li
          v-for="s in stats"
          :key="s.label"
          class="p4-stats__item"
        >
          <span class="p4-stats__value">{{ s.value }}</span>
          <span class="p4-stats__label">{{ s.label }}</span>
        </li>
      </ul>
    </section>

    <nav
      class="p4-links"
      aria-label="Suivre la cérémonie"
    >
      <router-link
        to="/agpa/ceremony"
        class="p4-link p4-link--featured"
      >
        <span class="p4-link__icon"><v-icon size="22">fas fa-tv</v-icon></span>
        <span class="p4-link__text">
          <span class="p4-link__title">Suivre la cérémonie en direct</span>
          <span class="p4-link__desc">Vivez la remise des prix depuis le site, comme si vous y étiez.</span>
        </span>
        <v-icon
          size="14"
          class="p4-link__arrow"
        >
          fas fa-chevron-right
        </v-icon>
      </router-link>
      <a
        href="https://meet.jit.si/AbsolumentG"
        target="_blank"
        rel="noopener"
        class="p4-link"
      >
        <span class="p4-link__icon"><v-icon size="20">fas fa-video</v-icon></span>
        <span class="p4-link__text">
          <span class="p4-link__title">Rejoindre la visioconférence</span>
          <span class="p4-link__desc">meet.jit.si/AbsolumentG, ouverte pendant la cérémonie.</span>
        </span>
        <v-icon
          size="14"
          class="p4-link__arrow"
        >
          fas fa-arrow-up-right-from-square
        </v-icon>
      </a>
      <router-link
        to="/agpa/ceremony"
        class="p4-link"
      >
        <span class="p4-link__icon"><v-icon size="20">fas fa-clock-rotate-left</v-icon></span>
        <span class="p4-link__text">
          <span class="p4-link__title">Revoir les cérémonies passées</span>
          <span class="p4-link__desc">Toutes les éditions précédentes sont disponibles en ligne.</span>
        </span>
        <v-icon
          size="14"
          class="p4-link__arrow"
        >
          fas fa-chevron-right
        </v-icon>
      </router-link>
    </nav>
  </div>
</template>


<script>
import { mapState } from '../../stores/helpers';
import { format } from 'date-fns';
import { fr } from "date-fns/locale";
import store from '../../stores/helpers';

import PhaseHeader from './components/PhaseHeader.vue';

const pad = n => String(n).padStart(2, "0");

export default {
    components: {
        PhaseHeader
    },
    store,
    data: () => ({
        now: Date.now(),
        timer: null
    }),
    computed: {
        ...mapState([
            'agpaMeta'
        ]),
        // La cérémonie a lieu à la fin de la phase 4
        ceremony() {
            const b = this.agpaMeta && Array.isArray(this.agpaMeta.boudaries) ? this.agpaMeta.boudaries[3] : null;
            return b ? new Date(b.endDate) : null;
        },
        ceremonyDate() {
            return this.ceremony ? format(this.ceremony, "EEEE d MMMM 'à' HH'h'mm", { locale: fr }) : "";
        },
        countdown() {
            const left = this.ceremony ? Math.max(0, Math.floor((this.ceremony.getTime() - this.now) / 1000)) : 0;
            return {
                hours: pad(Math.floor(left / 3600)),
                minutes: pad(Math.floor((left % 3600) / 60)),
                seconds: pad(left % 60)
            };
        },
        // Statistiques disponibles dans agpaMeta : photos et catégories
        stats() {
            if (!this.agpaMeta || !this.agpaMeta.categories) {
                return [];
            }
            const ids = Array.isArray(this.agpaMeta.categoriesOrders) ? this.agpaMeta.categoriesOrders : [];
            const photos = ids.reduce((sum, id) => sum + (Number(this.agpaMeta.categories[id]?.totalPhotos) || 0), 0);
            const res = [];
            if (photos > 0) {
                res.push({ value: photos, label: "photos" });
            }
            if (ids.length > 0) {
                res.push({ value: ids.length, label: "catégories" });
            }
            return res;
        }
    },
    mounted () {
        if (!this.agpaMeta) {
            store.dispatch('initAGPA');
        }
        this.timer = setInterval(() => { this.now = Date.now(); }, 1000);
    },
    beforeUnmount() {
        clearInterval(this.timer);
    }
};
</script>


<style lang="scss" scoped>
@use '@/themes/gala' as *;

.p4 {
    padding-bottom: 48px;
}

// ---------------------------------------------------------------------------
// Panneau du compte à rebours
// ---------------------------------------------------------------------------
.p4-countdown {
    @include gala-card(false);
    @include gala-double-frame;
    position: relative;
    max-width: 1136px;
    margin: 16px auto 0;
    padding: 40px 32px 36px;
    text-align: center;
}

.p4-countdown__kicker {
    @include gala-smallcaps(15px, .3em);
    color: $gala-gold;
}

.p4-countdown__clock {
    display: flex;
    justify-content: center;
    align-items: flex-start;
    gap: 18px;
    margin-top: 8px;
}

.p4-countdown__unit {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 1.4em;
}

.p4-countdown__value,
.p4-countdown__sep {
    @include gala-gold-text;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 88px;
    line-height: 1;
    font-variant-numeric: lining-nums tabular-nums;
}

.p4-countdown__sep {
    opacity: .7;
}

.p4-countdown__label {
    @include gala-smallcaps(12px, .22em);
    color: $gala-muted;
    margin-top: 6px;
}

.p4-countdown__date {
    @include gala-gold-text;
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 44px;
    line-height: 1.2;
    margin-top: 14px;
    padding: 0 .2em;
}

.p4-stats {
    list-style: none;
    display: flex;
    justify-content: center;
    gap: 40px;
    margin: 22px auto 0;
    padding: 18px 0 0;
    max-width: 520px;
    border-top: 1px solid $gala-border-soft;
}

.p4-stats__item {
    display: flex;
    align-items: baseline;
    gap: 8px;
}

.p4-stats__value {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 30px;
    color: $gala-ivory;
    font-variant-numeric: lining-nums;
}

.p4-stats__label {
    @include gala-smallcaps(13px, .2em);
    color: $gala-silver-2;
}

// ---------------------------------------------------------------------------
// Cartes de liens
// ---------------------------------------------------------------------------
.p4-links {
    max-width: 1136px;
    margin: 28px auto 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 20px;
}

.p4-link {
    @include gala-card(true);
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 18px 18px 18px 16px;
    color: $gala-ivory;
    text-decoration: none;
}

.p4-link__icon {
    flex: 0 0 auto;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid $gala-border;
    color: $gala-gold;
    background: rgba(0, 0, 0, .25);
}

.p4-link__text {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    flex: 1 1 auto;
}

.p4-link__title {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 21px;
    line-height: 1.15;
}

.p4-link__desc {
    font-size: 13px;
    line-height: 1.4;
    color: $gala-muted;
}

.p4-link__arrow {
    color: $gala-gold;
    flex: 0 0 auto;
}

.p4-link--featured {
    border-color: $gala-border-strong;
    box-shadow: $gala-card-shadow, 0 0 18px rgba(226, 192, 107, .28);

    .p4-link__icon {
        background: $gala-gold-btn-gradient;
        border-color: $gala-gold-light;
        color: $gala-btn-text;
    }

    .p4-link__title {
        color: $gala-gold-light;
    }
}

// ---------------------------------------------------------------------------
// Largeurs intermédiaires et téléphone
// ---------------------------------------------------------------------------
@media (max-width: 1199.98px) {
    .p4-countdown,
    .p4-links {
        margin-left: 32px;
        margin-right: 32px;
    }
}

@include gala-mobile {
    .p4-countdown {
        margin: 8px 16px 0;
        padding: 28px 12px 24px;
    }

    .p4-countdown__kicker {
        font-size: 12px;
    }

    .p4-countdown__clock {
        gap: 6px;
    }

    .p4-countdown__value,
    .p4-countdown__sep {
        font-size: clamp(44px, 15vw, 64px);
    }

    .p4-countdown__label {
        font-size: 10px;
        letter-spacing: .14em;
    }

    .p4-countdown__date {
        font-size: 34px;
    }

    .p4-stats {
        gap: 24px;
    }

    .p4-stats__value {
        font-size: 24px;
    }

    .p4-links {
        margin: 20px 16px 0;
        grid-template-columns: 1fr;
        gap: 12px;
    }

    .p4-link__title {
        font-size: 19px;
    }
}
</style>
