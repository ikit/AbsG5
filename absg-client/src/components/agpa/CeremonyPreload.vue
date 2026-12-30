<template>
  <div class="ceremony-preload">
    <template v-if="!ready">
      <v-progress-linear
        :model-value="percent"
        :indeterminate="total === 0"
        color="primary"
        height="6"
        rounded
      />
      <p>
        Préparation de la cérémonie : {{ percent }}%
        <span v-if="video">(reste la vidéo, plus longue à charger)</span>
        <span v-else-if="total > 0">({{ done }}/{{ total }})</span>
      </p>
    </template>
    <template v-else-if="failed > 0">
      <p class="ceremony-preload__warning">
        {{ failed }} fichier(s) n'ont pas pu être préchargés : ils seront chargés pendant la cérémonie.
      </p>
      <v-btn
        size="small"
        variant="text"
        @click="start()"
      >
        Réessayer
      </v-btn>
    </template>
    <p v-else>
      Tout est prêt sur votre appareil pour la cérémonie
    </p>
  </div>
</template>

<script>
import { preloadCeremony } from '../../middleware/CeremonyPreload';

/** Précharge les médias de la cérémonie dès son affichage, et montre où ça en est */
export default {
  props: {
    year: { type: Number, required: true }
  },
  data: () => ({
    ready: false,
    done: 0,
    total: 0,
    failed: 0,
    video: false
  }),
  computed: {
    percent() {
      return this.total > 0 ? Math.floor(this.done * 100 / this.total) : 0;
    }
  },
  watch: {
    year: { immediate: true, handler: 'start' }
  },
  methods: {
    async start() {
      const { year } = this;
      Object.assign(this, { ready: false, done: 0, total: 0, failed: 0, video: false });
      let failed = 0;
      try {
        const result = await preloadCeremony(year, progress => {
          if (year === this.year) Object.assign(this, progress);
        });
        failed = result.failed.length;
      } catch (err) {
        // Données indisponibles : on ne bloque pas la cérémonie, les médias seront chargés à la volée
        console.warn('Préchargement de la cérémonie impossible', err);
        failed = Math.max(1, this.total - this.done);
      }
      if (year === this.year) {
        this.failed = failed;
        this.ready = true;
      }
    }
  }
};
</script>

<style lang="scss" scoped>
.ceremony-preload {
  max-width: 360px;
  margin: 16px auto 0;
  text-align: center;
  font-size: 0.9em;
  opacity: 0.7;

  p {
    margin: 6px 0 0;
  }
}

.ceremony-preload__warning {
  color: rgb(var(--v-theme-warning));
}
</style>
