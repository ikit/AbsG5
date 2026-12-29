<template>
  <div
    v-if="visible"
    class="network"
    role="alert"
    @keydown.space.stop
  >
    <p>
      <strong>Votre connexion est faible.</strong>
      Sans les visages, vous entendrez mieux la famille. Les diapos continuent.
    </p>
    <div class="network__actions">
      <button
        type="button"
        class="network__main"
        @click="$emit('audio-only')"
      >
        <i class="fas fa-volume-up" /> Passer en son seul
      </button>
      <button
        type="button"
        @click="dismiss"
      >
        Garder la vidéo
      </button>
    </div>
  </div>
</template>

<script>
// Après un refus, on ne repropose pas tout de suite
const DISMISS_DELAY = 5 * 60 * 1000;

export default {
  props: {
    /** L'état de la visio (cf. CeremonyCall) */
    call: { type: Object, required: true }
  },
  emits: ['audio-only'],
  data: () => ({
    dismissed: false,
    timer: null
  }),
  computed: {
    visible() {
      return this.call.status === 'joined' && this.call.net === 'weak' && !this.call.audioOnly && !this.dismissed;
    }
  },
  beforeUnmount() {
    clearTimeout(this.timer);
  },
  methods: {
    dismiss() {
      this.dismissed = true;
      this.timer = setTimeout(() => { this.dismissed = false; }, DISMISS_DELAY);
    }
  }
};
</script>

<style lang="scss" scoped>
.network {
  position: absolute;
  left: 50%;
  bottom: 84px;
  transform: translateX(-50%);
  width: min(520px, calc(100% - 20px));
  padding: 14px 16px;
  border: 1px solid #e2c06b;
  border-radius: 12px;
  background: rgba(20, 20, 24, .96);
  color: #f4ecd8;
  font: 17px/1.4 Roboto, sans-serif;
  z-index: 4;

  p {
    margin: 0 0 12px;
  }

  strong {
    display: block;
  }

  button {
    min-height: 52px;
    padding: 0 16px;
    border-radius: 8px;
    background: #33343a;
    color: #f4ecd8;
  }

  .network__main {
    flex: 1 1 auto;
    background: #e2c06b;
    color: #1a1408;
    font-weight: 700;
  }
}

.network__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
