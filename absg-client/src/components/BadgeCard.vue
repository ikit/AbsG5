<template>
  <article
    class="gallery-card"
    :class="{ 'gallery-card--never': !holders.length }"
    :style="{ '--badge-color': badge.color }"
  >
    <BadgeMedallion
      :icon="badge.icon"
      :color="badge.color"
      :size="compact ? 52 : 64"
      class="gallery-card__medallion"
    />

    <div class="gallery-card__content">
      <div class="gallery-card__top">
        <h4 class="gallery-card__name">
          {{ displayName(badge.badge) }}
        </h4>
        <BadgeTypePill :type="badge.type" />
      </div>
      <div
        v-if="feminineName"
        class="gallery-card__feminine"
      >
        au féminin : {{ feminineName }}
      </div>
      <div class="gallery-card__motto">
        {{ badge.description }}
      </div>

      <!-- Condition d'obtention complète -->
      <div class="gallery-card__condition">
        <i class="fas fa-info-circle" />
        <span>{{ badge.condition }}</span>
      </div>

      <!-- Prérequis des badges combo -->
      <div
        v-if="badge.requires && badge.requires.length"
        class="gallery-card__requires"
      >
        <span class="gallery-card__requires-label"><i class="fas fa-puzzle-piece" /> Prérequis :</span>
        <span
          v-for="req in badge.requires"
          :key="req"
          class="gallery-card__require"
        >{{ displayName(req) }}</span>
      </div>

      <!-- Années de la personne choisie -->
      <div
        v-if="personYears"
        class="gallery-card__person"
      >
        <span class="gallery-card__person-label">{{ personName }} :</span>
        <span
          v-for="year in personYears"
          :key="year"
          class="year-pill year-pill--in"
        >{{ year }}</span>
      </div>

      <!-- Qui l'a obtenu -->
      <div
        v-if="holders.length"
        class="gallery-card__holders"
      >
        <div class="gallery-card__stack">
          <img
            v-for="holder in holders.slice(0, 5)"
            :key="holder.userId"
            :src="avatarUrl(holder.userId)"
            :alt="userName(holder.userId)"
            :title="userName(holder.userId)"
            class="gallery-card__avatar"
          >
          <span
            v-if="holders.length > 5"
            class="gallery-card__more"
          >+{{ holders.length - 5 }}</span>
        </div>
        <span class="gallery-card__stats">
          {{ holders.length }} personne{{ holders.length > 1 ? 's' : '' }} · {{ timesCount }} fois
        </span>
        <button
          type="button"
          class="gallery-card__see"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ expanded ? 'Masquer' : 'Voir' }}
          <i :class="expanded ? 'fas fa-chevron-up' : 'fas fa-chevron-down'" />
        </button>
      </div>
      <div
        v-else
        class="gallery-card__never"
      >
        <i class="fas fa-lock" />
        Jamais obtenu
      </div>

      <!-- Liste nominative -->
      <ul
        v-if="expanded && holders.length"
        class="gallery-card__list"
      >
        <li
          v-for="holder in holders"
          :key="holder.userId"
        >
          <img
            :src="avatarUrl(holder.userId)"
            alt=""
            class="gallery-card__avatar gallery-card__avatar--small"
          >
          <span class="gallery-card__list-name">{{ userName(holder.userId) }}</span>
          <span class="gallery-card__list-years">
            <span
              v-for="year in holder.years"
              :key="year"
              class="year-pill"
            >{{ year }}</span>
          </span>
        </li>
      </ul>
    </div>
  </article>
</template>

<script>
import BadgeMedallion from './badges/BadgeMedallion.vue';
import BadgeTypePill from './badges/BadgeTypePill.vue';
import { badgeDisplayName } from '../middleware/badgesMetadata';

