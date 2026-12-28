<template>
  <div class="monitoring-scores pa-4">
    <div class="d-flex align-center flex-wrap ga-3 mb-4">
      <h2 class="flex-grow-1">
        Calcul des notes V2026
      </h2>

      <!-- Filtres et relance du calcul -->
      <div class="monitoring-scores__filters">
        <v-text-field
          v-model="searchFilter"
          prepend-icon="fas fa-search"
          label="Rechercher"
          single-line
          hide-details
          density="compact"
          class="monitoring-scores__search-field"
        />
        <v-select
          v-model="selectedCategory"
          :items="categoryOptions"
          item-title="label"
          item-value="id"
          label="Catégorie"
          density="compact"
          hide-details
          class="monitoring-scores__cat-select"
        />
        <!-- Sur téléphone, seule l'icône est affichée pour tenir sur la ligne -->
        <v-btn
          color="primary"
          class="flex-shrink-0"
          :loading="isRecalculating"
          aria-label="Relancer le calcul"
          title="Recalcule les notes et les rangs de cette édition à partir des votes actuels. Les AGPA et les badges ne changent pas."
          @click="recalculate"
        >
          <v-icon :start="!$vuetify.display.xs">
            fas fa-sync-alt
          </v-icon>
          <span v-if="!$vuetify.display.xs">Relancer le calcul</span>
        </v-btn>
      </div>
    </div>

    <!-- Résultat du dernier calcul lancé -->
    <v-alert
      v-if="result"
      :type="result.type"
      variant="tonal"
      density="compact"
      closable
      class="mb-4"
      @click:close="result = null"
    >
      {{ result.message }}
    </v-alert>

    <!-- Explication de l'algorithme V2026 -->
    <v-expansion-panels class="mb-4">
      <v-expansion-panel>
        <v-expansion-panel-title>
          <v-icon start>
            fas fa-info-circle
          </v-icon>
          Comment fonctionne l'algorithme V2026 ?
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <div class="text-body-2">
            <p class="mb-2">
              <strong>Principe :</strong> Chaque photo est classée indépendamment par chaque famille (Gueudelot, Guibert, Guyomard). Le score final est basé sur la moyenne des rangs obtenus.
            </p>

            <ol class="mb-2">
              <li><strong>Étape 1 - Collecte :</strong> Les votes sont comptabilisés par famille pour chaque photo.</li>
              <li><strong>Étape 2 - Rangs :</strong> Dans chaque catégorie, les photos sont classées par points pour chaque famille.</li>
              <li><strong>Étape 3 - Moyenne :</strong> Le rang moyen est calculé à partir des 3 rangs famille.</li>
              <li><strong>Étape 4 - Score :</strong> Le rang moyen est converti en score 0-100 (100 = meilleur).</li>
              <li><strong>Étape 5 - Attribution :</strong> Les AGPA sont attribués selon le classement final.</li>
            </ol>

            <p><strong>Règles de départage :</strong> Titre présent > Catégorie plus peuplée > Plus de votes > Palmarès plus petit</p>
          </div>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>

    <!-- Tableau des scores par catégorie -->
    <template v-if="selectedCategory">
      <v-card class="mb-4">
        <v-card-title>
          {{ getCategoryName(selectedCategory) }}
          <span class="text-body-2 ml-2 monitoring-scores__muted">
            ({{ getCategoryPhotoCount(selectedCategory) }} photos)
          </span>
        </v-card-title>
        <v-card-text>
          <v-data-table
            :headers="tableHeaders"
            :items="filteredPhotos"
            :search="searchFilter"
            density="compact"
            item-value="photoId"
          >
            <template #[`item.rank`]="{ item, index }">
              <span class="font-weight-bold">{{ item.rankInCategory || index + 1 }}</span>
            </template>

            <template #[`item.photo`]="{ item }">
              <div class="d-flex align-center">
                <span class="monitoring-scores__photo-id">({{ item.photoId }})</span>
                {{ item.title }}
              </div>
            </template>

            <template #[`item.author`]="{ item }">
              <div>
                {{ item.authorName }}
                <v-chip
                  size="x-small"
                  :color="getFamilyColor(item.authorFamily)"
                  class="ml-1"
                >
                  {{ familyAbbreviation(item.authorFamily) }}
                </v-chip>
              </div>
            </template>

            <template #[`item.familyRanks`]="{ item }">
              <div class="d-flex ga-1">
                <v-tooltip location="bottom">
                  <template #activator="{ props }">
                    <v-chip
                      v-bind="props"
                      size="x-small"
                      :color="item.families.gueudelot?.rank === 1 ? 'blue' : 'grey-lighten-2'"
                      :text-color="item.families.gueudelot?.rank === 1 ? 'white' : 'black'"
                    >
                      Gd: {{ item.families.gueudelot?.rank || '-' }}
                    </v-chip>
                  </template>
                  <span>
                    Gueudelot: {{ item.families.gueudelot?.points || 0 }} pts
                    ({{ item.families.gueudelot?.votes || 0 }} votes)
                  </span>
                </v-tooltip>

                <v-tooltip location="bottom">
                  <template #activator="{ props }">
                    <v-chip
                      v-bind="props"
                      size="x-small"
                      :color="item.families.guibert?.rank === 1 ? 'grey-darken-2' : 'grey-lighten-2'"
                      :text-color="item.families.guibert?.rank === 1 ? 'white' : 'black'"
                    >
                      Gi: {{ item.families.guibert?.rank || '-' }}
                    </v-chip>
                  </template>
                  <span>
                    Guibert: {{ item.families.guibert?.points || 0 }} pts
                    ({{ item.families.guibert?.votes || 0 }} votes)
                  </span>
                </v-tooltip>

                <v-tooltip location="bottom">
                  <template #activator="{ props }">
                    <v-chip
                      v-bind="props"
                      size="x-small"
                      :color="item.families.guyomard?.rank === 1 ? 'green-lighten-1' : 'grey-lighten-2'"
                      :text-color="item.families.guyomard?.rank === 1 ? 'white' : 'black'"
                    >
                      Gy: {{ item.families.guyomard?.rank || '-' }}
                    </v-chip>
                  </template>
                  <span>
                    Guyomard: {{ item.families.guyomard?.points || 0 }} pts
                    ({{ item.families.guyomard?.votes || 0 }} votes)
                  </span>
                </v-tooltip>
              </div>
            </template>

            <template #[`item.avgRank`]="{ item }">
              {{ item.avgRank?.toFixed(2) || '-' }}
            </template>

            <template #[`item.scoreV2026`]="{ item }">
              <strong>{{ item.scoreV2026 != null ? Number(item.scoreV2026).toFixed(2) : '' }}</strong>
            </template>

            <template #[`item.award`]="{ item }">
              <v-icon
                v-if="item.award === 'diamond'"
                color="cyan-lighten-2"
                size="small"
              >
                fas fa-circle
              </v-icon>
              <v-icon
                v-else-if="item.award === 'gold'"
                color="amber-darken-2"
                size="small"
              >
                fas fa-circle
              </v-icon>
              <v-icon
                v-else-if="item.award === 'sylver'"
                color="grey"
                size="small"
              >
                fas fa-circle
              </v-icon>
              <v-icon
                v-else-if="item.award === 'bronze'"
                color="brown"
                size="small"
              >
                fas fa-circle
              </v-icon>
              <v-icon
                v-else-if="item.award === 'nominated'"
                color="grey"
                size="small"
              >
                far fa-circle
              </v-icon>
              <span v-else>-</span>
            </template>
          </v-data-table>
        </v-card-text>
      </v-card>
    </template>

    <!-- Classement global -->
    <v-card v-else>
      <v-card-title>Classement global V2026</v-card-title>
      <v-card-text>
        <v-data-table
          :headers="globalHeaders"
          :items="globalRanking"
          :search="searchFilter"
          density="compact"
          item-value="photoId"
        >
          <template #[`item.rank`]="{ item }">
            <strong>{{ item.rank }}</strong>
          </template>

          <template #[`item.photo`]="{ item }">
            <div class="d-flex align-center">
              <span class="monitoring-scores__photo-id">({{ item.photoId }})</span>
              {{ item.title }}
            </div>
          </template>

          <template #[`item.category`]="{ item }">
            {{ item.categoryName }}
          </template>

          <template #[`item.author`]="{ item }">
            {{ item.authorName }}
          </template>

          <template #[`item.avgRank`]="{ item }">
            {{ item.avgRank?.toFixed(2) || '-' }}
          </template>

          <template #[`item.scoreV2026`]="{ item }">
            <strong>{{ item.scoreV2026 != null ? Number(item.scoreV2026).toFixed(2) : '' }}</strong>
          </template>

          <template #[`item.award`]="{ item }">
            <v-icon
              v-if="item.award === 'diamond'"
              color="cyan-lighten-2"
              size="small"
            >
              fas fa-circle
            </v-icon>
            <v-icon
              v-else-if="item.award === 'gold'"
              color="amber-darken-2"
              size="small"
            >
              fas fa-circle
            </v-icon>
            <v-icon
              v-else-if="item.award === 'sylver'"
              color="grey"
              size="small"
            >
              fas fa-circle
            </v-icon>
            <v-icon
              v-else-if="item.award === 'bronze'"
              color="brown"
              size="small"
            >
              fas fa-circle
            </v-icon>
            <v-icon
              v-else-if="item.award === 'nominated'"
              color="grey"
              size="small"
            >
              far fa-circle
            </v-icon>
            <span v-else>-</span>
          </template>
        </v-data-table>
      </v-card-text>
    </v-card>
  </div>
