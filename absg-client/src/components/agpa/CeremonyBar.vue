<template>
  <div
    class="ceremony-live"
    :class="{ 'ceremony-live--docked': docked }"
  >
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
      <!-- En plein écran, seul le bouton pour en sortir reste : le pilote avance au clavier, ou en balayant l'écran -->
      <template v-if="!big">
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
              <span
                v-if="callUsers"
                class="ceremony-live__calls"
              ><strong>{{ inCallCount }}</strong> en visio</span>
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
            v-if="canLaunch"
            type="button"
            class="is-main"
            @click="launchOpen = true"
          >
            <i class="fas fa-play" /> Lancer la cérémonie
          </button>
          <button
            v-if="live && isPilot && state.stage === 'video'"
            type="button"
            @click="$emit('stage', 'slides')"
          >
            <i class="fas fa-forward" /> Passer la vidéo
          </button>
          <button
            v-if="!isPilot && !canLaunch"
            type="button"
            class="is-main"
            @click="askTake"
          >
            {{ takeLabel }}
          </button>
        </template>

        <!-- Visio -->
        <button
          v-if="canJoinCall"
          type="button"
          @click="$emit('join-call')"
        >
          <i class="fas fa-video" /> Rejoindre la visio
        </button>
        <template v-if="call?.status === 'joined'">
          <button
            type="button"
            class="ceremony-live__device"
            :class="{ 'is-cut': !call.mic }"
            :aria-label="call.mic ? 'Couper le micro' : 'Allumer le micro'"
            :title="call.mic ? 'Couper le micro' : 'Allumer le micro'"
            @click="toggleMic"
          >
            <i :class="call.mic ? 'fas fa-microphone' : 'fas fa-microphone-slash'" />
            <span v-if="docked">{{ call.mic ? 'On vous entend' : 'Micro coupé' }}</span>
          </button>
          <button
            v-if="call.audioOnly"
            type="button"
            class="ceremony-live__device"
            aria-label="Remettre la vidéo"
            title="Remettre la vidéo"
            @click="$emit('audio-only', false)"
          >
            <i class="fas fa-video" />
            <span v-if="docked">Remettre la vidéo</span>
          </button>
          <button
            v-else
            type="button"
            class="ceremony-live__device"
            :class="{ 'is-cut': !call.cam }"
            :aria-label="call.cam ? 'Couper la caméra' : 'Allumer la caméra'"
            :title="call.cam ? 'Couper la caméra' : 'Allumer la caméra'"
            @click="$emit('cam', !call.cam)"
          >
            <i :class="call.cam ? 'fas fa-video' : 'fas fa-video-slash'" />
            <span v-if="docked">{{ call.cam ? 'On vous voit' : 'Caméra coupée' }}</span>
          </button>
        </template>
      </template>

      <button
        v-if="big || fullscreenEnabled || call"
        type="button"
        :aria-label="big ? 'Quitter le plein écran' : 'Plein écran'"
        :title="big ? 'Quitter le plein écran' : 'Plein écran'"
        @click="toggleBig"
      >
        <i :class="big ? 'fas fa-compress' : 'fas fa-expand'" />
      </button>
      <button
        v-if="!big"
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
      v-model="launchOpen"
      max-width="480"
      :z-index="10100"
    >
      <v-card>
        <v-card-title>Lancer la cérémonie ?</v-card-title>
        <v-card-text class="text-body-1">
          <p v-if="early">
            <strong>L'heure prévue n'est pas encore passée.</strong>
          </p>
          Un décompte de 5 secondes puis la vidéo démarreront pour tout le monde, micros coupés.
          Vous animerez ensuite les diapos.
        </v-card-text>
        <v-card-actions class="flex-wrap">
          <v-btn @click="launchOpen = false">
            Annuler
          </v-btn>
          <v-spacer />
          <v-btn @click="launch(true)">
            Sans la vidéo
          </v-btn>
          <v-btn
            color="primary"
            variant="flat"
            @click="launch(false)"
          >
            Lancer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog
      v-model="resetOpen"
      max-width="440"
      :z-index="10200"
    >
      <v-card>
        <v-card-text class="text-body-1">
          Ramener tout le monde dans la salle d'attente ? Il faudra relancer la cérémonie depuis le début.
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="resetOpen = false">
            Annuler
          </v-btn>
          <v-btn
            color="primary"
            variant="flat"
            @click="reset"
          >
            Revenir à la salle d'attente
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
            <span :style="{ marginRight: '12px' }">Passer la main à</span>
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
                <td
                  v-if="callUsers"
                  :class="{ 'text-warning': !callUsers.has(p.userId) }"
                >
                  {{ callUsers.has(p.userId) ? 'En visio' : 'Pas en visio' }}
                </td>
                <td
                  v-if="callUsers"
                  :class="{ 'text-warning': callUsers.get(p.userId)?.net === 'weak' }"
                >
                  {{ networkLabel(callUsers.get(p.userId)) }}
                </td>
              </tr>
            </tbody>
          </v-table>
        </v-card-text>
        <v-card-actions>
          <v-btn
            v-if="live && isPilot && state.stage !== 'waiting'"
            @click="resetOpen = true"
          >
            Revenir à la salle d'attente
          </v-btn>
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
import { NETWORK_LABELS } from '../../middleware/CeremonyNetwork';

