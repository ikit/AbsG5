<template>
  <div
    class="face"
    :class="{ 'face--talk': talking, 'face--off': !person.video }"
  >
    <!-- Le son passe par CeremonyFaces : une vignette masquée doit rester audible -->
    <video
      v-if="person.video"
      ref="video"
      autoplay
      playsinline
      muted
      :class="{ 'is-mirror': person.local }"
    />
    <span v-else>{{ person.audioOnly ? 'Son seul' : person.local ? 'Caméra coupée' : 'Sans caméra' }}</span>
    <b class="face__name">
      <i
        v-if="!speaks"
        class="fas fa-microphone-slash"
        aria-label="Micro coupé"
      />
      <i
        v-if="person.net === 'weak'"
        class="fas fa-signal face__weak"
        role="img"
        aria-label="Connexion faible"
        title="Connexion faible"
      />
      <span>{{ person.name }}</span>
    </b>
    <span
      v-if="pilot"
      class="face__pilot"
    >Anime la cérémonie</span>
  </div>
</template>

<script>
export default {
  props: {
    person: { type: Object, required: true },
    talking: { type: Boolean, default: false },
    pilot: { type: Boolean, default: false },
    /** Vrai si le micro de la personne est ouvert */
    speaks: { type: Boolean, default: false }
  },
  watch: {
    'person.video': { handler: 'attach', flush: 'post' }
  },
  mounted() {
    this.attach();
  },
  methods: {
    attach() {
      const { video } = this.$refs;
      if (video && this.person.video && video.srcObject?.getTracks()[0] !== this.person.video) {
        video.muted = true;
        video.srcObject = new MediaStream([this.person.video]);
        video.play?.()?.catch(() => {});
      }
    }
  }
};
</script>

<style lang="scss" scoped>
.face {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: 8px;
  background: #26272c;
  color: #f4ecd8;
  font-size: 15px;

  video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .is-mirror {
    transform: scaleX(-1);
  }
}

.face--off {
  display: grid;
  place-items: center;
}

.face--talk::after {
  content: '';
  position: absolute;
  inset: 0;
  border: 4px solid #e2c06b;
  border-radius: 8px;
  pointer-events: none;
}

.face__name {
  position: absolute;
  left: 6px;
  bottom: 6px;
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: calc(100% - 12px);
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(0, 0, 0, .7);
  font-weight: 500;

  span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  i {
    font-size: 12px;
  }
}

.face__name .face__weak {
  color: #ff9d5c;
}

.face__pilot {
  position: absolute;
  left: 6px;
  top: 6px;
  padding: 2px 8px;
  border-radius: 6px;
  background: #e2c06b;
  color: #1a1408;
  font-size: 13px;
  font-weight: 700;
}
</style>
