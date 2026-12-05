<template>
  <section class="phase1">
    <PhaseHeader :phase="1" />

    <div
      v-if="agpaMeta"
      class="phase1__body"
    >
      <!-- Bandeau : progression de l'utilisateur -->
      <div class="phase1__status gala-card">
        <div class="phase1__status-label">
          Vos photos
        </div>
        <div class="phase1__status-count">
          {{ userPhotosCount }} <span>/ {{ maxPhotos }}</span>
        </div>
        <div
          class="phase1__gauge"
          role="progressbar"
          :aria-valuenow="userPhotosCount"
          :aria-valuemax="maxPhotos"
        >
          <div
            class="phase1__gauge-fill"
            :style="{ width: `${maxPhotos ? userPhotosCount / maxPhotos * 100 : 0}%` }"
          />
        </div>
        <a
          href="#"
          class="phase1__help"
          @click.prevent="help.displayed = true"
        >
          <v-icon size="14">far fa-question-circle</v-icon>
          Comment ça marche ?
        </a>
      </div>
      <v-progress-linear
        v-if="isLoading"
        color="primary"
        indeterminate
      />

      <!-- Cartes des catégories -->
      <div class="phase1__grid">
        <article
          v-for="catIdx of agpaMeta.categoriesOrders"
          :key="catIdx"
          class="phase1-cat gala-card"
          :style="{ '--cat-color': `var(--gala-cat-${catIdx})` }"
        >
          <header class="phase1-cat__header">
            <img
              :src="`/img/agpa/cupesMaxi/c${catIdx}.png`"
              alt=""
              class="phase1-cat__cup"
            >
            <div class="phase1-cat__info">
              <h2 class="phase1-cat__title">
                {{ agpaMeta.categories[catIdx].title }}
              </h2>
              <p class="phase1-cat__desc">
                {{ agpaMeta.categories[catIdx].description }}
              </p>
              <div class="phase1-cat__stats">
                <span title="Nombre total de participants">
                  <v-icon size="12">far fa-user</v-icon>
                  {{ agpaMeta.categories[catIdx].totalUsers }} participants
                </span>
                <span title="Nombre total de photos">
                  <v-icon size="12">far fa-image</v-icon>
                  {{ agpaMeta.categories[catIdx].totalPhotos }} photos
                </span>
              </div>
            </div>
          </header>
          <div class="phase1-cat__slots">
            <template
              v-for="(photo, idx) in photos"
              :key="idx"
            >
              <PhotoWidget
                v-if="photo.categoryId == catIdx"
                :photo="photo"
                @new-photo="onNewPhoto(catIdx)"
                @edit-photo="onEditPhoto(photo)"
                @delete-photo="onDeletePhoto(photo)"
                @click="photosGalleryDisplay(photo)"
              />
            </template>
          </div>
        </article>
      </div>

      <!-- Enregistrement/Edition photo -->
      <PhotoUploadDialog
        v-model="photoEditor.open"
        :category="editorCategory"
        :photo="photoEditor.photo"
        :loading="photoEditor.isLoading"
        :progress="photoEditor.complete"
        @save="savePhoto"
      />

      <!-- Suppression photo -->
      <v-dialog
        v-model="photoDeletion.open"
        max-width="460"
        class="gala-dialog-blur"
      >
        <v-card
          v-if="photoDeletion.photo"
          class="phase1-dialog"
        >
          <div class="phase1-dialog__title">
            Supprimer cette photo ?
          </div>
          <div class="phase1-dialog__content">
            <img
              :src="photoDeletion.photo.thumb"
              alt=""
              class="phase1-dialog__thumb"
            >
            <p class="phase1-dialog__photo-title">
              {{ photoDeletion.photo.title }}
            </p>
          </div>
          <div class="phase1-dialog__actions">
            <v-btn
              class="gala-btn--secondary"
              @click="photoDeletion.open = false"
            >
              Annuler
            </v-btn>
            <v-btn
              class="gala-btn"
              @click="deletePhoto()"
            >
              Supprimer
            </v-btn>
          </div>
        </v-card>
      </v-dialog>

      <!-- Aide -->
      <v-dialog
        v-model="help.displayed"
        :width="$vuetify.display.smAndDown ? '100%' : '800px'"
        :fullscreen="$vuetify.display.xs"
        class="gala-dialog-blur"
      >
        <v-card class="phase1-dialog">
          <div class="phase1-dialog__title">
            <v-icon
              size="16"
              start
            >
              far fa-question-circle
            </v-icon>
            Aide sur le déroulement du concours
          </div>
          <Help :selected-tab="0" />
          <div class="phase1-dialog__actions">
            <v-btn
              class="gala-btn--secondary"
              @click="help.displayed = false"
            >
              Fermer
            </v-btn>
          </div>
        </v-card>
      </v-dialog>
    </div>
  </section>
</template>