</template>

<script>
import { familyAbbreviation } from '../../../../middleware/familyBook';
import axios from 'axios';
import { parseAxiosResponse } from '../../../../middleware/CommonHelper';

export default {
  props: {
    steps: {
      type: Object,
      required: true
    },
    monitoringData: {
      type: Object,
      default: null
    },
    year: {
      type: Number,
      required: true
    },
    algorithm: {
      type: String,
      default: 'V2026'
    }
  },
  emits: ['refresh'],
  data: () => ({
    isRecalculating: false,
    result: null,
    searchFilter: '',
    selectedCategory: null,
    tableHeaders: [
      { title: '#', key: 'rank', width: '50px' },
      { title: 'Photo', key: 'photo' },
      { title: 'Auteur', key: 'author' },
      { title: 'Rangs Familles', key: 'familyRanks', sortable: false },
      { title: 'Rang Moy.', key: 'avgRank' },
      { title: 'Score', key: 'scoreV2026' },
      { title: 'AGPA', key: 'award', width: '80px' }
    ],
    globalHeaders: [
      { title: '#', key: 'rank', width: '50px' },
      { title: 'Photo', key: 'photo' },
      { title: 'Catégorie', key: 'category' },
      { title: 'Auteur', key: 'author' },
      { title: 'Rang Moy.', key: 'avgRank' },
      { title: 'Score', key: 'scoreV2026' },
      { title: 'AGPA', key: 'award', width: '80px' }
    ]
  }),
  computed: {
    categoryOptions() {
      const options = [{ id: null, label: 'Classement global' }];
      if (this.steps && this.steps.categories) {
        for (const catId in this.steps.categories) {
          const cat = this.steps.categories[catId];
          options.push({
            id: parseInt(catId),
            label: `${cat.categoryName} (${cat.totalPhotos})`
          });
        }
      }
      return options;
    },
    filteredPhotos() {
      if (!this.selectedCategory || !this.steps?.categories?.[this.selectedCategory]) {
        return [];
      }
      return this.steps.categories[this.selectedCategory].photos || [];
    },
    globalRanking() {
      return this.steps?.globalRanking || [];
    }
  },
  methods: {
    familyAbbreviation,
    // Recalcule et enregistre les notes de l'édition affichée, puis recharge l'onglet
    async recalculate() {
      this.isRecalculating = true;
      this.result = null;
      try {
        const response = await axios.post(`/api/agpa/recalculate/${this.year}`);
        const { photosUpdated } = parseAxiosResponse(response);
        this.result = {
          type: 'success',
          message: `Calcul ${this.year} relancé à ${new Date().toLocaleTimeString('fr-FR')} : ${photosUpdated} photos mises à jour`
        };
        this.$emit('refresh');
      } catch (error) {
        this.result = {
          type: 'error',
          message: error.response?.data?.message || 'Erreur lors du calcul'
        };
      } finally {
        this.isRecalculating = false;
      }
    },
    getCategoryName(catId) {
      return this.steps?.categories?.[catId]?.categoryName || `Catégorie ${catId}`;
    },
    getCategoryPhotoCount(catId) {
      return this.steps?.categories?.[catId]?.totalPhotos || 0;
    },
    getFamilyColor(family) {
      const colors = {
        gueudelot: 'blue-lighten-4',
        guibert: 'grey-lighten-1',
        guyomard: 'green-lighten-4'
      };
      return colors[(family || '').toLowerCase()] || 'grey-lighten-3';
    }
  }
};
</script>

<style lang="scss" scoped>
// Recherche, catégorie et bouton de calcul toujours sur la même ligne, y compris sur mobile
.monitoring-scores__filters {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 0 1 700px;
  min-width: 0;
}

.monitoring-scores__search-field,
.monitoring-scores__cat-select {
  flex: 1 1 0;
  min-width: 0;
}

.monitoring-scores__muted {
  opacity: 0.6;
}

.monitoring-scores__photo-id {
  opacity: 0.5;
  margin-right: 8px;
}
</style>
