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
      <LinkCard
        v-if="canJoin"
        :href="`/agpa/ceremony/${agpaMeta.year}`"
        icon="fas fa-tv"
        title="Rejoindre la cérémonie"
        desc="La salle d'attente est ouverte : retrouvez la famille avant le début."
        featured
      />
      <LinkCard
        v-else
        to="/agpa/ceremony"
        icon="fas fa-tv"
        title="Suivre la cérémonie en direct"
        :desc="visioEnabled ? 'Les diapos et la visio avec la famille, sur la même page.' : 'Vivez la remise des prix depuis le site, comme si vous y étiez.'"
        featured
      />
      <!-- La visio intégrée à la cérémonie remplace ce lien, une fois configurée sur le serveur -->
      <LinkCard
        v-if="!visioEnabled"
        href="https://meet.jit.si/AbsolumentG"
        icon="fas fa-video"
        title="Rejoindre la visioconférence"
        desc="meet.jit.si/AbsolumentG, ouverte pendant la cérémonie."
      />
      <LinkCard
        to="/agpa/ceremony"
        icon="fas fa-clock-rotate-left"
        title="Revoir les cérémonies passées"
        desc="Toutes les éditions précédentes sont disponibles en ligne."
      />
    </nav>
  </div>
</template>


<script>
import axios from 'axios';
import { mapState } from '../../stores/helpers';
import { format } from 'date-fns';
import { fr } from "date-fns/locale";
import store from '../../stores/helpers';
import { ceremonyAccess, fetchCeremonyLive } from '../../middleware/CeremonyLive';

import LinkCard from './components/LinkCard.vue';
import PhaseHeader from './components/PhaseHeader.vue';

const pad = n => String(n).padStart(2, "0");

export default {
    components: {
        LinkCard,
        PhaseHeader
    },
    store,
    data: () => ({
        now: Date.now(),
        timer: null,
        live: null, // où en est la cérémonie (cf. CeremonyLive)
        visioEnabled: false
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
        canJoin() {
            return ['open', 'started'].includes(ceremonyAccess(this.live, this.now));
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
    watch: {
        'agpaMeta.year': {
            immediate: true,
            async handler(year) {
                if (year) {
                    fetchCeremonyLive(year).then(live => { this.live = live; });
                    const response = await axios.get(`/api/agpa/ceremony/${year}/visio`).catch(() => null);
                    this.visioEnabled = !!response?.data?.enabled;
                }
            }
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
}
</style>
