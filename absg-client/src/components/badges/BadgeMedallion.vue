<template>
  <span
    class="badge-medallion"
    :class="{ 'badge-medallion--mystery': mystery }"
    :style="{ '--badge-color': color, '--size': `${size}px` }"
    aria-hidden="true"
  >
    <span
      v-if="mystery"
      class="badge-medallion__mystery"
    >?</span>
    <i
      v-else
      :class="icon"
    />
  </span>
</template>

<script>
// Médaillon rond d'un badge, à la couleur du badge (vif)
export default {
    name: "BadgeMedallion",
    props: {
        icon: { type: String, default: "fas fa-medal" },
        color: { type: String, default: "#e2c06b" },
        size: { type: Number, default: 56 },
        // Médaillon « ? » des badges encore à débloquer
        mystery: { type: Boolean, default: false }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.badge-medallion {
    @include gala-medallion(56px);
    width: var(--size);
    height: var(--size);
    min-width: var(--size);
    font-size: calc(var(--size) * .44);
}

.badge-medallion--mystery {
    --badge-color: #{$gala-gold};
    color: $gala-gold;
    background: radial-gradient(circle at 50% 40%, #2c2d32, #18191c);
    border: 1px dashed $gala-border;
    box-shadow: 0 0 10px rgba(226, 192, 107, .2);
}

.badge-medallion__mystery {
    font-family: $gala-font-serif;
    font-weight: 700;
    line-height: 1;
}
</style>
