<template>
  <section>
    <header class="finance__header">
      <h3 class="finance__title">
        Finances {{ year }}
      </h3>
      <button
        type="button"
        class="finance__btn"
        @click="historyOpen = true"
      >
        <v-icon size="12">
          fas fa-clock-rotate-left
        </v-icon>
        Historique
      </button>
    </header>

    <dl class="finance__summary">
      <div>
        <dt>Dépenses de l'année</dt>
        <dd>{{ formatEuros(accounts.total) }}</dd>
      </div>
      <div>
        <dt>Dans le pot commun</dt>
        <dd :class="{ 'is-negative': accounts.balance < 0 }">
          {{ formatEuros(accounts.balance) }}
        </dd>
        <dd
          v-if="accounts.carried"
          class="finance__note"
        >
          dont {{ formatEuros(accounts.carried) }} reportés de {{ year - 1 }}
        </dd>
      </div>
      <div class="finance__remaining">
        <dt>Reste à payer</dt>
        <dd>{{ formatEuros(accounts.remaining) }}</dd>
        <dd
          v-if="accounts.remaining"
          class="finance__note"
          :class="{ 'is-missing': accounts.missing }"
        >
          {{ accounts.missing ? `il manque ${formatEuros(accounts.missing)} dans le pot` : 'le pot suffit' }}
        </dd>
      </div>
    </dl>

    <ul
      v-if="accounts.expenses.length"
      class="finance__list"
    >
      <li
        v-for="expense in accounts.expenses"
        :key="expense.id"
        class="finance__expense"
        :class="{ 'is-paid': expense.paid }"
      >
        <div class="finance__line">
          <span class="finance__name">{{ expense.label }}</span>
          <strong class="finance__amount">{{ formatEuros(expense.amountCents) }}</strong>
        </div>
        <div class="finance__line finance__meta">
          <span>
            <template v-if="labelOf(kinds, expense.kind) !== expense.label">{{ labelOf(kinds, expense.kind) }}, </template>
            <template v-if="expense.paid">payée<template v-if="expense.paidDate"> le {{ formatDay(expense.paidDate, { year: true }) }}</template></template>
            <template v-else-if="expense.dueDate">à payer avant le <span :class="{ 'is-late': expense.dueDate < today }">{{ formatDay(expense.dueDate, { year: true }) }}</span></template>
            <template v-else>à payer</template>
          </span>
          <button
            v-if="isOwner(expense)"
            type="button"
            class="finance__link"
            :aria-label="`Modifier la dépense : ${expense.label}`"
            @click="editExpense(expense)"
          >
            Modifier
          </button>
        </div>
      </li>
    </ul>
    <p
      v-else
      class="finance__empty"
    >
      Aucune dépense en {{ year }}. Ajoutez l'impôt foncier, l'électricité, les charges, les travaux…
    </p>

    <div class="finance__actions">
      <button
        type="button"
        class="finance__btn"
        @click="editExpense(null)"
      >
        <v-icon size="12">
          fas fa-plus
        </v-icon>
        Dépense
      </button>
      <button
        type="button"
        class="finance__btn"
        @click="editContribution(null)"
      >
        <v-icon size="12">
          fas fa-plus
        </v-icon>
        Verser au pot
      </button>
    </div>

    <FinanceHistory
      v-model="historyOpen"
      :year="year"
      :accounts="accounts"
      :can-edit="canEditMovement"
      @edit="editMovement"
    />

    <FormDialog
      v-model="expenseOpen"
      :title="expenseForm.id ? 'Modifier la dépense' : 'Nouvelle dépense'"
      :can-save="canSaveExpense"
      :saving="busy"
      :removable="!!expenseForm.id"
      remove-question="Supprimer cette dépense ?"
      @save="submitExpense()"
      @remove="run(() => remove('expense', expenseForm.id))"
    >
      <div class="form-row">
        <v-select
          v-model="expenseForm.kind"
          :items="kinds"
          item-title="label"
          item-value="value"
          label="Poste"
          variant="outlined"
          hide-details
        />
        <v-text-field
          v-model.number="expenseForm.year"
          type="number"
          min="2000"
          max="2100"
          label="Année"
          variant="outlined"
          hide-details
        />
      </div>
      <v-text-field
        v-model="expenseForm.label"
        label="Intitulé (facultatif)"
        :placeholder="labelOf(kinds, expenseForm.kind)"
        persistent-placeholder
        maxlength="200"
        variant="outlined"
        hide-details
      />
      <div class="form-row">
        <v-text-field
          v-model="expenseForm.amount"
          inputmode="decimal"
          label="Montant"
          suffix="€"
          variant="outlined"
          hide-details
          :error="!!expenseForm.amount && !expenseCents"
        />
        <v-text-field
          v-model="expenseForm.dueDate"
          type="date"
          label="À payer avant le"
          variant="outlined"
          hide-details
        />
      </div>
      <v-checkbox
        v-model="expenseForm.paid"
        label="Payée : le montant est retiré du pot"
        color="primary"
        hide-details
      />
      <v-text-field
        v-if="expenseForm.paid"
        v-model="expenseForm.paidDate"
        type="date"
        label="Payée le"
        variant="outlined"
        hide-details
      />
    </FormDialog>

    <FormDialog
      v-model="contributionOpen"
      :title="contributionForm.id ? 'Modifier le versement' : 'Verser au pot'"
      :can-save="!!contributionCents && !!contributionForm.date && !!contributionForm.userId"
      :saving="busy"
      :removable="!!contributionForm.id"
      remove-question="Supprimer ce versement ?"
      @save="submitContribution()"
      @remove="run(() => remove('contribution', contributionForm.id))"
    >
      <v-autocomplete
        v-model="contributionForm.userId"
        :items="people"
        item-title="username"
        item-value="id"
        label="Qui"
        no-data-text="Personne à ce nom"
        variant="outlined"
        hide-details
      />
      <div class="form-row">
        <v-text-field
          v-model="contributionForm.amount"
          inputmode="decimal"
          label="Montant"
          suffix="€"
          variant="outlined"
          hide-details
          :error="!!contributionForm.amount && !contributionCents"
        />
        <v-text-field
          v-model="contributionForm.date"
          type="date"
          label="Versé le"
          variant="outlined"
          hide-details
        />
      </div>
      <p
        v-if="otherYear"
        class="finance__other-year"
      >
        À cette date, le versement compte dans le pot de {{ otherYear }}.
      </p>
    </FormDialog>
  </section>
