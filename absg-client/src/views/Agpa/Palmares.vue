<template>
  <div class="palmares-page">
    <AgpaPageHeader
      title="Palmarès"
      subtitle="Mes A.G.P.A. · Récompenses et succès"
    >
      <template #bubble>
        Nouveau ! Seules les <strong>3 dernières éditions</strong> comptent désormais : tout le monde a sa chance !
      </template>
      <template #intro>
        <p>
          Le classement se fait désormais sur une <strong>période glissante des 3 dernières éditions</strong>.
          Le classement global, toutes éditions confondues, reste consultable.
        </p>
      </template>
    </AgpaPageHeader>

    <div class="palmares">
      <!-- Mode Debug Admin -->
      <section
        v-if="showDebugPanel"
        class="palmares-debug"
      >
        <div class="palmares-debug__title">
          <i class="fas fa-user-secret" />
          Mode debug admin
        </div>
        <div class="palmares-debug__row">
          <v-autocomplete
            v-model="debugUserId"
            :items="allUsers"
            item-title="username"
            item-value="id"
            label="Voir le palmarès d'un utilisateur"
            prepend-inner-icon="fas fa-user"
            variant="outlined"
            clearable
            hide-details
            density="comfortable"
            class="palmares-debug__autocomplete"
            @update:model-value="onDebugUserChange"
          >
            <template #item="{ props, item }">
              <v-list-item
                v-bind="props"
                :title="item.raw.username"
                :subtitle="`${item.raw.rootFamily || 'Aucune famille'} - ID: ${item.raw.id}`"
              >
                <template #prepend>
                  <v-avatar size="32">
                    <img
                      :src="`/files/avatars/${String(item.raw.id).padStart(3, '0')}.png`"
                      :alt="item.raw.username"
                    >
                  </v-avatar>
                </template>
              </v-list-item>
            </template>
          </v-autocomplete>
          <span
            v-if="debugUserId"
            class="palmares-pill palmares-debug__chip"
          >
            Affichage : {{ debugUserName }}
          </span>
          <button
            v-if="debugUserId"
            type="button"
            class="gala-icon-btn"
            aria-label="Quitter le mode debug"
            @click="clearDebugMode"
          >
            <i class="fas fa-times" />
          </button>
        </div>
      </section>

      <!-- Barre d'outils -->
      <div class="palmares-toolbar">
        <div
          class="palmares-seg"
          role="group"
          aria-label="Mode de classement"
        >
          <button
            type="button"
            :class="{ 'is-active': palmaresMode === 'sliding' }"
            :aria-pressed="palmaresMode === 'sliding'"
            @click="palmaresMode = 'sliding'"
          >
            <i class="fas fa-chart-line" />
            Glissant
          </button>
          <button
            type="button"
            :class="{ 'is-active': palmaresMode === 'global' }"
            :aria-pressed="palmaresMode === 'global'"
            @click="palmaresMode = 'global'"
          >
            <i class="fas fa-globe" />
            Global
          </button>
        </div>

        <!-- Sélecteur de période -->
        <v-menu
          v-model="showPeriodSlider"
          :close-on-content-click="false"
          :disabled="palmaresMode !== 'sliding'"
          location="bottom"
        >
          <template #activator="{ props }">
            <button
              v-bind="props"
              type="button"
              class="palmares-pill palmares-pill--button"
              :disabled="palmaresMode !== 'sliding'"
            >
              <i class="fas fa-calendar-alt palmares-pill__icon" />
              <template v-if="selectedSlidingPeriod">
                {{ selectedSlidingPeriod.from }} – {{ selectedSlidingPeriod.to }}
              </template>
              <template v-else>
                Période
              </template>
              <i class="fas fa-caret-down palmares-pill__caret" />
            </button>
          </template>
          <v-card class="palmares-period-card">
            <div class="palmares-period-label">
              Période glissante (3 ans)
            </div>
            <v-slider
              v-model="sliderYearTo"
              :min="sliderMin"
              :max="sliderMax"
              :step="1"
              show-ticks="always"
              thumb-label="always"
              color="#e2c06b"
              hide-details
              @update:model-value="onSliderInput"
              @end="onSliderEnd"
            >
              <template #thumb-label="{ modelValue }">
                {{ modelValue - 2 }}-{{ modelValue }}
              </template>
            </v-slider>
            <div class="palmares-period-range">
              <span>{{ sliderMin - 2 }}</span>
              <span>{{ sliderMax }}</span>
            </div>
          </v-card>
        </v-menu>

        <v-spacer />

        <!-- Export ZIP -->
        <v-btn
          class="gala-btn--secondary palmares-toolbar__data"
          :loading="isDownloadingData"
          @click="downloadAllData"
        >
          <i class="fas fa-download palmares-toolbar__data-icon" />
          Données
        </v-btn>
      </div>

      <!-- Palmarès et Mes succès côte à côte -->
      <div class="palmares-cards">
        <!-- Palmarès AGPA -->
        <article
          class="palmares-card"
          role="button"
          tabindex="0"
          aria-label="Ouvrir le palmarès complet"
          @click="showPalmaresDialog = true"
          @keydown.enter.self="showPalmaresDialog = true"
        >
          <header class="palmares-card__head">
            <i class="fas fa-trophy" />
            Palmarès A.G.P.A.
          </header>

          <!-- Mini-diaporama des meilleures photos -->
          <div
            v-if="bestPhotos.length > 0"
            class="palmares-slideshow"
          >
            <div
              class="palmares-slideshow__frame"
              @click.stop="openCurrentPhoto"
            >
              <transition
                name="slideshow-fade"
                mode="out-in"
              >
                <img
                  :key="currentPhotoIndex"
                  :src="`/files/agpa/${bestPhotos[currentPhotoIndex].year}/mini/${bestPhotos[currentPhotoIndex].filename}`"
                  :alt="bestPhotos[currentPhotoIndex].title"
                  class="palmares-slideshow__img"
                >
              </transition>
            </div>
            <div class="palmares-slideshow__caption">
              <span class="palmares-slideshow__title">{{ bestPhotos[currentPhotoIndex].title }}</span>
              <span class="palmares-slideshow__year">{{ bestPhotos[currentPhotoIndex].year }}</span>
              <span
                class="award-pill"
                :class="`award-pill--${bestPhotos[currentPhotoIndex].award}`"
              />
            </div>
            <div
              v-if="bestPhotos.length > 1"
              class="palmares-slideshow__dots"
            >
              <button
                v-for="(photo, index) in bestPhotos"
                :key="`${photo.year}-${photo.filename}`"
                type="button"
                class="palmares-slideshow__dot"
                :class="{ 'is-active': index === currentPhotoIndex }"
                :aria-label="`Photo ${index + 1}`"
                @click.stop="showPhoto(index)"
              />
            </div>
          </div>

          <!-- Libellé mode/période -->
          <div class="palmares-card__label">
            <template v-if="palmaresMode === 'sliding' && slidingYearFrom && slidingYearTo">
              Glissant · {{ slidingYearFrom }} – {{ slidingYearTo }}
            </template>
            <template v-else>
              Global · toutes éditions
            </template>
          </div>

          <!-- Total des points -->
          <div
            v-if="currentPoints > 0"
            class="palmares-card__figure"
          >
            <span class="palmares-card__number">{{ currentPoints }}</span>
            <span class="palmares-card__unit">
              point{{ currentPoints > 1 ? 's' : '' }} {{ palmaresMode === 'sliding' ? 'sur 3 ans' : 'au total' }}
            </span>
          </div>
          <div
            v-else
            class="palmares-card__empty"
          >
            <i class="far fa-smile" />
            Ton heure viendra :)
          </div>

          <!-- Répartition des récompenses -->
          <AwardBadges
            :awards="currentAwards"
            show-zero
            large
            class="palmares-card__awards"
          />

          <div class="palmares-card__actions">
            <v-btn
              class="palmares-action palmares-action--primary"
              @click.stop="openHonors"
            >
              <i class="fas fa-landmark" />
              Mes AGPA
            </v-btn>
            <v-btn
              class="palmares-action"
              @click.stop="showPalmaresDialog = true"
            >
              <i class="fas fa-chart-bar" />
              Classement
            </v-btn>
          </div>
        </article>

        <!-- Mes succès -->
        <article
          class="palmares-card"
          role="button"
          tabindex="0"
          aria-label="Ouvrir mes succès"
          @click="showMySuccessDialog = true"
          @keydown.enter.self="showMySuccessDialog = true"
        >
          <header class="palmares-card__head">
            <i class="fas fa-award" />
            Mes succès
          </header>

          <!-- Vitrine : les 3 badges les plus rares, puis les plus récents -->
          <div class="palmares-vitrine">
            <ul
              v-if="topRarestBadges.length > 0"
              class="palmares-rare"
            >
              <li
                v-for="badgeData in topRarestBadges"
                :key="badgeData.badge.badge"
                class="palmares-rare__item"
                :style="{ '--badge-color': badgeData.badge.color }"
              >
                <BadgeMedallion
                  :icon="badgeData.badge.icon"
                  :color="badgeData.badge.color"
                  :size="42"
                />
                <div class="palmares-rare__info">
                  <div class="palmares-rare__name">
                    {{ badgeDisplayName(badgeData.badge.badge, badgeTitles) }}
                  </div>
                  <div class="palmares-rare__motto">
                    {{ badgeData.badge.description }}
                  </div>
                </div>
                <BadgeTypePill :type="badgeData.badge.type" />
              </li>
            </ul>
            <div
              v-else
              class="palmares-card__empty"
            >
              <i class="fas fa-trophy" />
              Obtenez des badges en participant aux A.G.P.A. !
            </div>
          </div>

          <div class="palmares-card__label">
            <template v-if="palmaresMode === 'sliding' && slidingYearFrom && slidingYearTo">
              Glissant · {{ slidingYearFrom }} – {{ slidingYearTo }}
            </template>
            <template v-else>
              3 dernières éditions
            </template>
          </div>

          <div class="palmares-card__figure">
            <span class="palmares-card__number">{{ totalActiveBadges }}</span>
            <span class="palmares-card__unit">
              badge{{ totalActiveBadges > 1 ? 's' : '' }} actif{{ totalActiveBadges > 1 ? 's' : '' }}
            </span>
          </div>

          <!-- Compteurs, en pendant des médailles de la carte Palmarès -->
          <div class="palmares-card__counters">
            <span><b>{{ totalEarnedBadges }}</b> obtenu{{ totalEarnedBadges > 1 ? 's' : '' }} au total</span>
            <span><b>{{ badgesToUnlock }}</b> à débloquer</span>
          </div>

          <div class="palmares-card__actions">
            <v-btn
              class="palmares-action"
              @click.stop="openBadgesGallery('book')"
            >
              <i class="fas fa-book-open" />
              Grimoire familial
            </v-btn>
            <v-btn
              class="palmares-action"
              @click.stop="openBadgesGallery('all')"
            >
              <i class="fas fa-th" />
              Galerie des badges
            </v-btn>
          </div>
        </article>
      </div>
    </div>

    <!-- Dialog Palmarès Unifié -->
    <PalmaresDialog
      v-model="showPalmaresDialog"
      :sliding-palmares="editionYear ? editionPalmares : slidingPalmares"
      :global-palmares="palmares"
      :sliding-year-from="editionYear || slidingYearFrom"
      :sliding-year-to="editionYear || slidingYearTo"
      :single-year="editionYear"
      :loading="isLoading"
      :initial-mode="editionYear ? 'sliding' : palmaresMode"
      :slider-min="sliderMin"
      :slider-max="sliderMax"
      @update:sliding-period="onDialogPeriodChange"
    />

    <!-- Dialog Détails Palmarès Utilisateur -->
    <v-dialog
      v-if="palmaresDetails"
      v-model="palmaresDetails"
      width="800px"
    >
      <v-card>
        <v-card-title class="bg-grey-lighten-4 py-4 title">
          Palmarès de {{ palmaresDetails.username }}
        </v-card-title>
        <v-container
          grid-list-sm
          class="pa-4"
        >
          <v-table>
            <thead>
              <tr>
                <th class="text-left" />
                <th class="text-left">
                  Nomination
                </th>
                <th class="text-left">
                  Bronze
                </th>
                <th class="text-left">
                  Argent
                </th>
                <th class="text-left">
                  Or
                </th>
                <th class="text-left">
                  Diamant
                </th>
                <th class="text-left">
                  AGPA total
                </th>
                <th class="text-left">
                  Points
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="i in palmaresDetails.statsByCategories"
                :key="i.id"
              >
                <td>{{ i.title }}</td>
                <td>{{ i.stats[0] }}</td>
                <td>{{ i.stats[1] }}</td>
                <td>{{ i.stats[2] }}</td>
                <td>{{ i.stats[3] }}</td>
                <td>{{ i.stats[4] }}</td>
                <td>{{ i.stats[5] }}</td>
                <td>{{ i.stats[6] }}</td>
              </tr>
            </tbody>
          </v-table>
        </v-container>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            color="primary"
            @click="closeDialog()"
          >
            fermer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Dialog Mes succès -->
    <MySuccessDialog
      v-model="showMySuccessDialog"
      :badges-history="badgesHistory"
      :badge-titles="badgeTitles"
      :badge-rarity="badgeRarity"
      :years="successYears"
      :initial-year-to="palmaresMode === 'sliding' ? slidingYearTo : null"
      @open-gallery="openBadgesGallery('all')"
      @open-book="openBadgesGallery('book')"
    />

    <!-- Galerie des badges : tous les badges et grimoire familial -->
    <BadgesAdminGallery
      v-model="showBadgesGallery"
      :view="badgesGalleryView"
      :year-to="palmaresMode === 'sliding' ? slidingYearTo : null"
      @select-person="openPersonSuccess"
    />

    <!-- Salle des honneurs : palmarès photo par édition d'un participant -->
    <HonorsDialog
      v-model="showHonorsDialog"
      :user-id="honorsUserId"
    />

    <!-- Succès d'un membre de la famille, ouverts depuis le grimoire (lecture seule) -->
    <MySuccessDialog
      v-model="personSuccess.show"
      :badges-history="personSuccess.badgesHistory"
      :badge-titles="personSuccess.badgeTitles"
      :badge-rarity="personSuccess.badgeRarity"
      :years="personSuccess.years.length ? personSuccess.years : successYears"
      :title="personSuccess.title"
      readonly
    />
  </div>
