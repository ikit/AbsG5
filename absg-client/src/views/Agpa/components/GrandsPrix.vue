<template>
  <section class="grands-prix">
    <!-- Meilleur photographe -->
    <article
      v-if="photographer"
      class="gp-prize gp-prize--photographer"
    >
      <p class="gp-prize__kicker">
        <i class="fas fa-camera-retro" />{{ categoryTitle(-1, "Meilleur photographe") }}
      </p>
      <div class="gp-prize__who">
        <img
          :src="avatarUrl(photographer.userId)"
          :alt="photographer.username"
          class="gp-prize__avatar"
        >
        <b class="gp-prize__name">{{ photographer.username }}</b>
        <small
          v-if="photographer.points"
          class="gp-prize__small"
        >{{ photographer.points }} points</small>
      </div>
    </article>

    <!-- Meilleure photo -->
    <article
      v-if="photo"
      class="gp-prize gp-prize--top"
    >
      <p class="gp-prize__kicker">
        <i class="fas fa-trophy" />{{ categoryTitle(-2, "Meilleure photo") }}
      </p>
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
      <b class="gp-prize__name">{{ photo.title }}</b>
      <small class="gp-prize__small">{{ byLine(photo) }}</small>
    </article>

    <!-- Meilleur titre -->
    <article
      v-if="title"
      class="gp-prize gp-prize--title"
    >
      <p class="gp-prize__kicker">
        <i class="fas fa-feather-alt" />{{ categoryTitle(-3, "Meilleur titre") }}
      </p>
      <p class="gp-prize__quote">
        «&nbsp;{{ title.title }}&nbsp;»
      </p>
      <small class="gp-prize__small">{{ byLine(title) }}</small>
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
        // { title, username, categoryId }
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
        // « par Auteur · Catégorie »
        byLine(item) {
            const parts = [];
            if (item.username) parts.push(`par ${item.username}`);
            if (item.categoryId > 0) {
                const cat = this.categoryTitle(item.categoryId);
                if (cat) parts.push(cat);
            }
            return parts.join(" · ");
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
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr) minmax(0, 1fr);
    grid-template-areas: "left center right";
    gap: 24px;
    // Cartes alignées en bas : la meilleure photo, plus haute, domine les deux autres
    align-items: end;
}

.gp-prize {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    min-width: 0;
    text-align: center;
    padding: 24px 20px;
    border-radius: 8px;
    border: 1px solid rgba(226, 192, 107, .45);
    background: linear-gradient(165deg, #3a3c42 0%, #2f3136 45%, #292b30 100%);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .09), 0 0 10px rgba(226, 192, 107, .25), 0 14px 30px rgba(0, 0, 0, .32);
    color: $gala-ivory;
}

.gp-prize--photographer,
.gp-prize--title {
    min-height: 262px;
    justify-content: center;
}

.gp-prize--photographer {
    grid-area: left;
}

.gp-prize--title {
    grid-area: right;
}

.gp-prize--top {
    grid-area: center;
    padding: 26px 22px 24px;
    border-color: rgba(226, 192, 107, .8);
    background:
        radial-gradient(ellipse 80% 60% at 50% 0%, rgba(226, 192, 107, .18), transparent 70%),
        linear-gradient(165deg, #3e4046, #2f3136);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .1), 0 0 16px 2px rgba(226, 192, 107, .45), 0 18px 36px rgba(0, 0, 0, .35);
}

.gp-prize__kicker {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    @include gala-smallcaps(13px, .26em);
    line-height: 16px;
    color: $gala-gold;
}

.gp-prize__who {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.gp-prize__avatar {
    width: 96px;
    height: 96px;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid $gala-gold;
    background: #2c2e33;
    box-shadow: 0 0 16px rgba(226, 192, 107, .4);
}

.gp-prize__name {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 22px;
    line-height: 1.2;
    color: $gala-ivory;
    overflow-wrap: anywhere;
}

.gp-prize__small {
    font-size: 12.5px;
    color: $gala-muted;
}

.gp-prize__photo {
    display: block;
    width: 100%;
    aspect-ratio: 3 / 2;
    padding: 0;
    border: none;
    border-radius: 4px;
    overflow: hidden;
    background: $gala-photo-bg;
    box-shadow: 0 0 0 1px rgba(226, 192, 107, .6), 0 10px 24px rgba(0, 0, 0, .45);

    img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    &.is-clickable {
        cursor: zoom-in;
    }

    &:focus-visible {
        outline: 1px solid $gala-gold;
        outline-offset: 2px;
    }
}

.gp-prize__quote {
    margin: 6px 0 0;
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 500;
    font-size: 24px;
    line-height: 1.3;
    color: $gala-ivory;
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
        gap: 14px;
        align-items: stretch;
    }

    .gp-prize {
        padding: 18px 14px;
    }

    .gp-prize--photographer,
    .gp-prize--title {
        min-height: 0;
    }

    .gp-prize__kicker {
        font-size: 11px;
        letter-spacing: .18em;
    }

    .gp-prize__avatar {
        width: 72px;
        height: 72px;
    }

    .gp-prize__quote {
        font-size: 20px;
    }
}

// Téléphone : les cartes s'empilent, la meilleure photo en premier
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
