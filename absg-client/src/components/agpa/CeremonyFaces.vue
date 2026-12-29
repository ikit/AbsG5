<template>
  <div
    class="faces"
    :class="{ 'faces--pip': pip, 'faces--hidden': pip && !pipFace }"
  >
    <!-- Le son de chaque participant, qu'il soit affiché ou non -->
    <audio
      v-for="s of sounds"
      :key="s.key"
      :ref="el => play(el, s.track)"
      autoplay
    />

    <CeremonyFace
      v-if="pip && pipFace"
      :person="pipFace"
      :speaks="true"
    />
    <div
      v-else-if="!pip && call.status === 'joined' && call.audioOnly"
      class="faces__lost"
      role="status"
    >
      <strong>Vous êtes en son seul</strong>
      <span>Les visages sont masqués pour ménager votre connexion. Vous entendez la famille, et elle vous entend si votre micro est allumé.</span>
      <button
        type="button"
        @click="allOpen = true"
      >
        {{ call.people.length > 1 ? `Voir les ${call.people.length} participants` : 'Vous êtes seul pour le moment' }}
      </button>
    </div>
    <template v-else-if="!pip && call.status === 'joined'">
      <CeremonyFace
        v-for="p of visible"
        :key="p.id"
        :person="p"
        v-bind="faceProps(p)"
      />
      <button
        type="button"
        class="faces__more"
        @click="allOpen = true"
      >
        {{ call.people.length > 1 ? `Voir les ${call.people.length} participants` : 'Vous êtes seul pour le moment' }}
      </button>
    </template>

    <div
      v-else-if="!pip && call.status === 'lost'"
      class="faces__lost"
    >
      <strong>La visio est coupée</strong>
      <span v-if="reconnecting">Votre connexion a été perdue. Nous essayons de vous ramener dans la visio…</span>
      <span v-else>La cérémonie continue ici. Pour retrouver la famille :</span>
      <button
        type="button"
        @click="$emit('rejoin')"
      >
        Revenir dans la visio
      </button>
      <a
        v-if="backupUrl"
        :href="backupUrl"
        target="_blank"
        rel="noopener"
      >Ouvrir la visio de secours</a>
    </div>
    <div
      v-else-if="!pip"
      class="faces__lost"
      role="status"
    >
      <strong>Connexion à la visio…</strong>
      <span>Si votre appareil vous pose une question, touchez <b>Autoriser</b>.</span>
    </div>

    <button
      v-if="soundBlocked"
      type="button"
      class="faces__sound"
      @click="unlockSound"
    >
      <i class="fas fa-volume-up" /> Activer le son
    </button>

    <v-dialog
      v-model="allOpen"
      max-width="860"
      scrollable
      :z-index="10100"
    >
      <v-card>
        <v-card-title>{{ call.people.length }} participants en visio</v-card-title>
        <v-card-text>
          <div class="faces__all">
            <CeremonyFace
              v-for="p of call.people"
              :key="p.id"
              :person="p"
              v-bind="faceProps(p)"
            />
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="allOpen = false">
            Fermer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script>
import CeremonyFace from './CeremonyFace.vue';
import { visibleFaces } from '../../middleware/CeremonyCall';

// Téléphone couché : la hauteur ne laisse la place qu'à trois vignettes
const SHORT_SCREEN = '(max-height: 500px) and (min-aspect-ratio: 1/1)';

