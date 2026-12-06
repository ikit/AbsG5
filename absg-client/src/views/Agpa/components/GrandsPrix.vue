<template>
  <section class="grands-prix">
    <!-- Meilleur photographe -->
    <article
      v-if="photographer"
      class="gp-prize gp-prize--side gp-prize--photographer"
    >
      <div class="gp-prize__kicker">
        {{ categoryTitle(-1, "Meilleur photographe") }}
      </div>
      <img
        :src="avatarUrl(photographer.userId)"
        :alt="photographer.username"
        class="gp-prize__avatar"
      >
      <div class="gp-prize__name">
        {{ photographer.username }}
      </div>
      <div
        v-if="photographer.points !== null && photographer.points !== undefined"
        class="gp-prize__points"
      >
        <span class="gp-prize__points-value">{{ photographer.points }}</span> points
      </div>
    </article>

    <!-- Meilleure photo -->
    <article
      v-if="photo"
      class="gp-prize gp-prize--center"
    >
      <div class="gp-prize__kicker">
        {{ categoryTitle(-2, "Meilleure photo") }}
      </div>
      <component
        :is="photoClickable ? 'button' : 'div'"
        :type="photoClickable ? 'button' : undefined"
        class="gp-prize__photo"
        :class="{ 'is-clickable': photoClickable }"
        :aria-label="photoClickable ? `Agrandir « ${photo.title} »` : undefined"
        @click="photoClickable && $emit('open-photo', photo)"
      >
        <img
          :src="photoUrl(photo)"
          :alt="photo.title"
        >
      </component>
      <div class="gp-prize__title">
        {{ photo.title }}
      </div>
      <div class="gp-prize__meta">
        <span class="gp-prize__author">{{ photo.username }}</span>
        <span
          v-if="photo.categoryId > 0"
          class="gp-prize__cat"
          :class="`gala-cat-${photo.categoryId}`"
        >{{ categoryTitle(photo.categoryId) }}</span>
      </div>
    </article>

    <!-- Meilleur titre -->
    <article
      v-if="title"
      class="gp-prize gp-prize--side gp-prize--title"
    >
      <div class="gp-prize__kicker">
        {{ categoryTitle(-3, "Meilleur titre") }}
      </div>
      <blockquote class="gp-prize__quote">
        «&nbsp;{{ title.title }}&nbsp;»
      </blockquote>
      <div class="gp-prize__name">
        {{ title.username }}
      </div>
    </article>
  </section>
</template>

