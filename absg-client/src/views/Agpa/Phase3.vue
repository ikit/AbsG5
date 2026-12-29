<template>
  <section class="phase3">
    <PhaseHeader
      :phase="3"
      with-help
      @help="help.displayed = true; help.page = 2"
    />
    <CategoryBar
      :items="catItems"
      :model-value="category ? category.categoryId : null"
      :subtitle="catSubtitle"
      :disabled="isLoading"
      :loading="isLoading || waitingScreen"
      @prev="gotoNextCat(-1)"
      @next="gotoNextCat(1)"
      @select="gotoCat"
    >
      <template
        v-if="category && category.categoryId > 0"
        #extra
      >
        <span
          class="p3-counter"
          :class="totalVotes >= category.maxVotes / 2.0 && totalVotes <= category.maxVotes ? 'is-valid' : 'is-invalid'"
          title="Vos étoiles dans cette catégorie"
        >
          <v-icon size="13">fas fa-star</v-icon>
          {{ totalVotes }} / {{ category.maxVotes }}
        </span>
        <span
          class="p3-counter"
          :class="totalTitleVotes >= 5 && totalTitleVotes <= 10 ? 'is-valid' : 'is-invalid'"
          title="Vos plumes pour le meilleur titre"
        >
          <v-icon size="13">fas fa-feather-alt</v-icon>
          {{ totalTitleVotes }} / 10
        </span>
      </template>
    </CategoryBar>

    <div class="p3">
      <!-- Résumé de mes votes -->
      <div
        v-if="category && category.categoryId === 0"
        class="p3-resume"
      >
        <h2 class="p3__section">
          Résumé de vos votes par catégorie
        </h2>
        <div class="p3-resume__table gala-card">
          <table>
            <thead>
              <tr>
                <th>Catégorie</th>
                <th>Étoiles</th>
                <th>Titre</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in resume"
                :key="item.categoryId"
                :class="{ 'is-total': item.categoryId === 0, 'is-link': item.categoryId > 0 }"
                @click="item.categoryId > 0 && gotoCat(item.categoryId)"
              >
                <td
                  class="p3-resume__cat"
                  :class="item.categoryId > 0 ? `gala-cat-${item.categoryId}` : ''"
                >
                  {{ item.title }}
                </td>
                <td>
                  <span
                    v-if="item.categoryId > 0"
                    :class="item.votes >= item.maxVotes / 2.0 && item.votes <= item.maxVotes ? 'is-valid' : 'is-invalid'"
                  >
                    {{ item.votes }} / {{ item.maxVotes }}
                  </span>
                  <b v-else>{{ item.votes }} / {{ item.maxVotes }}</b>
                </td>
                <td>
                  <span v-if="item.categoryId > 0">{{ item.tvotes }}</span>
                  <b
                    v-else
                    :class="item.tvotes >= 5 && item.tvotes <= 10 ? 'is-valid' : 'is-invalid'"
                  >{{ item.tvotes }} / 10</b>
                </td>
                <td class="p3-resume__status">
                  {{ item.status }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <h2 class="p3__section">
          Les photos que vous avez sélectionnées pour le meilleur titre
        </h2>
      </div>

      <div class="p3__grid">
        <article
          v-for="(photo, index) in photosGalery"
          :key="photo.id"
          class="p3-photo"
          :class="{
            'is-voted': photo.userVote > 0 || photo.titleVote > 0,
            'is-own': isOwnPhoto(photo)
          }"
        >
          <div class="p3-photo__frame">
            <img
              class="p3-photo__img"
              :src="photo.thumb"
              :alt="photo.title"
              @click="photosGalleryDisplay(index)"
            >
            <span
              v-if="isOwnPhoto(photo)"
              class="p3-photo__own"
            >Votre photo</span>
          </div>
          <div class="p3-photo__title">
            {{ photo.title }}
          </div>
          <div
            v-if="photo.enableVotes"
            class="p3-photo__votes"
          >
            <button
              type="button"
              class="p3-vote"
              :class="{ 'is-on': photo.userVote > 0 }"
              :disabled="isLoading"
              :title="photo.userVote != 1 ? 'Mettre 1 étoile sur cette photo' : 'Annuler le vote 1 étoile pour cette photo'"
              @click="vote(photo, 1)"
            >
              <v-icon size="15">
                fas fa-star
              </v-icon>
            </button>
            <button
              type="button"
              class="p3-vote"
              :class="{ 'is-on': photo.userVote > 1 }"
              :disabled="isLoading"
              :title="photo.userVote != 2 ? 'Mettre 2 étoiles sur cette photo' : 'Annuler le vote 2 étoiles pour cette photo'"
              @click="vote(photo, 2)"
            >
              <v-icon size="15">
                fas fa-star
              </v-icon>
            </button>
            <span class="p3-photo__spacer" />
            <button
              type="button"
              class="p3-vote"
              :class="{ 'is-on': photo.titleVote > 0 }"
              :disabled="isLoading"
              :title="photo.titleVote == 0 ? 'Sélectionner la photo pour le meilleur titre' : 'Retirer la photo de votre sélection pour le meilleur titre'"
              @click="vote(photo, -3)"
            >
              <v-icon size="15">
                fas fa-feather-alt
              </v-icon>
            </button>
          </div>
        </article>
      </div>
    </div>

    <!-- Aide -->
    <v-dialog
      v-model="help.displayed"
      width="800px"
      class="gala-dialog-blur"
    >
      <v-card>
        <v-card-title class="p3-dialog__title">
          Aide sur le déroulement du concours
        </v-card-title>
        <Help :selected-tab="help.page" />
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            color="primary"
            @click="help.displayed = false"
          >
            Fermer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>


