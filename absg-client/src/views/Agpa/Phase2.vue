<template>
  <section class="phase2">
    <PhaseHeader
      :phase="2"
      with-help
      @help="help.displayed = true; help.page = 3"
    />
    <CategoryBar
      :items="catItems"
      :model-value="category ? category.categoryId : null"
      :subtitle="catSubtitle"
      :disabled="isLoading"
      :loading="isLoading"
      @prev="gotoNextCat(-1)"
      @next="gotoNextCat(1)"
      @select="gotoCat"
    />

    <div class="p2">
      <!-- Légende et résumé chiffré -->
      <div class="p2__legend">
        <span class="p2__legend-item p2__legend-item--ok">
          <span class="p2__dot" />Conforme <b>{{ statusCounts.ok }}</b>
        </span>
        <span class="p2__legend-item p2__legend-item--warn">
          <span class="p2__dot" />En discussion <b>{{ statusCounts.warn }}</b>
        </span>
        <span class="p2__legend-item p2__legend-item--ko">
          <span class="p2__dot" />Refusée <b>{{ statusCounts.ko }}</b>
        </span>
      </div>

      <div class="p2__grid">
        <article
          v-for="(photo, index) in photosGalery"
          :key="photo.id"
          class="p2-photo"
          :class="`p2-photo--${photoStatus(photo)}`"
        >
          <div class="p2-photo__frame">
            <img
              class="p2-photo__img"
              :src="photo.thumb"
              :alt="photo.title"
              @click="photosGalleryDisplay(index)"
            >
            <span
              v-if="photoStatus(photo) !== 'ok'"
              class="p2-photo__badge"
            >
              <v-icon size="11">{{ photoStatus(photo) === 'ko' ? 'fas fa-ban' : 'fas fa-comment-dots' }}</v-icon>
              {{ photoStatus(photo) === 'ko' ? 'Refusée' : 'En discussion' }}
            </span>
          </div>
          <div class="p2-photo__footer">
            <div class="p2-photo__title">
              {{ photo.title }}
            </div>
            <button
              type="button"
              class="gala-icon-btn p2-photo__talk"
              :disabled="isLoading"
              title="Discussion sur la photo"
              aria-label="Discussion sur la photo"
              @click="displayPhotoDiscussion(photo)"
            >
              <v-icon size="14">
                far fa-comments
              </v-icon>
              <span
                v-if="messageCount(photo) > 0"
                class="p2-photo__count"
              >{{ messageCount(photo) }}</span>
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
        <v-card-title class="p2-dialog__title">
          <v-icon start>
            far fa-question-circle
          </v-icon>
          Aide sur le déroulement du concours
        </v-card-title>
        <Help selected-tab="2" />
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

    <!-- Photo discussion -->
    <v-dialog
      v-model="photoDiscussion.displayed"
      width="800px"
      class="gala-dialog-blur"
    >
      <v-card v-if="photoDiscussion.photo">
        <v-card-title class="p2-dialog__title">
          Commentaires sur la photo
          <v-spacer />
          <template v-if="!isAdmin">
            <span
              v-if="photoDiscussion.status === 'accepted'"
              class="text-success phase2-dialog__status-label"
            >Statut : Acceptée</span>
            <span
              v-if="photoDiscussion.status === 'checking'"
              class="text-warning phase2-dialog__status-label"
            >Statut : En cours de vérification</span>
            <span
              v-if="photoDiscussion.status === 'refused'"
              class="text-error phase2-dialog__status-label"
            >Statut : Refusée</span>
          </template>
          <template v-else>
            <span
              class="phase2-dialog__status-label"
              :class="{
                'text-success': photoDiscussion.status === 'accepted',
                'text-warning': photoDiscussion.status === 'checking',
                'text-error': photoDiscussion.status === 'refused'
              }"
            >Statut :</span>
            <v-select
              :items="status"
              :model-value="photoDiscussion.status"
              item-title="text"
              item-value="value"
              variant="solo"
              density="compact"
              hide-details
              class="phase2-dialog__status-select"
              @update:model-value="updatePhotoStatus"
            />
          </template>
        </v-card-title>
        <p class="phase2-dialog__hint">
          Utilisez ce formulaire pour signaler un photo ne respectant pas le réglement de sa catégorie, ou bien pour
          poser des questions à l'organisation si vous avez des doutes.
        </p>
        <div class="phase2-dialog__layout">
          <div class="phase2-dialog__photo-side">
            <div class="phase2-dialog__photo-center">
              <img
                :src="photoDiscussion.photo.thumb"
                class="thumb phase2-dialog__thumb"
              >
              <p class="phase2-dialog__photo-title">
                {{ photoDiscussion.photo.title }}
              </p>
            </div>
          </div>

          <div class="phase2-dialog__discussion-side">
            <p>Discussion:</p>
            <p
              v-if="photoDiscussion.discussion"
              v-html="photoDiscussion.discussion"
            />
            <v-text-field
              v-model="photoDiscussion.comment"
              label="Votre commentaire"
              @keydown.enter="addCommentaryPhoto()"
            />
          </div>
        </div>
        <v-card-actions>
          <v-btn
            v-if="isAdmin"
            variant="text"
            color="error"
            @click="askDeletePhoto()"
          >
            Supprimer
          </v-btn>
          <v-spacer />
          <v-btn
            variant="text"
            color="primary"
            @click="photoDiscussion.displayed = false"
          >
            Fermer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Photo suppression -->
    <v-dialog
      v-model="photoDiscussion.deleteConfirmation"
      width="500px"
      class="gala-dialog-blur"
    >
      <v-card v-if="photoDiscussion.photo">
        <v-card-title class="p2-dialog__title">
          Supprimer la photo ?
        </v-card-title>
        <div class="phase2-dialog__confirm-text">
          <p>Êtes-vous sûr de vouloir supprimer définitivement cette photo ?</p>
          <img
            :src="photoDiscussion.photo.thumb"
            alt=""
            class="phase2-dialog__thumb phase2-dialog__confirm-thumb"
          >
          <p class="phase2-dialog__photo-title">
            {{ photoDiscussion.photo.title }}
          </p>
        </div>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            @click="photoDiscussion.deleteConfirmation = false"
          >
            Annuler
          </v-btn>
          <v-btn
            variant="text"
            color="error"
            @click="deletePhoto()"
          >
            Supprimer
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
        status: [
            { value: 'accepted', text: 'Acceptée' },
            { value: 'checking', text: 'En cours de vérification' },
            { value: 'refused', text: 'Refusée' }],
        current: null,
        year: 0,
        categories: [],
        category: null,
        photosGalery: [],
        end: null,
        help: {
            displayed: false,
            page: 0
        },
        photoDiscussion: {
            displayed: false,
            photo: null,
            status: "accepted",
            discussion: "",
            comment: "",
            deleteConfirmation: false
        }
    }),
    computed: {
        ...mapState([
            'agpaMeta',
            'user'
        ]),
        isAdmin() {
            return !!(this.user && Array.isArray(this.user.roles) && this.user.roles.includes('admin'));
        },
        catItems() {
            if (!this.agpaMeta) {
                return [];
            }
            return this.agpaMeta.categoriesOrders.map(id => ({ id, title: this.agpaMeta.categories[id].title }));
        },
        catSubtitle() {
            if (!this.agpaMeta || !this.category) {
                return "";
            }
            const n = this.agpaMeta.categoriesOrders.indexOf(this.category.categoryId) + 1;
            return `Catégorie ${n} / ${this.agpaMeta.categoriesOrders.length} · ${this.photosGalery.length} photos`;
        },
        statusCounts() {
            const counts = { ok: 0, warn: 0, ko: 0 };
            for (const photo of this.photosGalery) {
                counts[this.photoStatus(photo)] += 1;
            }
            return counts;
        }
    },
    watch: {
        $route() {
            this.initView();
        },
        'agpaMeta': function () {
            this.initView();
        }
    },
    mounted () {
        if (this.agpaMeta) {
            this.initView();
        } else {
            store.dispatch('initAGPA');
        }
    },
    methods: {
        // Statut d'affichage : conforme (ok), en discussion (warn), refusée (ko)
        photoStatus(photo) {
            if (!photo.error || photo.error.status === 'accepted') {
                return 'ok';
            }
            return photo.error.status === 'refused' ? 'ko' : 'warn';
        },
        messageCount(photo) {
            return photo.error && Array.isArray(photo.error.messages) ? photo.error.messages.length : 0;
        },
        initView() {
            // Fin de la phase 2
            this.end = format(new Date(this.agpaMeta.boudaries[1].endDate), "dd MMM 'à' HH'h'mm", {locale: fr})

            // Reset photos list
            this.isLoading = true;
            this.photosGalery = [];
            this.photosGalleryIndex = 0;
            this.catId = Number.parseInt(this.$route.query.catId);
            if (!this.catId) {
                this.catId = this.agpaMeta.categoriesOrders[0];
            }
            if (this.categories.length === 0) {
                this.categories = [-1, ...this.agpaMeta.categoriesOrders];
            }

            axios.get(`/api/agpa/p2`).then(response => {
                this.current = parseAxiosResponse(response);
                if (this.current) {
                    this.category = this.current.categories.find(c => c && c.categoryId === this.catId)
                        || { categoryId: this.catId, photos: [] };
                    for (let photo of this.category.photos) {
                        this.photosGalery.push(photo);
                    }
                    store.commit('photosGalleryReset', this.photosGalery);
                }
                this.isLoading = false;
            }).catch( err => {
                store.commit("onError", err);
                this.isLoading = false;
            });
        },
        photosGalleryDisplay(index) {
            store.commit('photosGallerySetIndex', index);
            store.commit('photosGalleryDisplay');
        },
        photosGalleryHide() {
            store.commit('photosGalleryHide');
        },
        gotoNextCat(step) {
            const orders = this.agpaMeta.categoriesOrders;
            let catIdx = orders.indexOf(this.catId);
            catIdx += step + orders.length;
            catIdx %= orders.length;
            this.gotoCat(orders[catIdx]);
        },
        gotoCat(catId) {
            this.$router.replace({ path: '/agpa/edition', query: { catId } });
        },

        // Permet au admin de supprimer une photo (après confirmation)
        askDeletePhoto() {
            this.photoDiscussion.displayed = false;
            this.photoDiscussion.deleteConfirmation = true;
        },
        deletePhoto() {
            const photoId = this.photoDiscussion.photo.id;
            axios.delete(`/api/agpa/photo/${photoId}`)
            .then(() => {
                const idx = this.photosGalery.findIndex(p => p.id === photoId);
                if (idx > -1) {
                    this.photosGalery.splice(idx, 1);
                    store.commit('photosGalleryReset', this.photosGalery);
                }
                if (this.category && Array.isArray(this.category.photos)) {
                    const catIdx = this.category.photos.findIndex(p => p.id === photoId);
                    if (catIdx > -1) {
                        this.category.photos.splice(catIdx, 1);
                    }
                }
                this.photoDiscussion.displayed = false;
                this.photoDiscussion.deleteConfirmation = false;
                this.photoDiscussion.photo = null;
            })
            .catch(err => {
                store.commit("onError", err);
            });
        },
        displayPhotoDiscussion(photo) {
            this.photoDiscussion.displayed = true;
            this.photoDiscussion.comment = "";
            if (!photo.error) {
                this.photoDiscussion.status = "accepted";
                this.photoDiscussion.discussion = "";
            } else {
                this.photoDiscussion.status = photo.error.status;
                this.photoDiscussion.discussion = photo.error.messages.map(e => e.msg).join("<br/>");
            }
            this.photoDiscussion.photo = photo;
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
            this.photoDiscussion.status = status;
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
        savePhotoApiCall(photoId, error) {
            const formData = new FormData();
            formData.append("error", JSON.stringify(error));
            formData.append("id", photoId);

            // On envoie tout au serveur pour qu'il enregistre la nouvelle image du moment
            axios.post(`/api/agpa/photo`, formData, {
                headers: { "Content-Type" : "multipart/form-data" }
            })
            .then(response => {
                const updatedPhoto = parseAxiosResponse(response);
                const idx = this.photosGalery.findIndex(p => p.id === updatedPhoto.id);
                if (idx > -1) {
                    this.photosGalery[idx].error = updatedPhoto.error;
                }
                this.photoDiscussion.displayed = false;
            })
            .catch(err => {
                store.commit("onError", err);
            });
        },

    }
};
</script>