<script>
import axios from 'axios';
import { mapState } from '../../stores/helpers';
import { useMainStore } from '../../stores/main';
import { usePhotoGalleryStore } from '../../stores/photoGallery';
import { useAgpaStore } from '../../stores/agpa';
import { parseAxiosResponse } from '../../middleware/CommonHelper';
import { format } from 'date-fns';
import { fr } from "date-fns/locale";
import PhotoWidget from './components/PhotoWidget.vue';
import PhotoUploadDialog from './components/PhotoUploadDialog.vue';
import Help from './components/Help.vue';

import PhaseHeader from './components/PhaseHeader.vue';
export default {
    name: 'Phase1',
    components: {
        PhaseHeader,
        PhotoWidget,
        PhotoUploadDialog,
        Help
    },
    data: () => ({
        isLoading: false,
        photos: {},
        photoEditor: {
            open: false,
            isLoading: false,
            complete: 0,
            categoryId: -1,
            title: "",
            photo: null
        },
        photoDeletion: {
            open: false,
            photo: null
        },
        help: {
            displayed: false,
            page: 0
        },
        end: null,
    }),
    computed: {
        ...mapState([
            'agpaMeta'
        ]),
        mainStore() {
            return useMainStore();
        },
        photosGallery() {
            return usePhotoGalleryStore();
        },
        agpaStore() {
            return useAgpaStore();
        },
        userPhotosCount() {
            return Array.isArray(this.photos) ? this.photos.filter(p => p.id > -1).length : 0;
        },
        maxPhotos() {
            // 2 photos par catégorie
            return this.agpaMeta ? this.agpaMeta.categoriesOrders.length * 2 : 0;
        },
        editorCategory() {
            const cat = this.agpaMeta && this.agpaMeta.categories[this.photoEditor.categoryId];
            return cat ? { id: this.photoEditor.categoryId, title: cat.title } : null;
        }
    },
    watch: {
        'agpaMeta': function () {
            this.refreshGallery();
        }
    },
    mounted () {
        if (this.agpaMeta) {
            this.refreshGallery();
        } else {
            this.agpaStore.initialize();
        }
    },
    methods: {
        refreshGallery() {
            // Fin de la phase 1
            this.end = format(new Date(this.agpaMeta.boudaries[0].endDate), "dd MMM 'à' HH'h'mm", {locale: fr})

            // Récupérer la participation de l'utilisateur et les stats
            axios.get(`/api/agpa/p1`).then(
                response => {
                    // On initialise les slots
                    this.photos = [];
                    for (let catIdx of this.agpaMeta.categoriesOrders) {
                        this.photos.push({ id: -1, categoryId: catIdx });
                        this.photos.push({ id: -1, categoryId: catIdx });
                    }
                    // On insère les photos de l'utilisateurs
                    const data = parseAxiosResponse(response);
                    for (let p of data.photos) {
                        const idx = this.photos.findIndex(e => e.id === -1 && e.categoryId === p.categoryId);
                        if (idx >= 0) {
                            this.photos[idx] = p;
                        }
                    }
                    for (let s of data.stats) {
                        this.agpaMeta.categories[s.categoryId].totalUsers = s.totalUsers;
                        this.agpaMeta.categories[s.categoryId].totalPhotos = s.totalPhotos;
                    }
                    this.photosGallery.resetGallery(this.photos.filter(p => p.id > -1));
                })
                .catch(err => {
                    this.mainStore.onError(err);
                });
        },

        resetEditor (open = false, photo = null) {
            this.photoEditor.open = open;
            this.photoEditor.isLoading = false;
            this.photoEditor.complete = 0;
            this.photoEditor.categoryId = photo ? photo.categoryId : -1;
            this.photoEditor.title = photo ? photo.title : null;
            this.photoEditor.photo = photo;
        },
        /**
         * Enregistre la photo saisie dans la fenêtre d'enregistrement.
         * Le fichier d'origine est envoyé tel quel ; la rotation choisie est appliquée par le serveur.
         * @param {{title: string, file: File|null, rotation: number}} data
         */
        savePhoto(data) {
            this.photoEditor.isLoading = true;
            this.photoEditor.title = data.title;
            const photoId = this.photoEditor.photo ? this.photoEditor.photo.id : null;
            this.savePhotoApiCall(this.photoEditor.categoryId, photoId, data.title, data.file, data.rotation);
        },
        savePhotoApiCall(catId, photoId, title, imageData, rotation = 0) {
            const formData = new FormData();
            formData.append("catId", catId);
            formData.append("title", title);
            if (imageData) {
                formData.append("image", imageData);
            }
            if (photoId) {
                formData.append("id", photoId);
            }
            if (rotation) {
                formData.append("rotation", rotation);
            }

            // On envoie tout au serveur pour qu'il enregistre la nouvelle image du moment
            axios.post(`/api/agpa/photo`, formData, {
                headers: {
                    "Content-Type" : "multipart/form-data",
                },
                onUploadProgress: progressEvent => {
                    this.photoEditor.complete = (progressEvent.loaded / progressEvent.total * 100 || 0);
                }
            })
            .then(() => {
                this.refreshGallery();
                this.resetEditor();
            })
            .catch(err => {
                this.photoEditor.isLoading = false;
                this.mainStore.onError(err);
            });
        },

        deletePhoto() {
            axios.delete(`/api/agpa/photo/${this.photoDeletion.photo.id}`)
                .then(() => {
                    this.photoDeletion.open = false;
                    this.photoDeletion.photo = null;
                    this.refreshGallery();
                })
                .catch(err => {
                    this.mainStore.onError(err);
                });
        },
        onNewPhoto(catId) {
            this.resetEditor(true);
            this.photoEditor.categoryId = catId;
        },
        onEditPhoto(photo) {
            this.resetEditor(true, photo);
        },
        onDeletePhoto(photo) {
            this.photoDeletion.open = true;
            this.photoDeletion.photo = photo;
        },
        photosGalleryDisplay(photo) {
            const index = this.photos.filter(p => p.id > -1).findIndex(p => p.id === photo.id);
            if (index > -1) {
                this.photosGallery.setIndex(index);
                this.photosGallery.showGallery();
            }
        },
        photosGalleryHide() {
            this.photosGallery.hideGallery();
        },

    }
};
</script>


