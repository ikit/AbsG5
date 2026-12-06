<template>
  <div class="archive-edition">
    <!-- Barre de navigation entre éditions (collée sous les onglets) -->
    <nav
      ref="navBar"
      class="ae-nav"
      aria-label="Navigation entre les éditions"
    >
      <div class="ae-nav__inner">
        <div class="ae-nav__side ae-nav__side--left">
          <router-link
            to="/agpa/archives"
            class="ae-nav__back"
            aria-label="Retour aux archives"
          >
            <i class="fas fa-chevron-left" />
            <span class="ae-nav__back-label">Archives</span>
          </router-link>
          <router-link
            v-if="prevYear"
            :to="`/agpa/archives/${prevYear}`"
            class="ae-nav__step ae-nav__step--prev"
            :aria-label="`Édition précédente : ${prevYear}`"
          >
            <span class="ae-nav__round"><i class="fas fa-chevron-left" /></span>
            <span class="ae-nav__step-text">
              <span class="ae-nav__step-label">Précédente</span>
              <span class="ae-nav__step-year">{{ prevYear }}</span>
            </span>
          </router-link>
        </div>

        <v-menu
          v-model="pickerOpen"
          :target="isPhone ? navTarget : undefined"
          location="bottom center"
          :offset="8"
          :close-on-content-click="false"
          :content-class="isPhone ? 'ae-picker-overlay ae-picker-overlay--phone' : 'ae-picker-overlay'"
        >
          <template #activator="{ props }">
            <button
              v-bind="props"
              type="button"
              class="ae-nav__picker"
              :class="{ 'is-open': pickerOpen }"
              :aria-label="`Édition ${year} : aller à une autre édition`"
            >
              <span class="ae-nav__picker-kicker">Édition</span>
              <span class="ae-nav__picker-year">{{ year }}</span>
              <i class="fas fa-caret-down ae-nav__caret" />
            </button>
          </template>

          <div class="ae-picker">
            <div class="ae-picker__title">
              Aller à l'édition
            </div>
            <div
              v-for="group in yearGroups"
              :key="group.decade"
              class="ae-picker__group"
            >
              <div class="ae-picker__decade">
                {{ group.decade }}s
              </div>
              <div class="ae-picker__years">
                <button
                  v-for="y in group.years"
                  :key="y.year"
                  type="button"
                  class="ae-picker__year"
                  :class="{ 'is-current': y.year === year, 'is-awarded': y.awarded }"
                  :aria-current="y.year === year ? 'page' : undefined"
                  @click="gotoYear(y.year)"
                >
                  {{ y.year }}
                </button>
              </div>
            </div>
            <div
              v-if="hasAwardedYears"
              class="ae-picker__legend"
            >
              <span class="ae-picker__dot" /> j'y ai été primé
            </div>
          </div>
        </v-menu>

        <div class="ae-nav__side ae-nav__side--right">
          <router-link
            v-if="nextYear"
            :to="`/agpa/archives/${nextYear}`"
            class="ae-nav__step ae-nav__step--next"
            :aria-label="`Édition suivante : ${nextYear}`"
          >
            <span class="ae-nav__step-text">
              <span class="ae-nav__step-label">Suivante</span>
              <span class="ae-nav__step-year">{{ nextYear }}</span>
            </span>
            <span class="ae-nav__round"><i class="fas fa-chevron-right" /></span>
          </router-link>
          <div
            v-if="myAwardsHasMedals"
            class="ae-nav__mine"
          >
            <span class="ae-nav__mine-label">Mon palmarès</span>
            <AwardBadges :awards="highlights.myAwards" />
          </div>
          <button
            type="button"
            class="ae-nav__download"
            :disabled="isDownloading"
            :title="`Télécharger les données de l'édition ${year}`"
            :aria-label="`Télécharger les données de l'édition ${year}`"
            @click="downloadData"
          >
            <v-progress-circular
              v-if="isDownloading"
              indeterminate
              size="16"
              width="2"
            />
            <i
              v-else
              class="fas fa-download"
            />
          </button>
        </div>
      </div>
    </nav>

    <AgpaPageHeader
      kicker="Archives"
      name="Le palmarès"
      :bubble="zaffaText"
      zaffa="/img/zaffa/archives-edition.png"
      :zaffa-label="year ? String(year) : ''"
      :zaffa-label-box="ZAFFA_LABEL_BOX"
    >
      <template #title>
        A.G.P.A. <span class="page-header__year">{{ year }}</span>
      </template>
      <template
        v-if="stats"
        #intro
      >
        <p>
          {{ plural(stats.totalPhotos, 'photo', 'photos') }} de {{ plural(stats.totalAuthors, 'photographe', 'photographes') }},
          départagées par {{ plural(stats.totalVoters, 'votant', 'votants') }}.
        </p>
      </template>
    </AgpaPageHeader>

    <div
      v-if="isLoading"
      class="archive-edition__loading"
    >
      <v-progress-circular
        indeterminate
        color="primary"
      />
    </div>

    <p
      v-else-if="!current"
      class="archive-edition__empty"
    >
      Cette édition n'est pas disponible.
    </p>

    <template v-else>
      <!-- Chiffres clés -->
      <section
        v-if="stats"
        class="ae-stats"
        aria-label="Chiffres clés"
      >
        <div
          v-for="tile in statTiles"
          :key="tile.label"
          class="ae-stats__tile"
        >
          <span class="ae-stats__value">{{ tile.value }}</span>
          <span class="ae-stats__label">{{ tile.label }}</span>
        </div>
      </section>

      <!-- Grands prix -->
      <template v-if="grandsPrix.photographer || grandsPrix.photo || grandsPrix.title">
        <h2 class="ae-heading">
          Les grands prix
        </h2>
        <GrandsPrix
          :photographer="grandsPrix.photographer"
          :photo="grandsPrix.photo"
          :title="grandsPrix.title"
          :categories="current.categories"
          photo-clickable
          @open-photo="openPhoto"
        />
      </template>

      <!-- Lauréats par catégorie -->
      <template v-if="winners.length">
        <h2 class="ae-heading">
          Les lauréats par catégorie
        </h2>
        <section class="ae-winners">
          <LaureatCard
            v-for="w in winners"
            :key="w.categoryId"
            :category-id="w.categoryId"
            :title="w.title"
            :photo="w.photo"
            :podium="w.podium"
            :my-photos="w.myPhotos"
            :count-label="`Voir les ${w.totalPhotos} photos`"
            :to="`/agpa/archives/${year}/${w.categoryId}`"
            photo-clickable
            @open-photo="openPhoto"
          />
        </section>
      </template>

      <!-- Raccourcis -->
      <nav
        class="ae-links"
        aria-label="Pour aller plus loin"
      >
        <LinkCard
          :to="`/agpa/ceremony/${year}`"
          icon="fas fa-tv"
          :title="`Revivre la cérémonie ${year}`"
          desc="La remise des prix, diapositive par diapositive."
          featured
        />
        <LinkCard
          :to="`/agpa/palmares?year=${year}`"
          icon="fas fa-trophy"
          :title="`Le classement ${year}`"
          desc="Tous les photographes de l'édition, classés par points."
        />
      </nav>
    </template>
  </div>
