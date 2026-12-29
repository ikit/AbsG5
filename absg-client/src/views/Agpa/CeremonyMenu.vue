<template>
  <v-container>
    <!-- Debug Panel -->
    <v-card
      v-if="debugMode"
      :style="{
        margin: '10px auto',
        marginTop: '60px',
        padding: '15px',
        maxWidth: '600px',
        background: '#fff3cd',
        border: '2px solid #ffc107'
      }"
    >
      <div class="text-center mb-3">
        <strong>🔧 Mode Debug - Simulation de Phase</strong>
      </div>
      <v-row dense>
        <v-col
          cols="12"
          sm="6"
        >
          <v-btn
            block
            size="small"
            :color="debugPhase === 'phase1-4' ? 'primary' : 'default'"
            @click="setDebugPhase('phase1-4')"
          >
            Phase 1-4 (timer)
          </v-btn>
        </v-col>
        <v-col
          cols="12"
          sm="6"
        >
          <v-btn
            block
            size="small"
            :color="debugPhase === 'phase5' ? 'primary' : 'default'"
            @click="setDebugPhase('phase5')"
          >
            Phase 5 (revoir)
          </v-btn>
        </v-col>
        <v-col
          cols="12"
          sm="6"
        >
          <v-btn
            block
            size="small"
            :color="debugPhase === 'interlude' ? 'primary' : 'default'"
            @click="setDebugPhase('interlude')"
          >
            Interlude (annonce)
          </v-btn>
        </v-col>
        <v-col
          cols="12"
          sm="6"
        >
          <v-btn
            block
            size="small"
            color="error"
            @click="toggleDebugMode()"
          >
            Désactiver debug
          </v-btn>
        </v-col>
      </v-row>
      <div class="ceremony-menu__debug-hint">
        <span v-if="debugPhase === 'phase1-4'">Période 1: Nouvelle édition (oct-déc/jan) - Affiche timer</span>
        <span v-else-if="debugPhase === 'phase5'">Période 2: Post-cérémonie (janv) - Revoir la cérémonie</span>
        <span v-else-if="debugPhase === 'interlude'">Période 3: Interlude (fév-sept) - Annonce prochaine édition</span>
      </div>
    </v-card>

    <v-card
      :style="{
        margin: $vuetify.display.smAndDown ? '10px auto' : '20px auto',
        marginTop: debugMode ? '20px' : ($vuetify.display.smAndDown ? '60px' : '100px'),
        width: $vuetify.display.smAndDown ? '100%' : '600px',
        maxWidth: $vuetify.display.smAndDown ? '100%' : '600px',
        display: 'relative',
        padding: $vuetify.display.smAndDown ? '30px 10px 20px 10px' : '40px 10px 40px 10px',
        overflow: 'visible'
      }"
    >
      <img
        src="/img/agpa/cupesMaxi/c1.png"
        :width="$vuetify.display.smAndDown ? '120px' : '200px'"
        :style="{
          position: 'absolute',
          top: $vuetify.display.smAndDown ? '-60px' : '-100px',
          left: $vuetify.display.smAndDown ? 'calc(50% - 60px)' : 'calc(50% - 100px)'
        }"
      >
      <h2
        :style="{
          textAlign: 'center',
          fontSize: $vuetify.display.smAndDown ? '1.8em' : '3em',
          fontWeight: 'bold',
          fontFamily: 'Tangerine, serif',
          color: '#c0b44f',
          lineHeight: '1em'
        }"
      >
        <span
          :style="{
            fontSize: '2em',
            fontWeight: 'normal',
            paddingRight: '3px'
          }"
        >{{ agpaMeta ? (agpaMeta.year - 2005) : "?" }} </span><sup>ème</sup> cérémonie des A.G.P.A.
      </h2>
      <p
        v-if="timerEnable"
        :style="{
          textAlign: 'center',
          fontSize: $vuetify.display.smAndDown ? '1.2em' : '2em',
          fontWeight: 'bold',
          fontFamily: 'Tangerine, serif',
          opacity: 0.3
        }"
      >
        ouverture dans
      </p>
      <Timer
        v-if="timerEnable && current.ceremonyDate"
        :key="current.ceremonyDate.getTime()"
        :end="current.ceremonyDate"
        style="margin: auto"
      />
      <!-- La cérémonie s'ouvre dans son propre onglet, d'abord en salle d'attente -->
      <div
        v-if="access !== 'soon' || isAdmin"
        class="ceremony-menu__join"
      >
        <v-btn
          v-if="access !== 'soon'"
          color="primary"
          size="large"
          :href="ceremonyUrl"
          target="_blank"
        >
          <v-icon start>
            fas fa-play
          </v-icon>
          {{ access === 'over' ? 'Revoir la cérémonie' : 'Rejoindre la cérémonie' }}
        </v-btn>
        <v-btn
          v-else
          variant="text"
          :href="ceremonyUrl"
          target="_blank"
        >
          Ouvrir la salle d'attente (admins)
        </v-btn>
      </div>
      <div class="ceremony-menu__preload">
        <template v-if="!assetsReady">
          <v-progress-linear
            :model-value="preloadProgress"
            :indeterminate="preloadTotal === 0"
            color="primary"
            height="6"
            rounded
          />
          <p>
            Préparation de la cérémonie : {{ preloadProgress }}%
            <span v-if="preloadTotal > 0">({{ preloadDone }}/{{ preloadTotal }})</span>
          </p>
        </template>
        <template v-else-if="preloadFailed > 0">
          <p class="ceremony-menu__preload-warning">
            {{ preloadFailed }} fichier(s) n'ont pas pu être préchargés : ils seront chargés pendant la cérémonie.
          </p>
          <v-btn
            size="small"
            variant="text"
            @click="preloadCeremony()"
          >
            Réessayer
          </v-btn>
        </template>
        <p v-else>
          Tout est prêt sur votre appareil pour la cérémonie
        </p>
      </div>
    </v-card>

    <!-- Panneau annonce prochaine édition (Période Interlude: février à septembre) -->
    <v-card
      v-if="isInterludePeriod"
      :style="{
        margin: $vuetify.display.smAndDown ? '20px auto' : '40px auto',
        width: $vuetify.display.smAndDown ? '100%' : '600px',
        maxWidth: $vuetify.display.smAndDown ? '100%' : '600px',
        padding: $vuetify.display.smAndDown ? '20px' : '30px',
        textAlign: 'center'
      }"
    >
      <h3
        :style="{
          fontSize: $vuetify.display.smAndDown ? '1.5em' : '2em',
          fontWeight: 'bold',
          fontFamily: 'Tangerine, serif',
          color: '#c0b44f',
          marginBottom: '15px'
        }"
      >
        Prochaine édition des A.G.P.A.
      </h3>
      <p
        :style="{
          fontSize: $vuetify.display.smAndDown ? '1em' : '1.2em',
          marginBottom: '10px',
          opacity: 0.8
        }"
      >
        La {{ agpaMeta ? (agpaMeta.year - 2005) : '?' }}<sup>ème</sup> édition des A.G.P.A. débutera le <strong>1er octobre {{ agpaMeta ? agpaMeta.year : '' }}</strong>
      </p>
      <p
        v-if="settings && settings.agpaSpecialEdition && settings.agpaSpecialEdition.title"
        :style="{
          fontSize: $vuetify.display.smAndDown ? '0.9em' : '1.1em',
          fontStyle: 'italic',
          opacity: 0.7
        }"
      >
        Thème de la catégorie spéciale : <strong>{{ settings.agpaSpecialEdition.title }}</strong>
      </p>
    </v-card>

    <div class="preloadInfo">
      <p v-if="timerEnable">
        Vous avez encore le temps... en attendant vous pouvez revoir les anciennes cérémonies :
      </p>
      <p v-else>
        Vous pouvez revoir les anciennes cérémonies :
      </p>
    </div>

    <v-container fluid>
      <div class="ceremony-editions-grid">
        <a
          v-for="edition in formerEditions"
          v-show="edition.photos && edition.photos.length > 0"
          :key="edition.year"
          :href="`/agpa/ceremony/${edition.year}`"
          target="_blank"
          class="text-decoration-none ceremony-edition-link"
        >
          <v-card class="ceremony-edition-card">
            <v-img
              :src="`/files/agpa/${edition.year}/mini/${edition.photos[0].filename}`"
              :height="$vuetify.display.xs ? 120 : 150"
              cover
            />
            <p class="ceremony-edition-year">{{ edition.year }}</p>
          </v-card>
        </a>
      </div>
    </v-container>
  </v-container>
