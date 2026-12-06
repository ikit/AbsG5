<template>
  <span
    class="badge-type-pill"
    :class="`badge-type-pill--${type}`"
  >
    <i
      v-if="withIcon"
      :class="meta.icon"
    />
    {{ meta.label }}
  </span>
</template>

<script>
export const BADGE_TYPES = {
    voter: { label: "Votant", icon: "fas fa-check-to-slot" },
    photographer: { label: "Photographe", icon: "fas fa-camera" },
    combo: { label: "Combo", icon: "fas fa-puzzle-piece" }
};

// Pastille du type de badge : Votant, Photographe, Combo
export default {
    name: "BadgeTypePill",
    props: {
        type: { type: String, required: true },
        withIcon: { type: Boolean, default: false }
    },
    computed: {
        meta() {
            return BADGE_TYPES[this.type] || { label: this.type, icon: "fas fa-medal" };
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.badge-type-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 22px;
    padding: 0 10px;
    border-radius: 999px;
    font-family: $gala-font-sans;
    font-size: 11px;
    font-weight: 500;
    letter-spacing: .08em;
    text-transform: uppercase;
    white-space: nowrap;
    border: 1px solid currentColor;
    background: rgba(0, 0, 0, .25);

    i {
        font-size: 10px;
    }

    &--voter { color: #8fb8ff; }
    &--photographer { color: #8fd98a; }
    &--combo { color: #d1a6ff; }
}
</style>
