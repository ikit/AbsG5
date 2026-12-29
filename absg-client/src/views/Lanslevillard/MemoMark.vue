<template>
  <button
    type="button"
    class="memo-mark"
    :title="description"
    :aria-label="description"
    @click.stop="onClick"
  >
    <v-icon class="memo-mark__icon">
      {{ memoIcon(mark.memos[0].icon).icon }}
    </v-icon>
    <span
      v-if="several"
      class="memo-mark__count"
    >{{ mark.memos.length }}</span>
    <v-menu
      v-if="several"
      v-model="menu"
      activator="parent"
      :open-on-click="false"
      max-width="320"
    >
      <ul class="memo-menu">
        <li
          v-for="memo in mark.memos"
          :key="memo.id"
        >
          <button
            type="button"
            @click="choose(memo)"
          >
            <v-icon size="14">
              {{ memoIcon(memo.icon).icon }}
            </v-icon>
            <span>{{ memo.text }}</span>
          </button>
        </li>
      </ul>
    </v-menu>
  </button>
</template>

<script>
import { formatDay, memoIcon } from "../../middleware/lanslevillard";

// Les mémos d'un jour : une icône, qui ouvre le mémo ou, s'il y en a plusieurs, la liste où choisir.
// Le parent place l'icône.
export default {
    name: "MemoMark",
    props: {
        // Voir memoMarks()
        mark: { type: Object, required: true }
    },
    emits: ["open"],
    data: () => ({ menu: false }),
    computed: {
        several() {
            return this.mark.memos.length > 1;
        },
        description() {
            const texts = this.mark.memos.map(m => m.people ? `${m.text} (${m.people})` : m.text);
            return `${formatDay(this.mark.memos[0].date)} : ${texts.join("\n")}`;
        }
    },
    methods: {
        memoIcon,
        onClick() {
            if (this.several) {
                this.menu = !this.menu;
            } else {
                this.$emit("open", this.mark.memos[0]);
            }
        },
        choose(memo) {
            this.menu = false;
            this.$emit("open", memo);
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

// Le parent fixe --mark-size
.memo-mark {
    position: absolute;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--mark-size);
    height: var(--mark-size);
    border-radius: 50%;
    background: #26272b;
    border: 1px solid $gala-gold;
    color: $gala-gold-light;
    cursor: pointer;

    &:hover {
        background: $gala-gold;
        color: $gala-btn-text;
        z-index: 1;
    }

    &:focus-visible {
        outline: 2px solid $gala-ivory;
        outline-offset: 1px;
        z-index: 1;
    }
}

.memo-mark__icon.v-icon {
    font-size: calc(var(--mark-size) * .52);
}

.memo-mark__count {
    position: absolute;
    top: -5px;
    right: -6px;
    min-width: 14px;
    height: 14px;
    padding: 0 3px;
    border-radius: 7px;
    background: $gala-gold;
    color: $gala-btn-text;
    font-size: 10px;
    font-weight: 700;
    line-height: 14px;
}

.memo-menu {
    list-style: none;
    margin: 0;
    padding: 6px 0;
    border-radius: $gala-radius;
    border: 1px solid rgba(226, 192, 107, .4);
    background: #26272b;
    color: $gala-ivory;
    overflow-y: auto;

    button {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 44px;
        padding: 6px 14px;
        text-align: left;
        cursor: pointer;

        &:hover,
        &:focus-visible {
            background: rgba(226, 192, 107, .14);
        }
    }

    span {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
        overflow-wrap: anywhere;
    }

    .v-icon {
        color: $gala-gold;
    }
}
</style>
