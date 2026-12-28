<template>
  <div class="ceremony-live">
    <!-- Message à toute la famille -->
    <p
      v-if="message"
      class="ceremony-live__message"
      role="status"
    >
      {{ message }}
    </p>

    <!-- Espace sur un bouton de la barre ne doit pas aussi faire avancer les diapos -->
    <div
      class="ceremony-live__bar"
      @keydown.space.stop
    >
      <span
        v-if="state.pilot && state.online && !state.lost"
        class="ceremony-live__pilot"
      >{{ isPilot ? 'Vous animez' : `${state.pilot.username} anime` }}</span>

      <!-- Admins : suivi des appareils et pilotage -->
      <template v-if="isAdmin && state.online">
        <button
          v-if="canNavigate"
          type="button"
          aria-label="Diapo précédente"
          @click="$emit('prev')"
        >
          <i class="fas fa-chevron-left" />
        </button>
        <button
          v-if="state.pilot"
          type="button"
          class="ceremony-live__count"
          :class="{ 'is-lost': state.lost }"
          title="Voir le détail par participant"
          @click="detailsOpen = true"
        >
          <template v-if="state.lost">
            {{ state.pilot.username }} ne répond plus
          </template>
          <template v-else>
            <strong>{{ syncedCount }} / {{ others.length }}</strong> à jour
          </template>
        </button>
        <button
          v-if="canNavigate"
          type="button"
          aria-label="Diapo suivante"
          @click="$emit('next')"
        >
          <i class="fas fa-chevron-right" />
        </button>
        <button
          v-if="musicPlaying"
          type="button"
          @click="$emit('stop-music')"
        >
          <i class="fas fa-stop" /> Arrêter la musique
        </button>
        <button
          v-if="isPilot && musicBlocked"
          type="button"
          class="is-main"
          @click="$emit('resume-music')"
        >
          <i class="fas fa-music" /> Lancer la musique
        </button>
        <button
          v-if="!isPilot"
          type="button"
          class="is-main"
          @click="askTake"
        >
          {{ takeLabel }}
        </button>
      </template>

      <button
        v-if="fullscreenEnabled"
        type="button"
        :aria-label="fullscreen ? 'Quitter le plein écran' : 'Plein écran'"
        :title="fullscreen ? 'Quitter le plein écran' : 'Plein écran'"
        @click="toggleFullscreen"
      >
        <i :class="fullscreen ? 'fas fa-compress' : 'fas fa-expand'" />
      </button>
      <button
        type="button"
        aria-label="Quitter la cérémonie"
        title="Quitter la cérémonie"
        @click="$emit('close')"
      >
        <i class="fas fa-times" />
      </button>
    </div>

    <!-- Confirmation : on ne prend pas la main par erreur à quelqu'un qui présente -->
    <v-dialog
      v-model="confirmOpen"
      max-width="440"
      :z-index="10100"
    >
      <v-card>
        <v-card-text class="text-body-1">
          {{ state.pilot?.username }} anime en ce moment. Prendre la main ? Tout le monde suivra vos diapos.
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="confirmOpen = false">
            Annuler
          </v-btn>
          <v-btn
            color="primary"
            variant="flat"
            @click="take"
          >
            Prendre la main
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog
      v-model="detailsOpen"
      max-width="560"
      scrollable
      :z-index="10100"
    >
      <v-card>
        <v-card-title>{{ syncedCount }} sur {{ others.length }} à la bonne diapo</v-card-title>
        <v-card-text>
          <div
            v-if="isPilot && otherAdmins.length > 0"
            class="d-flex flex-wrap align-center ga-2 mb-4"
          >
            <span class="mr-2">Passer la main à</span>
            <v-btn
              v-for="p of otherAdmins"
              :key="p.clientId"
              color="primary"
              variant="flat"
              @click="give(p)"
            >
              {{ p.username }}
            </v-btn>
          </div>
          <p v-if="others.length === 0">
            Personne d'autre ne suit la cérémonie pour le moment.
          </p>
          <v-table
            v-else
            density="compact"
          >
            <tbody>
              <tr
                v-for="p of others"
                :key="p.clientId"
              >
                <td>{{ p.username }}{{ p.admin ? ' (admin)' : '' }}</td>
                <td :class="p.synced ? 'text-success' : 'text-warning'">
                  {{ p.synced ? 'À jour' : 'En attente' }}
                </td>
              </tr>
            </tbody>
          </v-table>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="detailsOpen = false">
            Fermer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script>