<script>
import axios from 'axios';
import { mapState } from '../../stores/helpers';
import { parseAxiosResponse } from '../../middleware/CommonHelper';
import { format } from 'date-fns';
import { fr } from "date-fns/locale";
import store from '../../stores/helpers';
import Help from './components/Help.vue';

import PhaseHeader from './components/PhaseHeader.vue';
import CategoryBar from './components/CategoryBar.vue';
export default {
    components: {
        PhaseHeader,
        CategoryBar,
        Help
    },
    store,
    data: () => ({
        isLoading: true,
        waitingScreen: false,
        isAdmin: false,
        year: 0,
        totalVotes: 0,
        totalTitleVotes: 0,
        userVotesOk: true,
        resume: [],
        categories: [], // la liste des données pour chaques catégories
        category: null, // les données de la catégorie affichée
        votes: null, // les votes de l'utilisateur (sur l'ensemble de l'édition)
        photosGalery: [],
        start: format(new Date(2020, 11, 20), "dd MMM 'à' HH'h'mm", {locale: fr}),
        end: format(new Date(2020, 11, 23), "dd MMM 'à' HH'h'mm", {locale: fr}),
        help: {
            displayed: false,
            page: 0
        }
    }),
    computed: {
        ...mapState([
            'agpaMeta',
            'user'
        ]),
        catItems() {
            return this.categories.map(c => ({
                id: c.categoryId,
                title: c.categoryId === 0 ? "Résumé de mes votes" : c.title
            }));
        },
        catSubtitle() {
            if (!this.category) {
                return "";
            }
            if (this.category.categoryId === 0) {
                return "Toutes les catégories";
            }
            const real = this.categories.filter(c => c.categoryId > 0);
            const n = real.findIndex(c => c.categoryId === this.category.categoryId) + 1;
            return `Catégorie ${n} / ${real.length} · ${this.photosGalery.length} photos`;
        }
    },
    watch: {
        $route() {
            this.refreshCategory();
            this.refreshVotes();
        },
        'agpaMeta': function () {
            this.initView();
        }
    },
    mounted () {
        this.isAdmin = this.user.roles.find(e => e === "admin") !== null;
        if (this.agpaMeta) {
            this.initView();
        } else {
            store.dispatch('initAGPA');
        }
    },
    methods: {
        // Le serveur indique si la photo appartient à l'utilisateur
        isOwnPhoto(photo) {
            if (typeof photo.isOwn === 'boolean') {
                return photo.isOwn;
            }
            return !photo.enableVotes && !photo.error;
        },
        initView() {
            this.isLoading = true;

            // Fin de la phase 3
            this.end = format(new Date(this.agpaMeta.boudaries[2].endDate), "dd MMM 'à' HH'h'mm", {locale: fr});

            axios.get(`/api/agpa/p3`).then(response => {
                const data = parseAxiosResponse(response);
                this.categories = [
                    { categoryId: 0, title: "Résumé", order: 0 },
                    // Le tableau des catégories est indexé par id : on ignore les cases vides
                    ...data.categories.filter(e => e).map(e => ({
                        ...e,
                        title: this.agpaMeta.categories[e.categoryId].title,
                        order: this.agpaMeta.categoriesOrders.findIndex( catId => e.categoryId == catId)
                    }))
                ].sort((a, b) => a.order - b.order);
                this.votes = data.votes;
                this.refreshCategory();
                this.refreshVotes();
                this.isLoading = false;
            }).catch( err => {
                store.commit("onError", err);
            });
        },

        refreshCategory() {
            // Reset photos list
            this.photosGalery = [];
            this.photosGalleryIndex = 0;
            // Get category to display
            this.catId = Number.parseInt(this.$route.query.catId);
            if (!this.catId) {
                this.catId = this.categories[0].categoryId;
            }
            // Affichage de la catégorie demandée
            this.category = this.categories.find(c => c.categoryId === this.catId);
            if (this.catId > 0) {
                // pour les catégories "normales", on affiche les photos
                for (let photo of this.category.photos) {
                    this.photosGalery.push(photo);
                }
            } else {
                // pour le résumé, on affiche les photos sélectionné pour le meilleur titre
                for (const v of this.votes.votes) {
                    // On cherche la catégorie/photos impacté par le vote
                    if (v.categoryId === -3) {
                        for (const cat of this.categories) {
                            if (cat.categoryId === 0) continue;
                            const photo = cat.photos.find(p => p.id === v.photoId);
                            if (photo) {
                                this.photosGalery.push(photo);
                            }
                        }
                    }
                }
            }
            store.commit('photosGalleryReset', this.photosGalery);
        },
        refreshVotes(votes = null) {
            if (votes) {
                this.votes = votes;
            }

            this.totalVotes = 0;
            this.totalTitleVotes = this.votes.totalTitleVotes;

            // Maj votes des photos de la galerie
            for (let idx = 0; idx < this.photosGalery.length; idx++) {
                const p = this.photosGalery[idx];
                let uv = 0;
                let tv = 0;

                const t = this.votes.votes.filter(e => p.id === e.photoId);
                for (const v of t) {
                    if (v.categoryId === -3) {
                        tv = 1;
                    } else {
                        uv = v.score;
                    }
                }

                p.titleVote = tv;
                p.userVote = uv;
                this.totalVotes += uv;
            }

            // On reset les stats
            for (const c of this.categories) {
                if (c.categoryId === 0) continue;
                c.votes = 0;
                c.tvotes = 0;
            }

            // On calcules les stats des votes pour chaques catégories
            for (const v of this.votes.votes) {
                // On cherche la catégorie/photos impacté par le vote
                if (v.categoryId === -3) {
                    const idx = this.categories.findIndex(c => c.categoryId > 0 && c.photos.find(p => p.id === v.photoId))
                    this.categories[idx].tvotes += 1;
                } else {
                    const idx = this.categories.findIndex(c => c.categoryId === v.categoryId);
                    this.categories[idx].votes += v.score;
                }
            }

            // On calcul le résumé
            this.resume = [
                ... this.categories.filter(e => e.categoryId > 0).map(e => ({
                    categoryId: e.categoryId,
                    title: e.title,
                    votes: e.votes,
                    maxVotes: e.maxVotes,
                    tvotes: e.tvotes,
                    maxTitle: "-",
                    status: this.getStatus(e.votes, e.maxVotes)
                }))
            ]

            this.resume.push({
                categoryId: 0,
                title: "Total",
                votes: this.resume.reduce((sum, c) => sum + c.votes, 0),
                maxVotes: this.resume.reduce((sum, c) => sum + c.maxVotes, 0),
                tvotes: this.resume.reduce((sum, c) => sum + c.tvotes, 0),
                maxTitle: 10,
                status: ""
            });


            this.waitingScreen = false;
        },

        photosGalleryDisplay(index) {
            store.commit('photosGallerySetIndex', index);
            store.commit('photosGalleryDisplay');
        },
        photosGalleryHide() {
            store.commit('photosGalleryHide');
        },
        gotoNextCat(step) {
            let catIdx = this.categories.findIndex( e => e.categoryId == this.category.categoryId);
            catIdx += step + this.categories.length;
            catIdx %= this.categories.length;
            this.gotoCat(this.categories[catIdx].categoryId);
        },
        gotoCat(catId) {
            this.$router.replace({ path: '/agpa/edition', query: { catId } });
        },
        vote(photo, vote) {
            if (!this.waitingScreen) {
                this.waitingScreen = true;
                axios.get(`/api/agpa/vote/${photo.id}/${vote}`).then(response => {
                    this.refreshVotes(parseAxiosResponse(response));
                    this.refreshCategory();
                }).catch( err => {
                    // On débloque la page, pour pouvoir voter à nouveau sans la recharger
                    this.waitingScreen = false;
                    store.commit("onError", err);
                });
            }

        },
        getStatus(votes, maxVotes) {
            if (votes === 0) {
                return "";
            }
            if (votes < maxVotes / 2.0) {
                return "Pas assez d'étoiles attribuées";
            }
            if (votes > maxVotes) {
                return "Trop d'étoiles attribuées";
            }
            return "OK";
        },
        addCommentaryPhoto() {
            if (this.photoDiscussion.photo.error) {
                this.photoDiscussion.photo.error.messages.push({ id: this.user.id, msg: this.photoDiscussion.comment });
            } else {
                this.photoDiscussion.photo.error = {
                    status: "checking",
                    messages: [{ id: this.user.id, msg: this.photoDiscussion.comment }]
                }
            }
            this.savePhotoApiCall(this.photoDiscussion.photo.id, this.photoDiscussion.photo.error);
        },
        updatePhotoStatus(status) {
            if (this.photoDiscussion.photo.error) {
                this.photoDiscussion.photo.error.status = status;
            } else {
                this.photoDiscussion.photo.error = {
                    status: status,
                    messages: []
                }
            }
            this.savePhotoApiCall(this.photoDiscussion.photo.id, this.photoDiscussion.photo.error);
        },
        savePhotoApiCall() {
            // const formData = new FormData();
            // formData.append("error", JSON.stringify(error));
            // formData.append("id", photoId);

            // // On envoie tout au serveur pour qu'il enregistre la nouvelle image du moment
            // axios.post(`/api/agpa/photo`, formData, {
            //     headers: { "Content-Type" : "multipart/form-data" }
            // })
            // .then(response => {
            //     const updatedPhoto = parseAxiosResponse(response);
            //     const idx = this.photosGalery.findIndex(p => p.id === updatedPhoto.id);
            //     if (idx) {
            //         this.photosGalery[idx].error = updatedPhoto.error;
            //     }
            //     this.photoDiscussion.displayed = false;
            // })
            // .catch(err => {
            //     store.commit("onError", err);
            // });
        },

    }
};
</script>



