<template>
  <section>
    <h3 class="items__title">
      À prévoir
    </h3>

    <ul
      v-if="visibleItems.length"
      class="items__list"
    >
      <li
        v-for="item in visibleItems"
        :key="item.id"
        class="items__item"
        :class="{ 'is-done': item.done }"
      >
        <button
          type="button"
          class="items__check"
          role="checkbox"
          :aria-checked="item.done ? 'true' : 'false'"
          :aria-label="`Fait : ${item.label}`"
          :disabled="busy"
          @click="update(item, { done: !item.done })"
        >
          <v-icon size="12">
            {{ item.done ? 'fas fa-check' : '' }}
          </v-icon>
        </button>
        <div class="items__text">
          <span class="items__label">{{ item.label }}</span>
          <span class="items__meta">
            <v-icon size="11">{{ itemKind(item.kind).icon }}</v-icon>
            {{ itemKind(item.kind).label }}<template v-if="item.author">, demandé par {{ item.author.username }}</template>
          </span>
        </div>
        <select
          class="items__stay"
          :value="item.stayId ?? ''"
          :disabled="busy"
          :aria-label="`Qui s'occupe de : ${item.label}`"
          @change="update(item, { stayId: Number($event.target.value) || null })"
        >
          <option value="">
            Qui s'en occupe ?
          </option>
          <option
            v-for="stay in stayOptions(item)"
            :key="stay.id"
            :value="stay.id"
          >
            {{ stay.title }}, {{ formatRange(stay) }}
          </option>
        </select>
        <button
          v-if="canRemove(item)"
          type="button"
          class="items__remove"
          :aria-label="`Supprimer : ${item.label}`"
          :disabled="busy"
          @click="run(() => remove(item))"
        >
          <v-icon size="14">
            fas fa-times
          </v-icon>
        </button>
      </li>
    </ul>
    <p
      v-else
      class="items__empty"
    >
      Rien à prévoir pour l'instant : ajoutez ce qu'il faut ramener ou réparer.
    </p>

    <button
      v-if="doneCount"
      type="button"
      class="items__toggle"
      @click="showDone = !showDone"
    >
      {{ showDone ? 'Masquer ce qui est fait' : `Voir ce qui est fait (${doneCount})` }}
    </button>

    <form
      class="items__form"
      @submit.prevent="add()"
    >
      <select
        v-model="draft.kind"
        class="items__kind"
        aria-label="Type"
      >
        <option
          v-for="kind in kinds"
          :key="kind.value"
          :value="kind.value"
        >
          {{ kind.label }}
        </option>
      </select>
      <input
        v-model="draft.label"
        type="text"
        maxlength="200"
        class="items__input"
        placeholder="Ampoules, réparer le volet…"
        aria-label="Ce qu'il faut prévoir"
      >
      <button
        type="submit"
        class="items__add"
        :disabled="!draft.label.trim() || busy"
      >
        Ajouter
      </button>
    </form>
  </section>
</template>

<script>
import { ITEM_KINDS, formatRange, itemKind } from "../../middleware/lanslevillard";

