<template>
  <v-dialog
    :model-value="modelValue"
    max-width="520"
    scrollable
    :persistent="saving"
    class="gala-dialog-blur"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <v-card class="item-editor">
      <header class="item-editor__header">
        <h2 class="item-editor__title">
          {{ form.id ? "Modifier l'action" : 'Nouvelle action' }}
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

      <v-card-text class="item-editor__body">
        <v-text-field
          v-model="form.label"
          label="Action"
          placeholder="Ramener des ampoules, réparer le volet…"
          maxlength="200"
          variant="outlined"
          hide-details
          autofocus
        />
        <div
          class="item-editor__kinds"
          role="group"
          aria-label="Type d'action"
        >
          <button
            v-for="kind in kinds"
            :key="kind.value"
            type="button"
            :class="{ 'is-active': form.kind === kind.value }"
            :aria-pressed="form.kind === kind.value ? 'true' : 'false'"
            @click="form.kind = kind.value"
          >
            {{ kind.label }}
          </button>
        </div>
        <v-text-field
          v-model="form.dueDate"
          type="date"
          label="Date (facultatif)"
          variant="outlined"
          hide-details
        />
        <v-autocomplete
          v-model="form.assigneeIds"
          :items="people"
          item-title="username"
          item-value="id"
          label="Qui s'en charge"
          placeholder="Une ou plusieurs personnes"
          no-data-text="Personne à ce nom"
          multiple
          chips
          closable-chips
          clear-on-select
          variant="outlined"
          hide-details
        />
      </v-card-text>

      <footer class="item-editor__actions">
        <v-btn
          class="gala-btn--secondary"
          :disabled="saving"
          @click="$emit('update:modelValue', false)"
        >
          Fermer
        </v-btn>
        <v-btn
          class="gala-btn"
          :disabled="!form.label.trim() || saving"
          :loading="saving"
          @click="$emit('save', { ...form, dueDate: form.dueDate || null })"
        >
          Enregistrer
        </v-btn>
      </footer>
    </v-card>
  </v-dialog>
</template>

<script>
import { ITEM_KINDS } from "../../middleware/lanslevillard";

const emptyForm = () => ({ id: null, label: "", kind: "bring", done: false, dueDate: null, assigneeIds: [] });

export default {
    name: "ItemEditor",
    props: {
        modelValue: { type: Boolean, default: false },
        // Action à modifier, ou null pour une nouvelle
        item: { type: Object, default: null },
        // Comptes actifs du site : { id, username }
        users: { type: Array, required: true },
        saving: { type: Boolean, default: false }
    },
    emits: ["update:modelValue", "save"],
    data: () => ({ form: emptyForm(), kinds: ITEM_KINDS }),
    computed: {
        // Une personne déjà choisie reste proposée même si son compte a été désactivé
        people() {
            const others = (this.item?.assignees ?? []).filter(a => !this.users.some(u => u.id === a.id));
            return [...this.users, ...others];
        }
    },
    watch: {
        modelValue: {
            immediate: true,
            handler(open) {
                if (open) {
                    const { id, label, kind, done, dueDate, assignees } = this.item ?? {};
                    this.form = this.item
                        ? { id, label, kind, done, dueDate, assigneeIds: assignees.map(u => u.id) }
                        : emptyForm();
                }
            }
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.v-card.item-editor {
    @include gala-dialog;
}

.item-editor__header {
    @include gala-dialog-header;
}

.item-editor__title {
    flex: 1 1 auto;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 28px;
    line-height: 1.15;
}

.item-editor__body.v-card-text {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 18px 22px;
    position: relative;
    z-index: 1;
    // Calendrier du navigateur en version sombre
    color-scheme: dark;

    > * {
        flex: 0 0 auto;
    }

    // Le libellé hérite sinon de la couleur très pâle du contour
    :deep(.v-label.v-field-label--floating) {
        color: $gala-silver;
        opacity: 1;
    }
}

.item-editor__kinds {
    @include gala-segmented(44px);
    align-self: flex-start;
}

.item-editor__actions {
    display: flex;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 12px;
    padding: 10px 22px 20px;
    position: relative;
    z-index: 1;
}

@include gala-phone {
    .item-editor__actions .v-btn {
        flex: 1 1 auto;
    }
}
</style>
