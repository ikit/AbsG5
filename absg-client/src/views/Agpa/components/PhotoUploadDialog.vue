<template>
  <v-dialog
    :model-value="modelValue"
    :fullscreen="!isDesktop"
    :max-width="isDesktop ? 980 : undefined"
    :persistent="loading"
    :transition="isDesktop ? 'dialog-transition' : 'dialog-bottom-transition'"
    class="gala-dialog-blur upload-dialog"
    :class="{ 'upload-dialog--mobile': !isDesktop }"
    @update:model-value="v => !v && close()"
  >
    <div
      class="upload"
      :class="{ 'upload--mobile': !isDesktop }"
    >
      <!-- En-tête -->
      <header class="upload__header">
        <button
          v-if="!isDesktop"
          type="button"
          class="gala-icon-btn upload__back"
          aria-label="Retour"
          :disabled="loading"
          @click="close()"
        >
          <v-icon size="16">
            fas fa-arrow-left
          </v-icon>
        </button>
        <img
          v-if="category"
          :src="`/img/agpa/cupesMaxi/c${category.id}.png`"
          alt=""
          class="upload__cup"
        >
        <div class="upload__heading">
          <div
            v-if="category"
            class="upload__category"
            :class="`gala-cat-${category.id}`"
          >
            {{ category.title }}
          </div>
          <div class="upload__subtitle">
            Enregistrer une photo
          </div>
        </div>
        <button
          v-if="isDesktop"
          type="button"
          class="gala-icon-btn upload__close"
          aria-label="Fermer"
          :disabled="loading"
          @click="close()"
        >
          <v-icon size="16">
            fas fa-times
          </v-icon>
        </button>
      </header>

      <v-progress-linear
        v-if="loading"
        :model-value="progress"
        :indeterminate="progress >= 100"
        color="primary"
        height="3"
      />

      <div class="upload__body">
        <!-- Colonne gauche : aperçu -->
        <div class="upload__left">
          <div
            class="upload__preview"
            :class="{ 'is-dragover': dragOver }"
            @dragover.prevent="dragOver = true"
            @dragleave.prevent="dragOver = false"
            @drop.prevent="onDrop"
          >
            <img
              v-if="previewUrl"
              :src="previewUrl"
              alt="Aperçu de la photo"
              class="upload__image"
              :style="{ transform: `rotate(${rotation}deg) scale(${isQuarterTurn ? 0.75 : 1})` }"
              @load="onPreviewLoaded"
            >
            <button
              v-else
              type="button"
              class="upload__choose"
              @click="pickFile()"
            >
              <v-icon size="28">
                fas fa-camera
              </v-icon>
              <span>Choisir une photo</span>
              <small v-if="isDesktop">ou la déposer ici</small>
            </button>
          </div>

          <div
            v-if="previewUrl"
            class="upload__fileinfo"
          >
            <span class="upload__filename">{{ fileInfo.name }}</span>
            <template v-if="fileInfo.dimensions">
              <span class="upload__sep">·</span>
              <span>{{ fileInfo.dimensions }}</span>
            </template>
            <template v-if="fileInfo.size">
              <span class="upload__sep">·</span>
              <span>{{ fileInfo.size }}</span>
            </template>
          </div>

          <div class="upload__tools">
            <button
              type="button"
              class="upload__tool"
              :disabled="!previewUrl || loading"
              aria-label="Tourner vers la gauche"
              @click="rotate(-90)"
            >
              <v-icon size="15">
                fas fa-rotate-left
              </v-icon>
              <span v-if="isDesktop">Gauche</span>
            </button>
            <button
              type="button"
              class="upload__tool"
              :disabled="!previewUrl || loading"
              aria-label="Tourner vers la droite"
              @click="rotate(90)"
            >
              <v-icon size="15">
                fas fa-rotate-right
              </v-icon>
              <span v-if="isDesktop">Droite</span>
            </button>
            <button
              type="button"
              class="upload__tool upload__tool--wide"
              :disabled="loading"
              @click="pickFile()"
            >
              <v-icon size="15">
                fas fa-image
              </v-icon>
              <span>{{ previewUrl ? 'Changer de photo' : 'Choisir une photo' }}</span>
            </button>
          </div>
          <input
            ref="fileInput"
            type="file"
            accept="image/jpeg,image/png,image/*"
            class="upload__input"
            @change="onFileChosen"
          >
        </div>

        <!-- Colonne droite : titre, catégorie, règles, actions -->
        <div class="upload__right">
          <v-text-field
            v-model="title"
            label="Titre"
            variant="outlined"
            counter="80"
            persistent-counter
            maxlength="80"
            persistent-hint
            hint="Le titre concourt aussi pour l'AGPA du meilleur titre."
            class="upload__title"
            :disabled="loading"
          />

          <div
            v-if="category"
            class="upload__field"
          >
            <span class="upload__label">Catégorie</span>
            <span
              class="upload__catvalue"
              :class="`gala-cat-${category.id}`"
            >{{ category.title }}</span>
          </div>

          <div
            v-if="isDesktop"
            class="upload__rules"
          >
            <div class="upload__rules-title">
              Les règles
            </div>
            <ol>
              <li
                v-for="(rule, i) in rules"
                :key="i"
              >
                {{ rule }}
              </li>
            </ol>
          </div>
          <v-menu
            v-else
            location="top"
            :close-on-content-click="true"
          >
            <template #activator="{ props }">
              <a
                href="#"
                class="upload__rules-link"
                v-bind="props"
                @click.prevent
              >
                <v-icon size="13">far fa-question-circle</v-icon>
                Rappel des règles
              </a>
            </template>
            <div class="upload__rules upload__rules--popup">
              <ol>
                <li
                  v-for="(rule, i) in rules"
                  :key="i"
                >
                  {{ rule }}
                </li>
              </ol>
            </div>
          </v-menu>

          <div
            v-if="loading"
            class="upload__status"
          >
            {{ progress < 100 ? `Envoi de la photo : ${Math.round(progress)} %` : "Enregistrement et création des vignettes…" }}
          </div>

          <div class="upload__actions">
            <v-btn
              class="gala-btn--secondary"
              :disabled="loading"
              @click="close()"
            >
              Annuler
            </v-btn>
            <v-btn
              class="gala-btn"
              :disabled="!canSave"
              :loading="loading"
              @click="save()"
            >
              Enregistrer
            </v-btn>
          </div>
        </div>
      </div>
    </div>
  </v-dialog>
