<template>
  <v-dialog
    :model-value="modelValue"
    max-width="600"
    scrollable
    :persistent="saving"
    class="gala-dialog-blur"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <v-card class="editor">
      <header class="editor__header">
        <h2 class="editor__title">
          {{ form.id ? 'Modifier le séjour' : 'Nouveau séjour' }}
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

      <v-card-text class="editor__body">
        <div
          class="editor__kinds"
          role="group"
          aria-label="Type d'occupation"
        >
          <button
            v-for="kind in kinds"
            :key="kind.value"
            type="button"
            class="editor__kind"
            :class="{ 'is-active': form.kind === kind.value }"
            :style="{ '--stay-color': kind.color }"
            :aria-pressed="form.kind === kind.value ? 'true' : 'false'"
            @click="form.kind = kind.value"
          >
            {{ kind.label }}
          </button>
        </div>

        <v-text-field
          v-model="form.title"
          :label="titleLabel"
          maxlength="120"
          variant="outlined"
          hide-details
        />

        <div class="editor__dates">
          <v-text-field
            v-model="form.startDate"
            type="date"
            label="Arrivée"
            variant="outlined"
            hide-details
            @update:model-value="onStartChanged"
          />
          <v-text-field
            v-model="form.arrivalTime"
            type="time"
            label="Heure"
            variant="outlined"
            hide-details
          />
          <v-text-field
            v-model="form.endDate"
            type="date"
            label="Départ"
            :min="form.startDate"
            variant="outlined"
            hide-details
          />
          <v-text-field
            v-model="form.departureTime"
            type="time"
            label="Heure"
            variant="outlined"
            hide-details
          />
        </div>

        <p
          v-if="wrongDates"
          class="editor__error"
          role="alert"
        >
          Le départ ne peut pas être avant l'arrivée.
        </p>
        <p
          v-else-if="hasDates"
          class="editor__summary"
        >
          Du {{ formatDay(form.startDate, { weekday: true }) }} au {{ formatDay(form.endDate, { weekday: true }) }},
          {{ formatNights(nights(form)) }}
        </p>
        <div
          v-if="conflicts.length"
          class="editor__conflicts"
          role="alert"
        >
          <strong>L'appartement est déjà pris sur ces dates :</strong>
          <ul>
            <li
              v-for="stay in conflicts"
              :key="stay.id"
            >
              {{ stay.title }}, {{ formatRange(stay) }}
            </li>
          </ul>
          Vous pouvez enregistrer quand même si vous partagez l'appartement.
        </div>

        <v-text-field
          v-model="form.guests"
          type="number"
          min="1"
          max="99"
          label="Nombre de personnes (facultatif)"
          variant="outlined"
          hide-details
        />
        <v-textarea
          v-model="form.notes"
          label="Infos utiles (facultatif)"
          placeholder="Clés, chambres prises, téléphone des amis…"
          maxlength="2000"
          rows="3"
          auto-grow
          variant="outlined"
          hide-details
        />
      </v-card-text>

      <footer class="editor__actions">
        <v-btn
          class="gala-btn--secondary"
          :disabled="saving"
          @click="$emit('update:modelValue', false)"
        >
          Fermer
        </v-btn>
        <v-btn
          class="gala-btn"
          :disabled="!canSave"
          :loading="saving"
          @click="save()"
        >
          {{ conflicts.length ? 'Enregistrer quand même' : 'Enregistrer' }}
        </v-btn>
      </footer>
    </v-card>
  </v-dialog>
</template>

<script>
import {
    STAY_KINDS, findConflicts, formatDay, formatNights, formatRange, fromDay, nights, toDay
} from "../../middleware/lanslevillard";

const TITLE_LABELS = { friends: "Nom des amis", works: "Quels travaux" };

const emptyForm = () => ({
    id: null, title: "", kind: "all", startDate: null, endDate: null,
    arrivalTime: null, departureTime: null, guests: null, notes: ""
});

export default {
    name: "StayEditor",
    props: {
        modelValue: { type: Boolean, default: false },
        // Séjour à modifier, ou valeurs de départ d'un nouveau séjour (sans id)
        initial: { type: Object, default: null },
        stays: { type: Array, required: true },
        saving: { type: Boolean, default: false }
    },
    emits: ["update:modelValue", "save"],
    data: () => ({ form: emptyForm(), kinds: STAY_KINDS }),
    computed: {
        titleLabel() {
            return TITLE_LABELS[this.form.kind] ?? "Qui vient";
        },
        hasDates() {
            return !!(this.form.startDate && this.form.endDate);
        },
        wrongDates() {
            return this.hasDates && this.form.endDate < this.form.startDate;
        },
        conflicts() {
            return findConflicts(this.stays, this.form);
        },
        canSave() {
            return this.hasDates && !this.wrongDates && !!this.form.title?.trim() && !this.saving;
        }
    },
    watch: {
        modelValue: {
            immediate: true,
            handler(open) {
                if (open) {
                    const form = { ...emptyForm(), ...this.initial };
                    if (!STAY_KINDS.some(k => k.value === form.kind)) {
                        form.kind = "all";
                    }
                    this.form = form;
                }
            }
        }
    },
    methods: {
        formatDay,
        formatNights,
        formatRange,
        nights,
        // Une semaine par défaut, tant que le départ n'est pas choisi ou n'est plus possible
        onStartChanged(startDate) {
            if (startDate && (!this.form.endDate || this.form.endDate < startDate)) {
                this.form.endDate = fromDay(toDay(startDate) + 7);
            }
        },
        save() {
            this.$emit("save", { ...this.form, allowOverlap: this.conflicts.length > 0 });
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.v-card.editor {
    @include gala-dialog;
}

.editor__header {
    @include gala-dialog-header;
}

.editor__title {
    flex: 1 1 auto;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 28px;
    line-height: 1.15;
}

.editor__body.v-card-text {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 18px 22px;
    position: relative;
    z-index: 1;
    // Calendrier et horloge du navigateur en version sombre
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

.editor__kinds {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.editor__kind {
    min-height: 38px;
    padding: 0 14px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--stay-color) 55%, transparent);
    color: var(--stay-color);
    cursor: pointer;

    &.is-active {
        background: var(--stay-color);
        color: $gala-btn-text;
        font-weight: 500;
    }

    &:focus-visible {
        outline: 2px solid $gala-ivory;
        outline-offset: 2px;
    }
}

.editor__dates {
    display: grid;
    grid-template-columns: 3fr 2fr;
    gap: 14px;
}

.editor__summary,
.editor__error {
    margin: 0;
    color: $gala-silver;
}

.editor__error {
    color: $gala-ko;
}

.editor__conflicts {
    padding: 12px 14px;
    border-radius: $gala-radius;
    border: 1px solid color-mix(in srgb, $gala-warn 60%, transparent);
    background: color-mix(in srgb, $gala-warn 12%, transparent);
    line-height: 1.5;

    strong {
        color: $gala-warn;
    }

    ul {
        margin: 2px 0 4px;
        padding: 0;
        list-style: none;
    }
}

.editor__actions {
    display: flex;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 12px;
    padding: 10px 22px 20px;
    position: relative;
    z-index: 1;
}

@include gala-phone {
    .editor__dates {
        grid-template-columns: 1fr 1fr;
        gap: 14px 10px;
    }

    .editor__actions .v-btn {
        flex: 1 1 auto;
    }
}
</style>