</template>


<script>
import axios from 'axios';
import store, { mapState } from '../../stores/helpers';
import { parseAxiosResponse, getPeopleAvatar } from '../../middleware/CommonHelper';
import PalmaresDialog from '../../components/PalmaresDialog.vue';
import MySuccessDialog from '../../components/MySuccessDialog.vue';
import BadgesAdminGallery from '../../components/BadgesAdminGallery.vue';
import HonorsDialog from '../../components/HonorsDialog.vue';
import AwardBadges from '../../components/AwardBadges.vue';
import BadgeMedallion from '../../components/badges/BadgeMedallion.vue';
import BadgeTypePill from '../../components/badges/BadgeTypePill.vue';
import AgpaPageHeader from './components/AgpaPageHeader.vue';
import { BADGES_METADATA, getBadgesByType, badgeDisplayName } from '../../middleware/badgesMetadata';

// Délai avant d'appliquer une période choisie au clavier sur le curseur (ms)
const SLIDER_APPLY_DELAY_MS = 400;

export default {
    name: 'Palmares',
    components: {
        AgpaPageHeader,
        AwardBadges,
        BadgesAdminGallery,
        BadgeMedallion,
        BadgeTypePill,
        HonorsDialog,
        MySuccessDialog,
        PalmaresDialog
    },
    data: () => ({
        isLoading: false,
        headers: [
            { text: 'Photographe', value: 'photographe' },
            { text: 'Score', value: 'score' },
            { text: 'Participation', value: 'participation' },
            { text: 'Récompenses', value: 'awards' },
            { text: 'Meilleure année', value: 'bestYear' },
            { text: 'Meilleure catégorie', value: 'bestCat' },
            { text: '', value: 'actions' },
        ],
        filter: {
            search: "",
            searchSliding: "",
            familyFilter: null,
            familyFilterSliding: null
        },
        palmares: [],
        slidingPalmares: [],
        palmaresDetails: null,
        bestPhotos: [],
        currentPhotoIndex: 0,
        slideshowTimer: null,
        showPalmaresDialog: false,
        // Classement d'une seule édition (lien « Le classement {année} » des archives : ?year=)
        editionYear: null,
        editionPalmares: [],
        palmaresTab: 'sliding',
        myGlobalRank: null,
        myGlobalAgpas: null,
        myGlobalAwards: { diamond: 0, gold: 0, sylver: 0, bronze: 0, nominated: 0 },
        mySlidingRank: null,
        mySlidingAgpas: null,
        mySlidingAwards: { diamond: 0, gold: 0, sylver: 0, bronze: 0, nominated: 0 },
        myRankChange: null,
        slidingYearFrom: null,
        slidingYearTo: null,
        myGlobalBadges: null,
        mySlidingBadges: [],
        voteProfiles: {},
        showMySuccessDialog: false,
        showBadgesGallery: false,
        // Salle des honneurs
        showHonorsDialog: false,
        honorsUserId: null,
        badgesGalleryView: 'all',
        // Succès d'un membre ouverts depuis le livre de famille
        personSuccess: { show: false, title: '', badgesHistory: {}, badgeTitles: {}, badgeRarity: {}, years: [] },
        badgesHistory: {}, // Will hold badge status for each badge from API
        badgeTitles: {}, // Titres des badges accordés au sexe de la personne (nom masculin → titre affiché), fourni par l'API
        badgeRarity: {}, // Rang de mise en avant de chaque badge (plus petit = plus remarquable), fourni par l'API
        badgeYears: [], // Toutes les éditions qui ont des badges (allYears), fourni par l'API
        // Barre de contrôles
        palmaresMode: 'sliding',
        selectedSlidingPeriod: null,
        showPeriodSlider: false,
        sliderYearTo: null,
        initialized: false,
        isDownloadingData: false,
        // Mode debug admin
        debugModeEnabled: false,
        debugUserId: null,
        debugUserName: '',
        allUsers: [],
    }),
    computed: {
        ...mapState(['user', 'agpaMeta']),
        isAdmin() {
            return this.user?.roles?.includes('admin') || false;
        },
        showDebugPanel() {
            return this.isAdmin && this.debugModeEnabled;
        },

        // Points et awards adaptés au mode (global ou sliding)
        currentPoints() {
            return this.palmaresMode === 'sliding' ? this.mySlidingAgpas : this.myGlobalAgpas;
        },
        currentAwards() {
            return this.palmaresMode === 'sliding' ? this.mySlidingAwards : this.myGlobalAwards;
        },

        // Badges arrays from metadata
        voterBadges() {
            return getBadgesByType('voter');
        },
        photographerBadges() {
            return getBadgesByType('photographer');
        },
        comboBadges() {
            return getBadgesByType('combo');
        },

        // Top 3 badges les plus rares obtenus par l'utilisateur
        topRarestBadges() {
            if (!this.badgesHistory || Object.keys(this.badgesHistory).length === 0) {
                return [];
            }

            // Récupérer tous les badges actifs avec leurs métadonnées
            const activeBadges = [];
            const allBadges = [...this.voterBadges, ...this.photographerBadges, ...this.comboBadges];

            for (const badge of allBadges) {
                const badgeStatus = this.badgesHistory[badge.badge];
                if (this.isBadgeActiveInPeriod(badgeStatus)) {
                    activeBadges.push({
                        badge: badge,
                        status: badgeStatus
                    });
                }
            }

            // Du plus remarquable au plus commun : badges exceptionnels, puis les moins souvent attribués,
            // les badges sans quota (marathoniens) en dernier (rang calculé par le serveur) ;
            // à rareté égale, le plus récemment obtenu d'abord
            const rank = name => this.badgeRarity[name] ?? Number.MAX_SAFE_INTEGER;
            const lastYear = status => Math.max(0, ...(status?.years || []));
            activeBadges.sort((a, b) => rank(a.badge.badge) - rank(b.badge.badge)
                || lastYear(b.status) - lastYear(a.status));

            // Retourner les 3 premiers
            return activeBadges.slice(0, 3);
        },

        // Nombre total de badges actifs (obtenus sur les 3 dernières éditions)
        totalActiveBadges() {
            if (!this.badgesHistory || Object.keys(this.badgesHistory).length === 0) {
                return 0;
            }

            // Compter tous les badges actifs pour la période sélectionnée
            let count = 0;
            for (const badgeName in this.badgesHistory) {
                if (this.isBadgeActiveInPeriod(this.badgesHistory[badgeName])) {
                    count++;
                }
            }

            return count;
        },

        // Nombre de badges obtenus au moins une fois
        totalEarnedBadges() {
            return Object.values(this.badgesHistory || {}).filter(status => status?.everObtained).length;
        },

        // Badges jamais obtenus
        badgesToUnlock() {
            return Math.max(0, BADGES_METADATA.length - this.totalEarnedBadges);
        },

        // Options pour le select de filtrage par famille
        familyOptions() {
            return [
                { title: 'Gueudelot', value: 'gueudelot' },
                { title: 'Guibert', value: 'guibert' },
                { title: 'Guyomard', value: 'guyomard' },
                { title: 'Autre', value: 'autre' }
            ];
        },

        // Palmarès global filtré par recherche et famille
        filteredPalmares() {
            let result = this.palmares;

            // Filtre par famille
            if (this.filter.familyFilter) {
                result = result.filter(p => {
                    const family = (p.rootFamily || 'autre').toLowerCase();
                    return family === this.filter.familyFilter.toLowerCase();
                });
            }

            // Filtre par recherche
            if (this.filter.search && this.filter.search.trim() !== '') {
                const search = this.filter.search.toLowerCase();
                result = result.filter(p => {
                    return (p.username || '').toLowerCase().includes(search) ||
                           (p.rootFamily || '').toLowerCase().includes(search);
                });
            }

            return result;
        },

        // Palmarès glissant filtré par recherche et famille
        filteredSlidingPalmares() {
            let result = this.slidingPalmares;

            // Filtre par famille
            if (this.filter.familyFilterSliding) {
                result = result.filter(p => {
                    const family = (p.rootFamily || 'autre').toLowerCase();
                    return family === this.filter.familyFilterSliding.toLowerCase();
                });
            }

            // Filtre par recherche
            if (this.filter.searchSliding && this.filter.searchSliding.trim() !== '') {
                const search = this.filter.searchSliding.toLowerCase();
                result = result.filter(p => {
                    return (p.username || '').toLowerCase().includes(search) ||
                           (p.rootFamily || '').toLowerCase().includes(search);
                });
            }

            return result;
        },

        // Available sliding periods (3-year windows)
        availableSlidingPeriods() {
            const periods = [];

            // Use AGPA metadata for min/max years, fallback to reasonable defaults
            const minYear = this.agpaMeta?.minYear || 2006;
            const maxYear = this.agpaMeta?.maxYear || new Date().getFullYear();

            // Generate all possible 3-year sliding windows
            // Start from the most recent period and go backwards
            for (let yearTo = maxYear; yearTo >= minYear + 2; yearTo--) {
                periods.push({
                    from: yearTo - 2,
                    to: yearTo
                });
            }

            return periods;
        },
        sliderMin() {
            return (this.agpaMeta?.minYear || 2006) + 2;
        },
        sliderMax() {
            return this.agpaMeta?.maxYear || this.slidingYearTo || new Date().getFullYear() - 1;
        },
        // Éditions de la frise de « Mes succès » (repli : de 2013, première année des badges, à la dernière)
        successYears() {
            if (this.badgeYears.length) return this.badgeYears;
            const years = [];
            for (let y = 2013; y <= this.sliderMax; y++) years.push(y);
            return years;
        }
    },
    watch: {
        '$route.query.year'() {
            this.openEditionFromQuery();
        },
        showPalmaresDialog(open) {
            // À la fermeture, on quitte le classement de l'édition et on nettoie l'URL
            if (!open && this.editionYear) {
                this.editionYear = null;
                this.editionPalmares = [];
                const query = { ...this.$route.query };
                delete query.year;
                this.$router.replace({ query });
            }
        },
        palmaresMode() {
            if (this.initialized) this.reloadPalmaresData();
        },
        selectedSlidingPeriod(newVal) {
            if (this.initialized && !this._skipPeriodWatch && newVal && this.palmaresMode === 'sliding') {
                this.reloadPalmaresData();
            }
        }
    },
    mounted () {
        // Initialiser la période glissante par défaut. Sans les métadonnées AGPA, on laisse le serveur
        // choisir (dernières éditions attribuées) plutôt que de partir de l'année civile
        if (this.agpaMeta?.maxYear && this.availableSlidingPeriods.length > 0) {
            this.selectedSlidingPeriod = this.availableSlidingPeriods[0];
            this.sliderYearTo = this.selectedSlidingPeriod.to;
        }
        this.initView();
        this.openEditionFromQuery();
        this.loadAllUsers();
        this.checkDebugMode();
        this.setupKeyboardShortcut();
    },
    beforeUnmount() {
        this.removeKeyboardShortcut();
        this.stopSlideshow();
        clearTimeout(this._sliderTimer);
    },
    methods: {
        badgeDisplayName,
        // Au clavier (flèches), le curseur ne déclenche pas « end » : on applique la période
        // après un court délai sans nouveau mouvement, pour ne pas recharger à chaque cran
        onSliderInput(value) {
            clearTimeout(this._sliderTimer);
            this._sliderTimer = setTimeout(() => this.applySliderYear(value), SLIDER_APPLY_DELAY_MS);
        },
        onSliderEnd(value) {
            this.applySliderYear(value);
        },
        applySliderYear(value) {
            clearTimeout(this._sliderTimer);
            if (!value || this.selectedSlidingPeriod?.to === value) return;
            this.selectedSlidingPeriod = { from: value - 2, to: value };
        },

        async downloadAllData() {
            this.isDownloadingData = true;
            try {
                const response = await axios.get('/api/agpa/data/export-all', {
                    responseType: 'blob'
                });
                const url = window.URL.createObjectURL(new Blob([response.data]));
                const link = document.createElement('a');
                link.href = url;
                link.setAttribute('download', 'AGPA-Export.zip');
                document.body.appendChild(link);
                link.click();
                link.remove();
                window.URL.revokeObjectURL(url);
            } catch (error) {
                console.error('Error downloading AGPA data:', error);
            } finally {
                this.isDownloadingData = false;
            }
        },

        async initView() {
            this.isLoading = true;

            // Charger le palmarès global
            try {
                const response = await axios.get('/api/agpa/palmares');
                const palmaresData = parseAxiosResponse(response);

                if (palmaresData && Array.isArray(palmaresData)) {
                    this.palmares = palmaresData.map( e => ({
                        ...e,
                        ...getPeopleAvatar(e)
                    }));
                } else {
                    this.palmares = [];
                }

                this.calculateMyGlobalStats();
                this.isLoading = false;
            } catch (err) {
                console.error(err);
                this.palmares = [];
                this.isLoading = false;
            }

            // Charger le palmarès glissant
            try {
                let slidingUrl = '/api/agpa/palmares/sliding';
                if (this.selectedSlidingPeriod) {
                    slidingUrl += `?yearFrom=${this.selectedSlidingPeriod.from}&yearTo=${this.selectedSlidingPeriod.to}`;
                }
                const response = await axios.get(slidingUrl);
                const data = parseAxiosResponse(response);

                if (!data) {
                    this.slidingPalmares = [];
                } else if (Array.isArray(data)) {
                    this.slidingPalmares = data.map( e => ({
                        ...e,
                        ...getPeopleAvatar(e)
                    }));
                } else if (data?.palmares && Array.isArray(data.palmares)) {
                    this.slidingPalmares = data.palmares.map( e => ({
                        ...e,
                        ...getPeopleAvatar(e)
                    }));
                    this.slidingYearFrom = data.yearFrom;
                    this.slidingYearTo = data.yearTo;
                    // Aligner le curseur sur la période réellement servie
                    this._skipPeriodWatch = true;
                    this.selectedSlidingPeriod = { from: data.yearFrom, to: data.yearTo };
                    this.sliderYearTo = data.yearTo;
                    this.$nextTick(() => { this._skipPeriodWatch = false; });
                } else {
                    this.slidingPalmares = [];
                }

                this.calculateMySlidingStats();
            } catch (err) {
                console.error('Palmarès glissant non disponible:', err);
                this.slidingPalmares = this.palmares || [];
                this.calculateMySlidingStats();
            }

            // Charger les badges
            await this.calculateMyGlobalBadges();
            await this.calculateMySlidingBadges();
            await this.loadBadgeHistory();

            // Charger les meilleures photos pour le mini-diaporama
            await this.loadBestPhotos();

            this.initialized = true;
        },

        async loadBestPhotos() {
            try {
                const response = await axios.get('/api/agpa/my-best-photos');
                const data = parseAxiosResponse(response);
                this.bestPhotos = Array.isArray(data) ? data : [];
                this.currentPhotoIndex = 0;
                this.startSlideshow();
            } catch (err) {
                console.error('Erreur chargement meilleures photos:', err);
                this.bestPhotos = [];
            }
        },

        startSlideshow() {
            this.stopSlideshow();
            if (this.bestPhotos.length > 1) {
                this.slideshowTimer = setInterval(() => {
                    this.currentPhotoIndex = (this.currentPhotoIndex + 1) % this.bestPhotos.length;
                }, 10000);
            }
        },

        // Affiche une photo du diaporama choisie par ses points de pagination
        showPhoto(index) {
            this.currentPhotoIndex = index;
            this.startSlideshow();
        },

        stopSlideshow() {
            if (this.slideshowTimer) {
                clearInterval(this.slideshowTimer);
                this.slideshowTimer = null;
            }
        },

        openCurrentPhoto() {
            if (!this.bestPhotos.length) return;
            const gallery = this.bestPhotos.map(p => ({
                url: `/files/agpa/${p.year}/mini/${p.filename}`,
                thumb: `/files/agpa/${p.year}/mini/vignette_${p.filename}`,
                title: p.title,
                username: this.user?.username || ''
            }));
            store.commit('photosGalleryReset', gallery);
            store.commit('photosGallerySetIndex', this.currentPhotoIndex);
            store.commit('photosGalleryDisplay');
        },

        async reloadPalmaresData() {
            this.isLoading = true;

            try {
                // Recharger le palmarès global
                const globalResponse = await axios.get('/api/agpa/palmares');
                const globalData = parseAxiosResponse(globalResponse);
                this.palmares = (globalData && Array.isArray(globalData))
                    ? globalData.map(e => ({ ...e, ...getPeopleAvatar(e) }))
                    : [];
                this.calculateMyGlobalStats();

                // Recharger le palmarès glissant
                let slidingUrl = '/api/agpa/palmares/sliding';
                if (this.selectedSlidingPeriod) {
                    slidingUrl += `?yearFrom=${this.selectedSlidingPeriod.from}&yearTo=${this.selectedSlidingPeriod.to}`;
                }
                const slidingResponse = await axios.get(slidingUrl);
                const slidingData = parseAxiosResponse(slidingResponse);

                if (!slidingData) {
                    this.slidingPalmares = [];
                } else if (Array.isArray(slidingData)) {
                    this.slidingPalmares = slidingData.map(e => ({ ...e, ...getPeopleAvatar(e) }));
                } else if (slidingData?.palmares && Array.isArray(slidingData.palmares)) {
                    this.slidingPalmares = slidingData.palmares.map(e => ({ ...e, ...getPeopleAvatar(e) }));
                    this.slidingYearFrom = slidingData.yearFrom;
                    this.slidingYearTo = slidingData.yearTo;
                } else {
                    this.slidingPalmares = [];
                }

                this.calculateMySlidingStats();
                await this.calculateMySlidingBadges();
            } catch (err) {
                console.error('Erreur lors du rechargement:', err);
            }

            this.isLoading = false;
        },

        calculateMyGlobalStats() {
            if (!this.user || !this.palmares) return;

            const myEntry = this.palmares.find(p => p.username === this.user.username);
            if (myEntry) {
                this.myGlobalRank = this.palmares.indexOf(myEntry) + 1;
                this.myGlobalAgpas = myEntry.totalPoints || 0;
                this.myGlobalAwards = {
                    gold: myEntry.awards?.gold || 0,
                    diamond: myEntry.awards?.diamond || 0,
                    sylver: myEntry.awards?.sylver || 0,
                    bronze: myEntry.awards?.bronze || 0,
                    nominated: myEntry.awards?.nominated || 0
                };
            }
        },

        calculateMySlidingStats() {
            if (!this.user || !this.slidingPalmares) return;

            const myEntry = this.slidingPalmares.find(p => p.username === this.user.username);
            if (myEntry) {
                this.mySlidingRank = this.slidingPalmares.indexOf(myEntry) + 1;
                this.mySlidingAgpas = myEntry.totalPoints || 0;
                this.mySlidingAwards = {
                    gold: myEntry.awards?.gold || 0,
                    diamond: myEntry.awards?.diamond || 0,
                    sylver: myEntry.awards?.sylver || 0,
                    bronze: myEntry.awards?.bronze || 0,
                    nominated: myEntry.awards?.nominated || 0
                };
                // Récupérer la variation de rang depuis l'API
                this.myRankChange = myEntry.rankChange !== undefined ? myEntry.rankChange : null;
            }
        },

        async changeSlidingPeriod(yearFrom, yearTo) {
            // Update the selected period
            this.slidingYearFrom = yearFrom;
            this.slidingYearTo = yearTo;

            // Sync toolbar slider (with guard to prevent watcher double-reload)
            this._skipPeriodWatch = true;
            this.selectedSlidingPeriod = { from: yearFrom, to: yearTo };
            this.sliderYearTo = yearTo;
            this.$nextTick(() => { this._skipPeriodWatch = false; });

            // Reload sliding palmares with the selected period
            try {
                const response = await axios.get(`/api/agpa/palmares/sliding?yearFrom=${yearFrom}&yearTo=${yearTo}`);
                const data = parseAxiosResponse(response);

                if (!data) {
                    this.slidingPalmares = [];
                } else if (Array.isArray(data)) {
                    // Format ancien (fallback) - tableau direct
                    this.slidingPalmares = data.map( e => ({
                        ...e,
                        ...getPeopleAvatar(e)
                    }));
                } else if (data?.palmares && Array.isArray(data.palmares)) {
                    // Format avec années - objet avec propriété palmares
                    this.slidingPalmares = data.palmares.map( e => ({
                        ...e,
                        ...getPeopleAvatar(e)
                    }));
                } else {
                    this.slidingPalmares = [];
                }

                // Recalculer les stats et badges pour la nouvelle période
                this.calculateMySlidingStats();
                await this.calculateMySlidingBadges();
            } catch (err) {
                console.error('Erreur lors du chargement de la période glissante:', err);
                this.slidingPalmares = [];
            }
        },

        onDialogPeriodChange({ from, to }) {
            // Le curseur ramène à la période glissante de 3 ans
            this.editionYear = null;
            this.editionPalmares = [];
            this.changeSlidingPeriod(from, to);
        },

        // Ouvre le classement d'une seule édition si l'URL porte ?year=AAAA
        async openEditionFromQuery() {
            const year = Number.parseInt(this.$route.query.year);
            if (!year || year === this.editionYear) {
                return;
            }
            try {
                const response = await axios.get('/api/agpa/palmares/sliding', { params: { yearFrom: year, yearTo: year } });
                const data = parseAxiosResponse(response);
                const list = data && Array.isArray(data.palmares) ? data.palmares : [];
                this.editionPalmares = list.map(e => ({ ...e, ...getPeopleAvatar(e) }));
                this.editionYear = year;
                this.showPalmaresDialog = true;
            } catch (err) {
                console.error(`Classement de l'édition ${year} non disponible :`, err);
            }
        },

        async loadVoteProfiles(year) {
            try {
                const response = await axios.get(`/api/agpa/vote-profiles/${year}`);
                const profiles = parseAxiosResponse(response);

                // Stocker les profils par année
                if (!this.voteProfiles[year]) {
                    this.voteProfiles[year] = profiles;
                }

                return profiles;
            } catch (err) {
                console.error(`Erreur chargement profils ${year}:`, err);
                return null;
            }
        },

        async calculateMyGlobalBadges() {
            if (!this.user) return;

            // Charger les profils de l'année courante ou dernière disponible
            const currentYear = new Date().getFullYear();
            let profiles = await this.loadVoteProfiles(currentYear);

            // Si pas de profils pour l'année courante, essayer l'année précédente
            if (!profiles || !profiles[this.user.id]) {
                profiles = await this.loadVoteProfiles(currentYear - 1);
            }

            if (!profiles || !profiles[this.user.id]) {
                this.myGlobalBadges = null;
                return;
            }

            const userProfiles = profiles[this.user.id];
            // Badges attribués à l'édition, du plus remarquable au moins remarquable
            const allBadges = userProfiles.badges || [];

            // Total possible: 11 voter + 9 photographer + 14 combo = 34 badges
            const totalPossible = 34;

            // Badge mis en avant : le plus remarquable de l'édition
            const lastBadge = allBadges[0] || null;

            this.myGlobalBadges = {
                totalCount: allBadges.length,
                totalPossible: totalPossible,
                lastBadge: lastBadge
            };
        },

        async calculateMySlidingBadges() {
            if (!this.user) return;

            const yearTo = this.slidingYearTo || new Date().getFullYear();
            const yearFrom = this.slidingYearFrom || (yearTo - 2);
            const years = [];
            for (let y = yearTo; y >= yearFrom; y--) {
                years.push(y);
            }
            const slidingBadges = [];

            // Charger les profils pour la période sélectionnée
            for (const year of years) {
                const profiles = await this.loadVoteProfiles(year);

                if (profiles && profiles[this.user.id]) {
                    const userProfiles = profiles[this.user.id];

                    // Priorité: combo > photographer > voter
                    const badge = userProfiles.comboProfile ||
                                 userProfiles.photographerProfile ||
                                 userProfiles.voterProfile;

                    if (badge) {
                        slidingBadges.push({
                            ...badge,
                            year: year
                        });
                    }
                }
            }

            this.mySlidingBadges = slidingBadges;
        },
        displaydetails(palmares) {
            this.palmaresDetails = palmares;
        },
        closeDialog() {
            this.palmaresDetails = null;
        },

        searchMethod(value, search, item) {
            if (value && search && item ) {
                return `${item.username} ${item.rootFamily}`.toLowerCase().indexOf(search.toLowerCase()) > -1;
            }
            return false
        },

        getOrdinalSuffix(rank) {
            if (rank === 1) {
                return 'er';
            }
            return 'ème';
        },

        async loadBadgeHistory() {
            if (!this.user) return;

            try {
                const response = await axios.get('/api/agpa/my-badges-history');
                const data = parseAxiosResponse(response);

                if (data && data.badgeHistory) {
                    this.badgesHistory = data.badgeHistory;
                    this.badgeRarity = data.badgeRarity || {};
                    this.badgeTitles = data.badgeTitles || {};
                    this.badgeYears = data.allYears || [];
                }
            } catch (err) {
                console.error('Erreur chargement historique badges:', err);
                this.badgesHistory = {};
            }
        },

        // Mode debug admin
        checkDebugMode() {
            if (!this.isAdmin) return;

            // Vérifier si le query parameter debug=true est présent
            const urlParams = new URLSearchParams(window.location.search);
            if (urlParams.get('debug') === 'true') {
                this.debugModeEnabled = true;
            }
        },

        setupKeyboardShortcut() {
            if (!this.isAdmin) return;

            this.handleKeyDown = (event) => {
                // Ctrl+Shift+D
                if (event.ctrlKey && event.shiftKey && event.key === 'D') {
                    event.preventDefault();
                    this.debugModeEnabled = !this.debugModeEnabled;

                    // Afficher un message de confirmation
                    if (this.debugModeEnabled) {
                        console.log('[Debug Mode] Activé');
                    } else {
                        console.log('[Debug Mode] Désactivé');
                        // Réinitialiser le mode debug si désactivé
                        if (this.debugUserId) {
                            this.clearDebugMode();
                        }
                    }
                }
            };

            window.addEventListener('keydown', this.handleKeyDown);
        },

        removeKeyboardShortcut() {
            if (this.handleKeyDown) {
                window.removeEventListener('keydown', this.handleKeyDown);
            }
        },

        async loadAllUsers() {
            if (!this.isAdmin) return;

            try {
                const response = await axios.get('/api/users/list');
                const data = parseAxiosResponse(response);
                if (data && data.users) {
                    this.allUsers = data.users.sort((a, b) => a.username.localeCompare(b.username));
                }
            } catch (error) {
                console.error('Erreur lors du chargement des utilisateurs:', error);
            }
        },

        onDebugUserChange(userId) {
            if (userId) {
                const selectedUser = this.allUsers.find(u => u.id === userId);
                this.debugUserName = selectedUser ? selectedUser.username : '';
                // Recharger les données avec l'utilisateur sélectionné
                this.loadPalmaresData(userId);
            } else {
                this.clearDebugMode();
            }
        },

        clearDebugMode() {
            this.debugUserId = null;
            this.debugUserName = '';
            // Recharger les données de l'utilisateur connecté
            this.loadPalmaresData(this.user.id);
        },

        async loadPalmaresData(userId) {
            this.isLoading = true;

            try {
                // Charger le palmarès global
                const globalResponse = await axios.get('/api/agpa/palmares');
                const globalData = parseAxiosResponse(globalResponse);
                if (globalData) {
                    this.palmares = globalData;
                    this.updateMyGlobalStats(userId);
                }

                // Charger le palmarès glissant
                const slidingResponse = await axios.get('/api/agpa/palmares/sliding');
                const slidingData = parseAxiosResponse(slidingResponse);
                if (slidingData) {
                    this.slidingPalmares = slidingData.palmares || [];
                    this.slidingYearFrom = slidingData.yearFrom;
                    this.slidingYearTo = slidingData.yearTo;
                    this.updateMySlidingStats(userId);
                }
            } catch (error) {
                console.error('Erreur lors du chargement du palmarès:', error);
            }

            // Charger l'historique des badges (en dehors du try principal pour ne pas bloquer)
            await this.loadBadgeHistoryForUser(userId);
            await this.loadMySlidingBadgesForUser(userId);

            this.isLoading = false;
        },

        updateMyGlobalStats(userId) {
            const myEntry = this.palmares.find(p => p.userId === userId);
            if (myEntry) {
                this.myGlobalRank = this.palmares.indexOf(myEntry) + 1;
                this.myGlobalAgpas = myEntry.totalPoints || 0;
                this.myGlobalAwards = {
                    gold: myEntry.awards?.gold || 0,
                    diamond: myEntry.awards?.diamond || 0,
                    sylver: myEntry.awards?.sylver || 0,
                    bronze: myEntry.awards?.bronze || 0,
                    nominated: myEntry.awards?.nominated || 0
                };
            }
        },

        updateMySlidingStats(userId) {
            const myEntry = this.slidingPalmares.find(p => p.userId === userId);
            if (myEntry) {
                this.mySlidingRank = this.slidingPalmares.indexOf(myEntry) + 1;
                this.mySlidingAgpas = myEntry.totalPoints || 0;
                this.mySlidingAwards = {
                    gold: myEntry.awards?.gold || 0,
                    diamond: myEntry.awards?.diamond || 0,
                    sylver: myEntry.awards?.sylver || 0,
                    bronze: myEntry.awards?.bronze || 0,
                    nominated: myEntry.awards?.nominated || 0
                };
                this.myRankChange = myEntry.rankChange !== undefined ? myEntry.rankChange : null;
            }
        },

        // Salle des honneurs de l'utilisateur connecté (ou de l'utilisateur simulé en mode debug)
        openHonors() {
            this.honorsUserId = this.debugUserId || this.user?.id || null;
            this.showHonorsDialog = true;
        },

        openBadgesGallery(view) {
            this.badgesGalleryView = view;
            this.showBadgesGallery = true;
        },

        // Ouvre les succès d'un membre de la famille (portrait du livre), en lecture seule
        async openPersonSuccess(person) {
            if (!person?.userId) return;
            try {
                const data = parseAxiosResponse(await axios.get(`/api/agpa/badges-history/${person.userId}`));
                this.personSuccess = {
                    show: true,
                    title: person.userId === this.user?.id ? 'Mes succès' : `Les succès de ${person.firstname}`,
                    badgesHistory: data?.badgeHistory || {},
                    badgeTitles: data?.badgeTitles || {},
                    badgeRarity: data?.badgeRarity || {},
                    years: data?.allYears || []
                };
            } catch (err) {
                console.error('Erreur chargement des succès du membre:', err);
            }
        },

        async loadBadgeHistoryForUser(userId) {
            try {
                const response = await axios.get(`/api/agpa/badges-history/${userId}`);
                const data = parseAxiosResponse(response);

                if (data && data.badgeHistory) {
                    this.badgesHistory = data.badgeHistory;
                    this.badgeRarity = data.badgeRarity || {};
                    this.badgeTitles = data.badgeTitles || {};
                    this.badgeYears = data.allYears || [];
                }
            } catch (error) {
                console.error('Erreur lors du chargement de l\'historique des badges:', error);
            }
        },

        async loadMySlidingBadgesForUser(userId) {
            if (!this.slidingYearFrom || !this.slidingYearTo) return;

            const slidingBadges = [];
            for (let year = this.slidingYearFrom; year <= this.slidingYearTo; year++) {
                const profiles = await this.loadVoteProfiles(year);

                if (profiles && profiles[userId]) {
                    const userProfiles = profiles[userId];

                    const badge = userProfiles.comboProfile ||
                                 userProfiles.photographerProfile ||
                                 userProfiles.voterProfile;

                    if (badge) {
                        slidingBadges.push({
                            ...badge,
                            year: year
                        });
                    }
                }
            }

            this.mySlidingBadges = slidingBadges;
        },

        // Vérifie si un badge est actif pour la période sélectionnée
        isBadgeActiveInPeriod(badgeStatus) {
            if (!badgeStatus || !badgeStatus.everObtained) return false;

            // En mode global, utiliser le flag serveur
            if (this.palmaresMode === 'global') {
                return badgeStatus.isActive;
            }

            // En mode glissant, vérifier si le badge a été obtenu dans la période sélectionnée
            if (!this.slidingYearFrom || !this.slidingYearTo || !badgeStatus.years) {
                return badgeStatus.isActive;
            }

            return badgeStatus.years.some(y => y >= this.slidingYearFrom && y <= this.slidingYearTo);
        }
    }
};
</script>


