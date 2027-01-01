<template>
  <v-dialog
    :model-value="modelValue"
    max-width="560"
    scrollable
    class="gala-dialog-blur"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <v-card class="history">
      <header class="history__header">
        <h2 class="history__title">
          Mouvements {{ year }}
        </h2>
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

      <v-card-text class="history__body">
        <p
          v-if="!accounts.movements.length"
          class="history__empty"
        >
          Aucun versement ni paiement en {{ year }}.
        </p>
        <ul class="history__list">
          <li
            v-for="movement in accounts.movements"
            :key="movement.key"
          >
            <div class="history__main">
              <span>{{ describe(movement) }}</span>
              <span class="history__meta">
                {{ movement.date ? formatDay(movement.date, { year: true }) : 'Date non renseignée' }}
                <button
                  v-if="canEdit(movement)"
                  type="button"
                  :aria-label="`Modifier : ${describe(movement)}`"
                  @click="$emit('edit', movement)"
                >
                  Modifier
                </button>
              </span>
            </div>
            <strong :class="{ 'is-in': movement.amountCents > 0 }">{{ signed(movement.amountCents) }}</strong>
          </li>
          <li v-if="accounts.carried">
            <span class="history__main">Reporté de {{ year - 1 }}</span>
            <strong>{{ signed(accounts.carried) }}</strong>
          </li>
          <li class="history__total">
            <span class="history__main">Dans le pot commun</span>
            <strong>{{ formatEuros(accounts.balance) }}</strong>
          </li>
        </ul>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script>
import { formatDay, formatEuros } from "../../middleware/lanslevillard";

// Ce qui est entré dans le pot commun et ce qui en est sorti au cours d'une année
export default {
    name: "FinanceHistory",
    props: {
        modelValue: { type: Boolean, default: false },
        year: { type: Number, required: true },
        // Voir yearFinances()
        accounts: { type: Object, required: true },
        // Indique si l'utilisateur peut modifier un mouvement
        canEdit: { type: Function, required: true }
    },
    emits: ["update:modelValue", "edit"],
    methods: {
        formatDay,
        formatEuros,
        signed(cents) {
            return cents > 0 ? `+${formatEuros(cents)}` : formatEuros(cents);
        },
        describe({ expense, contribution }) {
            return expense ? `Paiement : ${expense.label}` : `Versement de ${contribution.user?.username ?? "?"}`;
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.v-card.history {
    @include gala-dialog;
}

.history__header {
    @include gala-dialog-header;
}

.history__title {
    flex: 1 1 auto;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 28px;
    line-height: 1.15;
    font-variant-numeric: lining-nums;
}

.history__body.v-card-text {
    padding: 12px 22px 22px;
    font-size: 15px;
    position: relative;
    z-index: 1;
}

.history__empty {
    margin: 6px 0;
    color: $gala-muted;
}

.history__list {
    list-style: none;
    padding: 0;
    margin: 0;

    li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 10px 0;
    }

    li + li {
        border-top: 1px solid rgba(226, 192, 107, .16);
    }

    strong {
        flex: 0 0 auto;
        font-weight: 500;
        font-variant-numeric: lining-nums tabular-nums;

        &.is-in {
            color: $gala-ok;
        }
    }

    .history__total {
        border-top-color: $gala-border;
        font-weight: 500;
    }
}

.history__main {
    min-width: 0;
    overflow-wrap: anywhere;
}

.history__meta {
    display: block;
    font-size: 13px;
    color: $gala-muted;

    button {
        margin-left: 8px;
        color: $gala-gold;
        cursor: pointer;

        &:hover {
            color: $gala-gold-light;
        }
    }
}
</style>