// Carte d'un badge dans la galerie admin : condition complète et personnes qui l'ont obtenu
export default {
  name: 'BadgeCard',
  components: { BadgeMedallion, BadgeTypePill },
  props: {
    badge: {
      type: Object,
      required: true
    },
    // Personnes qui ont obtenu le badge : [{ userId, years }]
    holders: {
      type: Array,
      default: () => []
    },
    // userId → { username }
    users: {
      type: Object,
      default: () => ({})
    },
    // Titres féminins des badges (nom masculin → titre affiché)
    feminineTitles: {
      type: Object,
      default: () => ({})
    },
    // Personne choisie dans le filtre : on affiche ses années d'obtention
    personId: {
      type: Number,
      default: null
    },
    compact: {
      type: Boolean,
      default: false
    }
  },
  data: () => ({
    expanded: false
  }),
  computed: {
    timesCount() {
      return this.holders.reduce((sum, h) => sum + h.years.length, 0);
    },
    feminineName() {
      const title = this.feminineTitles[this.badge.badge];
      return title && title !== this.badge.badge ? title : null;
    },
    personYears() {
      if (!this.personId) return null;
      return this.holders.find(h => h.userId === this.personId)?.years || null;
    },
    personName() {
      return this.userName(this.personId);
    }
  },
  methods: {
    displayName(badgeName) {
      return badgeDisplayName(badgeName, {});
    },
    userName(userId) {
      return this.users[userId]?.username || `#${userId}`;
    },
    avatarUrl(userId) {
      return `/files/avatars/${String(userId).padStart(3, '0')}.png`;
    }
  }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.gallery-card {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 16px 18px;
  min-width: 0;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--badge-color) 60%, transparent);
  background:
    radial-gradient(ellipse 50% 90% at 0% 0%, color-mix(in srgb, var(--badge-color) 26%, transparent), transparent 70%),
    linear-gradient(180deg, #2c2e33, #222327);
  box-shadow: 0 8px 20px rgba(0, 0, 0, .3);

  &--never {
    border-color: color-mix(in srgb, var(--badge-color) 30%, transparent);
  }

  &__medallion {
    margin-top: 4px;
  }

  &__content {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 32px;
    line-height: 1;
    padding-bottom: 2px;
    color: color-mix(in srgb, var(--badge-color) 65%, white);
    text-shadow: 0 0 10px color-mix(in srgb, var(--badge-color) 45%, transparent);
    min-width: 0;
    overflow-wrap: anywhere;
  }

  &__feminine {
    margin-top: -4px;
    font-size: 12px;
    font-style: italic;
    color: $gala-muted;
  }

  &__motto {
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 16px;
    color: $gala-silver;
  }

  &__condition {
    display: flex;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 6px;
    background: rgba(0, 0, 0, .22);
    border-left: 2px solid color-mix(in srgb, var(--badge-color) 70%, transparent);
    font-size: 13px;
    line-height: 1.45;
    color: $gala-ivory;

    i {
      margin-top: 3px;
      color: $gala-gold;
      font-size: 12px;
    }
  }

  &__requires {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-size: 12px;
  }

  &__requires-label {
    color: $gala-muted;

    i {
      color: $gala-gold;
      margin-right: 2px;
    }
  }

  &__require {
    padding: 2px 9px;
    border-radius: 999px;
    border: 1px solid rgba(226, 192, 107, .35);
    color: $gala-silver;
  }

  &__person {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
  }

  &__person-label {
    font-size: 13px;
    color: $gala-gold-light;
    margin-right: 2px;
  }

  &__holders {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 12px;
    margin-top: 4px;
  }

  &__stack {
    display: flex;
    align-items: center;
    padding-left: 8px;
  }

  &__avatar {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    object-fit: cover;
    margin-left: -8px;
    border: 2px solid $gala-gold;
    background: #18191c;
    box-shadow: 0 2px 4px rgba(0, 0, 0, .5);

    &--small {
      width: 26px;
      height: 26px;
      margin-left: 0;
      border-width: 1px;
    }
  }

  &__more {
    margin-left: -8px;
    min-width: 30px;
    height: 30px;
    padding: 0 6px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #18191c;
    border: 2px solid $gala-gold;
    color: $gala-gold-light;
    font-size: 11px;
    font-weight: 700;
  }

  &__stats {
    font-size: 13px;
    color: $gala-silver;
  }

  &__see {
    margin-left: auto;
    border: none;
    background: none;
    padding: 2px 0;
    cursor: pointer;
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 600;
    font-size: 16px;
    color: $gala-gold;

    i {
      font-size: 10px;
      margin-left: 3px;
    }

    &:hover {
      color: $gala-gold-light;
    }
  }

  &__never {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 4px;
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 16px;
    color: $gala-muted;

    i {
      font-size: 12px;
    }
  }

  &__list {
    list-style: none;
    margin: 4px 0 0;
    padding: 8px 0 0;
    border-top: 1px solid rgba(226, 192, 107, .18);
    display: flex;
    flex-direction: column;
    gap: 6px;

    li {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
  }

  &__list-name {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 16px;
    color: $gala-ivory;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  &__list-years {
    margin-left: auto;
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 4px;
  }
}

.year-pill {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, .16);
  background: rgba(0, 0, 0, .25);
  color: $gala-silver;
  font-size: 11px;
  font-variant-numeric: lining-nums;

  &--in {
    border: none;
    background: $gala-gold-btn-gradient;
    color: $gala-btn-text;
    font-weight: 700;
  }
}

@include gala-mobile {
  .gallery-card {
    gap: 12px;
    padding: 14px 12px;

    &__top {
      flex-wrap: wrap;
      gap: 4px 8px;
    }

    &__name {
      font-size: 28px;
    }
  }
}
</style>
