<template>
  <!-- Photo déposée -->
  <div
    v-if="photo.id !== -1"
    class="photo-slot photo-slot--filled"
  >
    <img
      class="photo-slot__img"
      :src="photo.thumb"
      :alt="photo.title"
      @click="clickOnPhoto()"
    >
    <div class="photo-slot__actions">
      <button
        type="button"
        class="photo-slot__btn"
        title="Modifier la photo"
        aria-label="Modifier la photo"
        @click.stop="editPhoto()"
      >
        <v-icon size="13">
          fas fa-pen
        </v-icon>
      </button>
      <button
        type="button"
        class="photo-slot__btn"
        title="Supprimer la photo"
        aria-label="Supprimer la photo"
        @click.stop="deletePhoto()"
      >
        <v-icon size="14">
          fas fa-times
        </v-icon>
      </button>
    </div>
    <div class="photo-slot__title">
      {{ photo.title }}
    </div>
  </div>

  <!-- Emplacement vide -->
  <button
    v-else
    type="button"
    class="photo-slot photo-slot--empty"
    @click="addNewPhoto()"
  >
    <v-icon size="18">
      fas fa-plus
    </v-icon>
    <span>Ajouter une photo</span>
  </button>
</template>


<script>
export default {
    name: 'PhotoWidget',
    props: {
        photo: {
            type: Object,
            required: true
        }
    },
    emits: ['new-photo', 'edit-photo', 'delete-photo', 'click'],
    methods: {
        addNewPhoto() {
            this.$emit("new-photo");
        },
        editPhoto() {
            this.$emit("edit-photo");
        },
        deletePhoto() {
            this.$emit("delete-photo");
        },
        clickOnPhoto() {
            this.$emit("click");
        }
    }
};
</script>


<style lang="scss" scoped>
@use '@/themes/gala' as *;

.photo-slot {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    border-radius: 4px;
    overflow: hidden;
}

.photo-slot--filled {
    background: $gala-photo-bg;
    border: 1px solid rgba(226, 192, 107, .3);
    box-shadow: 0 6px 16px rgba(0, 0, 0, .4);
}

.photo-slot__img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    cursor: zoom-in;
}

.photo-slot__actions {
    position: absolute;
    top: 8px;
    right: 8px;
    display: flex;
    gap: 6px;
}

.photo-slot__btn {
    @include gala-icon-btn(32px);
    background: rgba(10, 10, 11, .65);
    backdrop-filter: blur(3px);
}

.photo-slot__title {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 22px 12px 8px;
    background: linear-gradient(transparent, rgba(0, 0, 0, .85));
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 500;
    font-size: 18px;
    line-height: 1.2;
    color: $gala-ivory;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
}

.photo-slot--empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background: rgba(0, 0, 0, .18);
    border: 1px dashed rgba(226, 192, 107, .55);
    color: $gala-gold;
    cursor: pointer;
    transition: background .2s ease, box-shadow .2s ease;
    @include gala-smallcaps(13px, .18em);

    &:hover {
        background: rgba(226, 192, 107, .08);
        box-shadow: inset 0 0 18px rgba(226, 192, 107, .18);
    }
}
</style>
