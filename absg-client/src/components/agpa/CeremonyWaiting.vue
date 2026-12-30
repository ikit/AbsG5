<template>
  <div class="waiting">
    <img
      src="/img/agpa/cupesMaxi/c1.png"
      alt=""
    >
    <template v-if="left > 0">
      <p class="waiting__label">
        La cérémonie commence dans
      </p>
      <p
        class="waiting__clock"
        role="timer"
      >
        {{ clock }}
      </p>
    </template>
    <h1 v-else>
      La cérémonie va bientôt commencer
    </h1>
    <p class="waiting__hint">
      {{ hint }}
    </p>
    <div
      v-if="visio"
      class="waiting__visio"
    >
      <button
        type="button"
        class="waiting__join"
        @click="$emit('join', true)"
      >
        <i class="fas fa-video" /> Rejoindre la visio
      </button>
      <button
        type="button"
        class="waiting__watch"
        @click="$emit('join', false)"
      >
        Sans caméra
      </button>
    </div>
    <p
      v-if="open && progress.total > 0 && progress.done < progress.total"
      class="waiting__hint"
    >
      Préparation de la cérémonie : {{ Math.floor(progress.done * 100 / progress.total) }} %
      <template v-if="progress.video">
        (reste la vidéo, plus longue à charger)
      </template>
    </p>
  </div>
</template>

<script>
const pad = n => `${n}`.padStart(2, '0');

// La salle d'attente : tout le monde patiente jusqu'à ce qu'un admin lance la cérémonie
export default {
  props: {
    /** Temps restant avant l'heure prévue, en millisecondes */
    remaining: { type: Number, required: true },
    /** Faux tant que la salle n'est pas ouverte à la famille */
    open: { type: Boolean, default: true },
    /** Avancement du préchargement : { done, total, video } */
    progress: { type: Object, required: true },
    /** Vrai pour proposer de rejoindre la visio, en attendant avec les autres */
    visio: { type: Boolean, default: false }
  },
  emits: ['join'],
  computed: {
    left() {
      return Math.max(0, Math.ceil(this.remaining / 1000));
    },
    clock() {
      const days = Math.floor(this.left / 86400);
      const hours = Math.floor(this.left / 3600) % 24;
      const time = `${pad(Math.floor(this.left / 60) % 60)}:${pad(this.left % 60)}`;
      return `${days ? `${days} j ` : ''}${days || hours ? `${pad(hours)}:` : ''}${time}`;
    },
    hint() {
      return this.open
        ? 'Installez-vous : tout démarrera en même temps pour tout le monde.'
        : 'La salle d’attente ouvre une demi-heure avant. Vous pouvez laisser cette page ouverte.';
    }
  }
};
</script>

<style lang="scss" scoped>
.waiting {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 16px 16px 64px;
  overflow: hidden;
  background: #050506 var(--ceremony-background, url('/img/agpa/ceremony-background.jpg')) center / cover;
  color: #f4ecd8;
  text-align: center;
  z-index: 1;

  img {
    min-height: 0;
    max-width: 100%;
    height: 34%;
    object-fit: contain;
  }

  p {
    margin: 0;
  }

  .waiting__label,
  h1 {
    margin: 0;
    color: #e2c06b;
    font: 700 clamp(34px, 6vw, 72px) / 1 Tangerine, serif;
    text-shadow: none;
  }

  .waiting__clock {
    font: 700 clamp(44px, 9vw, 110px) / 1.1 Cinzel, serif;
    font-variant-numeric: tabular-nums;
  }

  .waiting__hint {
    font: 17px/1.4 Roboto, sans-serif;
  }
}

.waiting__visio {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 16px;
  font: 18px/1.3 Roboto, sans-serif;
}

.waiting__join {
  min-height: 56px;
  padding: 0 26px;
  border-radius: 10px;
  background: linear-gradient(#f6dc8e, #d4a73c);
  color: #1a1408;
  font-size: 20px;
  font-weight: 700;
}

.waiting__watch {
  min-height: 48px;
  padding: 0 12px;
  color: #f4ecd8;
  text-decoration: underline;
  text-underline-offset: 4px;
}
</style>