export default {
  props: {
    /** L'état de la cérémonie (cf. CeremonySession) */
    state: { type: Object, required: true },
    isAdmin: { type: Boolean, default: false },
    isPilot: { type: Boolean, default: false },
    /** Vrai pour la cérémonie en direct : seul le pilote change de diapo */
    live: { type: Boolean, default: false },
    /** Vrai tant que les diapos ne sont pas prêtes sur cet appareil */
    loading: { type: Boolean, default: false },
    /** Vrai avant l'heure prévue */
    early: { type: Boolean, default: false },
    /** Vrai si la musique du slide affiché ne joue pas */
    musicBlocked: { type: Boolean, default: false },
    /** Vrai pendant la séquence en musique, qui fait avancer les diapos toute seule */
    musicPlaying: { type: Boolean, default: false },
    /** L'état de la visio (cf. CeremonyCall), ou null si l'utilisateur n'y est pas */
    call: { type: Object, default: null },
    canJoinCall: { type: Boolean, default: false },
    /** Plein écran : les diapos seules, avec un seul bouton pour en sortir */
    big: { type: Boolean, default: false }
  },
  emits: ['mic', 'cam', 'audio-only', 'join-call', 'toggle-big', 'prev', 'next', 'take', 'give', 'launch', 'stage', 'resume-music', 'stop-music', 'close'],
  data: () => ({
    confirmOpen: false,
    detailsOpen: false,
    launchOpen: false,
    resetOpen: false,
    // Absent sur iPhone, où une page web ne peut pas passer en plein écran
    fullscreenEnabled: !!document.fullscreenEnabled,
    notice: null,
    noticeTimer: null
  }),
  computed: {
    // Avec la visio, la barre a sa place sous les diapos
    docked() {
      return !!this.call && !this.big;
    },
    // Les utilisateurs présents dans la visio, par identifiant (connu seulement de ceux qui y sont)
    callUsers() {
      return this.call?.status === 'joined' ? new Map(this.call.people.map(p => [p.userId, p])) : null;
    },
    inCallCount() {
      return this.others.filter(p => this.callUsers.has(p.userId)).length;
    },
    canNavigate() {
      if (this.musicPlaying || this.loading) return false;
      return this.live
        ? this.isPilot && ['slides', 'finished'].includes(this.state.stage)
        : this.isPilot || !this.state.pilot;
    },
    // Depuis la salle d'attente, sauf si un autre admin a déjà la main
    canLaunch() {
      return this.live && this.isAdmin && this.state.stage === 'waiting' && (this.isPilot || !this.state.pilot || this.state.lost);
    },
    // Tous les appareils sauf celui du pilote, ceux qui ne suivent pas en premier
    others() {
      return this.state.participants
        .filter(p => p.clientId !== this.state.pilot?.clientId)
        .sort((a, b) => a.synced - b.synced
          || (this.callUsers?.has(a.userId) ?? 0) - (this.callUsers?.has(b.userId) ?? 0)
          || a.username.localeCompare(b.username));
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
    // Lancée entre-temps par un autre admin
    canLaunch(can) {
      if (!can) this.launchOpen = false;
    },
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
  beforeUnmount() {
    clearTimeout(this.noticeTimer);
  },
  methods: {
    networkLabel(person) {
      if (!person) return '';
      return `Connexion ${NETWORK_LABELS[person.net]?.toLowerCase() ?? 'inconnue'}${person.audioOnly ? ', son seul' : ''}`;
    },
    toggleBig(event) {
      // Sans quoi Espace, pour avancer, activerait encore ce bouton
      event.currentTarget.blur();
      this.$emit('toggle-big');
    },
    toggleMic() {
      if (this.call.muted) {
        this.notify(['countdown', 'video'].includes(this.state.stage)
          ? 'Place à la vidéo : le micro reviendra après'
          : 'Place à la musique : le micro reviendra après');
        return;
      }
      this.$emit('mic', !this.call.mic);
    },
    notify(text, delay = 5000) {
      clearTimeout(this.noticeTimer);
      this.notice = text;
      this.noticeTimer = setTimeout(() => { this.notice = null; }, delay);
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
    launch(skipVideo) {
      this.launchOpen = false;
      this.$emit('launch', skipVideo);
    },
    reset() {
      this.resetOpen = false;
      this.detailsOpen = false;
      this.$emit('stage', 'waiting');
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

.ceremony-live__bar {
  .is-cut,
  .is-cut:hover {
    background: #b3363b;
  }

  .ceremony-live__calls {
    margin-left: 8px;
  }
}

// Avec la visio : une vraie barre de commandes, sous les diapos et les visages
.ceremony-live--docked {
  grid-area: bar;
  min-width: 0;

  .ceremony-live__bar {
    position: static;
    justify-content: center;
    gap: 8px;
    max-width: none;
    padding: 0;
    background: none;
    opacity: 1;

    button {
      min-height: 56px;
      padding: 0 16px;
      font-size: 17px;
    }

    .ceremony-live__device {
      min-width: 170px;
    }

    .ceremony-live__device i {
      margin-right: 8px;
    }
  }
}

@media (max-aspect-ratio: 1/1) {
  .ceremony-live--docked .ceremony-live__bar {
    gap: 6px;

    button {
      min-height: 52px;
      padding: 0 11px;
      font-size: 15px;
    }

    .ceremony-live__device {
      flex: 1 1 auto;
      min-width: 125px;
    }
  }
}

@media (max-height: 500px) and (min-aspect-ratio: 1/1) {
  .ceremony-live--docked .ceremony-live__bar button {
    min-height: 44px;
    padding: 0 10px;
    font-size: 14px;
  }

  .ceremony-live--docked .ceremony-live__bar .ceremony-live__device {
    min-width: 0;
  }
}

// Écran tactile : pas de survol pour révéler la barre
@media (hover: none) {
  .ceremony-live__bar {
    opacity: .85;
  }
}
</style>
