<template>
  <div class="monitoring-badges pa-4">
    <h2>Gestion des Badges</h2>

    <v-card class="mb-4">
      <v-card-title>
        <v-icon
          start
          color="primary"
        >
          fas fa-calculator
        </v-icon>
        Recalcul des Badges
      </v-card-title>
      <v-card-text>
        <v-alert
          type="info"
          variant="tonal"
          class="mb-4"
        >
          <div class="text-body-2">
            <strong>Information:</strong> « Lancer le calcul » remplace les badges de l'année sélectionnée.
            Chaque édition tient compte des badges des précédentes : après un changement des règles,
            « Recalculer tous les badges » refait toutes les éditions dans l'ordre. Les AGPA et les scores ne changent pas.
          </div>
        </v-alert>

        <v-row>
          <v-col
            cols="12"
            md="4"
          >
            <v-select
              v-model="selectedYear"
              :items="availableYears"
              label="Année à recalculer"
              density="comfortable"
              prepend-icon="fas fa-calendar"
            />
          </v-col>
          <v-col
            cols="12"
            md="8"
            class="d-flex align-center ga-3"
          >
            <v-btn
              color="primary"
              :loading="isComputing"
              :disabled="!selectedYear || isComputing"
              @click="computeBadges"
            >
              <v-icon start>
                fas fa-sync
              </v-icon>
              Lancer le calcul
            </v-btn>

            <v-btn
              color="secondary"
              variant="tonal"
              :loading="isComputingAll"
              :disabled="isComputing || isComputingAll"
              @click="computeAllBadges"
            >
              <v-icon start>
                fas fa-layer-group
              </v-icon>
              Recalculer tous les badges
            </v-btn>

            <div
              v-if="isComputing || isComputingAll"
              class="d-flex align-center ga-2"
            >
              <v-progress-circular
                indeterminate
                color="primary"
                size="20"
              />
              <span class="text-body-2 monitoring-badges__muted">Calcul en cours...</span>
            </div>
          </v-col>
        </v-row>

        <!-- Résultat du calcul -->
        <v-alert
          v-if="result"
          :type="result.success ? 'success' : 'error'"
          variant="tonal"
          class="mt-4"
          closable
          @click:close="result = null"
        >
          <div class="text-body-2">
            <div class="font-weight-bold mb-2">
              {{ result.message }}
            </div>

            <div
              v-if="result.success"
              class="d-flex flex-wrap ga-4 mt-2"
            >
              <div>
                <v-icon
                  size="small"
                  color="warning"
                  class="mr-1"
                >
                  fas fa-trash
                </v-icon>
                <strong>Supprimés:</strong> {{ result.deletedCount }}
              </div>
              <div>
                <v-icon
                  size="small"
                  color="success"
                  class="mr-1"
                >
                  fas fa-plus-circle
                </v-icon>
                <strong>Créés:</strong> {{ result.createdCount }}
              </div>
              <div>
                <v-icon
                  size="small"
                  color="info"
                  class="mr-1"
                >
                  fas fa-users
                </v-icon>
                <strong>Utilisateurs:</strong> {{ result.processedUsers }}
              </div>
              <div>
                <v-icon
                  size="small"
                  color="purple"
                  class="mr-1"
                >
                  fas fa-clock
                </v-icon>
                <strong>Durée:</strong> {{ (result.duration / 1000).toFixed(2) }}s
              </div>
            </div>

            <div
              v-if="result.errors && result.errors.length > 0"
              class="mt-3"
            >
              <div class="font-weight-bold text-error mb-1">
                <v-icon size="small">
                  fas fa-exclamation-triangle
                </v-icon> Erreurs détectées:
              </div>
              <ul class="pl-4">
                <li
                  v-for="(error, idx) in result.errors"
                  :key="idx"
                  class="text-caption"
                >
                  {{ error }}
                </li>
              </ul>
            </div>
          </div>
        </v-alert>
      </v-card-text>
    </v-card>

    <!-- Section recalcul global -->
    <v-card>
      <v-card-title>
        <v-icon
          start
          color="warning"
        >
          fas fa-sync-alt
        </v-icon>
        Recalcul du palmarès V2026
      </v-card-title>
      <v-card-text>
        <v-alert
          type="warning"
          variant="tonal"
          class="mb-4"
        >
          <div class="text-body-2">
            <strong>Attention :</strong> cette action recalcule les scores et classements V2026 de toutes les éditions
            (2006 à {{ recalcYear }}). Les AGPA et les badges ne sont recalculés que pour les éditions attribuées en V2026.
            Les AGPA et classements V2010 (2006-2025) ne sont jamais modifiés.
          </div>
        </v-alert>

        <v-row>
          <v-col
            cols="12"
            class="d-flex align-center"
          >
            <v-btn
              color="warning"
              :loading="isRecalculating"
              :disabled="isRecalculating"
              @click="recalculateAll"
            >
              <v-icon start>
                fas fa-calculator
              </v-icon>
              Recalculer le palmarès V2026
            </v-btn>
          </v-col>
        </v-row>

        <!-- Résultat du recalcul global -->
        <v-alert
          v-if="recalcResult"
          :type="recalcResult.summary.yearsFailed === 0 ? 'success' : 'warning'"
          variant="tonal"
          class="mt-4"
          closable
          @click:close="recalcResult = null"
        >
          <div class="text-body-2">
            <div class="font-weight-bold mb-2">
              {{ recalcResult.summary.yearsFailed === 0
                ? `Palmarès V2026 recalculé (${recalcResult.summary.yearsProcessed} éditions)`
                : `Échec du recalcul pour ${recalcResult.summary.yearsFailed} édition(s)` }}
            </div>

            <div v-if="recalcResult.error">
              {{ recalcResult.error }}
            </div>
            <div
              v-else
              class="d-flex flex-wrap ga-4 mt-2"
            >
              <div>
                <strong>Photos:</strong> {{ recalcResult.summary.totalPhotosUpdated }}
              </div>
              <div>
                <strong>Awards supprimés:</strong> {{ recalcResult.summary.totalAwardsDeleted }}
              </div>
              <div>
                <strong>Awards créés:</strong> {{ recalcResult.summary.totalAwardsCreated }}
              </div>
              <div>
                <strong>Badges:</strong> {{ recalcResult.summary.totalBadgesCreated }}
              </div>
            </div>
            <ul
              v-if="recalcResult.details"
              class="pl-4 mt-2 text-caption"
            >
              <li
                v-for="d in recalcResult.details"
                :key="d.year"
              >
                {{ d.year }} : {{ d.success ? `${d.photosUpdated} photos, AGPA ${awardsStatusLabel(d.awardsStatus)}` : `erreur (${d.error})` }}
              </li>
            </ul>
          </div>
        </v-alert>
      </v-card-text>
    </v-card>
  </div>