<style lang="scss" scoped>
@use '@/themes/gala' as *;

.p3 {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 32px 48px;
}

.p3__section {
    @include gala-smallcaps(15px, .24em);
    color: $gala-gold;
    text-align: center;
    margin: 8px 0 16px;
    font-weight: 500;
}

// --- Compteurs de la barre ---------------------------------------------------
.p3-counter {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 36px;
    padding: 0 14px;
    border-radius: 999px;
    border: 1px solid;
    background: rgba(0, 0, 0, .2);
    font-family: $gala-font-sans;
    font-size: 14px;
    font-weight: 500;
    font-variant-numeric: lining-nums;
    white-space: nowrap;

    .v-icon {
        color: $gala-gold;
    }

    &.is-valid {
        border-color: $gala-ok;
        color: $gala-ok;
        box-shadow: 0 0 8px rgba(127, 201, 122, .3);
    }

    &.is-invalid {
        border-color: $gala-ko;
        color: $gala-ko;
        box-shadow: 0 0 8px rgba(255, 138, 141, .25);
    }
}

// --- Résumé ------------------------------------------------------------------
.p3-resume__table {
    padding: 6px 4px;
    margin-bottom: 28px;
    overflow-x: auto;

    &:hover {
        box-shadow: $gala-card-shadow;
    }

    table {
        width: 100%;
        border-collapse: collapse;
        font-variant-numeric: lining-nums;
    }

    th {
        @include gala-smallcaps(12px, .2em);
        color: $gala-muted;
        text-align: left;
        padding: 10px 16px;
        border-bottom: 1px solid rgba(226, 192, 107, .25);
    }

    td {
        padding: 10px 16px;
        border-bottom: 1px solid rgba(255, 255, 255, .05);
        color: $gala-silver;
    }

    tr.is-link {
        cursor: pointer;

        &:hover td {
            background: rgba(226, 192, 107, .06);
        }
    }

    tr.is-total td {
        border-bottom: none;
        border-top: 1px solid rgba(226, 192, 107, .25);
        color: $gala-ivory;
    }

    .is-valid { color: $gala-ok; }
    .is-invalid { color: $gala-ko; }
}