</template>


<script>
import axios from 'axios';
import store from '../../stores/helpers';
import { mapState } from '../../stores/helpers';
import { parseAxiosResponse } from '../../middleware/CommonHelper';
import Timer from '../../components/Timer.vue';
import { loadMusicCues } from '../../middleware/CeremonyMusicHelper';
import { buildCeremonySlides, collectCeremonyAssets } from '../../middleware/CeremonySlidesHelper';
import { ceremonyAccess, fetchCeremonyLive } from '../../middleware/CeremonyLive';
import { preloadCeremonyAssets } from '../../middleware/CeremonyAssetCache';

export default {
    name: 'CeremonyMenu',
    store,
    components: {
        Timer,
    },
    data: () => ({
        isLoading: false,
        isAdmin: false,
        now: Date.now(),
        clock: null,
        live: null, // où en est la cérémonie (cf. CeremonyLive)
        // Préchargement des médias de la cérémonie
        assetsReady: false,
        preloadDone: 0,
        preloadTotal: 0,
        preloadFailed: 0,
        preloadYear: null,

        formerEditions: [],
        current: {
            ceremonyDate: null
        },

        // Debug mode
        debugMode: false,
        debugPhase: null

    }),
    computed: {
        ...mapState([
            'settings',
            'agpaMeta',
            'user'
        ]),

        ceremonyUrl() {
            return `/agpa/ceremony/${this.agpaMeta?.year}`;
        },

        // Ce qu'on propose à la famille : attendre, rejoindre la salle d'attente, ou revoir la cérémonie
        access() {
            if (this.debugMode && this.debugPhase) {
                return this.debugPhase === 'phase5' ? 'over' : 'soon';
            }
            return this.live ? ceremonyAccess(this.live, this.now) : (this.timerEnable ? 'soon' : 'started');
        },

        timerEnable() {
            return !this.current.ceremonyDate || this.now + (this.live?.offset ?? 0) < this.current.ceremonyDate.getTime();
        },

        isInterludePeriod() {
            // En mode debug, vérifier si on est en période interlude
            if (this.debugMode && this.debugPhase === 'interlude') {
                return true;
            }

            // En mode normal, vérifier si on est entre février et septembre
            if (!this.debugMode && this.current.ceremonyDate) {
                const now = new Date();
                const month = now.getMonth(); // 0-11
                // Février (1) à septembre (8)
                // Et la cérémonie doit être très loin dans le futur (plus de 60 jours)
                const daysUntilCeremony = (this.current.ceremonyDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
                return month >= 1 && month <= 8 && daysUntilCeremony > 60;
            }

            return false;
        },

        preloadProgress() {
            return this.preloadTotal > 0 ? Math.floor(this.preloadDone * 100 / this.preloadTotal) : 0;
        }
    },
    watch: {
        'settings': function () {
            if (this.agpaMeta && this.settings) {
                setTimeout(() => this.resetTimer());
            }
        },
        'agpaMeta': function () {
            if (this.agpaMeta && this.settings) {
                setTimeout(() => this.resetTimer());
            }
        }
    },
    mounted() {
        this.clock = setInterval(() => { this.now = Date.now(); }, 1000);
        // De retour de la cérémonie, ouverte dans un autre onglet
        window.addEventListener('focus', this.refreshLive);
        this.isAdmin = this.user?.roles?.find(e => e === "admin") !== undefined;

        // Activer le mode debug si URL contient ?debug=true (pour les admins uniquement)
        if (this.isAdmin && this.$route.query.debug === 'true') {
            this.debugMode = true;
        }

        // Ajouter un raccourci clavier pour les admins (Ctrl+Shift+D)
        if (this.isAdmin) {
            window.addEventListener('keydown', (e) => {
                if (e.ctrlKey && e.shiftKey && e.key === 'D') {
                    e.preventDefault();
                    this.toggleDebugMode();
                }
            });
        }

        if (this.agpaMeta && this.settings) {
            // On récupère la date de la cérémonie depuis les settings du site
            setTimeout(() => this.resetTimer());
        }
        if (!this.agpaMeta) {
            store.dispatch('initAGPA');
        }

        this.isLoading = true;
        axios.get(`/api/agpa/archives`).then(response => {
            this.formerEditions = parseAxiosResponse(response);
            this.isLoading = false;
        }).catch( err => {
            store.commit("onError", err);
        });
    },
    beforeUnmount() {
        clearInterval(this.clock);
        window.removeEventListener('focus', this.refreshLive);
    },
    methods: {
        async refreshLive() {
            if (this.agpaMeta) {
                this.live = await fetchCeremonyLive(this.agpaMeta.year) ?? this.live;
            }
        },

        resetTimer() {
            if (!this.agpaMeta) return;

            // La cérémonie débute à la fin de la phase 4, calculée par le serveur
            // (les paramètres AGPA arrivent sous forme de chaînes : ne pas les recalculer ici)
            const boundaries = Array.isArray(this.agpaMeta.boudaries) ? this.agpaMeta.boudaries : [];
            if (boundaries[3]) {
                this.current.ceremonyDate = new Date(boundaries[3].endDate);
            }

            // Une seule fois par édition (resetTimer est rappelé à chaque mise à jour des settings)
            if (this.preloadYear !== this.agpaMeta.year) {
                this.refreshLive();
                this.preloadCeremony();
            }
        },

        // Met en cache les médias de la cérémonie (photos, avatars, coupes, musiques). La salle d'attente
        // prend le relais si ce n'est pas terminé, et charge la vidéo d'introduction
        async preloadCeremony() {
            const year = this.agpaMeta.year;
            this.preloadYear = year;
            this.assetsReady = false;
            this.preloadDone = 0;
            this.preloadTotal = 0;
            this.preloadFailed = 0;
            try {
                const [response, cues] = await Promise.all([axios.get(`/api/agpa/ceremony/${year}`), loadMusicCues()]);
                const data = parseAxiosResponse(response);
                const urls = data ? collectCeremonyAssets(buildCeremonySlides(data, cues)) : [];
                const result = await preloadCeremonyAssets(year, urls, ({ done, total, failed }) => {
                    this.preloadDone = done;
                    this.preloadTotal = total;
                    this.preloadFailed = failed;
                });
                this.preloadFailed = result.failed.length;
            } catch (err) {
                // Données indisponibles : on ne bloque pas la cérémonie, les médias seront chargés à la volée
                console.warn("Préchargement de la cérémonie impossible", err);
                this.preloadFailed = Math.max(1, this.preloadTotal - this.preloadDone);
            }
            if (this.preloadYear === year) {
                this.assetsReady = true;
            }
        },

        // Debug mode methods
        toggleDebugMode() {
            this.debugMode = !this.debugMode;
            if (!this.debugMode) {
                this.debugPhase = null;
                this.resetTimer(); // Recalculer avec les vraies dates
            }
        },

        setDebugPhase(phase) {
            this.debugPhase = phase;
            const now = new Date();
            const currentYear = now.getFullYear();

            if (phase === 'phase1-4') {
                // Période 1: Nouvelle édition (phases 1-4: octobre à cérémonie)
                // Simuler qu'on est le 15 novembre avec cérémonie dans 1 mois
                this.current.ceremonyDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            } else if (phase === 'phase5') {
                // Période 2: Post-cérémonie (phase 5: de fin cérémonie à fin janvier)
                // Simuler qu'on est en janvier, cérémonie passée
                this.current.ceremonyDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
            } else if (phase === 'interlude') {
                // Période 3: Interlude (février à septembre)
                // Simuler qu'on est en mars, cérémonie très loin dans le futur (octobre prochain)
                const nextOctober = new Date(currentYear, 9, 1, 0, 0, 0);
                // Si on est déjà passé octobre, prendre l'année suivante
                if (now.getMonth() >= 9) {
                    nextOctober.setFullYear(currentYear + 1);
                }
                this.current.ceremonyDate = nextOctober;
            }
        }
    }
};
</script>

<style lang="scss" scoped>
@use '../../themes/global.scss' as *;
@use '../../themes/agpa.scss' as *;


.ceremony-editions-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 20px;
  padding: 10px;
}