<style lang="scss" scoped>
@use '@/themes/gala' as *;

.phase1__body {
    max-width: 1200px;
    margin: 0 auto;
    padding: 8px 32px 48px;
}

// --- Bandeau « Vos photos » ------------------------------------------------
.phase1__status {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 14px 22px;
    margin-bottom: 24px;
}

.phase1__status-label {
    @include gala-smallcaps(14px, .24em);
    color: $gala-gold;
    white-space: nowrap;
}

.phase1__status-count {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 26px;
    font-variant-numeric: lining-nums;
    color: $gala-ivory;
    white-space: nowrap;

    span {
        font-size: 18px;
        color: $gala-muted;
    }
}

.phase1__gauge {
    flex: 1 1 auto;
    height: 6px;
    min-width: 60px;
    border-radius: 999px;
    background: rgba(0, 0, 0, .35);
    border: 1px solid rgba(226, 192, 107, .25);
    overflow: hidden;
}

.phase1__gauge-fill {
    height: 100%;
    background: $gala-gold-btn-gradient;
    box-shadow: 0 0 8px rgba(226, 192, 107, .6);
    transition: width .4s ease;
}

.phase1__help {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 17px;
    color: $gala-gold;
    text-decoration: none;
    white-space: nowrap;

    &:hover {
        color: $gala-gold-light;
    }
}

// --- Grille des catégories -------------------------------------------------
.phase1__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(540px, 100%), 1fr));
    gap: 24px;
}

.phase1-cat {
    position: relative;
    padding: 18px 20px 20px 22px;
    // Liseré à la couleur de la catégorie
    border-left: 3px solid var(--cat-color);
}

.phase1-cat__header {
    display: flex;
    gap: 16px;
    align-items: flex-start;
    margin-bottom: 16px;
}

.phase1-cat__cup {
    width: 64px;
    height: 64px;
    object-fit: contain;
    flex: 0 0 auto;
    filter: drop-shadow(0 4px 8px rgba(0, 0, 0, .5));
}

.phase1-cat__info {
    min-width: 0;
}

.phase1-cat__title {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 44px;
    line-height: 1;
    color: var(--cat-color);
    margin: 0;
}

.phase1-cat__desc {
    margin: 4px 0 6px;
    font-size: 14px;
    line-height: 1.45;
    color: $gala-silver;
}

.phase1-cat__stats {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    font-size: 13px;
    color: $gala-muted;
    font-variant-numeric: lining-nums;

    .v-icon {
        color: $gala-gold;
        margin-right: 4px;
    }
}

.phase1-cat__slots {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
}

// --- Dialogues (suppression, aide) -----------------------------------------
.phase1-dialog {
    padding: 0;
}

.phase1-dialog__title {
    @include gala-smallcaps(14px, .24em);
    color: $gala-gold;
    padding: 18px 22px 12px;
    border-bottom: 1px solid rgba(226, 192, 107, .25);
}

.phase1-dialog__content {
    text-align: center;
    padding: 18px 22px 4px;
}

.phase1-dialog__thumb {
    max-width: 100%;
    max-height: 220px;
    border: 1px solid rgba(226, 192, 107, .3);
}

.phase1-dialog__photo-title {
    margin: 10px 0 0;
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 19px;
}

.phase1-dialog__actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    padding: 16px 22px 20px;
}

// ---------------------------------------------------------------------------
// Téléphone
// ---------------------------------------------------------------------------
@include gala-mobile {
    .phase1__body {
        padding: 4px 12px 32px;
    }

    .phase1__status {
        flex-wrap: wrap;
        gap: 8px 14px;
        padding: 12px 16px;
    }

    .phase1__gauge {
        order: 3;
        flex-basis: 100%;
    }

    .phase1__help {
        margin-left: auto;
        font-size: 15px;
    }

    .phase1-cat {
        padding: 14px 14px 16px 16px;
    }

    .phase1-cat__cup {
        width: 52px;
        height: 52px;
    }

    .phase1-cat__title {
        font-size: 38px;
    }

    .phase1-cat__slots {
        gap: 10px;
    }
}
</style>
