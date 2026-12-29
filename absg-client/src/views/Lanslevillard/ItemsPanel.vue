<template>
  <section>
    <header class="items__header">
      <h3 class="items__title">
        À prévoir
      </h3>
      <button
        type="button"
        class="items__add"
        @click="edit(null)"
      >
        <v-icon size="12">
          fas fa-plus
        </v-icon>
        Ajouter une action
      </button>
    </header>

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
          @click="toggle(item)"
        >
          <v-icon size="12">
            {{ item.done ? 'fas fa-check' : '' }}
          </v-icon>
        </button>
        <button
          type="button"
          class="items__open"
          :aria-label="`Modifier : ${item.label}`"
          @click="edit(item)"
        >
          <span class="items__main">
            <span class="items__label">{{ item.label }}</span>
            <span class="items__kind">
              <v-icon size="11">{{ itemKind(item.kind).icon }}</v-icon>
              {{ itemKind(item.kind).label }}
            </span>
          </span>
          <span
            class="items__date"
            :class="{ 'is-late': isLate(item), 'is-empty': !item.dueDate }"
          >{{ dateLabel(item) }}</span>
          <span
            class="items__people"
            :class="{ 'is-empty': !item.assignees.length }"
          >{{ item.assignees.map(u => u.username).join(', ') || 'Personne pour l\'instant' }}</span>
        </button>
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
        <!-- Garde les colonnes alignées quand on ne peut pas supprimer -->
        <span
          v-else
          class="items__remove"
          aria-hidden="true"
        />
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

    <ItemEditor
      v-model="editor.open"
      :item="editor.item"
      :users="users"
      :saving="busy"
      @save="saveForm"
    />
  </section>
</template>

<script>
import { formatDay, itemKind, sortItems } from "../../middleware/lanslevillard";
import ItemEditor from "./ItemEditor.vue";

// Liste commune des actions : ce qu'il faut ramener, les travaux… avec une date et qui s'en charge
export default {
    name: "ItemsPanel",
    components: { ItemEditor },
    props: {
        items: { type: Array, required: true },
        users: { type: Array, required: true },
        today: { type: String, required: true },
        user: { type: Object, default: null },
        // Fonctions asynchrones qui renvoient true si l'enregistrement a réussi
        save: { type: Function, required: true },
        remove: { type: Function, required: true }
    },
    data: () => ({
        editor: { open: false, item: null },
        showDone: false,
        busy: false
    }),
    computed: {
        doneCount() {
            return this.items.filter(i => i.done).length;
        },
        visibleItems() {
            const todo = sortItems(this.items.filter(i => !i.done));
            return this.showDone ? [...todo, ...sortItems(this.items.filter(i => i.done))] : todo;
        }
    },
    methods: {
        itemKind,
        isLate(item) {
            return !item.done && !!item.dueDate && item.dueDate < this.today;
        },
        dateLabel(item) {
            if (!item.dueDate) {
                return "Sans date";
            }
            // L'année n'est écrite que si ce n'est pas celle en cours
            return formatDay(item.dueDate, { year: item.dueDate.substring(0, 4) !== this.today.substring(0, 4) });
        },
        canRemove(item) {
            return !!this.user && (item.author?.id === this.user.id || !!this.user.roles?.includes("admin"));
        },
        edit(item) {
            this.editor = { open: true, item };
        },
        async run(action) {
            this.busy = true;
            const ok = await action();
            this.busy = false;
            return ok;
        },
        toggle(item) {
            return this.run(() => this.save({
                id: item.id, label: item.label, kind: item.kind, dueDate: item.dueDate,
                assigneeIds: item.assignees.map(u => u.id), done: !item.done
            }));
        },
        async saveForm(form) {
            if (await this.run(() => this.save(form))) {
                this.editor.open = false;
            }
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.items__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 16px;
    margin-bottom: 8px;
}

.items__title {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 24px;
    line-height: 1.2;
}

.items__add {
    @include gala-pill(38px);
    color: $gala-gold-light;
    cursor: pointer;

    &:hover {
        border-color: $gala-gold;
    }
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

.items__open {
    flex: 1 1 auto;
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 3fr) minmax(0, 4fr);
    align-items: center;
    gap: 2px 16px;
    padding: 9px 0;
    text-align: left;
    color: $gala-ivory;
    cursor: pointer;

    &:hover .items__label {
        color: $gala-gold-light;
    }

    &:focus-visible {
        outline: 2px solid $gala-gold;
        outline-offset: 2px;
    }
}

.items__main {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.items__label,
.items__people {
    overflow-wrap: anywhere;
}

.items__kind {
    font-size: 13px;
    color: $gala-muted;

    .v-icon {
        margin-right: 3px;
    }
}

.items__date,
.items__people {
    font-size: 14px;
    color: $gala-silver;

    &.is-empty {
        color: $gala-muted;
    }
}

.items__date.is-late {
    color: $gala-warn;
}

.items__remove {
    flex: 0 0 auto;
    width: 32px;
    height: 40px;
    color: $gala-muted;
}

button.items__remove {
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

@include gala-phone {
    .items__open {
        grid-template-columns: auto minmax(0, 1fr);
    }

    .items__main {
        grid-column: 1 / -1;
    }
}
</style>
