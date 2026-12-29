<template>
  <v-dialog
    :model-value="modelValue"
    max-width="520"
    scrollable
    class="gala-dialog-blur"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <v-card
      v-if="stay"
      class="details"
    >
      <header class="details__header">
        <div class="details__heading">
          <h2 class="details__title">
            {{ stay.title }}
          </h2>
          <span
            class="details__kind"
            :style="{ color: kind.color }"
          >
            <v-icon size="13">{{ kind.icon }}</v-icon>
            {{ kind.label }}
          </span>
        </div>
        <button
          type="button"
          class="gala-icon-btn"
          aria-label="Fermer"
          @click="$emit('update:modelValue', false)"
        >
          <v-icon size="16">
            fas fa-times
          </v-icon>
        </button>
      </header>

      <v-card-text class="details__body">
        <dl class="details__dates">
          <div>
            <dt>Arrivée</dt>
            <dd>{{ formatDay(stay.startDate, { weekday: true, year: true }) }}</dd>
            <dd v-if="stay.arrivalTime">
              vers {{ stay.arrivalTime }}
            </dd>
          </div>
          <div>
            <dt>Départ</dt>
            <dd>{{ formatDay(stay.endDate, { weekday: true, year: true }) }}</dd>
            <dd v-if="stay.departureTime">
              vers {{ stay.departureTime }}
            </dd>
          </div>
        </dl>
        <p class="details__meta">
          {{ formatNights(nights(stay)) }}<template v-if="stay.guests">, {{ stay.guests }} personne{{ stay.guests > 1 ? 's' : '' }}</template>
        </p>
        <p
          v-if="stay.notes"
          class="details__notes"
        >
          {{ stay.notes }}
        </p>
        <template v-if="stayMemos.length">
          <h3 class="details__subtitle">
            Mémos pendant ce séjour
          </h3>
          <ul class="details__memos">
            <li
              v-for="memo in stayMemos"
              :key="memo.id"
            >
              <v-icon size="14">
                {{ memoIcon(memo.icon).icon }}
              </v-icon>
              <span>{{ memo.text }}<template v-if="memo.people"> ({{ memo.people }})</template></span>
            </li>
          </ul>
        </template>
        <p
          v-if="stay.author"
          class="details__author"
        >
          Ajouté par {{ stay.author.username }}
        </p>
      </v-card-text>

      <footer
        v-if="canEdit"
        class="details__actions"
      >
        <template v-if="confirming">
          <span class="details__confirm">Annuler ce séjour ?</span>
          <v-btn
            variant="text"
            :disabled="busy"
            @click="confirming = false"
          >
            Non
          </v-btn>
          <v-btn
            variant="text"
            color="error"
            :loading="busy"
            @click="$emit('remove')"
          >
            Oui, l'annuler
          </v-btn>
        </template>
        <template v-else>
          <v-btn
            variant="text"
            color="error"
            @click="confirming = true"
          >
            Annuler le séjour
          </v-btn>
          <v-spacer />
          <v-btn
            class="gala-btn"
            @click="$emit('edit')"
          >
            Modifier
          </v-btn>
        </template>
      </footer>
    </v-card>
  </v-dialog>
</template>

<script>
import { formatDay, formatNights, memoIcon, memosOfStay, nights, stayKind } from "../../middleware/lanslevillard";

export default {
    name: "StayDetails",
    props: {
        modelValue: { type: Boolean, default: false },
        stay: { type: Object, default: null },
        memos: { type: Array, required: true },
        canEdit: { type: Boolean, default: false },
        busy: { type: Boolean, default: false }
    },
    emits: ["update:modelValue", "edit", "remove"],
    data: () => ({ confirming: false }),
    computed: {
        kind() {
            return stayKind(this.stay.kind);
        },
        stayMemos() {
            return memosOfStay(this.memos, this.stay);
        }
    },
    watch: {
        modelValue() {
            this.confirming = false;
        }
    },
    methods: { formatDay, formatNights, memoIcon, nights }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.v-card.details {
    @include gala-dialog;
}

.details__header {
    @include gala-dialog-header;
}

.details__heading {
    flex: 1 1 auto;
    min-width: 0;
}

.details__title {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 28px;
    line-height: 1.15;
    overflow-wrap: anywhere;
}

.details__kind {
    font-size: 14px;

    .v-icon {
        margin-right: 3px;
    }
}

.details__body.v-card-text {
    padding: 18px 22px;
    font-size: 15px;
}

.details__dates {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;

    dt {
        font-size: 13px;
        color: $gala-muted;
    }

    dd {
        margin: 0;
        line-height: 1.4;
    }
}

.details__meta {
    margin: 12px 0 0;
    color: $gala-silver;
}

.details__notes {
    margin: 16px 0 0;
    line-height: 1.5;
    white-space: pre-line;
    overflow-wrap: anywhere;
}

.details__subtitle {
    margin: 20px 0 6px;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 19px;
}

.details__memos {
    list-style: none;
    padding: 0;
    margin: 0;
    line-height: 1.4;

    li {
        display: flex;
        align-items: baseline;
        padding: 3px 0;
    }

    span {
        min-width: 0;
        white-space: pre-line;
        overflow-wrap: anywhere;
    }

    .v-icon {
        flex: 0 0 auto;
        width: 22px;
        margin-right: 4px;
        color: $gala-gold;
    }
}

.details__author {
    margin: 20px 0 0;
    font-size: 13px;
    color: $gala-muted;
}

.details__actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding: 6px 22px 20px;
    position: relative;
    z-index: 1;
}

.details__confirm {
    margin-right: auto;
}
</style>
