<template>
  <span
    class="award-badges"
    :class="{ 'award-badges--large': large }"
  >
    <template
      v-for="medal in visibleMedals"
      :key="medal.key"
    >
      <span
        class="award-badges__item"
        :title="medal.label"
      >
        <span
          v-if="medal.key === 'honor'"
          class="award-badges__honor"
        ><i class="far fa-smile" /></span>
        <span
          v-else
          class="award-pill"
          :class="`award-pill--${medal.key}`"
        />
        <span
          v-if="!legend"
          class="award-badges__count"
        >{{ awards[medal.key] || 0 }}</span>
        <span
          v-else
          class="award-badges__label"
        >{{ medal.label }}</span>
      </span>
    </template>
  </span>
</template>

<script>
const MEDALS = [
    { key: 'diamond', label: 'Diamant' },
    { key: 'gold', label: 'Or' },
    { key: 'sylver', label: 'Argent' },
    { key: 'bronze', label: 'Bronze' },
    { key: 'nominated', label: 'Nomination' },
    { key: 'honor', label: 'Mention' }
];

export default {
  name: 'AwardBadges',
  props: {
    awards: {
      type: Object,
      default: () => ({})
    },
    // Affiche aussi les récompenses à 0 (rangée fixe : diamant, or, argent, bronze, nomination)
    showZero: {
      type: Boolean,
      default: false
    },
    // Légende : chaque médaille suivie de son nom au lieu du nombre
    legend: {
      type: Boolean,
      default: false
    },
    large: {
      type: Boolean,
      default: false
    }
  },
  computed: {
    visibleMedals() {
      if (this.legend) {
        return MEDALS.filter(m => m.key !== 'honor');
      }
      if (this.showZero) {
        return MEDALS.filter(m => m.key !== 'honor' || this.awards.honor);
      }
      return MEDALS.filter(m => this.awards[m.key]);
    }
  }
};
</script>

<style lang="scss">
// Classes globales encore utilisées par d'autres vues (icônes rondes colorées)
.award-diamond { color: #c3f1ff; }
.award-gold { color: #c68b00; }
.award-silver { color: #9b9b9b; }
.award-bronze { color: #964c31; }

// Pastilles rondes des récompenses AGPA
.award-pill {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  flex: 0 0 auto;
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, .45), 0 1px 2px rgba(0, 0, 0, .45);

  &--diamond {
    background: radial-gradient(circle at 35% 30%, #ffffff 0%, #c3f1ff 45%, #7fc6dc 100%);
    box-shadow: inset 0 1px 1px rgba(255, 255, 255, .6), 0 0 6px rgba(195, 241, 255, .55);
  }

  &--gold {
    background: radial-gradient(circle at 35% 30%, #fff2a8 0%, #ecce00 40%, #c68b00 100%);
  }

  &--sylver {
    background: radial-gradient(circle at 35% 30%, #f4f4f4 0%, #cfcfcf 40%, #8a8a8a 100%);
  }

  &--bronze {
    background: radial-gradient(circle at 35% 30%, #f0b27a 0%, #cd7f32 45%, #8a4f1c 100%);
  }

  &--nominated {
    background: transparent;
    border: 2px solid #9b7fd1;
    box-shadow: 0 0 4px rgba(155, 127, 209, .45);
  }
}
</style>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.award-badges {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  font-variant-numeric: lining-nums tabular-nums;
}

.award-badges__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.award-badges__count {
  font-family: $gala-font-serif;
  font-weight: 700;
  font-size: 17px;
  color: $gala-ivory;
}

.award-badges__label {
  font-size: 13px;
  color: $gala-silver;
}

.award-badges__honor {
  color: $gala-gold;
  font-size: 14px;
}

.award-badges--large {
  gap: 8px 22px;

  .award-pill {
    width: 22px;
    height: 22px;
  }

  .award-pill--nominated {
    border-width: 3px;
  }

  .award-badges__count {
    font-size: 24px;
  }
}
</style>
