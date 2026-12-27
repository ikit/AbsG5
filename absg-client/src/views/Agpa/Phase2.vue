<template>
  <section class="phase2">
    <PhaseHeader
      :phase="2"
      with-help
      @help="help.displayed = true; help.page = 1"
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
    >
      <template
        v-if="isAdmin"
        #extra
      >
        <v-btn
          class="gala-btn--secondary"
          size="small"
          :disabled="isLoading || !category"
          @click="openAddPhoto()"
        >
          <v-icon
            start
            size="13"
          >
            fas fa-plus
          </v-icon>
          Ajouter une photo
        </v-btn>
      </template>
    </CategoryBar>

    <!-- Ajout d'une photo pour un participant (admin) : choix du participant -->
    <v-dialog
      v-model="photoAdd.chooseAuthor"
      width="500px"
      class="gala-dialog-blur"
    >
      <v-card>
        <v-card-title class="p2-dialog__title">
          Ajouter une photo pour un participant
        </v-card-title>
        <div class="phase2-move">
          <p class="phase2-dialog__hint phase2-add__hint">
            La photo sera enregistrée dans la catégorie « {{ currentCategoryTitle }} ».
          </p>
          <v-autocomplete
            v-model="photoAdd.authorId"
            :items="photoAdd.participants"
            item-title="username"
            item-value="id"
            label="Participant"
            variant="outlined"
            density="comfortable"
            hide-details
            :loading="photoAdd.loadingParticipants"
            no-data-text="Aucun participant"
          />
          <p
            v-if="photoAdd.authorId && addAuthorPhotosInCategory.length >= 2"
            class="phase2-move__danger"
          >
            Ce participant a déjà 2 photos dans cette catégorie : supprimez-en une ou déplacez-la avant d'en ajouter une nouvelle.
          </p>
          <p
            v-else-if="photoAdd.authorId"
            class="phase2-add__count"
          >
            {{ addAuthorPhotosInCategory.length === 0 ? "Aucune photo" : "1 photo" }} de ce participant dans cette catégorie.
          </p>
        </div>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            @click="photoAdd.chooseAuthor = false"
          >
            Annuler
          </v-btn>
          <v-btn
            variant="text"
            color="primary"
            :disabled="!canAddPhoto"
            @click="openAddPhotoUpload()"
          >
            Continuer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Ajout d'une photo pour un participant (admin) : envoi -->
    <PhotoUploadDialog
      v-model="photoAdd.upload"
      :category="addCategory"
      :loading="photoAdd.saving"
      :progress="photoAdd.progress"
      @save="savePhotoForAuthor"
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
            <p class="phase2-dialog__discussion-label">
              Discussion
            </p>
            <ul
              v-if="discussionMessages.length"
              class="phase2-dialog__messages"
            >
              <li
                v-for="(message, idx) in discussionMessages"
                :key="idx"
                class="phase2-dialog__message"
              >
                <span
                  v-if="messageAuthor(message)"
                  class="phase2-dialog__message-author"
                >{{ messageAuthor(message) }}</span>
                <span class="phase2-dialog__message-text">{{ message.msg }}</span>
              </li>
            </ul>
            <p
              v-else
              class="phase2-dialog__no-message"
            >
              Aucun commentaire pour le moment.
            </p>
            <v-text-field
              v-model="photoDiscussion.comment"
              label="Votre commentaire"
              :disabled="photoDiscussion.saving"
              hide-details
              @keydown.enter="addCommentaryPhoto()"
            >
              <template #append-inner>
                <v-btn
                  icon
                  size="small"
                  variant="text"
                  color="primary"
                  title="Envoyer le commentaire"
                  aria-label="Envoyer le commentaire"
                  :loading="photoDiscussion.saving"
                  :disabled="!photoDiscussion.comment || !photoDiscussion.comment.trim()"
                  @click="addCommentaryPhoto()"
                >
                  <v-icon size="16">
                    fas fa-paper-plane
                  </v-icon>
                </v-btn>
              </template>
            </v-text-field>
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
          <v-btn
            v-if="isAdmin"
            variant="text"
            @click="openMoveDialog()"
          >
            Déplacer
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

    <!-- Déplacement de catégorie (admin) -->
    <v-dialog
      v-model="photoMove.displayed"
      width="600px"
      class="gala-dialog-blur"
    >
      <v-card v-if="photoMove.photo">
        <v-card-title class="p2-dialog__title">
          Déplacer la photo
        </v-card-title>
        <div class="phase2-move">
          <div class="phase2-move__photo">
            <img
              :src="photoMove.photo.thumb"
              alt=""
              class="phase2-dialog__thumb phase2-move__thumb"
            >
            <p class="phase2-dialog__photo-title">
              {{ photoMove.photo.title }}
            </p>
          </div>
          <v-select
            v-model="photoMove.targetCategoryId"
            :items="moveCategoryItems"
            item-title="title"
            item-value="id"
            label="Nouvelle catégorie"
            variant="outlined"
            density="comfortable"
            hide-details
            :disabled="photoMove.saving"
            @update:model-value="onMoveTargetChange"
          />

          <template v-if="moveTargetFull">
            <p class="phase2-move__warning">
              L'auteur a déjà {{ moveAuthorPhotosInTarget.length }} photos dans cette catégorie.
              Choisissez celle qui sera remplacée ou intervertie :
            </p>
            <div class="phase2-move__choices">
              <button
                v-for="p in moveAuthorPhotosInTarget"
                :key="p.id"
                type="button"
                class="phase2-move__choice"
                :class="{ 'phase2-move__choice--selected': photoMove.otherPhotoId === p.id }"
                :disabled="photoMove.saving"
                @click="photoMove.otherPhotoId = p.id"
              >
                <img
                  :src="p.thumb"
                  alt=""
                >
                <span>{{ p.title }}</span>
              </button>
            </div>
            <v-radio-group
              v-model="photoMove.mode"
              hide-details
              :disabled="photoMove.saving"
            >
              <v-radio
                value="swap"
                :label="`Intervertir : la photo choisie va dans « ${sourceCategoryTitle} »`"
              />
              <v-radio
                value="replace"
                label="Remplacer : la photo choisie sera supprimée définitivement"
              />
            </v-radio-group>
            <p
              v-if="photoMove.mode === 'replace' && photoMove.otherPhotoId"
              class="phase2-move__danger"
            >
              La photo « {{ moveOtherPhoto.title }} » sera supprimée définitivement.
            </p>
          </template>
        </div>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            :disabled="photoMove.saving"
            @click="photoMove.displayed = false"
          >
            Annuler
          </v-btn>
          <v-btn
            variant="text"
            :color="moveTargetFull && photoMove.mode === 'replace' ? 'error' : 'primary'"
            :disabled="!canMovePhoto"
            :loading="photoMove.saving"
            @click="movePhoto()"
          >
            Déplacer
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
import PhotoUploadDialog from './components/PhotoUploadDialog.vue';
export default {
    components: {
        PhaseHeader,
        CategoryBar,
        PhotoUploadDialog,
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
        catId: null,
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
            comment: "",
            saving: false,
            deleteConfirmation: false
        },
        photoMove: {
            displayed: false,
            photo: null,
            targetCategoryId: null,
            otherPhotoId: null,
            mode: "swap",
            saving: false
        },
        photoAdd: {
            chooseAuthor: false,
            upload: false,
            participants: [],
            loadingParticipants: false,
            authorId: null,
            saving: false,
            progress: 0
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
        // --- Ajout d'une photo pour un participant (admin) ---
        currentCategoryTitle() {
            return this.agpaMeta && this.agpaMeta.categories[this.catId] ? this.agpaMeta.categories[this.catId].title : "";
        },
        addCategory() {
            return this.catId ? { id: this.catId, title: this.currentCategoryTitle } : null;
        },
        addAuthorPhotosInCategory() {
            const authorId = this.photoAdd.authorId;
            return authorId && this.category ? this.category.photos.filter(p => p.userId === authorId) : [];
        },
        canAddPhoto() {
            return !!this.photoAdd.authorId && this.addAuthorPhotosInCategory.length < 2;
        },
        // --- Déplacement de catégorie (admin) ---
        moveCategoryItems() {
            const photo = this.photoMove.photo;
            return photo ? this.catItems.filter(c => c.id !== photo.categoryId) : [];
        },
        sourceCategoryTitle() {
            const photo = this.photoMove.photo;
            return photo && this.agpaMeta?.categories[photo.categoryId] ? this.agpaMeta.categories[photo.categoryId].title : "";
        },
        // Photos du même auteur déjà présentes dans la catégorie de destination
        moveAuthorPhotosInTarget() {
            const photo = this.photoMove.photo;
            const target = this.photoMove.targetCategoryId;
            if (!photo || !target || !this.current) {
                return [];
            }
            const cat = this.current.categories.find(c => c && c.categoryId === target);
            return cat ? cat.photos.filter(p => p.userId === photo.userId) : [];
        },
        moveTargetFull() {
            return this.moveAuthorPhotosInTarget.length >= 2;
        },
        moveOtherPhoto() {
            return this.moveAuthorPhotosInTarget.find(p => p.id === this.photoMove.otherPhotoId) || null;
        },
        canMovePhoto() {
            if (this.photoMove.saving || !this.photoMove.targetCategoryId) {
                return false;
            }
            return !this.moveTargetFull || (!!this.moveOtherPhoto && !!this.photoMove.mode);
        },
        discussionMessages() {
            const error = this.photoDiscussion.photo && this.photoDiscussion.photo.error;
            return error && Array.isArray(error.messages) ? error.messages : [];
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
            // Une ancienne discussion sans statut vaut refus (même règle que le serveur)
            return !photo.error.status || photo.error.status === 'refused' ? 'ko' : 'warn';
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

        // Permet à l'admin d'enregistrer une photo au nom d'un participant
        openAddPhoto() {
            this.photoAdd.authorId = null;
            this.photoAdd.chooseAuthor = true;
            if (this.photoAdd.participants.length === 0) {
                this.photoAdd.loadingParticipants = true;
                axios.get('/api/agpa/participants')
                    .then(response => {
                        this.photoAdd.participants = parseAxiosResponse(response) || [];
                    })
                    .catch(err => {
                        store.commit("onError", err);
                    })
                    .finally(() => {
                        this.photoAdd.loadingParticipants = false;
                    });
            }
        },
        openAddPhotoUpload() {
            if (!this.canAddPhoto) {
                return;
            }
            this.photoAdd.chooseAuthor = false;
            this.photoAdd.progress = 0;
            this.photoAdd.upload = true;
        },
        /**
         * Envoie la photo saisie dans la fenêtre d'enregistrement, au nom du participant choisi
         * @param {{title: string, file: File|null, rotation: number}} data
         */
        savePhotoForAuthor(data) {
            if (!data.file) {
                return;
            }
            const formData = new FormData();
            formData.append("catId", this.catId);
            formData.append("title", data.title);
            formData.append("image", data.file);
            formData.append("userId", this.photoAdd.authorId);
            if (data.rotation) {
                formData.append("rotation", data.rotation);
            }

            this.photoAdd.saving = true;
            axios.post(`/api/agpa/photo`, formData, {
                headers: { "Content-Type": "multipart/form-data" },
                onUploadProgress: progressEvent => {
                    this.photoAdd.progress = (progressEvent.loaded / progressEvent.total * 100 || 0);
                }
            })
                .then(() => {
                    this.photoAdd.saving = false;
                    this.photoAdd.upload = false;
                    this.initView();
                })
                .catch(err => {
                    this.photoAdd.saving = false;
                    store.commit("onError", err);
                });
        },

        // Permet à l'admin de déplacer une photo dans une autre catégorie
        openMoveDialog() {
            this.photoMove.photo = this.photoDiscussion.photo;
            this.photoMove.targetCategoryId = null;
            this.photoMove.otherPhotoId = null;
            this.photoMove.mode = "swap";
            this.photoDiscussion.displayed = false;
            this.photoMove.displayed = true;
        },
        onMoveTargetChange() {
            this.photoMove.otherPhotoId = null;
        },
        movePhoto() {
            if (!this.canMovePhoto) {
                return;
            }
            const payload = { categoryId: this.photoMove.targetCategoryId };
            if (this.moveTargetFull) {
                payload[this.photoMove.mode === "replace" ? "replacePhotoId" : "swapPhotoId"] = this.photoMove.otherPhotoId;
            }
            this.photoMove.saving = true;
            axios.post(`/api/agpa/photo/${this.photoMove.photo.id}/move`, payload)
                .then(() => {
                    this.photoMove.displayed = false;
                    this.photoMove.photo = null;
                    this.photoDiscussion.photo = null;
                    this.initView();
                })
                .catch(err => {
                    store.commit("onError", err);
                })
                .finally(() => {
                    this.photoMove.saving = false;
                });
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
            this.photoDiscussion.status = photo.error && photo.error.status ? photo.error.status : "accepted";
            this.photoDiscussion.photo = photo;
        },
        // Auteur affiché pour un message (les anciens messages ne stockent que l'id)
        messageAuthor(message) {
            if (message.author) {
                return message.author;
            }
            return this.user && message.id === this.user.id ? "Vous" : "";
        },
        // Copie de travail de la discussion, pour ne modifier la photo qu'une fois enregistrée
        currentError() {
            const error = this.photoDiscussion.photo.error;
            return {
                status: error && error.status ? error.status : "accepted",
                messages: error && Array.isArray(error.messages) ? [...error.messages] : []
            };
        },
        addCommentaryPhoto() {
            const msg = (this.photoDiscussion.comment || "").trim();
            if (!msg || this.photoDiscussion.saving) {
                return;
            }
            const error = this.currentError();
            // Un premier signalement sur une photo conforme la passe en vérification
            if (!this.photoDiscussion.photo.error) {
                error.status = "checking";
            }
            error.messages.push({
                id: this.user.id,
                author: this.user.username,
                date: new Date().toISOString(),
                msg
            });
            this.savePhotoApiCall(this.photoDiscussion.photo, error)
                .then(saved => {
                    if (saved) {
                        this.photoDiscussion.comment = "";
                    }
                });
        },
        updatePhotoStatus(status) {
            const error = this.currentError();
            error.status = status;
            this.savePhotoApiCall(this.photoDiscussion.photo, error);
        },
        savePhotoApiCall(photo, error) {
            const formData = new FormData();
            formData.append("error", JSON.stringify(error));
            formData.append("id", photo.id);

            this.photoDiscussion.saving = true;
            return axios.post(`/api/agpa/photo`, formData, {
                headers: { "Content-Type" : "multipart/form-data" }
            })
            .then(response => {
                const updatedPhoto = parseAxiosResponse(response);
                photo.error = updatedPhoto ? updatedPhoto.error : error;
                if (this.photoDiscussion.photo === photo) {
                    this.photoDiscussion.status = photo.error && photo.error.status ? photo.error.status : "accepted";
                }
                return true;
            })
            .catch(err => {
                store.commit("onError", err);
                return false;
            })
            .finally(() => {
                this.photoDiscussion.saving = false;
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

.phase2-dialog__discussion-label {
    margin-bottom: 8px;
    color: $gala-silver;
}

.phase2-dialog__messages {
    list-style: none;
    margin: 0 0 12px;
    padding: 0;
    max-height: 260px;
    overflow-y: auto;
}

.phase2-dialog__message {
    padding: 6px 10px;
    margin-bottom: 6px;
    border-left: 2px solid rgba(226, 192, 107, .4);
    background: rgba(255, 255, 255, .04);
    border-radius: 0 3px 3px 0;
}

.phase2-dialog__message-author {
    display: block;
    font-size: 12px;
    font-weight: 600;
    color: $gala-gold;
}

.phase2-dialog__message-text {
    white-space: pre-line;
    overflow-wrap: anywhere;
}

.phase2-dialog__no-message {
    margin-bottom: 12px;
    font-style: italic;
    color: $gala-muted;
}

// --- Déplacement de catégorie --------------------------------------------------
.phase2-move {
    padding: 16px 20px 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.phase2-move__photo {
    text-align: center;
}

.phase2-move__thumb {
    max-height: 160px;
}

.phase2-move__warning {
    margin: 0;
    color: $gala-warn;
}

.phase2-move__choices {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
}

.phase2-move__choice {
    flex: 1 1 160px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 6px;
    border: 2px solid transparent;
    border-radius: 4px;
    background: rgba(255, 255, 255, .04);
    color: inherit;
    cursor: pointer;

    img {
        width: 100%;
        max-height: 140px;
        object-fit: cover;
        border-radius: 3px;
    }

    span {
        font-family: $gala-font-serif;
        font-style: italic;
        overflow-wrap: anywhere;
    }
}

.phase2-move__choice--selected {
    border-color: $gala-gold;
    box-shadow: 0 0 10px rgba(226, 192, 107, .45);
}

.phase2-add__hint {
    margin: 0;
}

.phase2-add__count {
    margin: 0;
    color: $gala-silver;
}

.phase2-move__danger {
    margin: 0;
    color: $gala-ko;
    font-weight: 600;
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
