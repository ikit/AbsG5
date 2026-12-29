<template>
  <section>
    <header class="finance__header">
      <h3 class="finance__title">
        Finances
      </h3>
      <button
        type="button"
        class="finance__btn"
        @click="editExpense(null)"
      >
        <v-icon size="12">
          fas fa-plus
        </v-icon>
        Ajouter une dépense
      </button>
    </header>

    <div class="finance__pot">
      <div>
        <span class="finance__pot-label">Dans le pot commun</span>
        <strong
          class="finance__balance"
          :class="{ 'is-negative': balance < 0 }"
        >{{ formatEuros(balance) }}</strong>
      </div>
      <button
        type="button"
        class="finance__btn"
        @click="editContribution(null, null)"
      >
        Verser au pot
      </button>
    </div>
    <ul
      v-if="freeContributions.length"
      class="finance__people"
    >
      <li
        v-for="entry in freeContributions"
        :key="entry.id"
      >
        <button
          type="button"
          :disabled="!canEditContribution(entry)"
          @click="editContribution(entry)"
        >
          {{ contributionLabel(entry) }}
        </button>
      </li>
    </ul>

    <ul
      v-if="visibleExpenses.length"
      class="finance__list"
    >
      <li
        v-for="expense in visibleExpenses"
        :key="expense.id"
        class="finance__expense"
        :class="{ 'is-paid': expense.paid }"
      >
        <div class="finance__line">
          <span class="finance__name">{{ expense.label }}</span>
          <strong class="finance__amount">{{ formatEuros(expense.amountCents) }}</strong>
        </div>
        <div class="finance__meta">
          <span>{{ labelOf(kinds, expense.kind) }}<template v-if="expense.paid">, payée</template><template v-else-if="expense.dueDate">, à payer avant le
            <span :class="{ 'is-late': expense.dueDate < today }">{{ formatDay(expense.dueDate, { year: true }) }}</span></template></span>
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
        <template v-if="!expense.paid">
          <div
            class="finance__bar"
            role="progressbar"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="percent(expense)"
            :aria-label="`Réuni pour ${expense.label}`"
          >
            <span :style="{ width: `${percent(expense)}%` }" />
          </div>
          <div class="finance__line finance__progress">
            <span>
              {{ formatEuros(expense.collected) }} réunis<template v-if="expense.missing">, il manque {{ formatEuros(expense.missing) }}</template><template v-else>, c'est complet</template>
            </span>
            <button
              type="button"
              class="finance__btn"
              :aria-label="`Je participe : ${expense.label}`"
              @click="editContribution(null, expense)"
            >
              Je participe
            </button>
          </div>
        </template>
        <ul
          v-if="expense.contributions.length"
          class="finance__people"
        >
          <li
            v-for="entry in expense.contributions"
            :key="entry.id"
          >
            <button
              type="button"
              :disabled="!canEditContribution(entry)"
              @click="editContribution(entry)"
            >
              {{ contributionLabel(entry) }}
            </button>
          </li>
        </ul>
      </li>
    </ul>
    <p
      v-else
      class="finance__empty"
    >
      Aucune dépense à couvrir. Ajoutez l'impôt foncier, une réparation, l'entretien…
    </p>
    <button
      v-if="paidCount"
      type="button"
      class="finance__link finance__toggle"
      @click="showPaid = !showPaid"
    >
      {{ showPaid ? 'Masquer les dépenses payées' : `Voir les dépenses payées (${paidCount})` }}
    </button>

    <FormDialog
      v-model="expenseOpen"
      :title="expenseForm.id ? 'Modifier la dépense' : 'Nouvelle dépense'"
      :can-save="!!expenseForm.label?.trim() && !!expenseCents"
      :saving="busy"
      :removable="!!expenseForm.id"
      remove-question="Supprimer ? Les versements resteront dans le pot."
      @save="submitExpense()"
      @remove="run(() => remove('expense', expenseForm.id))"
    >
      <v-text-field
        v-model="expenseForm.label"
        label="Dépense"
        placeholder="Impôt foncier 2027, réparation du chauffe-eau…"
        maxlength="200"
        variant="outlined"
        hide-details
      />
      <v-select
        v-model="expenseForm.kind"
        :items="kinds"
        item-title="label"
        item-value="value"
        label="Type"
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
        v-if="expenseForm.id"
        v-model="expenseForm.paid"
        label="Payée : le montant est retiré du pot"
        color="primary"
        hide-details
      />
    </FormDialog>

    <FormDialog
      v-model="contributionOpen"
      :title="contributionForm.id ? 'Modifier la participation' : 'Participer'"
      :can-save="!!contributionCents && !!contributionForm.date && !!contributionForm.userId"
      :saving="busy"
      :removable="!!contributionForm.id"
      remove-question="Supprimer cette participation ?"
      @save="submitContribution()"
      @remove="run(() => remove('contribution', contributionForm.id))"
    >
      <v-select
        v-model="contributionForm.expenseId"
        :items="targets"
        item-title="label"
        item-value="id"
        label="Pour"
        variant="outlined"
        hide-details
      />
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
    </FormDialog>
  </section>
</template>

<script>
import {
    EXPENSE_KINDS, expensesWithProgress, formatDay, formatEuros, labelOf, parseEuros, potBalance
} from "../../middleware/lanslevillard";
import FormDialog from "./FormDialog.vue";