<style lang="scss" scoped>
@use '@/themes/gala' as *;

.p2 {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 32px 48px;
}

// --- Légende -----------------------------------------------------------------
.p2__legend {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px 26px;
    margin-bottom: 20px;
    font-size: 14px;
    color: $gala-silver;
    font-variant-numeric: lining-nums;

    b {
        margin-left: 4px;
        color: $gala-ivory;
    }
}

.p2__legend-item {
    display: inline-flex;
    align-items: center;
    gap: 8px;
}

.p2__dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;

    .p2__legend-item--ok & { background: $gala-ok; }
    .p2__legend-item--warn & { background: $gala-warn; }
    .p2__legend-item--ko & { background: $gala-ko; }
}

// --- Grille ------------------------------------------------------------------
.p2__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 20px;
}

.p2-photo {
    @include gala-card;
    padding: 8px;
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.p2-photo__frame {
    position: relative;
    aspect-ratio: 1 / 1;
    border-radius: 3px;
    overflow: hidden;
    background: $gala-photo-bg;
}

.p2-photo__img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    cursor: zoom-in;
    transition: filter .2s ease;
}

.p2-photo__badge {
    position: absolute;
    top: 8px;
    left: 8px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 10px;
    border-radius: 999px;
    @include gala-smallcaps(11px, .14em);
    font-weight: 600;
    color: $gala-btn-text;
}