.ceremony-edition-link,
.ceremony-edition-link:hover,
.ceremony-edition-link:visited,
.ceremony-edition-link:active {
  text-decoration: none !important;
  flex: 0 0 auto;

  & * {
    text-decoration: none !important;
  }
}

.ceremony-edition-card {
  width: 250px;
}

.ceremony-edition-year {
  margin: 0;
  text-align: center;
  font-size: 3em;
  font-weight: bold;
  font-family: 'Tangerine', serif;
  opacity: 0.5;
  line-height: 1em;
}

@media (max-width: 600px) {
  .ceremony-editions-grid {
    gap: 12px;
  }

  .ceremony-edition-card {
    width: 150px;
  }

  .ceremony-edition-year {
    font-size: 2em;
  }
}

.ceremony-menu__debug-hint {
    margin-top: 10px;
    font-size: 0.8em;
    text-align: center;
    opacity: 0.7;
}

.ceremony-menu__join {
    margin-top: 20px;
    text-align: center;
}

.ceremony-menu__preload {
    max-width: 360px;
    margin: 16px auto 0;
    text-align: center;
    font-size: 0.9em;
    opacity: 0.7;

    p {
        margin: 6px 0 0;
    }
}

.ceremony-menu__preload-warning {
    color: rgb(var(--v-theme-warning));
}

.preloadInfo {
    text-align: center;
    font-size: 1em;
    font-weight: bold;
    font-family: serif;
    opacity: 0.5
}

</style>
