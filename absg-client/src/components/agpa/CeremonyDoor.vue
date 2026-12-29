<template>
  <div
    class="door"
    @keydown.stop
  >
    <div class="door__box">
      <img
        src="/img/agpa/cupesMaxi/c1.png"
        alt=""
      >
      <h1>La cérémonie est ouverte</h1>
      <p>Bonjour {{ name }}. {{ started ? 'Elle a déjà commencé, entrez vite !' : 'Elle va bientôt commencer.' }}</p>
      <button
        type="button"
        class="door__main"
        @click="$emit(visio ? 'join' : 'skip', true)"
      >
        <i :class="visio ? 'fas fa-video' : 'fas fa-tv'" /> Rejoindre la cérémonie
      </button>
      <p
        v-if="visio"
        class="door__hint"
      >
        Votre appareil va demander à utiliser la caméra et le micro : touchez <strong>Autoriser</strong>.
        Votre micro sera coupé en arrivant.
      </p>
      <template v-if="visio">
        <button
          type="button"
          class="door__alt"
          @click="$emit('join', false)"
        >
          Regarder sans caméra ni micro
        </button>
        <button
          type="button"
          class="door__alt"
          @click="$emit('skip')"
        >
          Voir les diapos sans la visio
        </button>
      </template>
    </div>
  </div>
</template>

<script>
export default {
  props: {
    name: { type: String, required: true },
    /** Vrai si un admin a déjà lancé la cérémonie */
    started: { type: Boolean, default: false },
    /** Faux si la visio n'est pas proposée : reste un simple bouton d'entrée, qui autorise le son */
    visio: { type: Boolean, default: true }
  },
  emits: ['join', 'skip']
};
</script>

<style lang="scss" scoped>
.door {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px 16px;
  overflow: auto;
  background: #050506 url('/img/agpa/ceremony-background.jpg') center / cover;
  color: #f4ecd8;
  font: 19px/1.45 Roboto, sans-serif;
  z-index: 5;
}

.door__box {
  width: min(560px, 100%);
  text-align: center;

  img {
    max-width: 100%;
    height: min(26vh, 220px);
    object-fit: contain;
  }

  h1 {
    margin: 8px 0 10px;
    color: #e2c06b;
    font: 700 clamp(44px, 9vw, 76px) / .95 Tangerine, serif;
    text-shadow: none;
  }

  p {
    margin: 0 0 20px;
  }
}

.door__main {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  width: 100%;
  min-height: 76px;
  padding: 10px 20px;
  border-radius: 12px;
  background: linear-gradient(#f6dc8e, #d4a73c);
  color: #1a1408;
  font-size: 23px;
  font-weight: 700;
}

.door__box .door__hint {
  margin: 14px 0;
  font-size: 16px;
}

.door__alt {
  min-height: 48px;
  padding: 0 16px;
  color: #f4ecd8;
  text-decoration: underline;
  text-underline-offset: 4px;
}

@media (max-height: 500px) {
  .door__box img {
    display: none;
  }

  .door__box p {
    margin-bottom: 10px;
  }

  .door__main {
    min-height: 60px;
  }
}
</style>