</template>

<script>
import axios from 'axios';
import store, { mapState } from '../../stores/helpers';
import { useAgpaStore } from '../../stores/agpa';
import { agpaPhotoToGalleryPhoto } from '../../middleware/AgpaHelper';
import { pickPhrase } from '../../components/agpa/zaffaArchivePhrases';
import AwardBadges from '../../components/AwardBadges.vue';
import AgpaPageHeader from './components/AgpaPageHeader.vue';
import GrandsPrix from './components/GrandsPrix.vue';
import LaureatCard from './components/LaureatCard.vue';
import LinkCard from './components/LinkCard.vue';

// Dernière phrase de Zaffa tirée : gardée entre deux années et entre deux rechargements
const PHRASE_KEY = 'agpa-archive-zaffa-phrase';
const MEDAL_KEYS = ['diamond', 'gold', 'sylver', 'bronze', 'nominated', 'honor'];
// Étiquette vierge du carton de Zaffa (en % de l'image /img/zaffa/archives-edition.png)
const ZAFFA_LABEL_BOX = { left: 34.9, top: 58.9, width: 32.9, height: 12.3 };

function readLastPhrase() {
    try {
        const value = sessionStorage.getItem(PHRASE_KEY);
        return value === null ? null : Number(value);
    } catch {
        return null;
    }
}

function saveLastPhrase(index) {
    try {
        sessionStorage.setItem(PHRASE_KEY, String(index));
    } catch {
        // stockage indisponible : la phrase pourra se répéter après un rechargement
    }
}