// Montant tel qu'on le saisit : « 1234,50 »
const toInput = cents => (cents / 100).toFixed(cents % 100 ? 2 : 0).replace(".", ",");

// Les comptes de l'appartement : dépenses à couvrir, ce que chacun y met, et ce qu'il reste dans le pot commun
export default {
    name: "FinancePanel",
    components: { FormDialog },
    props: {
        expenses: { type: Array, required: true },
        contributions: { type: Array, required: true },
        users: { type: Array, required: true },
        user: { type: Object, default: null },
        today: { type: String, required: true },
        // Fonctions asynchrones qui renvoient true si c'est enregistré
        save: { type: Function, required: true },
        remove: { type: Function, required: true }
    },
    data: () => ({
        kinds: EXPENSE_KINDS,
        showPaid: false,
        busy: false,
        expenseOpen: false,
        expenseForm: {},
        contributionOpen: false,
        contributionForm: {}
    }),
    computed: {
        balance() {
            return potBalance(this.expenses, this.contributions);
        },
        progress() {
            return expensesWithProgress(this.expenses, this.contributions);
        },
        paidCount() {
            return this.expenses.filter(e => e.paid).length;
        },
        visibleExpenses() {
            const paid = this.showPaid ? this.progress.filter(e => e.paid).reverse() : [];
            return [...this.progress.filter(e => !e.paid), ...paid];
        },
        freeContributions() {
            return this.contributions.filter(c => !c.expenseId);
        },
        expenseCents() {
            return parseEuros(this.expenseForm.amount);
        },
        contributionCents() {
            return parseEuros(this.contributionForm.amount);
        },
        // Dépenses à couvrir, plus celle déjà choisie même si elle est payée
        targets() {
            const open = this.progress.filter(e => !e.paid || e.id === this.contributionForm.expenseId);
            return [{ id: null, label: "Le pot commun, sans objet précis" }, ...open];
        },
        // La personne déjà choisie reste proposée même si son compte a été désactivé
        people() {
            const current = this.contributionForm.user;
            return current && !this.users.some(u => u.id === current.id) ? [...this.users, current] : this.users;
        }
    },
    methods: {
        formatDay,
        formatEuros,
        labelOf,
        percent(expense) {
            return Math.min(Math.floor(expense.collected / expense.amountCents * 100), 100);
        },
        contributionLabel(entry) {
            return `${entry.user?.username ?? "?"} ${formatEuros(entry.amountCents)}`;
        },
        isOwner(entry) {
            return !!this.user && (entry.author?.id === this.user.id || !!this.user.roles?.includes("admin"));
        },
        canEditContribution(entry) {
            return this.isOwner(entry) || (!!this.user && entry.user?.id === this.user.id);
        },
        editExpense(expense) {
            this.expenseForm = expense
                ? {
                    id: expense.id, label: expense.label, kind: expense.kind, dueDate: expense.dueDate,
                    paid: expense.paid, amount: toInput(expense.amountCents)
                }
                : { label: "", kind: "tax", amount: "", dueDate: null, paid: false };
            this.expenseOpen = true;
        },
        editContribution(entry, expense) {
            this.contributionForm = entry
                ? {
                    id: entry.id, expenseId: entry.expenseId, userId: entry.user?.id ?? null, user: entry.user,
                    amount: toInput(entry.amountCents), date: entry.date
                }
                : { expenseId: expense?.id ?? null, userId: this.user?.id ?? null, amount: "", date: this.today };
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
            const { id, label, kind, dueDate, paid } = this.expenseForm;
            return this.run(() => this.save("expense", {
                id, label, kind, paid, dueDate: dueDate || null, amountCents: this.expenseCents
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
.finance__pot,
.finance__line,
.finance__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px 14px;
}

.finance__header {
    flex-wrap: wrap;
    margin-bottom: 10px;
}

.finance__title {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 24px;
    line-height: 1.2;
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

.finance__pot {
    padding: 12px 14px;
    border-radius: $gala-radius;
    background: rgba(0, 0, 0, .22);
}

.finance__pot-label {
    display: block;
    font-size: 13px;
    color: $gala-silver;
}

.finance__balance {
    font-size: 26px;
    font-weight: 500;
    line-height: 1.2;
    font-variant-numeric: lining-nums tabular-nums;

    &.is-negative {
        color: $gala-ko;
    }
}

.finance__list {
    list-style: none;
    padding: 0;
    margin: 6px 0 0;
}

.finance__expense {
    padding: 14px 0;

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

.finance__bar {
    height: 6px;
    margin: 10px 0 8px;
    border-radius: 3px;
    background: rgba(0, 0, 0, .35);
    overflow: hidden;

    span {
        display: block;
        height: 100%;
        border-radius: 3px;
        background: $gala-gold;
    }
}

.finance__progress {
    font-size: 14px;
    color: $gala-silver;
}

.finance__people {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    list-style: none;
    padding: 0;
    margin: 10px 0 0;

    button {
        min-height: 30px;
        padding: 0 11px;
        border-radius: 999px;
        background: rgba(0, 0, 0, .25);
        font-size: 13px;
        color: $gala-ivory;
        cursor: pointer;

        &:hover:not(:disabled) {
            color: $gala-gold-light;
        }

        &:disabled {
            cursor: default;
        }
    }
}

.finance__empty {
    margin: 14px 0 0;
    color: $gala-muted;
}

.finance__toggle {
    margin-top: 8px;
    font-size: 14px;
}
</style>
