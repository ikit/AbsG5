<template>
  <section>
    <header class="inventory__header">
      <h3 class="inventory__title">
        Inventaire
      </h3>
      <button
        type="button"
        class="inventory__add"
        @click="edit(null)"
      >
        <v-icon size="12">
          fas fa-plus
        </v-icon>
        Ajouter
      </button>
    </header>

    <p
      v-if="!inventory.length"
      class="inventory__empty"
    >
      Notez ici ce qu'il y a à l'Aiglon : draps, couettes, skis, raquettes, chaussures de rando…
    </p>
    <table
      v-else
      class="inventory__table"
    >
      <thead>
        <tr>
          <th scope="col">
            Quoi
          </th>
          <th
            scope="col"
            class="is-number"
          >
            Qté
          </th>
          <th scope="col">
            État
          </th>
          <th scope="col">
            Rangement
          </th>
          <th
            scope="col"
            class="inventory__notes"
          >
            Notes
          </th>
        </tr>
      </thead>
      <tbody
        v-for="group in groups"
        :key="group.label"
      >
        <tr class="inventory__group">
          <th
            colspan="5"
            scope="rowgroup"
          >
            <button
              type="button"
              :aria-expanded="isCollapsed(group) ? 'false' : 'true'"
              @click="toggle(group)"
            >
              <v-icon
                size="12"
                class="inventory__chevron"
                :class="{ 'is-collapsed': isCollapsed(group) }"
              >
                fas fa-chevron-down
              </v-icon>
              <v-icon size="14">
                {{ group.icon }}
              </v-icon>
              {{ group.label }}
              <small>{{ group.items.length }}</small>
            </button>
          </th>
        </tr>
        <template v-if="!isCollapsed(group)">
          <tr
            v-for="item in group.items"
            :key="item.id"
            class="inventory__item"
            @click="edit(item)"
          >
            <td>
              <button
                type="button"
                class="inventory__label"
                :aria-label="`Modifier : ${item.label}`"
                @click.stop="edit(item)"
              >
                {{ item.label }}
              </button>
              <!-- Sur téléphone, à la place de la colonne des notes -->
              <span
                v-if="item.notes"
                class="inventory__inline-notes"
              >{{ item.notes }}</span>
            </td>
            <td class="is-number">
              {{ item.quantity }}
            </td>
            <td
              class="inventory__state"
              :class="`is-${item.state}`"
            >
              {{ labelOf(states, item.state) }}
            </td>
            <td>{{ item.location }}</td>
            <td class="inventory__notes">
              {{ item.notes }}
            </td>
          </tr>
        </template>
      </tbody>
    </table>

    <FormDialog
      v-model="open"
      :title="form.id ? 'Modifier' : 'Ajouter à l\'inventaire'"
      :can-save="canSave"
      :saving="busy"
      :removable="canRemove"
      remove-question="Retirer de l'inventaire ?"
      @save="submit()"
      @remove="run(() => remove('inventory', form.id))"
    >
      <v-select
        v-model="form.category"
        :items="categories"
        item-title="label"
        item-value="value"
        label="Catégorie"
        variant="outlined"
        hide-details
      />
      <v-text-field
        v-model="form.label"
        label="Quoi"
        placeholder="Draps 140, skis, raquettes…"
        maxlength="200"
        variant="outlined"
        hide-details
      />
      <div class="form-row">
        <v-text-field
          v-model.number="form.quantity"
          type="number"
          min="1"
          max="999"
          label="Quantité"
          variant="outlined"
          hide-details
        />
        <v-select
          v-model="form.state"
          :items="states"
          item-title="label"
          item-value="value"
          label="État"
          variant="outlined"
          hide-details
        />
      </div>
      <v-select
        v-model="form.location"
        :items="locations"
        label="Lieu de rangement"
        clearable
        variant="outlined"
        hide-details
      />
      <v-textarea
        v-model="form.notes"
        label="Notes"
        placeholder="Notes facultatives"
        persistent-placeholder
        maxlength="1000"
        rows="2"
        auto-grow
        variant="outlined"
        hide-details
      />
    </FormDialog>
  </section>
</template>

<script>
import {
    INVENTORY_CATEGORIES, INVENTORY_LOCATIONS, INVENTORY_STATES, inventoryGroups, labelOf
} from "../../middleware/lanslevillard";
import FormDialog from "./FormDialog.vue";

