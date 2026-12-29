<template>
  <FormDialog
    :model-value="modelValue"
    :title="form.id ? 'Modifier le mémo' : 'Ajouter un mémo'"
    :can-save="!!form.text.trim() && !!form.date"
    :saving="saving"
    :removable="canRemove"
    remove-question="Supprimer ce mémo ?"
    @update:model-value="$emit('update:modelValue', $event)"
    @save="$emit('save', { ...form })"
    @remove="$emit('remove', form.id)"
  >
    <v-textarea
      v-model="form.text"
      label="Mémo"
      placeholder="Ramener des ampoules, réparer le volet…"
      maxlength="2000"
      rows="3"
      auto-grow
      variant="outlined"
      hide-details
      autofocus
    />
    <div
      class="memo-icons"
      role="group"
      aria-label="Icône"
    >
      <button
        v-for="icon in icons"
        :key="icon.value"
        type="button"
        class="memo-icons__choice"
        :class="{ 'is-active': form.icon === icon.value }"
        :title="icon.label"
        :aria-label="icon.label"
        :aria-pressed="form.icon === icon.value ? 'true' : 'false'"
        @click="form.icon = icon.value"
      >
        <v-icon size="17">
          {{ icon.icon }}
        </v-icon>
      </button>
    </div>
    <v-text-field
      v-model="form.date"
      type="date"
      label="Date"
      variant="outlined"
      hide-details
    />
    <v-text-field
      v-model="form.people"
      label="Personnes (facultatif)"
      placeholder="Paul, Fanny et les enfants…"
      maxlength="200"
      variant="outlined"
      hide-details
    />
    <p
      v-if="memo?.author"
      class="memo-author"
    >
      Ajouté par {{ memo.author.username }}
    </p>
  </FormDialog>
</template>

<script>
import { MEMO_ICONS } from "../../middleware/lanslevillard";
import FormDialog from "./FormDialog.vue";

const emptyForm = () => ({ id: null, text: "", icon: MEMO_ICONS[0].value, date: null, people: "" });

export default {
    name: "MemoEditor",
    components: { FormDialog },
    props: {
        modelValue: { type: Boolean, default: false },
        // Mémo à modifier, ou null pour un nouveau
        memo: { type: Object, default: null },
        canRemove: { type: Boolean, default: false },
        saving: { type: Boolean, default: false }
    },
    emits: ["update:modelValue", "save", "remove"],
    data: () => ({ form: emptyForm(), icons: MEMO_ICONS }),
    watch: {
        modelValue: {
            immediate: true,
            handler(open) {
                if (open) {
                    const { id, text, icon, date, people } = this.memo ?? {};
                    this.form = this.memo ? { id, text, icon, date, people } : emptyForm();
                }
            }
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.memo-icons {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.memo-icons__choice {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 1px solid rgba(226, 192, 107, .3);
    color: $gala-silver;
    cursor: pointer;

    &:hover {
        color: $gala-gold-light;
        border-color: $gala-gold;
    }

    &.is-active {
        background: $gala-gold;
        color: $gala-btn-text;
    }

    &:focus-visible {
        outline: 2px solid $gala-ivory;
        outline-offset: 2px;
    }
}

.memo-author {
    margin: 0;
    font-size: 13px;
    color: $gala-muted;
}
</style>