.p3-resume__cat {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 26px;
    line-height: 1;
}

.p3-resume__status {
    font-size: 13px;
}

// --- Grille ------------------------------------------------------------------
.p3__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 20px;
}

.p3-photo {
    @include gala-card;
    padding: 8px;
    display: flex;
    flex-direction: column;
    min-width: 0;

    // Photo votée : halo doré plus marqué
    &.is-voted {
        border-color: rgba(246, 220, 142, .8);
        box-shadow: $gala-card-shadow, 0 0 16px 2px rgba(226, 192, 107, .55);
    }

    // Sa propre photo : atténuée
    &.is-own {
        opacity: .55;
    }
}

.p3-photo__frame {
    position: relative;
    aspect-ratio: 1 / 1;
    border-radius: 3px;
    overflow: hidden;
    background: $gala-photo-bg;
}

.p3-photo__img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    cursor: zoom-in;
}

.p3-photo__own {
    position: absolute;
    left: 50%;
    bottom: 10px;
    transform: translateX(-50%);
    padding: 3px 12px;
    border-radius: 999px;
    background: rgba(10, 10, 11, .75);
    border: 1px solid $gala-border;
    @include gala-smallcaps(11px, .16em);
    color: $gala-gold;
    white-space: nowrap;
}

.p3-photo__title {
    padding: 10px 4px 0;
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 500;
    font-size: 18px;
    line-height: 1.2;
    color: $gala-ivory;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.p3-photo__votes {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 4px 2px;
}

.p3-photo__spacer {
    flex: 1 1 auto;
}

// Bouton de vote : fond toujours sombre, seule l'icône s'allume
.p3-vote {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 1px solid rgba(226, 192, 107, .35);
    background: rgba(0, 0, 0, .3);
    color: #5d6066;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: color .2s ease, border-color .2s ease;

    &:hover:not(:disabled) {
        color: $gala-silver;
        border-color: $gala-border;
    }

    &.is-on {
        color: $gala-gold-light;
        border-color: $gala-border;

        .v-icon {
            text-shadow: 0 0 8px rgba(246, 220, 142, .9), 0 0 16px rgba(226, 192, 107, .6);
        }
    }

    &:disabled {
        cursor: default;
    }
}

.p3-dialog__title {
    @include gala-smallcaps(14px, .22em);
    color: $gala-gold;
    border-bottom: 1px solid rgba(226, 192, 107, .25);
}

// ---------------------------------------------------------------------------
// Téléphone : 2 colonnes
// ---------------------------------------------------------------------------
@include gala-mobile {
    .p3 {
        padding: 0 10px 32px;
    }

    .p3__grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
    }

    .p3-photo {
        padding: 5px;
    }

    .p3-photo__title {
        font-size: 15px;
    }

    .p3-photo__votes {
        gap: 5px;
        padding: 8px 0 0;
    }

    .p3-vote {
        width: 34px;
        height: 34px;
    }

    .p3-counter {
        height: 32px;
        padding: 0 12px;
        font-size: 13px;
    }

    .p3-resume__table {
        th, td {
            padding: 8px 8px;
        }
    }

    .p3-resume__cat {
        font-size: 22px;
    }
}
</style>