export default {
  props: {
    /** L'état de la cérémonie (cf. CeremonySession) */
    state: { type: Object, required: true },
    isAdmin: { type: Boolean, default: false },
    isPilot: { type: Boolean, default: false },
    /** Vrai si la musique du slide affiché ne joue pas */
    musicBlocked: { type: Boolean, default: false },
    /** Vrai pendant la séquence en musique, qui fait avancer les diapos toute seule */
    musicPlaying: { type: Boolean, default: false }
  },
  emits: ['prev', 'next', 'take', 'give', 'resume-music', 'stop-music', 'close'],
  data: () => ({
    confirmOpen: false,
    detailsOpen: false,
    // Absent sur iPhone, où une page web ne peut pas passer en plein écran
    fullscreenEnabled: !!document.fullscreenEnabled,
    fullscreen: !!document.fullscreenElement,
    notice: null,
    noticeTimer: null
  }),
  computed: {
    canNavigate() {
      return !this.musicPlaying && (this.isPilot || !this.state.pilot);
    },
    // Tous les appareils sauf celui du pilote, ceux qui ne suivent pas en premier
    others() {
      return this.state.participants
        .filter(p => p.clientId !== this.state.pilot?.clientId)
        .sort((a, b) => a.synced - b.synced || a.username.localeCompare(b.username));
    },
    otherAdmins() {
      return this.others.filter(p => p.admin);
    },
    syncedCount() {
      return this.others.filter(p => p.synced).length;
    },
    takeLabel() {
      if (!this.state.pilot) return 'Animer la cérémonie';
      return this.state.lost ? 'Prendre la place' : 'Prendre la main';
    },
    message() {
      if (!this.state.online) {
        return this.state.pilot ? 'Connexion perdue, nouvelle tentative…' : null;
      }
      if (this.state.lost) return 'Un instant, la cérémonie va reprendre';
      return this.notice;
    }
  },
  watch: {
    'state.pilot'(pilot, former) {
      if (pilot?.clientId === former?.clientId) return;
      this.confirmOpen = false;
      if (!pilot) {
        this.detailsOpen = false;
        this.notify(null);
      } else {
        this.notify(this.isPilot ? 'Vous animez : tout le monde suit vos diapos' : `${pilot.username} anime la cérémonie`);
      }
    }
  },
  mounted() {
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
  },
  beforeUnmount() {
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    if (document.fullscreenElement) {
      document.exitFullscreen();
    }
    clearTimeout(this.noticeTimer);
  },
  methods: {
    onFullscreenChange() {
      this.fullscreen = !!document.fullscreenElement;
    },
    toggleFullscreen() {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        // Toute la page, pour que les fenêtres de confirmation restent visibles
        document.documentElement.requestFullscreen().catch(() => {});
      }
    },
    notify(text) {
      clearTimeout(this.noticeTimer);
      this.notice = text;
      this.noticeTimer = setTimeout(() => { this.notice = null; }, 5000);
    },
    askTake() {
      if (this.state.pilot && !this.state.lost) {
        this.confirmOpen = true;
      } else {
        this.take();
      }
    },
    take() {
      this.confirmOpen = false;
      this.$emit('take');
    },
    give(participant) {
      this.detailsOpen = false;
      this.$emit('give', participant.clientId);
    }
  }
};
</script>

<style lang="scss" scoped>
.ceremony-live {
  font-family: Roboto, sans-serif;
}

.ceremony-live__message {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: calc(100% - 20px);
  margin: 0;
  padding: 7px 16px;
  border: 1px solid rgba(226, 192, 107, .45);
  border-radius: 20px;
  background: rgba(0, 0, 0, .8);
  color: #f4ecd8;
  font-size: 16px;
  text-align: center;
  z-index: 2;
}

.ceremony-live__bar {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  max-width: calc(100% - 16px);
  padding: 4px;
  border-radius: 12px;
  background: rgba(0, 0, 0, .65);
  opacity: .4;
  transition: opacity .3s;
  z-index: 2;

  &:hover,
  &:focus-within,
  &:has(.is-lost) {
    opacity: 1;
  }

  button {
    min-width: 44px;
    min-height: 44px;
    padding: 0 12px;
    border-radius: 8px;
    background: #33343a;
    color: #f4ecd8;
    font-size: 15px;
    line-height: 1.2;
    white-space: nowrap;
  }

  button:hover {
    background: #45464d;
  }

  .ceremony-live__pilot {
    align-self: center;
    padding: 0 8px;
    color: #f4ecd8;
    font-size: 15px;
  }

  .is-main,
  .is-main:hover {
    background: #e2c06b;
    color: #1a1408;
    font-weight: 700;
  }

  .is-lost,
  .is-lost:hover {
    background: #7a2529;
    white-space: normal;
  }
}

// Écran tactile : pas de survol pour révéler la barre
@media (hover: none) {
  .ceremony-live__bar {
    opacity: .85;
  }
}
</style>
