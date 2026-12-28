<template>
  <button
    type="button"
    class="stay-bar"
    :class="{ 'is-cut-left': !segment.starts, 'is-cut-right': !segment.ends }"
    :style="style"
    :title="description"
    :aria-label="description"
    @click.stop="$emit('open', segment.stay)"
  >
    <span class="stay-bar__label">{{ segment.stay.title }}</span>
  </button>
</template>

<script>
import { formatRange, stayKind } from "../../middleware/lanslevillard";

// Un séjour (ou le morceau visible d'un séjour) posé sur une bande de jours
export default {
    name: "StayBar",
    props: {
        // Voir layoutBand()
        segment: { type: Object, required: true },
        // Nombre de jours de la bande entière
        length: { type: Number, required: true }
    },
    emits: ["open"],
    computed: {
        description() {
            const { stay } = this.segment;
            return `${stay.title}, ${formatRange(stay)} (${stayKind(stay.kind).label})`;
        },
        style() {
            const { start, end, lane, stay } = this.segment;
            return {
                left: `${start / this.length * 100}%`,
                width: `${(end - start) / this.length * 100}%`,
                "--lane": lane,
                "--stay-color": stayKind(stay.kind).color
            };
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

// Le parent fixe --bar-top, --bar-h et --bar-gap
.stay-bar {
    position: absolute;
    top: calc(var(--bar-top) + var(--lane) * (var(--bar-h) + var(--bar-gap)));
    height: var(--bar-h);
    border-radius: 5px;
    background: var(--stay-color);
    // Filet du fond : sépare deux séjours qui se suivent
    border: solid #26272b;
    border-width: 0 1px;
    background-clip: padding-box;
    color: $gala-btn-text;
    overflow: hidden;
    cursor: pointer;
    container-type: inline-size;
    text-align: left;

    &:hover {
        filter: brightness(1.12);
    }

    &:focus-visible {
        outline: 2px solid $gala-ivory;
        outline-offset: 1px;
        z-index: 1;
    }

    &.is-cut-left {
        border-left-width: 0;
        border-top-left-radius: 0;
        border-bottom-left-radius: 0;
    }

    &.is-cut-right {
        border-right-width: 0;
        border-top-right-radius: 0;
        border-bottom-right-radius: 0;
    }
}

.stay-bar__label {
    display: block;
    padding: 0 7px;
    font-size: 13px;
    font-weight: 500;
    line-height: var(--bar-h);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

// Trop étroit pour être lu : la couleur suffit, le nom reste au survol et au clic
@container (max-width: 44px) {
    .stay-bar__label {
        display: none;
    }
}
</style>