<script>
// Les trois grands prix d'une édition : meilleur photographe (gauche), meilleure photo
// (au centre, plus haute) et meilleur titre (droite). Partagé par la phase 5 et les archives.
export default {
    name: "GrandsPrix",
    props: {
        // { userId, username, points }
        photographer: { type: Object, default: null },
        // { year, filename, title, username, categoryId }
        photo: { type: Object, default: null },
        // { title, username }
        title: { type: Object, default: null },
        // Catégories de l'édition (id → { title }), pour les libellés
        categories: { type: Object, default: () => ({}) },
        // La meilleure photo ouvre la galerie (événement open-photo)
        photoClickable: { type: Boolean, default: false }
    },
    emits: ['open-photo'],
    methods: {
        categoryTitle(id, fallback = "") {
            const cat = this.categories ? this.categories[id] : null;
            return cat && cat.title ? cat.title : fallback;
        },
        photoUrl(photo) {
            return `/files/agpa/${photo.year}/mini/${photo.filename}`;
        },
        avatarUrl(userId) {
            return `/files/avatars/${String(userId).padStart(3, "0")}.png`;
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.grands-prix {
    max-width: 1136px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.45fr) minmax(0, 1fr);
    grid-template-areas: "left center right";
    gap: 22px;
    // Les cartes latérales s'étirent sur la même hauteur, plus basse que le centre
    align-items: stretch;
}

.gp-prize {
    @include gala-card(false);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 24px 22px;
    min-width: 0;
}

.gp-prize--side {
    margin-top: 56px;
    justify-content: center;
}

.gp-prize--photographer {
    grid-area: left;
}

.gp-prize--center {
    @include gala-double-frame;
    grid-area: center;
    border-color: $gala-border-strong;
    box-shadow: $gala-card-shadow, 0 0 26px rgba(226, 192, 107, .3);
    padding: 26px 26px 24px;
}

.gp-prize--title {
    grid-area: right;
}

.gp-prize__kicker {
    @include gala-smallcaps(13px, .24em);
    color: $gala-gold;
    margin-bottom: 16px;
}

.gp-prize--center .gp-prize__kicker {
    font-size: 15px;
}

.gp-prize__avatar {
    width: 96px;
    height: 96px;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid $gala-gold;
    box-shadow: 0 0 0 4px rgba(226, 192, 107, .18), 0 0 18px rgba(226, 192, 107, .4);
    background: $gala-field-bg;
}

.gp-prize__name {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 26px;
    line-height: 1.2;
    color: $gala-ivory;
    margin-top: 14px;
    overflow-wrap: anywhere;
}

.gp-prize__points {
    @include gala-smallcaps(12px, .2em);
    color: $gala-muted;
    margin-top: 4px;
}

.gp-prize__points-value {
    @include gala-gold-text;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 30px;
    letter-spacing: 0;
    font-variant-numeric: lining-nums;
}

.gp-prize__photo {
    position: relative;
    z-index: 1;
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    padding: 0;
    background: $gala-photo-bg;
    border: 1px solid $gala-border-soft;
    border-radius: 4px;
    overflow: hidden;

    img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
    }

    &.is-clickable {
        cursor: zoom-in;
    }

    &:focus-visible {
        outline: 1px solid $gala-gold;
        outline-offset: 2px;
    }
}

.gp-prize__title {
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 600;
    font-size: 28px;
    line-height: 1.2;
    color: $gala-ivory;
    margin-top: 16px;
    overflow-wrap: anywhere;
}

.gp-prize__meta {
    display: flex;
    align-items: baseline;
    justify-content: center;
    flex-wrap: wrap;
    gap: 4px 14px;
    margin-top: 4px;
}

.gp-prize__author {
    @include gala-smallcaps(13px, .2em);
    color: $gala-silver-2;
}

.gp-prize__cat {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 30px;
    line-height: 1;
}

.gp-prize__quote {
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 500;
    font-size: 30px;
    line-height: 1.25;
    color: $gala-gold-light;
    margin: 0;
    overflow-wrap: anywhere;
}

@media (max-width: 1199.98px) {
    .grands-prix {
        margin-left: 32px;
        margin-right: 32px;
    }
}

@include gala-mobile {
    // Le centre passe au-dessus, les deux cartes latérales côte à côte
    .grands-prix {
        margin: 0 16px;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        grid-template-areas:
            "center center"
            "left right";
        gap: 12px;
    }

    .gp-prize {
        padding: 18px 12px;
    }

    .gp-prize--side {
        margin-top: 0;
        justify-content: flex-start;
    }

    .gp-prize--center {
        padding: 18px 14px 16px;
    }

    .gp-prize__kicker {
        font-size: 10.5px;
        letter-spacing: .14em;
        margin-bottom: 12px;
    }

    .gp-prize--center .gp-prize__kicker {
        font-size: 12px;
    }

    .gp-prize__avatar {
        width: 72px;
        height: 72px;
    }

    .gp-prize__name {
        font-size: 21px;
        margin-top: 10px;
    }

    .gp-prize__title {
        font-size: 24px;
    }

    .gp-prize__quote {
        font-size: 22px;
    }
}

// Téléphone étroit : les cartes s'empilent, la meilleure photo en premier
@include gala-phone {
    .grands-prix {
        grid-template-columns: minmax(0, 1fr);
        grid-template-areas:
            "center"
            "left"
            "right";
    }
}
</style>