export default {
  components: { CeremonyFace },
  props: {
    /** L'état de la visio (cf. CeremonyCall) */
    call: { type: Object, required: true },
    pilotId: { type: Number, default: null },
    /** Plein écran : une seule vignette, la personne qui parle */
    pip: { type: Boolean, default: false },
    /** Pas de vignette par-dessus les diapos pendant la musique */
    pipAllowed: { type: Boolean, default: true },
    /** Un retour automatique dans la visio est prévu */
    reconnecting: { type: Boolean, default: false },
    backupUrl: { type: String, default: null }
  },
  emits: ['rejoin'],
  data: () => ({
    allOpen: false,
    recent: [],
    soundBlocked: false,
    max: 4,
    screen: null
  }),
  computed: {
    visible() {
      return visibleFaces(this.call.people, this.pilotId, this.recent, this.max);
    },
    pipFace() {
      return this.pipAllowed
        ? this.call.people.find(p => p.sessionId === this.call.speaker && !p.local && p.video && p.audio) ?? null
        : null;
    },
    sounds() {
      return this.call.people.flatMap(p => [
        { key: `${p.id}-voice`, track: p.audio },
        { key: `${p.id}-music`, track: p.music }
      ]).filter(s => s.track);
    }
  },
  watch: {
    'call.speaker'(sessionId) {
      const person = this.call.people.find(p => p.sessionId === sessionId && !p.local);
      // Une personne déjà affichée ne change pas de place
      if (person && !this.visible.some(p => p.id === person.id)) {
        this.recent = [person.id, ...this.recent.filter(id => id !== person.id)].slice(0, 8);
      }
    }
  },
  mounted() {
    this.screen = window.matchMedia(SHORT_SCREEN);
    this.screen.addEventListener('change', this.onScreen);
    this.onScreen();
  },
  beforeUnmount() {
    this.screen.removeEventListener('change', this.onScreen);
  },
  methods: {
    onScreen() {
      this.max = this.screen.matches ? 3 : 4;
    },
    faceProps(p) {
      return {
        pilot: p.userId === this.pilotId,
        speaks: p.local ? this.call.mic : !!p.audio,
        talking: p.sessionId === this.call.speaker && (p.local ? this.call.mic : !!p.audio)
      };
    },
    play(el, track) {
      if (!el || el.srcObject?.getTracks()[0] === track) return;
      el.srcObject = new MediaStream([track]);
      el.play?.()?.catch(err => {
        // Le navigateur attend une action sur la page avant de laisser passer le son
        if (err?.name === 'NotAllowedError') this.soundBlocked = true;
      });
    },
    unlockSound() {
      this.soundBlocked = false;
      this.$el.querySelectorAll('audio').forEach(a => a.play()?.catch(() => { this.soundBlocked = true; }));
    }
  }
};
</script>

<style lang="scss" scoped>
.faces {
  position: relative;
  display: grid;
  grid-template-rows: repeat(4, minmax(0, 1fr)) 48px;
  gap: 10px;
  min-width: 0;
  min-height: 0;
  color: #f4ecd8;
  font: 16px/1.4 Roboto, sans-serif;
}

.faces__more {
  grid-row: -2;
  border-radius: 8px;
  background: #33343a;
  color: #f4ecd8;
  font-size: 15px;
}

.faces__lost {
  grid-row: 1 / -1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  padding: 16px;
  border: 1px solid rgba(226, 192, 107, .35);
  border-radius: 8px;
  background: #1d1e22;

  strong {
    font-size: 20px;
  }

  button {
    min-height: 56px;
    border-radius: 10px;
    background: #e2c06b;
    color: #1a1408;
    font-weight: 700;
  }

  a {
    padding: 10px 0;
    color: #f4ecd8;
    text-align: center;
    text-decoration: underline;
  }
}

.faces__sound {
  position: absolute;
  inset: auto 0 0;
  min-height: 56px;
  border-radius: 8px;
  background: #e2c06b;
  color: #1a1408;
  font-weight: 700;
  z-index: 3;
}

.faces__all {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 10px;

  .face {
    height: auto;
    aspect-ratio: 4 / 3;
  }
}

// Téléphone debout
@media (max-aspect-ratio: 1/1) {
  .faces {
    grid-template: repeat(2, minmax(0, 1fr)) 44px / repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .faces__more,
  .faces__lost {
    grid-column: 1 / -1;
  }
}

// Téléphone couché
@media (max-height: 500px) and (min-aspect-ratio: 1/1) {
  .faces {
    grid-template-rows: repeat(3, minmax(0, 1fr)) 40px;
    gap: 6px;
  }

  .faces__more {
    font-size: 13px;
  }

  .faces__lost {
    gap: 8px;
    padding: 10px;
    font-size: 14px;
    overflow: auto;
  }
}

// Plein écran : la personne qui parle, dans un coin
.faces--pip {
  position: absolute;
  top: 10px;
  right: 10px;
  display: block;
  width: clamp(90px, 17vw, 190px);
  aspect-ratio: 4 / 3;
  z-index: 2;

  .faces__sound {
    inset: 0;
  }
}

.faces--hidden:not(:has(.faces__sound)) {
  visibility: hidden;
}
</style>