<style lang="scss" scoped>
@use '@/themes/gala' as *;

// ============================================
// Page
// ============================================
.palmares-page {
  padding-bottom: 48px;
}

.palmares {
  max-width: 1136px;
  margin: 18px auto 0;
}

// ============================================
// Debug panel (admin)
// ============================================
.palmares-debug {
  @include gala-card(false);
  padding: 14px 18px;
  margin-bottom: 18px;
  border-color: rgba(240, 166, 74, .6);

  &__title {
    @include gala-smallcaps(13px, .2em);
    color: $gala-warn;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  &__autocomplete {
    flex: 1 1 260px;
    min-width: 0;
  }
}

// ============================================
// Barre d'outils
// ============================================
.palmares-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 14px;
  padding: 12px 16px;
  margin-bottom: 22px;
  border-radius: $gala-radius;
  background: linear-gradient(180deg, #2a2b30, #222327);
  border: 1px solid rgba(226, 192, 107, .28);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .05), 0 8px 20px rgba(0, 0, 0, .25);
  position: relative;

  // Filet doré en bas de la bande
  &::after {
    content: '';
    position: absolute;
    left: 6%;
    right: 6%;
    bottom: -1px;
    height: 1px;
    background: $gala-gold-line;
  }

  &__data.v-btn {
    height: 40px;
    padding: 0 18px;
    letter-spacing: .14em;
  }

  &__data-icon {
    margin-right: 8px;
    font-size: 13px;
  }
}

