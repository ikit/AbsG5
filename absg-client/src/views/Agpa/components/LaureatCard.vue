<template>
  <component
    :is="podium ? 'article' : 'router-link'"
    :to="podium ? undefined : to"
    class="laureat"
    :style="{ '--cat-color': `var(--gala-cat-${categoryId}, #e2c06b)` }"
  >
    <div class="laureat__media">
      <component
        :is="photoClickable ? 'button' : 'div'"
        :type="photoClickable ? 'button' : undefined"
        class="laureat__photo"
        :class="{ 'is-clickable': photoClickable }"
        :aria-label="photoClickable ? `Agrandir « ${photo.title} »` : undefined"
        @click="photoClickable && $emit('open-photo', photo)"
      >
        <img
          :src="`/files/agpa/${photo.year}/mini/${photo.filename}`"
          :alt="photo.title"
          loading="lazy"
        >
      </component>
      <!-- La coupe chevauche le bas de la photo -->
      <img
        :src="`/img/agpa/cupesMaxi/c${categoryId}.png`"
        alt=""
        class="laureat__cup"
      >
    </div>

    <div class="laureat__body">
      <b class="laureat__cat">{{ title }}</b>

      <!-- Phase 5 : la photo lauréate et son auteur -->
      <template v-if="!podium">
        <span class="laureat__title">{{ photo.title }}</span>
        <small class="laureat__author">par {{ photo.username }}</small>
      </template>

      <!-- Archives : podium de la catégorie et lien vers toutes ses photos -->
      <template v-else>
        <ul
          v-if="podium.length"
          class="laureat__podium"
        >
          <li
            v-for="(p, i) in podium"
            :key="i"
            class="laureat__step"
          >
            <span
              class="award-pill laureat__pill"
              :class="`award-pill--${p.award}`"
              :title="awardLabel(p.award)"
            />
            <span class="laureat__step-title">{{ p.title }}</span>
            <small class="laureat__step-author">{{ p.username }}</small>
          </li>
        </ul>

        <router-link
          :to="to"
          class="laureat__more"
        >
          {{ countLabel }} <i
            class="fas fa-arrow-right"
            aria-hidden="true"
          />
        </router-link>
      </template>
    </div>
  </component>
</template>

<script>
const AWARD_LABELS = {
    diamond: "Diamant",
    gold: "Or",
    sylver: "Argent",
    bronze: "Bronze",
    nominated: "Nomination",
    honor: "Mention"
};

// Carte du lauréat d'une catégorie : photo, coupe, nom de la catégorie en script coloré.
// - sans « podium » (phase 5) : titre et auteur de la photo, toute la carte est un lien ;
// - avec « podium » (archives) : podium des 3 premières photos et lien « Voir les N photos ».
export default {
    name: "LaureatCard",
    props: {
        categoryId: { type: Number, required: true },
        title: { type: String, default: "" },
        // { year, filename, title, username }
        photo: { type: Object, required: true },
        to: { type: String, required: true },
        // [{ award, title, username }]
        podium: { type: Array, default: null },
        countLabel: { type: String, default: "Voir les photos" },
        // La photo ouvre la galerie (événement open-photo)
        photoClickable: { type: Boolean, default: false }
    },
    emits: ['open-photo'],
    methods: {
        awardLabel(award) {
            return AWARD_LABELS[award] || "";
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.laureat {
    display: flex;
    flex-direction: column;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    border-radius: 6px;
    border: 1px solid rgba(226, 192, 107, .4);
    background: linear-gradient(165deg, #3a3c42, #2b2d32);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .08), 0 0 10px rgba(226, 192, 107, .22), 0 12px 26px rgba(0, 0, 0, .3);
    color: $gala-ivory;
    text-decoration: none;
    transition: box-shadow .2s ease;

    &:hover {
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, .08), 0 0 12px 1px rgba(226, 192, 107, .4), 0 12px 26px rgba(0, 0, 0, .3);
    }
}

.laureat__media {
    position: relative;
}

.laureat__photo {
    display: block;
    width: 100%;
    padding: 0;
    border: none;
    aspect-ratio: 4 / 3;
    background: $gala-photo-bg;
    overflow: hidden;

    img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        transition: transform .3s ease;
    }

    &.is-clickable {
        cursor: zoom-in;
    }

    &:focus-visible {
        outline: 1px solid $gala-gold;
        outline-offset: -2px;
    }
}

.laureat:hover .laureat__photo img {
    transform: scale(1.03);
}

.laureat__cup {
    position: absolute;
    z-index: 2;
    right: 8px;
    bottom: -18px;
    width: 46px;
    height: 46px;
    object-fit: contain;
    filter: drop-shadow(0 4px 8px rgba(0, 0, 0, .6));
    pointer-events: none;
}

// Légende, séparée de la photo par un filet à la couleur de la catégorie
.laureat__body {
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    gap: 3px;
    min-width: 0;
    padding: 12px 14px 14px;
    border-top: 2px solid var(--cat-color);
}

.laureat__cat {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 30px;
    line-height: 1;
    color: var(--cat-color);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    // Laisse la place à la coupe qui déborde sur le haut de la légende
    padding-right: 40px;
}

.laureat__title {
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 500;
    font-size: 16px;
    line-height: 1.25;
    color: $gala-ivory;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.laureat__author {
    font-size: 12px;
    color: $gala-muted;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

// --- Podium (archives) ------------------------------------------------------
.laureat__podium {
    list-style: none;
    margin: 9px 0 14px;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 7px;
}

.laureat__step {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.laureat__pill {
    flex: none;
    width: 12px;
    height: 12px;
}

.laureat__step-title {
    flex: 1 1 auto;
    min-width: 0;
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 500;
    font-size: 15px;
    line-height: 1.2;
    color: $gala-ivory;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.laureat__step-author {
    flex: 0 1 auto;
    max-width: 45%;
    font-size: 11.5px;
    color: $gala-muted;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.laureat__more {
    // Collé en bas de la carte, même quand les podiums n'ont pas la même hauteur
    margin-top: auto;
    padding-top: 10px;
    border-top: 1px solid rgba(226, 192, 107, .16);
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: $gala-font-serif;
    font-weight: 500;
    font-size: 12px;
    line-height: 1;
    letter-spacing: .2em;
    text-transform: uppercase;
    color: $gala-gold;
    text-decoration: none;

    i {
        font-size: 10px;
        transition: transform .2s ease;
    }

    &:hover {
        color: $gala-gold-light;

        i {
            transform: translateX(3px);
        }
    }
}

@include gala-phone {
    .laureat__cup {
        width: 36px;
        height: 36px;
        bottom: -14px;
    }

    .laureat__body {
        padding: 10px;
    }

    .laureat__cat {
        font-size: 24px;
        padding-right: 30px;
    }

    .laureat__title {
        font-size: 14px;
    }

    .laureat__step-author {
        display: none;
    }

    .laureat__step-title {
        font-size: 13px;
    }

    .laureat__more {
        font-size: 10.5px;
        letter-spacing: .12em;
    }
}
</style>