// Liste commune : ce qu'il faut ramener, les travaux… Chaque ligne peut être confiée à un séjour.
export default {
    name: "ItemsPanel",
    props: {
        items: { type: Array, required: true },
        stays: { type: Array, required: true },
        today: { type: String, required: true },
        user: { type: Object, default: null },
        // Fonctions asynchrones qui renvoient true si l'enregistrement a réussi
        save: { type: Function, required: true },
        remove: { type: Function, required: true }
    },
    data: () => ({
        kinds: ITEM_KINDS,
        draft: { kind: "bring", label: "" },
        showDone: false,
        busy: false
    }),
    computed: {
        doneCount() {
            return this.items.filter(i => i.done).length;
        },
        visibleItems() {
            const todo = this.items.filter(i => !i.done);
            return this.showDone ? [...todo, ...this.items.filter(i => i.done)] : todo;
        }
    },
    methods: {
        formatRange,
        itemKind,
        // Les séjours à venir ou en cours, plus celui déjà choisi
        stayOptions(item) {
            return this.stays.filter(s => s.endDate >= this.today || s.id === item.stayId);
        },
        canRemove(item) {
            return !!this.user && (item.author?.id === this.user.id || !!this.user.roles?.includes("admin"));
        },
        async run(action) {
            this.busy = true;
            const ok = await action();
            this.busy = false;
            return ok;
        },
        update(item, changes) {
            return this.run(() => this.save({ ...item, ...changes }));
        },
        async add() {
            if (await this.run(() => this.save({ ...this.draft }))) {
                this.draft.label = "";
            }
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.items__title {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 24px;
    line-height: 1.2;
    margin-bottom: 8px;
}

.items__list {
    list-style: none;
    padding: 0;
    margin: 0;
}

.items__item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 9px 0;

    & + & {
        border-top: 1px solid rgba(226, 192, 107, .16);
    }

    &.is-done .items__label {
        color: $gala-muted;
        text-decoration: line-through;
    }
}

.items__check {
    flex: 0 0 auto;
    width: 24px;
    height: 24px;
    border-radius: 5px;
    border: 1px solid $gala-gold;
    color: $gala-gold;
    cursor: pointer;
    position: relative;

    // Zone de toucher agrandie
    &::after {
        content: '';
        position: absolute;
        inset: -10px;
    }
}

.items__text {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
}

.items__label {
    overflow-wrap: anywhere;
}

.items__meta {
    font-size: 13px;
    color: $gala-muted;

    .v-icon {
        margin-right: 3px;
    }
}

.items__stay,
.items__kind,
.items__input {
    height: 40px;
    padding: 0 10px;
    border-radius: $gala-radius;
    border: 1px solid $gala-field-border;
    background: $gala-field-bg;
    color: $gala-ivory;
    color-scheme: dark;
    font-size: 14px;

    &:focus-visible {
        outline: 1px solid $gala-gold;
    }
}

// Flèche des listes déroulantes (la remise à zéro de Vuetify retire celle du navigateur)
.items__stay,
.items__kind {
    padding-right: 28px;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23e2c06b' stroke-width='1.5'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 10px center;
    background-size: 10px;
}

.items__stay {
    flex: 0 1 230px;
    min-width: 0;
    text-overflow: ellipsis;
}

.items__remove {
    flex: 0 0 auto;
    width: 32px;
    height: 40px;
    color: $gala-muted;
    cursor: pointer;

    &:hover {
        color: $gala-ko;
    }
}

.items__empty {
    margin: 0;
    color: $gala-muted;
}

.items__toggle {
    margin-top: 8px;
    font-size: 14px;
    color: $gala-gold;
    cursor: pointer;
}

.items__form {
    display: flex;
    gap: 8px;
    margin-top: 14px;
}

.items__input {
    flex: 1 1 auto;
    min-width: 0;

    &::placeholder {
        color: $gala-muted;
        opacity: 1;
    }
}

.items__add {
    @include gala-btn-secondary;
    letter-spacing: .06em;
    text-transform: none;
    font-size: 16px;
    padding: 0 18px;
    color: $gala-gold-light;
    cursor: pointer;

    &:disabled {
        opacity: .45;
        cursor: default;
    }
}

@include gala-phone {
    .items__item {
        flex-wrap: wrap;
    }

    .items__text {
        flex: 1 1 60%;
    }

    .items__stay {
        order: 1;
        flex: 1 1 100%;
        margin-left: 36px;
        font-size: 16px;
    }

    // 16 px : évite le zoom automatique d'iOS dans les champs
    .items__kind,
    .items__input {
        font-size: 16px;
    }

    .items__form {
        flex-wrap: wrap;
    }

    .items__input {
        flex: 1 1 100%;
        order: -1;
    }

    .items__kind {
        flex: 1 1 auto;
    }
}
</style>