.palmares-seg {
  @include gala-segmented(40px);
}

.palmares-pill {
  @include gala-pill(40px);

  &--button {
    cursor: pointer;
    transition: border-color .2s ease, box-shadow .2s ease;

    &:hover:not(:disabled) {
      border-color: $gala-border-strong;
      box-shadow: 0 0 8px rgba(226, 192, 107, .3);
    }

    &:disabled {
      opacity: .4;
      cursor: default;
    }
  }

  &__icon {
    color: $gala-gold;
    font-size: 13px;
  }

  &__caret {
    color: $gala-gold;
    font-size: 12px;
    margin-left: 2px;
  }
}

.palmares-period-card {
  min-width: 320px;
  padding: 16px 24px 8px;

  :deep(.v-slider-thumb__label) {
    color: $gala-btn-text !important;
    font-weight: 600;
  }
}

.palmares-period-label {
  @include gala-smallcaps(12px, .18em);
  color: $gala-gold;
  margin-bottom: 30px;
}

.palmares-period-range {
  display: flex;
  justify-content: space-between;
  font-size: .75em;
  color: $gala-muted;
  margin-top: -4px;
  padding: 0 2px;
}

// ============================================
// Cartes Palmarès & Mes succès
// ============================================
.palmares-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
  align-items: stretch;
}