</template>

<script>
import { EXPENSE_KINDS, formatDay, formatEuros, labelOf, parseEuros, yearFinances } from "../../middleware/lanslevillard";
import FinanceHistory from "./FinanceHistory.vue";
import FormDialog from "./FormDialog.vue";

// Montant tel qu'on le saisit : « 1234,50 »
const toInput = cents => (cents / 100).toFixed(cents % 100 ? 2 : 0).replace(".", ",");

// Les comptes de l'appartement pour l'année affichée : les dépenses, le pot commun qui les paie et ce qui reste à payer
export default {
    name: "FinancePanel",
    components: { FinanceHistory, FormDialog },
    props: {
        expenses: { type: Array, required: true },
        contributions: { type: Array, required: true },
        users: { type: Array, required: true },
        user: { type: Object, default: null },
        year: { type: Number, required: true },
        today: { type: String, required: true },
        // Fonctions asynchrones qui renvoient true si c'est enregistré
        save: { type: Function, required: true },
        remove: { type: Function, required: true }
    },
    data: () => ({
        kinds: EXPENSE_KINDS,
        busy: false,
        historyOpen: false,
        expenseOpen: false,
        expenseForm: {},
        contributionOpen: false,
        contributionForm: {}
    }),
    computed: {
        accounts() {
            return yearFinances(this.expenses, this.contributions, this.year);
        },
        expenseCents() {
            return parseEuros(this.expenseForm.amount);
        },
        canSaveExpense() {
            const { year, paid, paidDate } = this.expenseForm;
            return !!this.expenseCents && Number.isInteger(year) && year >= 2000 && year <= 2100 && (!paid || !!paidDate);
        },
        contributionCents() {
            return parseEuros(this.contributionForm.amount);
        },
        // Année du versement si ce n'est pas celle affichée : il n'apparaîtra pas dans les comptes sous les yeux
        otherYear() {
            const year = Number(this.contributionForm.date?.substring(0, 4));
            return year && year !== this.year ? year : null;
        },
        // La personne déjà choisie reste proposée même si son compte a été désactivé
        people() {
            const current = this.contributionForm.user;
            return current && !this.users.some(u => u.id === current.id) ? [...this.users, current] : this.users;
        }
    },
    watch: {
        "expenseForm.paid"(paid) {
            if (paid && !this.expenseForm.paidDate) {
                this.expenseForm.paidDate = this.today;
            }
        }
    },
    methods: {
        formatDay,
        formatEuros,
        labelOf,
        isOwner(entry) {
            return !!this.user && (entry.author?.id === this.user.id || !!this.user.roles?.includes("admin"));
        },
        canEditMovement({ expense, contribution }) {
            return this.isOwner(expense ?? contribution) || (!!this.user && contribution?.user?.id === this.user.id);
        },
        editMovement({ expense, contribution }) {
            if (expense) {
                this.editExpense(expense);
            } else {
                this.editContribution(contribution);
            }
        },
        editExpense(expense) {
            this.expenseForm = expense
                ? {
                    id: expense.id, label: expense.label, kind: expense.kind, year: expense.year, dueDate: expense.dueDate,
                    paid: expense.paid, paidDate: expense.paidDate, amount: toInput(expense.amountCents)
                }
                : { label: "", kind: "tax", year: this.year, amount: "", dueDate: null, paid: false, paidDate: null };
            this.expenseOpen = true;
        },
        editContribution(entry) {
            const isCurrentYear = Number(this.today.substring(0, 4)) === this.year;
            this.contributionForm = entry
                ? {
                    id: entry.id, expenseId: entry.expenseId, userId: entry.user?.id ?? null, user: entry.user,
                    amount: toInput(entry.amountCents), date: entry.date
                }
                : { expenseId: null, userId: this.user?.id ?? null, amount: "", date: isCurrentYear ? this.today : null };
            this.contributionOpen = true;
        },
        async run(action) {
            this.busy = true;
            if (await action()) {
                this.expenseOpen = false;
                this.contributionOpen = false;
            }
            this.busy = false;
        },
        submitExpense() {
            const { id, label, kind, year, dueDate, paid, paidDate } = this.expenseForm;
            return this.run(() => this.save("expense", {
                id, kind, year, paid,
                label: label?.trim() || labelOf(EXPENSE_KINDS, kind),
                dueDate: dueDate || null,
                paidDate: paid ? paidDate : null,
                amountCents: this.expenseCents
            }));
        },
        submitContribution() {
            const { id, expenseId, userId, date } = this.contributionForm;
            return this.run(() => this.save("contribution", {
                id, expenseId, userId, date, amountCents: this.contributionCents
            }));
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.finance__header,
.finance__line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px 14px;
}

.finance__header {
    margin-bottom: 10px;
}

.finance__title {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 24px;
    line-height: 1.2;
    font-variant-numeric: lining-nums;
}

.finance__btn {
    @include gala-pill(38px);
    flex: 0 0 auto;
    color: $gala-gold-light;
    cursor: pointer;

    &:hover {
        border-color: $gala-gold;
    }
}

.finance__summary {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px 16px;
    margin: 0;
    padding: 12px 14px;
    border-radius: $gala-radius;
    background: rgba(0, 0, 0, .22);

    dt {
        font-size: 13px;
        color: $gala-silver;
    }

    dd {
        margin: 0;
        font-size: 20px;
        font-weight: 500;
        line-height: 1.3;
        font-variant-numeric: lining-nums tabular-nums;

        &.is-negative {
            color: $gala-ko;
        }
    }

    .finance__note {
        font-size: 13px;
        font-weight: 400;
        color: $gala-muted;

        &.is-missing {
            color: $gala-warn;
        }
    }
}

.finance__remaining {
    grid-column: 1 / -1;
    padding-top: 10px;
    border-top: 1px solid rgba(226, 192, 107, .16);

    dd:not(.finance__note) {
        font-size: 26px;
        line-height: 1.2;
    }
}

.finance__list {
    list-style: none;
    padding: 0;
    margin: 4px 0 0;
}

.finance__expense {
    padding: 11px 0;

    & + & {
        border-top: 1px solid rgba(226, 192, 107, .16);
    }

    &.is-paid .finance__name,
    &.is-paid .finance__amount {
        color: $gala-muted;
    }
}

.finance__name {
    min-width: 0;
    overflow-wrap: anywhere;
}

.finance__amount {
    flex: 0 0 auto;
    font-weight: 500;
    font-variant-numeric: lining-nums tabular-nums;
}

.finance__meta {
    font-size: 13px;
    color: $gala-muted;

    .is-late {
        color: $gala-warn;
    }
}

.finance__link {
    color: $gala-gold;
    cursor: pointer;

    &:hover {
        color: $gala-gold-light;
    }
}

.finance__empty {
    margin: 14px 0 0;
    color: $gala-muted;
}

.finance__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 14px;
}

.finance__other-year {
    margin: 0;
    font-size: 14px;
    color: $gala-warn;
}
</style>