</template>


<script>
import { previewRotationToServer } from '../../../middleware/AgpaHelper';

const RULES = [
    "La photo a été prise par vous au cours de l'année (les photos de décembre de l'année précédente sont acceptées).",
    "Les photos au retardateur sont admises si vous avez préparé l'appareil et cadré vous-même.",
    "Pas de photo-montage, sauf dans la catégorie « Autre regard »."
];

function formatSize(bytes) {
    if (!bytes) {
        return "";
    }
    if (bytes < 1024 * 1024) {
        return `${Math.round(bytes / 1024)} Ko`;
    }
    return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}

export default {
    name: 'PhotoUploadDialog',
    props: {
        modelValue: { type: Boolean, default: false },
        // { id, title } de la catégorie
        category: { type: Object, default: null },
        // photo existante (modification) ou null (nouvelle photo)
        photo: { type: Object, default: null },
        loading: { type: Boolean, default: false },
        progress: { type: Number, default: 0 }
    },
    emits: ['update:modelValue', 'save'],
    data: () => ({
        title: "",
        file: null,
        previewUrl: null,
        objectUrl: null,
        rotation: 0,
        naturalSize: null,
        dragOver: false,
        rules: RULES
    }),
    computed: {
        isDesktop() {
            return this.$vuetify.display.mdAndUp;
        },
        isQuarterTurn() {
            return Math.abs(Math.round(this.rotation / 90)) % 2 === 1;
        },
        fileInfo() {
            const dims = this.naturalSize ? `${this.naturalSize.w} × ${this.naturalSize.h} px` : "";
            if (this.file) {
                return { name: this.file.name, dimensions: dims, size: formatSize(this.file.size) };
            }
            return { name: this.photo ? this.photo.title || "Photo enregistrée" : "", dimensions: dims, size: "" };
        },
        canSave() {
            // Une nouvelle photo exige un fichier ; une modification peut ne porter que sur le titre ou la rotation
            return !this.loading && (!!this.file || !!(this.photo && this.photo.id > -1));
        }
    },
    watch: {
        modelValue: {
            immediate: true,
            handler(open) {
                if (open) {
                    this.reset();
                }
            }
        }
    },
    beforeUnmount() {
        this.revokeObjectUrl();
    },
    methods: {
        reset() {
            this.revokeObjectUrl();
            this.title = this.photo && this.photo.title ? this.photo.title : "";
            this.file = null;
            this.previewUrl = this.photo && this.photo.id > -1 ? this.photo.url : null;
            this.rotation = 0;
            this.naturalSize = null;
            this.dragOver = false;
            if (this.$refs.fileInput) {
                this.$refs.fileInput.value = "";
            }
        },
        revokeObjectUrl() {
            if (this.objectUrl) {
                URL.revokeObjectURL(this.objectUrl);
                this.objectUrl = null;
            }
        },
        pickFile() {
            this.$refs.fileInput.click();
        },
        onFileChosen(event) {
            const file = event.target.files && event.target.files[0];
            if (file) {
                this.setFile(file);
            }
        },
        onDrop(event) {
            this.dragOver = false;
            const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
            if (file && file.type.startsWith("image/")) {
                this.setFile(file);
            }
        },
        setFile(file) {
            this.revokeObjectUrl();
            this.file = file;
            this.objectUrl = URL.createObjectURL(file);
            this.previewUrl = this.objectUrl;
            this.rotation = 0;
            this.naturalSize = null;
        },
        onPreviewLoaded(event) {
            this.naturalSize = { w: event.target.naturalWidth, h: event.target.naturalHeight };
        },
        rotate(delta) {
            // Angle cumulé : l'animation CSS tourne toujours dans le sens du clic
            this.rotation += delta;
        },
        close() {
            if (!this.loading) {
                this.$emit('update:modelValue', false);
            }
        },
        save() {
            if (!this.canSave) {
                return;
            }
            this.$emit('save', {
                title: this.title,
                file: this.file,
                rotation: previewRotationToServer(this.rotation)
            });
        }
    }
};
</script>