.palmares-card {
  @include gala-card(false);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 0 24px 22px;
  cursor: pointer;
  text-align: center;
  min-width: 0;
  transition: box-shadow .25s ease, transform .25s ease, border-color .25s ease;

  &:hover,
  &:focus-visible {
    outline: none;
    border-color: $gala-border-strong;
    transform: translateY(-2px);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, .09),
      0 18px 36px rgba(0, 0, 0, .4),
      0 0 22px 3px rgba(226, 192, 107, .5);
  }

  &__head {
    @include gala-smallcaps(14px, .26em);
    align-self: stretch;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    margin: 0 -24px;
    padding: 14px 16px 12px;
    color: $gala-gold;
    border-bottom: 1px solid rgba(226, 192, 107, .25);
    background: linear-gradient(180deg, rgba(226, 192, 107, .10), transparent);
  }

  &__label {
    @include gala-smallcaps(12px, .2em);
    color: $gala-silver;
  }

  &__figure {
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1;
  }

  &__number {
    @include gala-gold-text;
    font-family: $gala-font-serif;
    font-weight: 700;
    font-size: 76px;
    line-height: 1;
    font-variant-numeric: lining-nums;
    padding: 0 .1em;
  }

  &__unit {
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 18px;
    color: $gala-silver;
    margin-top: 4px;
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 18px 0;
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 19px;
    color: $gala-silver;

    i {
      font-size: 40px;
      color: $gala-gold;
      opacity: .7;
    }
  }

  &__awards {
    justify-content: center;
  }

  // Compteurs de badges, en pendant de la ligne de médailles
  &__counters {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 26px;
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 18px;
    color: $gala-silver;
    font-variant-numeric: lining-nums;

    b {
      font-style: normal;
      font-weight: 700;
      font-size: 22px;
      color: $gala-ivory;
      margin-right: 4px;
    }
  }

  // Ligne de boutons poussée en bas : alignée entre les deux cartes
  &__actions {
    margin-top: auto;
    padding-top: 18px;
    align-self: stretch;
    display: flex;
    flex-wrap: nowrap;
    justify-content: center;
    gap: 12px;
  }
}

