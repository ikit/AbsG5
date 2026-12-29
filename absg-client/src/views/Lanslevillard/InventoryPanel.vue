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
      Notez ici ce qu'il y a à l'Aiglon : linge, matériel de cuisine, vêtements laissés à la cave…
    </p>
    <template v-else>
      <div
        class="inventory__filters"
        role="group"
        aria-label="Catégorie affichée"
      >
        <button
          v-for="tab in tabs"
          :key="tab.value ?? 'all'"
          type="button"
          :class="{ 'is-active': category === tab.value }"
          :aria-pressed="category === tab.value ? 'true' : 'false'"
          @click="category = tab.value"
        >
          {{ tab.label }} <small>{{ tab.count }}</small>
        </button>
      </div>

      <div
        v-for="group in groups"
        :key="group.value"
        class="inventory__group"
      >
        <h4 class="inventory__category">
          <v-icon size="13">
            {{ group.icon }}
          </v-icon>
          {{ group.label }}
        </h4>
        <ul class="inventory__list">
          <li
            v-for="item in group.items"
            :key="item.id"
          >
            <button
              type="button"
              class="inventory__item"
              :aria-label="`Modifier : ${item.label}`"
              @click="edit(item)"
            >
              <span class="inventory__main">
                <span class="inventory__label">{{ item.label }}</span>
                <span
                  v-if="details(item)"
                  class="inventory__meta"
                >{{ details(item) }}</span>
              </span>
              <span
                v-if="item.family"
                class="inventory__family"
                :style="{ color: stayKind(item.family).color }"
              >{{ stayKind(item.family).label }}</span>
              <span
                class="inventory__state"
                :class="`is-${item.state}`"
              >{{ labelOf(states, item.state) }}</span>
            </button>
          </li>
        </ul>
      </div>
    </template>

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
        :placeholder="isClothing ? 'Combinaison de ski, chaussures de rando…' : 'Four à raclette, draps 140, nappe…'"
        maxlength="200"
        variant="outlined"
        hide-details
      />
      <v-select
        v-if="isClothing"
        v-model="form.family"
        :items="families"
        item-title="label"
        item-value="value"
        label="À quelle famille"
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
      <v-combobox
        v-model="form.location"
        :items="locations"
        label="Rangé où (facultatif)"
        maxlength="120"
        variant="outlined"
        hide-details
      />
      <v-textarea
        v-model="form.notes"
        label="Précisions (facultatif)"
        :placeholder="isClothing ? 'Taille, couleur…' : 'Dimensions, ce qui ne marche plus…'"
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
import { FAMILIES, INVENTORY_CATEGORIES, INVENTORY_STATES, labelOf, stayKind } from "../../middleware/lanslevillard";
import FormDialog from "./FormDialog.vue";

const PLACES = ["Cave", "Armoire de l'entrée", "Armoire de la chambre", "Cuisine"];

// Ce qu'il y a dans l'appartement : matériel commun, et vêtements que chaque famille y laisse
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
        states: INVENTORY_STATES,
        families: FAMILIES,
        category: null, // null = tout
        open: false,
        busy: false,
        form: {}
    }),
    computed: {
        tabs() {
            const counted = INVENTORY_CATEGORIES
                .map(c => ({ ...c, count: this.inventory.filter(i => i.category === c.value).length }))
                .filter(c => c.count || c.value === this.category);
            return [{ value: null, label: "Tout", count: this.inventory.length }, ...counted];
        },
        groups() {
            return INVENTORY_CATEGORIES
                .filter(c => !this.category || c.value === this.category)
                .map(c => ({
                    ...c,
                    // Les vêtements sont regroupés par famille
                    items: this.inventory
                        .filter(i => i.category === c.value)
                        .sort((a, b) => (a.family ?? "").localeCompare(b.family ?? "") || a.label.localeCompare(b.label, "fr"))
                }))
                .filter(c => c.items.length);
        },
        // Les rangements déjà utilisés, puis quelques propositions
        locations() {
            return [...new Set([...this.inventory.map(i => i.location).filter(Boolean), ...PLACES])];
        },
        isClothing() {
            return this.form.category === "clothing";
        },
        canSave() {
            const { label, quantity, family } = this.form;
            return !!label?.trim() && Number.isInteger(quantity) && quantity > 0 && (!this.isClothing || !!family);
        },
        canRemove() {
            return !!this.form.id && !!this.user
                && (this.form.author?.id === this.user.id || !!this.user.roles?.includes("admin"));
        }
    },
    methods: {
        labelOf,
        stayKind,
        details(item) {
            const count = item.quantity > 1 ? `${item.quantity} exemplaires` : null;
            return [count, item.location, item.notes].filter(Boolean).join(", ");
        },
        edit(item) {
            const family = FAMILIES.some(f => f.value === this.user?.rootFamily) ? this.user.rootFamily : null;
            this.form = item
                ? { ...item, family: item.family ?? family }
                : { category: this.category ?? "linen", label: "", quantity: 1, state: "good", location: null, family, notes: "" };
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

.inventory__filters {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;

    button {
        min-height: 34px;
        padding: 0 12px;
        border-radius: 999px;
        border: 1px solid $gala-border-soft;
        font-size: 14px;
        color: $gala-silver;
        cursor: pointer;

        &:hover {
            color: $gala-gold-light;
        }

        &.is-active {
            background: $gala-gold;
            border-color: $gala-gold;
            color: $gala-btn-text;
        }

        &:focus-visible {
            outline: 2px solid $gala-ivory;
            outline-offset: 2px;
        }
    }

    small {
        margin-left: 3px;
        opacity: .75;
    }
}

.inventory__category {
    margin: 18px 0 2px;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 18px;
    color: $gala-silver;

    .v-icon {
        width: 20px;
        margin-right: 4px;
        color: $gala-gold;
    }
}

.inventory__list {
    list-style: none;
    padding: 0;
    margin: 0;

    li + li {
        border-top: 1px solid rgba(226, 192, 107, .16);
    }
}

.inventory__item {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    min-height: 44px;
    padding: 7px 0;
    text-align: left;
    color: $gala-ivory;
    cursor: pointer;

    &:hover .inventory__label {
        color: $gala-gold-light;
    }

    &:focus-visible {
        outline: 2px solid $gala-gold;
        outline-offset: 2px;
    }
}

.inventory__main {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    overflow-wrap: anywhere;
}

.inventory__meta {
    font-size: 13px;
    color: $gala-muted;
}

.inventory__family,
.inventory__state {
    flex: 0 0 auto;
    font-size: 13px;
}

.inventory__state {
    width: 82px;
    text-align: right;
    color: $gala-silver;

    &.is-worn {
        color: $gala-warn;
    }

    &.is-replace {
        color: $gala-ko;
    }
}

@include gala-phone {
    .inventory__item {
        gap: 10px;
    }
}
</style>