export default {
    name: 'ArchiveEdition',
    components: { AgpaPageHeader, AwardBadges, GrandsPrix, LaureatCard, LinkCard },
    data: () => ({
        year: null,
        current: null,
        summary: [],
        isLoading: false,
        isDownloading: false,
        pickerOpen: false,
        navTarget: null,
        zaffaText: "",
        gallery: [],
        ZAFFA_LABEL_BOX
    }),
    computed: {
        ...mapState(['main']),
        isPhone() {
            return this.$vuetify.display.width < 700;
        },
        highlights() {
            return this.current && this.current.highlights ? this.current.highlights : {};
        },
        stats() {
            return this.highlights.stats || null;
        },
        statTiles() {
            const s = this.stats;
            return [
                { value: s.totalPhotos, label: s.totalPhotos > 1 ? 'Photos' : 'Photo' },
                { value: s.totalAuthors, label: s.totalAuthors > 1 ? 'Photographes' : 'Photographe' },
                { value: s.totalVoters, label: s.totalVoters > 1 ? 'Votants' : 'Votant' },
                { value: s.totalCategories, label: s.totalCategories > 1 ? 'Catégories' : 'Catégorie' }
            ];
        },
        // Années disponibles (sommaire des archives), de la plus récente à la plus ancienne
        years() {
            if (this.summary.length) {
                return this.summary.map(e => e.year).sort((a, b) => b - a);
            }
            if (this.current && this.current.minYear && this.year) {
                const years = [];
                for (let y = Math.max(this.year, this.current.minYear); y >= this.current.minYear; y--) years.push(y);
                return years;
            }
            return [];
        },
        prevYear() {
            return this.years.includes(this.year - 1) ? this.year - 1 : null;
        },
        nextYear() {
            return this.years.includes(this.year + 1) ? this.year + 1 : null;
        },
        // Années primées de l'utilisateur (point doré dans le sélecteur)
        awardedYears() {
            return new Set(this.summary
                .filter(e => e.palmares && MEDAL_KEYS.some(k => e.palmares[k] > 0 && k !== 'honor'))
                .map(e => e.year));
        },
        hasAwardedYears() {
            return this.awardedYears.size > 0;
        },
        yearGroups() {
            const groups = [];
            for (const y of this.years) {
                const decade = Math.floor(y / 10) * 10;
                let group = groups.find(g => g.decade === decade);
                if (!group) {
                    group = { decade, years: [] };
                    groups.push(group);
                }
                group.years.push({ year: y, awarded: this.awardedYears.has(y) });
            }
            // Dans une décennie, les années dans l'ordre croissant
            groups.forEach(g => g.years.sort((a, b) => a.year - b.year));
            return groups;
        },
        myAwardsHasMedals() {
            const mine = this.highlights.myAwards;
            return !!mine && MEDAL_KEYS.some(k => mine[k] > 0);
        },
        grandsPrix() {
            const h = this.highlights;
            return {
                photographer: h.bestPhotographer || null,
                photo: h.bestPhoto || null,
                title: h.bestTitle || null
            };
        },
        winners() {
            if (!this.current) {
                return [];
            }
            const categories = this.current.categories || {};
            return (this.current.categoriesOrders || [])
                .map(id => {
                    const cat = categories[id] || {};
                    const photos = Array.isArray(cat.photos) ? cat.photos : [];
                    const toCard = p => ({ ...p, username: p.user ? p.user.username : p.username });
                    return {
                        categoryId: id,
                        title: cat.title || "",
                        totalPhotos: Number(cat.totalPhotos) || 0,
                        photo: photos[0] ? toCard(photos[0]) : null,
                        podium: photos.slice(0, 3).map(p => ({
                            award: p.award || 'nominated',
                            title: p.title || 'Sans titre',
                            username: p.user ? p.user.username : p.username
                        })),
                        myPhotos: (cat.userPhotos || []).map(p => p.title || 'Sans titre')
                    };
                })
                .filter(w => w.photo);
        },
        // Données des phrases de Zaffa
        phraseData() {
            const h = this.highlights;
            const categories = this.current ? this.current.categories || {} : {};
            const disputed = (this.current ? this.current.categoriesOrders || [] : [])
                .map(id => categories[id])
                .filter(Boolean)
                .sort((a, b) => (Number(b.totalPhotos) || 0) - (Number(a.totalPhotos) || 0))[0];
            return {
                year: this.year,
                currentYear: new Date().getFullYear(),
                stats: h.stats,
                bestPhotographer: h.bestPhotographer,
                bestPhoto: h.bestPhoto,
                bestTitle: h.bestTitle,
                mostMedalled: h.mostMedalled,
                mostDisputed: disputed ? { title: disputed.title, totalPhotos: Number(disputed.totalPhotos) || 0 } : null,
                leader: h.leader,
                runnerUp: h.runnerUp,
                pointsGap: h.pointsGap,
                newParticipants: h.newParticipants,
                myMedals: h.myMedals,
                myParticipated: h.myParticipated,
                topScored: h.topScored
            };
        }
    },
    watch: {
        '$route.params.year'(value) {
            if (value) {
                this.initView();
            }
        }
    },
    mounted () {
        this.navTarget = this.$refs.navBar;
        this.initView();
        this.loadSummary();
    },
    methods: {
        async loadSummary() {
            try {
                this.summary = await useAgpaStore().fetchArchivesSummary();
            } catch {
                this.summary = [];
            }
        },
        async initView() {
            const year = Number.parseInt(this.$route.params.year);
            this.year = year;
            this.pickerOpen = false;
            const agpaStore = useAgpaStore();
            // Les éditions déjà visitées sont en cache : pas d'écran de chargement
            this.isLoading = !agpaStore.archiveEditions[year];
            try {
                const data = await agpaStore.fetchArchiveEdition(year);
                if (year !== this.year) {
                    return; // une autre année a été demandée entre-temps
                }
                this.current = data;
                this.buildGallery();
                this.drawPhrase();
            } catch (err) {
                if (year === this.year) {
                    this.current = null;
                    this.zaffaText = "";
                    this.main.onError(err);
                }
            } finally {
                if (year === this.year) {
                    this.isLoading = false;
                }
            }
        },
        drawPhrase() {
            const picked = pickPhrase(this.phraseData, readLastPhrase());
            this.zaffaText = picked ? picked.text : "";
            if (picked) {
                saveLastPhrase(picked.index);
            }
        },
        // Galerie plein écran : meilleure photo, puis les photos primées de chaque catégorie
        buildGallery() {
            const photos = [];
            const seen = new Set();
            const add = p => {
                if (p && p.filename && !seen.has(p.id)) {
                    seen.add(p.id);
                    photos.push(p);
                }
            };
            add(this.highlights.bestPhoto);
            for (const id of this.current.categoriesOrders || []) {
                const cat = this.current.categories[id];
                (cat && cat.photos ? cat.photos : []).forEach(add);
            }
            this.gallery = photos;
            store.commit('photosGalleryReset', photos.map((p, idx) => ({ ...agpaPhotoToGalleryPhoto(p), idx })));
        },
        openPhoto(photo) {
            const index = this.gallery.findIndex(p => p.id === photo.id);
            if (index < 0) {
                return;
            }
            store.commit('photosGallerySetIndex', index);
            store.commit('photosGalleryDisplay');
        },
        gotoYear(year) {
            this.pickerOpen = false;
            if (year !== this.year) {
                this.$router.push(`/agpa/archives/${year}`);
            }
        },
        plural(n, one, many) {
            return `${n} ${n > 1 ? many : one}`;
        },
        async downloadData() {
            this.isDownloading = true;
            try {
                const response = await axios.get(`/api/agpa/archives/${this.year}/files`, {
                    responseType: 'blob'
                });
                const url = window.URL.createObjectURL(new Blob([response.data]));
                const link = document.createElement('a');
                link.href = url;
                link.setAttribute('download', `AGPA-${this.year}.zip`);
                document.body.appendChild(link);
                link.click();
                link.remove();
                window.URL.revokeObjectURL(url);
            } catch (error) {
                console.error('Error downloading data:', error);
            } finally {
                this.isDownloading = false;
            }
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.archive-edition {
    padding-bottom: 48px;
    overflow-x: clip;
}

.archive-edition__loading {
    display: flex;
    justify-content: center;
    padding: 60px 0;
}

.archive-edition__empty {
    text-align: center;
    color: $gala-muted;
    font-style: italic;
    padding: 40px 16px;
}

// ---------------------------------------------------------------------------
// Barre de navigation sticky
// ---------------------------------------------------------------------------
.ae-nav {
    position: sticky;
    top: calc(var(--gala-appbar-h) + var(--gala-tabs-h));
    z-index: 5;
    background: rgba(38, 39, 43, .96);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);

    // Filet doré en bas
    &::after {
        content: '';
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 1px;
        background: $gala-gold-line;
    }
}

.ae-nav__inner {
    max-width: 1200px;
    margin: 0 auto;
    padding: 8px 32px;
    min-height: 64px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: 16px;
}

.ae-nav__side {
    display: flex;
    align-items: center;
    gap: 18px;
    min-width: 0;
}

.ae-nav__side--right {
    justify-content: flex-end;
}

.ae-nav__back {
    @include gala-pill(34px);
    padding: 0 14px;
    font-size: 15px;
    color: $gala-silver;
    text-decoration: none;
    transition: color .2s ease, box-shadow .2s ease;

    i {
        font-size: 11px;
        color: $gala-gold;
    }

    &:hover {
        color: $gala-gold-light;
        box-shadow: 0 0 8px rgba(226, 192, 107, .35);
    }
}

.ae-nav__step {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: $gala-silver;
    text-decoration: none;
    min-width: 0;

    &:hover {
        color: $gala-gold-light;

        .ae-nav__round {
            box-shadow: 0 0 10px rgba(226, 192, 107, .5);
        }
    }
}

.ae-nav__round {
    width: 30px;
    height: 30px;
    min-width: 30px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: $gala-gold-btn-gradient;
    color: $gala-btn-text;
    font-size: 11px;
    transition: box-shadow .2s ease;
}

.ae-nav__step-text {
    display: flex;
    flex-direction: column;
    line-height: 1.05;
}

.ae-nav__step--next .ae-nav__step-text {
    align-items: flex-end;
}

.ae-nav__step-label {
    @include gala-smallcaps(10.5px, .2em);
    color: $gala-muted;
}

.ae-nav__step-year {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 19px;
    font-variant-numeric: lining-nums;
}

.ae-nav__picker {
    @include gala-pill(46px);
    border-color: $gala-border;
    padding: 0 18px;
    gap: 10px;
    cursor: pointer;
    transition: box-shadow .2s ease;

    &:hover,
    &.is-open {
        box-shadow: 0 0 12px rgba(226, 192, 107, .45);
    }
}

.ae-nav__picker-kicker {
    @include gala-smallcaps(11px, .26em);
    color: $gala-gold;
}

.ae-nav__picker-year {
    @include gala-gold-text;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 30px;
    line-height: 1;
    font-variant-numeric: lining-nums;
}

.ae-nav__caret {
    color: $gala-gold;
    font-size: 13px;
    transition: transform .2s ease;

    .is-open & {
        transform: rotate(180deg);
    }
}

.ae-nav__mine {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}

.ae-nav__mine-label {
    @include gala-smallcaps(10.5px, .2em);
    color: $gala-muted;
    white-space: nowrap;
}

.ae-nav__download {
    @include gala-icon-btn(34px);
    font-size: 13px;

    &:disabled {
        cursor: progress;
    }
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------
.ae-heading {
    @include gala-smallcaps(15px, .3em);
    display: flex;
    align-items: center;
    gap: 18px;
    max-width: 1136px;
    margin: 28px auto 22px;
    color: $gala-gold;
    font-weight: 500;

    &::before,
    &::after {
        content: '';
        flex: 1 1 auto;
        height: 1px;
        background: $gala-gold-line;
    }
}

.ae-stats {
    max-width: 1136px;
    margin: 22px auto 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
}

.ae-stats__tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 14px 10px 12px;
    border: 1px solid $gala-border-soft;
    border-radius: $gala-radius;
    background: rgba(0, 0, 0, .12);
    min-width: 0;
}

.ae-stats__value {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 38px;
    line-height: 1;
    color: $gala-gold;
    font-variant-numeric: lining-nums;
}

.ae-stats__label {
    @include gala-smallcaps(12px, .2em);
    color: $gala-silver-2;
    margin-top: 6px;
}

.ae-winners {
    max-width: 1136px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 34px 22px;
    // Place pour les coupes qui débordent du haut des cartes
    padding-top: 14px;
}

.ae-links {
    max-width: 1136px;
    margin: 40px auto 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
}

// ---------------------------------------------------------------------------
// Largeurs intermédiaires
// ---------------------------------------------------------------------------
@media (max-width: 1199.98px) {
    .ae-heading,
    .ae-stats,
    .ae-winners,
    .ae-links {
        margin-left: 32px;
        margin-right: 32px;
    }

    .ae-nav__mine-label {
        display: none;
    }
}

// Tablette : « Mon palmarès » et libellés « Précédente/Suivante » se resserrent
@include gala-mobile {
    .ae-nav__inner {
        padding: 8px 16px;
    }

    .ae-nav__mine {
        display: none;
    }

    .ae-heading {
        margin: 22px 16px 16px;
        font-size: 12px;
        gap: 12px;
    }

    .ae-stats,
    .ae-winners,
    .ae-links {
        margin-left: 16px;
        margin-right: 16px;
    }

    .ae-winners {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 26px 12px;
    }
}

// ---------------------------------------------------------------------------
// Téléphone : la barre devient une pilule ‹ · 2025 ▾ · ›
// ---------------------------------------------------------------------------
@include gala-phone {
    .ae-nav {
        background: transparent;
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
        padding: 6px 12px;

        &::after {
            display: none;
        }
    }

    .ae-nav__inner {
        min-height: 48px;
        padding: 4px 6px;
        gap: 6px;
        border: 1px solid $gala-border;
        border-radius: 999px;
        background: rgba(38, 39, 43, .96);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 6px 16px rgba(0, 0, 0, .35), 0 0 10px rgba(226, 192, 107, .25);
    }

    .ae-nav__side {
        gap: 6px;
    }

    .ae-nav__back {
        width: 34px;
        padding: 0;
        justify-content: center;
    }

    .ae-nav__back-label,
    .ae-nav__step-text,
    .ae-nav__download {
        display: none;
    }

    .ae-nav__picker {
        height: 38px;
        padding: 0 14px;
        border: none;
        background: transparent;
    }

    .ae-nav__picker-kicker {
        display: none;
    }

    .ae-nav__picker-year {
        font-size: 26px;
    }

    .ae-stats {
        margin: 18px 12px 0;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
    }

    .ae-stats__value {
        font-size: 32px;
    }

    .ae-stats__label {
        font-size: 10.5px;
        letter-spacing: .16em;
    }

    .ae-winners,
    .ae-links {
        margin-left: 12px;
        margin-right: 12px;
    }

    .ae-links {
        grid-template-columns: 1fr;
        gap: 12px;
        margin-top: 28px;
    }
}
</style>

<style lang="scss">
// Popover « Aller à l'édition » (téléporté hors du composant par v-menu : styles non scopés)
@use '@/themes/gala' as *;

.ae-picker-overlay--phone {
    // Sur téléphone, le popover prend toute la largeur de la barre
    width: calc(100vw - 24px) !important;
    max-width: calc(100vw - 24px) !important;
    left: 12px !important;
}

.ae-picker {
    @include gala-dialog;
    padding: 14px 16px 12px;
    min-width: 300px;
}

.ae-picker-overlay--phone .ae-picker {
    min-width: 0;
}

.ae-picker__title {
    position: relative;
    z-index: 1;
    @include gala-smallcaps(12px, .24em);
    color: $gala-gold;
    text-align: center;
    margin-bottom: 8px;
}

.ae-picker__group {
    position: relative;
    z-index: 1;
    & + & {
        margin-top: 10px;
    }
}

.ae-picker__decade {
    @include gala-smallcaps(11px, .2em);
    color: $gala-muted;
    margin-bottom: 4px;
}

.ae-picker__years {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 6px;
}

.ae-picker__year {
    position: relative;
    height: 34px;
    border-radius: 6px;
    border: 1px solid $gala-border-soft;
    background: rgba(0, 0, 0, .18);
    color: $gala-ivory;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 17px;
    font-variant-numeric: lining-nums;
    cursor: pointer;
    transition: box-shadow .2s ease, color .2s ease;

    &:hover {
        color: $gala-gold-light;
        box-shadow: 0 0 8px rgba(226, 192, 107, .4);
    }

    &:focus-visible {
        outline: 1px solid $gala-gold;
        outline-offset: 1px;
    }

    &.is-current {
        background: $gala-gold-btn-gradient;
        border-color: $gala-gold-light;
        color: $gala-btn-text;
        box-shadow: 0 0 10px rgba(226, 192, 107, .45);
    }

    // Point doré : l'utilisateur a été primé cette année-là
    &.is-awarded::after {
        content: '';
        position: absolute;
        top: 3px;
        right: 3px;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: $gala-gold;
        box-shadow: 0 0 4px rgba(226, 192, 107, .8);
    }

    &.is-current.is-awarded::after {
        background: $gala-btn-text;
        box-shadow: none;
    }
}

.ae-picker__legend {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 10px;
    font-size: 12px;
    font-style: italic;
    color: $gala-muted;
}

.ae-picker__dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: $gala-gold;
}
</style>
