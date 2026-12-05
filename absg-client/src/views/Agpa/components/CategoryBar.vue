<template>
  <div class="cat-bar">
    <div class="cat-bar__inner">
      <div class="cat-bar__nav">
        <button
          type="button"
          class="gala-icon-btn cat-bar__arrow"
          aria-label="Catégorie précédente"
          title="Catégorie précédente"
          :disabled="disabled"
          @click="$emit('prev')"
        >
          <v-icon size="15">
            fas fa-chevron-left
          </v-icon>
        </button>

        <v-menu location="bottom center">
          <template #activator="{ props }">
            <button
              type="button"
              class="cat-bar__pill"
              v-bind="props"
              :disabled="disabled || !current"
            >
              <span class="cat-bar__pill-icon">
                <img
                  v-if="current && current.id > 0"
                  :src="`/img/agpa/cupesMaxi/c${current.id}.png`"
                  alt=""
                  class="cat-bar__cup"
                >
                <v-icon
                  v-else
                  size="20"
                >fas fa-list-ul</v-icon>
              </span>
              <span class="cat-bar__pill-text">
                <span
                  class="cat-bar__name"
                  :class="current && current.id > 0 ? `gala-cat-${current.id}` : 'cat-bar__name--neutral'"
                >{{ current ? current.title : '' }}</span>
                <span class="cat-bar__sub">{{ subtitle }}</span>
              </span>
              <v-icon
                size="12"
                class="cat-bar__caret"
              >
                fas fa-chevron-down
              </v-icon>
            </button>
          </template>
          <v-list class="cat-bar__menu">
            <v-list-item
              v-for="item in items"
              :key="item.id"
              :active="current && item.id === current.id"
              @click="$emit('select', item.id)"
            >
              <template #prepend>
                <img
                  v-if="item.id > 0"
                  :src="`/img/agpa/cupesMaxi/c${item.id}.png`"
                  alt=""
                  class="cat-bar__menu-cup"
                >
                <v-icon
                  v-else
                  size="16"
                  class="cat-bar__menu-icon"
                >
                  fas fa-list-ul
                </v-icon>
              </template>
              <v-list-item-title
                class="cat-bar__menu-title"
                :class="item.id > 0 ? `gala-cat-${item.id}` : ''"
              >
                {{ item.title }}
              </v-list-item-title>
            </v-list-item>
          </v-list>
        </v-menu>

        <button
          type="button"
          class="gala-icon-btn cat-bar__arrow"
          aria-label="Catégorie suivante"
          title="Catégorie suivante"
          :disabled="disabled"
          @click="$emit('next')"
        >
          <v-icon size="15">
            fas fa-chevron-right
          </v-icon>
        </button>
      </div>

      <div
        v-if="$slots.extra"
        class="cat-bar__extra"
      >
        <slot name="extra" />
      </div>
    </div>
    <v-progress-linear
      v-if="loading"
      color="primary"
      indeterminate
      height="2"
      class="cat-bar__progress"
    />
  </div>
</template>

<script>
export default {
    name: 'CategoryBar',
    props: {
        // [{ id, title }] dans l'ordre d'affichage (id 0 = résumé)
        items: { type: Array, required: true },
        // id de la catégorie affichée
        modelValue: { type: Number, default: null },
        subtitle: { type: String, default: "" },
        disabled: { type: Boolean, default: false },
        loading: { type: Boolean, default: false }
    },
    emits: ['prev', 'next', 'select'],
    computed: {
        current() {
            return this.items.find(i => i.id === this.modelValue) || null;
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.cat-bar {
    position: sticky;
    top: calc(var(--gala-appbar-h) + var(--gala-tabs-h));
    z-index: 90;
    background: linear-gradient(180deg, rgba(36, 37, 41, .97), rgba(31, 32, 36, .97));
    backdrop-filter: blur(6px);
    border-top: 1px solid rgba(226, 192, 107, .18);
    border-bottom: 1px solid rgba(226, 192, 107, .3);
    box-shadow: 0 8px 18px rgba(0, 0, 0, .3);
    margin: 8px 0 20px;
}

.cat-bar__inner {
    position: relative;
    max-width: 1200px;
    margin: 0 auto;
    padding: 10px 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 76px;
}

.cat-bar__nav {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
}

.cat-bar__arrow {
    flex: 0 0 auto;

    &:disabled {
        opacity: .4;
        cursor: default;
    }
}

.cat-bar__pill {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 300px;
    max-width: 100%;
    padding: 6px 22px 6px 8px;
    border-radius: 999px;
    border: 1px solid $gala-border;
    background: linear-gradient(180deg, #34363c, #2a2c31);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .07), 0 0 10px rgba(226, 192, 107, .25);
    color: $gala-ivory;
    cursor: pointer;
    transition: box-shadow .2s ease;

    &:hover {
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, .07), 0 0 12px 1px rgba(226, 192, 107, .52);
    }
}

.cat-bar__pill-icon {
    width: 52px;
    height: 52px;
    border-radius: 50%;
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, .25);
    color: $gala-gold;
}

.cat-bar__cup {
    width: 44px;
    height: 44px;
    object-fit: contain;
}

.cat-bar__pill-text {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
    flex: 1 1 auto;
}

.cat-bar__name {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 36px;
    line-height: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
}

.cat-bar__name--neutral {
    color: $gala-gold;
}

.cat-bar__sub {
    @include gala-smallcaps(12px, .18em);
    color: $gala-muted;
    white-space: nowrap;
}

.cat-bar__caret {
    color: $gala-gold;
    flex: 0 0 auto;
}

.cat-bar__extra {
    position: absolute;
    right: 32px;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    gap: 10px;
}

.cat-bar__progress {
    position: absolute;
    left: 0;
    right: 0;
    bottom: -1px;
}

.cat-bar__menu {
    min-width: 280px;
}

.cat-bar__menu-cup {
    width: 30px;
    height: 30px;
    object-fit: contain;
    margin-right: 12px;
}

.cat-bar__menu-icon {
    color: $gala-gold;
    width: 30px;
    margin-right: 12px;
}

.cat-bar__menu-title {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 28px !important;
    line-height: 1.1 !important;
}

// Sur une largeur intermédiaire, les compteurs passent sous la navigation
@media (max-width: 1279.98px) {
    .cat-bar__inner {
        flex-direction: column;
        gap: 10px;
    }

    .cat-bar__extra {
        position: static;
        transform: none;
    }
}

@include gala-mobile {
    .cat-bar {
        margin: 4px 0 14px;
    }

    .cat-bar__inner {
        padding: 8px 10px;
        min-height: 0;
    }

    .cat-bar__nav {
        width: 100%;
        gap: 8px;
    }

    .cat-bar__pill {
        flex: 1 1 auto;
        min-width: 0;
        padding: 4px 14px 4px 4px;
        gap: 8px;
    }

    .cat-bar__pill-icon {
        width: 42px;
        height: 42px;
    }

    .cat-bar__cup {
        width: 36px;
        height: 36px;
    }

    .cat-bar__name {
        font-size: 30px;
    }

    .cat-bar__sub {
        font-size: 10.5px;
        letter-spacing: .12em;
    }
}
</style>
