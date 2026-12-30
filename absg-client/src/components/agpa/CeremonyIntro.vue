<template>
  <div
    v-show="stage !== 'waiting'"
    class="intro"
  >
    <p
      v-if="stage === 'countdown'"
      :key="count"
      class="intro__count"
      role="timer"
    >
      {{ count }}
    </p>
    <!-- Présente dès la salle d'attente, pour être chargée avant le départ -->
    <video
      v-show="stage === 'video'"
      ref="video"
      :src="url"
      :muted="silent"
      preload="auto"
      playsinline
      disablepictureinpicture
      @loadedmetadata="sync"
      @canplay="resume"
      @playing="onPlaying"
      @waiting="loading = true"
      @timeupdate="onTime"
      @ended="finish"
      @error="fail"
    />
    <button
      v-if="stage === 'video' && silent"
      type="button"
      class="intro__sound"
      @click="unmute"
    >
      <i class="fas fa-volume-up" /> Activer le son
    </button>
    <p
      v-if="stage === 'video' && failed"
      class="intro__failed"
    >
      La vidéo ne s'affiche pas sur votre appareil. La suite arrive dans un instant.
    </p>
    <p
      v-else-if="stage === 'video' && loading"
      class="intro__failed"
      role="status"
    >
      La vidéo se charge…
    </p>
    <!-- La vidéo commence dans le noir : l'animateur voit ainsi qu'elle est bien lancée -->
    <p
      v-else-if="stage === 'video' && pilot && time"
      class="intro__time"
    >
      Vidéo en cours : {{ time }}
    </p>
  </div>
</template>

<script>
const clock = s => `${Math.floor(s / 60)}:${`${Math.floor(s % 60)}`.padStart(2, '0')}`;

// Écart toléré entre les appareils, et délai minimum entre deux recalages
const MAX_DRIFT = 1.5;
const SYNC_DELAY = 10000;

/** Le départ de la cérémonie, au même moment pour tous : décompte, puis vidéo d'introduction */
export default {
  props: {
    /** L'étape en cours : "waiting", "countdown" ou "video" */
    stage: { type: String, required: true },
    /** Début de l'étape (cf. performance.now) */
    stageAt: { type: Number, required: true },
    /** La vidéo, ou null tant que sa copie locale n'est pas prête */
    url: { type: String, default: null },
    /** Vrai pour l'animateur */
    pilot: { type: Boolean, default: false }
  },
  emits: ['ended', 'failed'],
  data: () => ({
    count: 5,
    timer: null,
    silent: false,
    failed: false,
    loading: false,
    time: null,
    done: false,
    syncedAt: -Infinity
  }),
  watch: {
    // Après la mise à jour de la page : la source de la vidéo a pu changer en même temps que l'étape
    stage: { handler: 'start', flush: 'post' },
    url: {
      flush: 'post',
      handler() {
        this.failed = false;
        if (this.stage === 'video') this.start();
      }
    }
  },
  mounted() {
    this.start();
  },
  beforeUnmount() {
    clearInterval(this.timer);
    this.$refs.video.pause();
  },
  methods: {
    elapsed() {
      return Math.max(0, (performance.now() - this.stageAt) / 1000);
    },
    start() {
      clearInterval(this.timer);
      if (this.stage === 'countdown') {
        const tick = () => { this.count = Math.max(1, 5 - Math.floor(this.elapsed())); };
        tick();
        this.timer = setInterval(tick, 100);
      }
      if (this.stage === 'video') {
        this.done = false;
        this.time = null;
        this.loading = this.$refs.video.readyState < 3;
        this.syncedAt = -Infinity;
        if (this.failed) {
          this.$emit('failed');
          return;
        }
        this.sync();
        this.play();
      } else {
        this.$refs.video.pause();
      }
    },
    play() {
      const { video } = this.$refs;
      video.play()?.catch(err => {
        // Son refusé par le navigateur : on montre au moins les images
        if (err?.name === 'NotAllowedError' && this.stage === 'video' && !this.silent) {
          this.silent = true;
          video.muted = true;
          this.play();
        }
      });
    },
    // Une lecture demandée trop tôt a pu être annulée par le chargement
    resume() {
      this.loading = false;
      if (this.stage === 'video' && !this.done && this.$refs.video.paused) this.play();
    },
    onPlaying() {
      this.loading = false;
      this.sync();
    },
    onTime() {
      const { video } = this.$refs;
      this.time = this.stage === 'video' && video?.duration ? `${clock(video.currentTime)} / ${clock(video.duration)}` : null;
    },
    // Recale la vidéo sur le départ commun (retardataire, chargement trop lent)
    sync() {
      const { video } = this.$refs;
      if (this.stage !== 'video' || !video.duration) return;
      const target = this.elapsed();
      if (target >= video.duration) {
        this.finish();
      } else if (Math.abs(video.currentTime - target) > MAX_DRIFT && performance.now() - this.syncedAt > SYNC_DELAY) {
        this.syncedAt = performance.now();
        video.currentTime = target;
      }
    },
    /** À appeler pendant un clic : iPhone n'autorise ensuite le son que pour une vidéo déjà lancée ainsi */
    unlock() {
      if (this.stage === 'video') {
        if (this.silent) this.unmute();
        return;
      }
      const { video } = this.$refs;
      video.play()?.catch(() => {});
      video.pause();
    },
    unmute() {
      this.silent = false;
      this.$refs.video.muted = false;
      this.play();
    },
    finish() {
      if (this.stage === 'video' && !this.done) {
        this.done = true;
        this.$emit('ended');
      }
    },
    fail() {
      this.failed = true;
      this.loading = false;
      if (this.stage === 'video') this.$emit('failed');
    }
  }
};
</script>

<style lang="scss" scoped>
.intro {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: #000;
  color: #f4ecd8;
  z-index: 1;

  video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}

.intro .intro__count {
  margin: 0;
  color: #e9a039;
  font: 900 min(40vh, 40vw) / 1 Cinzel, serif;
  animation: intro-count 1s ease-out both;
}

.intro__sound {
  position: absolute;
  bottom: 72px;
  min-height: 56px;
  padding: 0 24px;
  border-radius: 10px;
  background: #e2c06b;
  color: #1a1408;
  font: 700 19px Roboto, sans-serif;
}

.intro__failed {
  position: relative;
  padding: 16px;
  font: 19px/1.4 Roboto, sans-serif;
  text-align: center;
}

.intro__time {
  position: absolute;
  top: 14px;
  left: 16px;
  margin: 0;
  font: 15px Roboto, sans-serif;
  font-variant-numeric: tabular-nums;
  opacity: .6;
}

@keyframes intro-count {
  from { opacity: 0; transform: scale(1.6); }
  30% { opacity: 1; transform: none; }
  to { opacity: .6; transform: scale(.9); }
}
</style>