// Ce qu'il y a dans l'appartement : un tableau dont les lignes sont groupées par catégorie, à replier ou déplier
export default {
    name: "InventoryPanel",
    components: { FormDialog },
    props: {
        inventory: { type: Array, required: true },
        user: { type: Object, default: null },
        // Fonctions asynchrones qui renvoient true si c'est enregistré
        save: { type: Function, required: true },
        remove: { type: Function, required: true }
    },
    data: () => ({
        categories: INVENTORY_CATEGORIES,
        locations: INVENTORY_LOCATIONS,
        states: INVENTORY_STATES,
        collapsed: [], // catégories repliées
        open: false,
        busy: false,
        form: {}
    }),
    computed: {
        groups() {
            return inventoryGroups(this.inventory);
        },
        canSave() {
            const { category, label, quantity } = this.form;
            return !!category && !!label?.trim() && Number.isInteger(quantity) && quantity > 0;
        },
        canRemove() {
            return !!this.form.id && !!this.user
                && (this.form.author?.id === this.user.id || !!this.user.roles?.includes("admin"));
        }
    },
    methods: {
        labelOf,
        isCollapsed(group) {
            return this.collapsed.includes(group.value);
        },
        toggle(group) {
            this.collapsed = this.isCollapsed(group)
                ? this.collapsed.filter(value => value !== group.value)
                : [...this.collapsed, group.value];
        },
        edit(item) {
            // Une ancienne catégorie ou un ancien rangement n'est plus dans les listes : à choisir de nouveau
            this.form = item
                ? {
                    ...item,
                    category: INVENTORY_CATEGORIES.some(c => c.value === item.category) ? item.category : null,
                    location: INVENTORY_LOCATIONS.includes(item.location) ? item.location : null
                }
                : { category: "linen", label: "", quantity: 1, state: "good", location: null, notes: "" };
            this.open = true;
        },
        async run(action) {
            this.busy = true;
            if (await action()) {
                this.open = false;
            }
            this.busy = false;
        },
        submit() {
            return this.run(() => this.save("inventory", this.form));
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.inventory__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 10px;
}

.inventory__title {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 24px;
    line-height: 1.2;
}

.inventory__add {
    @include gala-pill(38px);
    color: $gala-gold-light;
    cursor: pointer;

    &:hover {
        border-color: $gala-gold;
    }
}

.inventory__empty {
    margin: 0;
    color: $gala-muted;
}

.inventory__table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
    text-align: left;

    thead th {
        padding: 6px 8px;
        font-size: 13px;
        font-weight: 400;
        color: $gala-muted;
    }

    td {
        padding: 9px 8px;
        vertical-align: top;
        overflow-wrap: anywhere;
    }

    .is-number {
        text-align: right;
        font-variant-numeric: lining-nums tabular-nums;
    }

    .inventory__state {
        white-space: nowrap;
    }

    .is-worn {
        color: $gala-warn;
    }

    .is-replace {
        color: $gala-ko;
    }
}

.inventory__group {
    border-top: 1px solid rgba(226, 192, 107, .16);
    background: rgba(0, 0, 0, .22);

    button {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: 42px;
        padding: 0 8px;
        font-family: $gala-font-serif;
        font-weight: 600;
        font-size: 18px;
        color: $gala-ivory;
        cursor: pointer;

        &:hover {
            color: $gala-gold-light;
        }

        &:focus-visible {
            outline: 2px solid $gala-gold;
            outline-offset: -2px;
        }
    }

    .v-icon {
        width: 18px;
        color: $gala-gold;
    }

    small {
        font-family: $gala-font-sans;
        font-size: 13px;
        font-weight: 400;
        color: $gala-muted;
    }
}

.inventory__chevron {
    transition: transform .15s;

    &.is-collapsed {
        transform: rotate(-90deg);
    }
}

.inventory__item {
    border-top: 1px solid rgba(226, 192, 107, .16);
    cursor: pointer;

    &:hover {
        background: rgba(226, 192, 107, .06);
    }
}

.inventory__label {
    text-align: left;
    color: $gala-ivory;
    cursor: pointer;

    &:focus-visible {
        outline: 2px solid $gala-gold;
        outline-offset: 2px;
    }
}

.inventory__notes {
    color: $gala-silver;
    white-space: pre-line;
}

.inventory__inline-notes {
    display: none;
}

@include gala-phone {
    .inventory__table {
        font-size: 14px;

        thead th,
        td {
            padding-left: 5px;
            padding-right: 5px;
        }
    }

    .inventory__table .inventory__notes {
        display: none;
    }

    .inventory__inline-notes {
        display: block;
        font-size: 13px;
        color: $gala-muted;
        white-space: pre-line;
    }
}
</style>
