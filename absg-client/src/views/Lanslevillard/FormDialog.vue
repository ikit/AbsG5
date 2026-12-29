<template>
  <v-dialog
    :model-value="modelValue"
    max-width="520"
    scrollable
    :persistent="saving"
    class="gala-dialog-blur"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <v-card class="form-dialog">
      <header class="form-dialog__header">
        <h2 class="form-dialog__title">
          {{ title }}
        </h2>
        <button
          type="button"
          class="gala-icon-btn"
          aria-label="Fermer"
          :disabled="saving"
          @click="$emit('update:modelValue', false)"
        >
          <v-icon size="16">
            fas fa-times
          </v-icon>
        </button>
      </header>

      <v-card-text class="form-dialog__body">
        <slot />
      </v-card-text>

      <footer class="form-dialog__actions">
        <template v-if="confirming">
          <span class="form-dialog__confirm">{{ removeQuestion }}</span>
          <v-btn
            variant="text"
            :disabled="saving"
            @click="confirming = false"
          >
            Non
          </v-btn>
          <v-btn
            variant="text"
            color="error"
            :loading="saving"
            @click="$emit('remove')"
          >
            Oui, supprimer
          </v-btn>
        </template>
        <template v-else>
          <v-btn
            v-if="removable"
            variant="text"
            color="error"
            :disabled="saving"
            @click="confirming = true"
          >
            Supprimer
          </v-btn>
          <v-btn
            class="gala-btn form-dialog__save"
            :disabled="!canSave || saving"
            :loading="saving"
            @click="$emit('save')"
          >
            Enregistrer
          </v-btn>
        </template>
      </footer>
    </v-card>
  </v-dialog>
</template>

<script>
// Fenêtre de saisie de l'inventaire et des finances : titre, champs (slot), suppression confirmée, enregistrement
export default {
    name: "FormDialog",
    props: {
        modelValue: { type: Boolean, default: false },
        title: { type: String, required: true },
        canSave: { type: Boolean, default: false },
        saving: { type: Boolean, default: false },
        removable: { type: Boolean, default: false },
        removeQuestion: { type: String, default: "Supprimer ?" }
    },
    emits: ["update:modelValue", "save", "remove"],
    data: () => ({ confirming: false }),
    watch: {
        modelValue() {
            this.confirming = false;
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.v-card.form-dialog {
    @include gala-dialog;
}

.form-dialog__header {
    @include gala-dialog-header;
}

.form-dialog__title {
    flex: 1 1 auto;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 28px;
    line-height: 1.15;
}

.form-dialog__body.v-card-text {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 18px 22px;
    position: relative;
    z-index: 1;
    // Calendrier du navigateur en version sombre
    color-scheme: dark;

    > :deep(*) {
        flex: 0 0 auto;
    }

    // Le libellé hérite sinon de la couleur très pâle du contour
    :deep(.v-label.v-field-label--floating) {
        color: $gala-silver;
        opacity: 1;
    }

    // Deux champs côte à côte
    :deep(.form-row) {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
    }
}

.form-dialog__actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 22px 20px;
    position: relative;
    z-index: 1;
}

.form-dialog__save {
    margin-left: auto;
}

.form-dialog__confirm {
    flex: 1 1 200px;
}
</style>