.p2-photo__footer {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 4px 2px;
}

.p2-photo__title {
    flex: 1 1 auto;
    min-width: 0;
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

.p2-photo__talk {
    position: relative;
    flex: 0 0 auto;
    width: 36px;
    height: 36px;
    min-width: 36px;
}

.p2-photo__count {
    position: absolute;
    top: -6px;
    right: -6px;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background: $gala-gold-btn-gradient;
    color: $gala-btn-text;
    font-family: $gala-font-sans;
    font-size: 11px;
    font-weight: 700;
    line-height: 18px;
    text-align: center;
}

// Photo en discussion
.p2-photo--warn {
    border-color: $gala-warn;
    box-shadow: $gala-card-shadow, 0 0 10px rgba(240, 166, 74, .45);

    .p2-photo__badge {
        background: $gala-warn;
    }
}

// Photo refusée
.p2-photo--ko {
    border-color: $gala-ko;
    box-shadow: $gala-card-shadow, 0 0 10px rgba(255, 138, 141, .4);

    .p2-photo__img {
        filter: grayscale(1) brightness(.75);
    }

    .p2-photo__badge {
        background: $gala-ko;
    }
}

// --- Dialogues ---------------------------------------------------------------
.p2-dialog__title {
    @include gala-smallcaps(14px, .22em);
    color: $gala-gold;
    border-bottom: 1px solid rgba(226, 192, 107, .25);
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.phase2-dialog__hint {
    margin: 12px 20px 0;
    font-size: 14px;
    color: $gala-silver;
}

.phase2-dialog__layout {
    display: flex;
    flex-wrap: wrap;
    gap: 20px;
    padding: 16px 20px 0;
}

.phase2-dialog__photo-side {
    flex: 0 0 220px;
    max-width: 100%;
    text-align: center;
}

.phase2-dialog__thumb {
    max-width: 100%;
    border: 1px solid rgba(226, 192, 107, .3);
}

.phase2-dialog__photo-title {
    margin-top: 8px;
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 18px;
}

.phase2-dialog__discussion-side {
    flex: 1 1 260px;
    min-width: 0;
    text-align: left;
}

// Le titre du dialogue est en petites capitales : le statut s'affiche en casse normale
.phase2-dialog__status-label,
.phase2-dialog__status-select,
.phase2-dialog__status-select :deep(*) {
    text-transform: none;
    font-variant: normal;
    letter-spacing: normal;
}

.phase2-dialog__status-select {
    flex: 0 1 260px;
    max-width: 260px;
}

.phase2-dialog__confirm-text {
    padding: 16px 20px 0;
    text-align: center;
}

.phase2-dialog__confirm-thumb {
    max-height: 200px;
    margin-top: 8px;
}

// ---------------------------------------------------------------------------
// Téléphone : 2 colonnes
// ---------------------------------------------------------------------------
@include gala-mobile {
    .p2 {
        padding: 0 10px 32px;
    }

    .p2__legend {
        gap: 8px 16px;
        font-size: 13px;
    }

    .p2__grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
    }

    .p2-photo {
        padding: 5px;
    }

    .p2-photo__title {
        font-size: 15px;
    }

    .p2-photo__talk {
        width: 32px;
        height: 32px;
        min-width: 32px;
    }

    .p2-photo__badge {
        top: 5px;
        left: 5px;
        padding: 2px 7px;
        font-size: 9.5px;
    }
}
</style>