</template>

<script>
import axios from 'axios';
import { parseAxiosResponse } from '../../../../middleware/CommonHelper';

export default {
  props: {
    year: {
      type: Number,
      required: true
    }
  },
  data: () => ({
    selectedYear: null,
    availableYears: [],
    isComputing: false,
    isComputingAll: false,
    result: null,

    // Recalcul du palmarès V2026 (les AGPA V2010 ne sont jamais modifiés)
    isRecalculating: false,
    recalcResult: null,

    currentYear: new Date().getFullYear()
  }),
  computed: {
    // Dernière édition commencée : une édition démarre le 1er octobre et dure jusqu'à fin septembre suivant
    recalcYear() {
      const now = new Date();
      return now.getMonth() >= 9 ? now.getFullYear() : now.getFullYear() - 1;
    }
  },
  mounted() {
    // Initialiser les années disponibles (badges à partir du nouveau système de points, cf. BADGES_FIRST_YEAR côté serveur)
    for (let y = 2013; y <= this.currentYear; y++) {
      this.availableYears.push(y);
    }
    this.selectedYear = this.year || this.currentYear;
  },
  methods: {
    async computeBadges() {
      if (!this.selectedYear) return;

      this.isComputing = true;
      this.result = null;

      try {
        const response = await axios.post(`/api/agpa/compute-badges/${this.selectedYear}`);
        this.result = parseAxiosResponse(response);
      } catch (error) {
        this.result = {
          success: false,
          message: error.response?.data?.message || 'Erreur lors du calcul des badges'
        };
      } finally {
        this.isComputing = false;
      }
    },

    // Recalcule les badges de toutes les éditions (jamais les AGPA ni les scores)
    async computeAllBadges() {
      if (!window.confirm('Recalculer les badges de toutes les éditions ? Les AGPA et les scores ne changent pas.')) return;
      this.isComputingAll = true;
      this.result = null;

      try {
        const response = await axios.post('/api/agpa/compute-badges-all');
        const data = parseAxiosResponse(response);
        const results = data.results || [];
        const sum = key => results.reduce((total, r) => total + (r[key] || 0), 0);
        this.result = {
          success: data.success,
          message: data.success
            ? `Badges recalculés pour ${results.length} éditions`
            : 'Erreur lors du recalcul des badges',
          deletedCount: sum('deletedCount'),
          createdCount: sum('createdCount'),
          processedUsers: sum('processedUsers'),
          duration: sum('duration'),
          errors: results.flatMap(r => r.errors || [])
        };
      } catch (error) {
        this.result = {
          success: false,
          message: error.response?.data?.message || 'Erreur lors du recalcul des badges'
        };
      } finally {
        this.isComputingAll = false;
      }
    },

    awardsStatusLabel(status) {
      if (status === 'recalculated') return 'recalculés (V2026)';
      if (status === 'protected') return 'inchangés (V2010)';
      return 'non attribués';
    },

    async recalculateAll() {
      if (!window.confirm('Recalculer le palmarès V2026 de toutes les éditions ? Les AGPA V2010 ne seront pas modifiés.')) return;
      this.isRecalculating = true;
      this.recalcResult = null;

      try {
        const response = await axios.post('/api/agpa/recalculate');
        this.recalcResult = parseAxiosResponse(response);
      } catch (error) {
        this.recalcResult = {
          summary: {
            yearsProcessed: 0,
            yearsSuccess: 0,
            yearsFailed: 1
          },
          error: error.response?.data?.message || 'Erreur lors du recalcul'
        };
      } finally {
        this.isRecalculating = false;
      }
    }
  }
};
</script>

<style lang="scss" scoped>
.monitoring-badges__muted {
  color: rgba(var(--v-theme-on-surface), 0.6);
}
</style>