<style lang="scss" scoped>
@use '@/themes/gala' as *;

.upload {
    @include gala-card(false);
    @include gala-double-frame(6px, .28);
    box-shadow: $gala-card-shadow-hover, 0 30px 70px rgba(0, 0, 0, .6);
    overflow: hidden;
    color: $gala-ivory;
}

// --- En-tête ---------------------------------------------------------------
.upload__header {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 18px 24px 14px;
    border-bottom: 1px solid rgba(226, 192, 107, .25);
}

.upload__cup {
    width: 48px;
    height: 48px;
    object-fit: contain;
    flex: 0 0 auto;
}

.upload__heading {
    flex: 1 1 auto;
    min-width: 0;
}

.upload__category {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 40px;
    line-height: 1;
}

.upload__subtitle {
    @include gala-smallcaps(13px, .26em);
    color: $gala-gold;
}

.upload__close,
.upload__back {
    flex: 0 0 auto;
    position: relative;
    z-index: 1;
}

// --- Corps -----------------------------------------------------------------
.upload__body {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
    gap: 28px;
    padding: 22px 24px 24px;
}

.upload__left,
.upload__right {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.upload__preview {
    position: relative;
    aspect-ratio: 4 / 3;
    border-radius: 4px;
    border: 1px solid rgba(226, 192, 107, .25);
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    // Damier sombre
    background:
        repeating-conic-gradient(#1b1c20 0% 25%, #232428 0% 50%) 0 0 / 22px 22px;

    &.is-dragover {
        border-color: $gala-gold;
        box-shadow: inset 0 0 24px rgba(226, 192, 107, .3);
    }
}

.upload__image {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    transition: transform .35s ease;
    box-shadow: 0 8px 20px rgba(0, 0, 0, .5);
}

.upload__choose {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    height: 100%;
    background: none;
    border: none;
    color: $gala-gold;
    cursor: pointer;
    @include gala-smallcaps(14px, .2em);

    small {
        font-family: $gala-font-serif;
        font-style: italic;
        text-transform: none;
        letter-spacing: 0;
        font-size: 15px;
        color: $gala-muted;
    }
}

.upload__fileinfo {
    display: flex;
    flex-wrap: nowrap;
    gap: 6px;
    margin-top: 8px;
    font-size: 13px;
    color: $gala-muted;
    white-space: nowrap;
    overflow: hidden;
}

.upload__filename {
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
}

.upload__sep {
    color: $gala-gold;
}

.upload__tools {
    margin-top: auto;
    padding-top: 14px;
    display: flex;
    gap: 10px;
}

.upload__tool {
    @include gala-btn-secondary;
    height: 48px;
    padding: 0 16px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-size: 13px;
    letter-spacing: .14em;
    cursor: pointer;
    white-space: nowrap;
    transition: color .2s ease, border-color .2s ease;

    .v-icon {
        color: $gala-gold;
    }

    &:hover:not(:disabled) {
        color: $gala-gold-light;
        border-color: $gala-border-strong;
    }

    &:disabled {
        opacity: .4;
        cursor: default;
    }
}

.upload__tool--wide {
    flex: 1 1 auto;
}

.upload__input {
    display: none;
}

// --- Colonne droite --------------------------------------------------------
.upload__title {
    flex: 0 0 auto;

    :deep(input) {
        font-family: $gala-font-serif;
        font-style: italic;
        font-weight: 500;
        font-size: 21px;
    }

    :deep(.v-messages__message),
    :deep(.v-counter) {
        color: $gala-muted;
        opacity: 1;
        font-variant-numeric: lining-nums;
    }
}

.upload__field {
    display: flex;
    align-items: baseline;
    gap: 12px;
    margin-top: 14px;
}

.upload__label {
    @include gala-smallcaps(12px, .22em);
    color: $gala-muted;
}

.upload__catvalue {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 30px;
    line-height: 1;
}

.upload__rules {
    margin-top: 16px;
    padding: 12px 16px;
    border: 1px solid rgba(226, 192, 107, .3);
    border-radius: 4px;
    background: rgba(0, 0, 0, .18);
    font-size: 13.5px;
    line-height: 1.45;
    color: $gala-silver;

    ol {
        padding-left: 18px;
        margin: 0;
    }

    li + li {
        margin-top: 6px;
    }
}

.upload__rules--popup {
    max-width: 340px;
    background: #18191c;
    margin: 0;
}

.upload__rules-title {
    @include gala-smallcaps(12px, .22em);
    color: $gala-gold;
    margin-bottom: 6px;
}

.upload__rules-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 12px;
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 17px;
    color: $gala-gold;
    text-decoration: none;
}

.upload__status {
    margin-top: 12px;
    font-size: 13px;
    color: $gala-silver;
}

.upload__actions {
    margin-top: auto;
    padding-top: 14px;
    display: flex;
    gap: 12px;

    .v-btn {
        flex: 1 1 0;
        height: 48px !important;
    }
}

// ---------------------------------------------------------------------------
// Téléphone : plein écran sous la barre, actions fixées en bas
// ---------------------------------------------------------------------------
.upload--mobile {
    position: fixed;
    top: var(--gala-appbar-h);
    left: 0;
    right: 0;
    bottom: 0;
    border-radius: 0;
    border-left: none;
    border-right: none;
    border-bottom: none;
    display: flex;
    flex-direction: column;

    &::after {
        display: none;
    }

    .upload__header {
        padding: 10px 14px;
        gap: 10px;
    }

    .upload__cup {
        width: 38px;
        height: 38px;
    }

    .upload__category {
        font-size: 32px;
    }

    .upload__subtitle {
        font-size: 11px;
    }

    .upload__body {
        flex: 1 1 auto;
        display: flex;
        flex-direction: column;
        gap: 0;
        padding: 12px 14px 0;
        overflow-y: auto;
        scrollbar-width: none;

        &::-webkit-scrollbar {
            display: none;
        }
    }

    .upload__tools {
        margin-top: 0;
        padding-top: 10px;
    }

    .upload__tool {
        height: 44px;
        min-width: 52px;
    }

    .upload__right {
        flex: 1 0 auto;
        padding-top: 14px;
    }

    .upload__rules-link {
        margin-bottom: 12px;
    }

    .upload__field {
        margin-top: 4px;
    }

    .upload__catvalue {
        font-size: 26px;
    }

    .upload__actions {
        position: sticky;
        bottom: 0;
        // margin-top: auto colle les boutons en bas de l'écran
        margin: auto -14px 0;
        padding: 12px 14px calc(12px + env(safe-area-inset-bottom));
        background: #18191c;
        border-top: 1px solid rgba(226, 192, 107, .25);
    }
}
</style>

<style lang="scss">
// Sur téléphone, la barre du haut reste visible au-dessus de la fenêtre
.upload-dialog--mobile > .v-overlay__scrim {
    opacity: 0 !important;
}
</style>