// Boutons des cartes : pilule, contour doré (ou plein doré pour l'action principale)
.v-btn.palmares-action {
  @include gala-btn-secondary;
  height: 42px;
  min-width: 0;
  padding: 0 20px;
  color: $gala-ivory;
  border: 1px solid $gala-border;
  font-size: 13px;
  letter-spacing: .2em;
  font-variant-numeric: lining-nums;
  box-shadow: 0 0 10px rgba(226, 192, 107, .34);
  transition: box-shadow .2s ease, border-color .2s ease, color .2s ease;

  i {
    color: $gala-gold;
    font-size: 13px;
    margin-right: 8px;
  }

  &:hover,
  &:focus-visible {
    color: $gala-gold-light;
    border-color: $gala-border-strong;
    box-shadow: 0 0 12px 1px rgba(226, 192, 107, .52);
  }

  &--primary {
    @include gala-btn-primary;
    height: 42px;
    font-size: 13px;
    letter-spacing: .2em;
    background: linear-gradient(180deg, #f6dc8e, #d4a73c);
    color: #1a1408;

    i {
      color: #1a1408;
    }

    &:hover,
    &:focus-visible {
      color: #1a1408;
      box-shadow: 0 4px 14px rgba(0, 0, 0, .35), 0 0 12px 1px rgba(226, 192, 107, .52);
    }
  }
}

// Téléphone : les deux boutons se partagent la largeur, le libellé peut passer sur deux lignes
@media (max-width: 699.98px) {
  .v-btn.palmares-action {
    flex: 1 1 0;
    height: auto;
    min-height: 42px;
    padding: 6px 10px;
    font-size: 12px;
    letter-spacing: .1em;
    white-space: normal;

    :deep(.v-btn__content) {
      white-space: normal;
      text-align: center;
      line-height: 1.25;
    }

    i {
      margin-right: 6px;
    }
  }
}

// ============================================
// Vitrine des badges (carte Mes succès)
// ============================================
.palmares-vitrine {
  align-self: stretch;
  aspect-ratio: 16 / 8;
  margin-top: 4px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 12px 10px;
  border-radius: 4px;
  background: rgba(0, 0, 0, .22);
  border-bottom: 1px solid rgba(226, 192, 107, .14);
}

// ============================================
// Mini-diaporama des meilleures photos
// ============================================
.palmares-slideshow {
  align-self: stretch;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;

  &__frame {
    position: relative;
    aspect-ratio: 16 / 8;
    border-radius: 4px;
    overflow: hidden;
    background: $gala-photo-bg;
    border: 1px solid rgba(226, 192, 107, .3);
    cursor: zoom-in;
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }

  &__caption {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-width: 0;
  }

  &__title {
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 600;
    font-size: 18px;
    color: $gala-ivory;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  &__year {
    font-size: 13px;
    color: $gala-muted;
    font-variant-numeric: lining-nums;
    flex: 0 0 auto;
  }

  &__dots {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 2px;
  }

  &__dot {
    width: 18px;
    height: 18px;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    position: relative;

    &::before {
      content: '';
      position: absolute;
      inset: 6px;
      border-radius: 50%;
      background: rgba(226, 192, 107, .3);
      transition: background .2s ease, transform .2s ease;
    }

    &.is-active::before {
      background: $gala-gold;
      transform: scale(1.3);
      box-shadow: 0 0 6px rgba(226, 192, 107, .6);
    }
  }
}

.slideshow-fade-enter-active,
.slideshow-fade-leave-active {
  transition: opacity .6s ease;
}

.slideshow-fade-enter-from,
.slideshow-fade-leave-to {
  opacity: 0;
}

// ============================================
// Badges les plus rares
// ============================================
.palmares-rare {
  list-style: none;
  padding: 0;
  margin: 0;
  align-self: stretch;
  display: flex;
  flex-direction: column;
  gap: 10px;

  &__item {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 14px 8px 10px;
    text-align: left;
    border-radius: $gala-radius;
    border: 1px solid color-mix(in srgb, var(--badge-color) 55%, transparent);
    background:
      radial-gradient(ellipse 60% 120% at 0% 50%, color-mix(in srgb, var(--badge-color) 22%, transparent), transparent 70%),
      rgba(0, 0, 0, .18);
  }

  &__info {
    flex: 1 1 auto;
    min-width: 0;
  }

  &__name {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 30px;
    line-height: 1;
    color: color-mix(in srgb, var(--badge-color) 65%, white);
    text-shadow: 0 0 10px color-mix(in srgb, var(--badge-color) 45%, transparent);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-bottom: 2px;
  }

  &__motto {
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 15px;
    color: $gala-silver;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

// ============================================
// Téléphone
// ============================================
@include gala-mobile {
  .palmares {
    margin: 12px 16px 0;
  }

  .palmares-toolbar {
    padding: 10px 12px;
    gap: 10px;

    .v-spacer {
      display: none;
    }
  }

  .palmares-seg {
    flex: 1 1 100%;

    > button {
      flex: 1 1 50%;
    }
  }

  .palmares-pill--button {
    flex: 1 1 auto;
    justify-content: center;
  }

  .palmares-cards {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }

  .palmares-card {
    padding: 0 16px 18px;

    &__head {
      margin: 0 -16px;
    }

    &__number {
      font-size: 64px;
    }
  }

  .palmares-vitrine {
    aspect-ratio: auto;
    padding: 16px 0;
  }

  .palmares-rare {
    &__item {
      gap: 10px;
      padding: 8px 10px 8px 8px;
    }

    &__name {
      font-size: 26px;
    }

    &__motto {
      font-size: 14px;
    }
  }

  .palmares-period-card {
    min-width: 280px;
  }
}
</style>
