<template>
  <component
    :is="podium ? 'article' : 'router-link'"
    :to="podium ? undefined : to"
    class="laureat"
    :class="{ 'laureat--detailed': podium }"
  >
    <img
      :src="`/img/agpa/cupesMaxi/c${categoryId}.png`"
      alt=""
      class="laureat__cup"
    >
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
    <div class="laureat__body">
      <div
        class="laureat__cat"
        :class="`gala-cat-${categoryId}`"
      >
        {{ title }}
      </div>
      <template v-if="!podium">
        <div class="laureat__title">
          {{ photo.title }}
        </div>
        <div class="laureat__author">
          {{ photo.username }}
        </div>
      </template>

      <!-- Podium de la catégorie -->
      <ol
        v-if="podium && podium.length"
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
          <span class="laureat__step-author">{{ p.username }}</span>
        </li>
      </ol>

      <div
        v-if="myPhotos && myPhotos.length"
        class="laureat__mine"
      >
        <i class="far fa-user" />
        {{ myPhotos.length > 1 ? 'Mes photos' : 'Ma photo' }} :
        <span
          v-for="(t, i) in myPhotos"
          :key="i"
          class="laureat__mine-title"
        >{{ t }}{{ i < myPhotos.length - 1 ? ', ' : '' }}</span>
      </div>

      <router-link
        v-if="podium"
        :to="to"
        class="laureat__more"
      >
        {{ countLabel }} <span aria-hidden="true">→</span>
      </router-link>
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

// Carte du lauréat d'une catégorie : coupe, photo, nom de la catégorie en script coloré.
// - sans « podium » (phase 5) : toute la carte est un lien ;
// - avec « podium » (archives) : podium des 3 premières photos, mes photos, et lien « Voir les N photos ».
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
        // Titres des photos de l'utilisateur connecté dans la catégorie
        myPhotos: { type: Array, default: null },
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
    @include gala-card(true);
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    color: $gala-ivory;
    text-decoration: none;
    padding: 8px;
}

// La coupe déborde du coin supérieur droit de la carte
.laureat__cup {
    position: absolute;
    z-index: 2;
    top: -22px;
    right: -14px;
    width: 64px;
    height: auto;
    filter: drop-shadow(0 4px 8px rgba(0, 0, 0, .6));
    pointer-events: none;
}

.laureat__photo {
    display: block;
    width: 100%;
    padding: 0;
    border: none;
    aspect-ratio: 4 / 3;
    background: $gala-photo-bg;
    border-radius: 3px;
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
        outline-offset: 2px;
    }
}

.laureat:hover .laureat__photo img {
    transform: scale(1.03);
}

.laureat__body {
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    padding: 10px 6px 6px;
    min-width: 0;
}

.laureat__cat {
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 32px;
    line-height: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.laureat__title {
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 600;
    font-size: 19px;
    line-height: 1.2;
    margin-top: 4px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.laureat__author {
    @include gala-smallcaps(11.5px, .2em);
    color: $gala-muted;
    margin-top: 2px;
}

// --- Podium -----------------------------------------------------------------
.laureat__podium {
    list-style: none;
    margin: 8px 0 10px;
    padding: 0;
}

.laureat__step {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 3px 0;
}

.laureat__pill {
    flex: 0 0 auto;
}

.laureat__step-title {
    flex: 1 1 auto;
    min-width: 0;
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 600;
    font-size: 16px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.laureat__step-author {
    flex: 0 1 auto;
    max-width: 45%;
    @include gala-smallcaps(10.5px, .16em);
    color: $gala-muted;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.laureat__mine {
    margin: -4px 0 10px;
    font-size: 12.5px;
    color: $gala-muted;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    i {
        color: $gala-gold;
        font-size: 11px;
        margin-right: 2px;
    }
}

.laureat__mine-title {
    font-family: $gala-font-serif;
    font-style: italic;
    color: $gala-silver;
}

.laureat__more {
    @include gala-smallcaps(12px, .2em);
    // Collé en bas de la carte, même quand les podiums n'ont pas la même hauteur
    margin-top: auto;
    padding-top: 10px;
    color: $gala-gold;
    text-decoration: none;
    position: relative;
    // Filet doré au-dessus du lien
    border-top: 1px solid transparent;
    border-image: $gala-gold-line 1;

    &:hover {
        color: $gala-gold-light;
    }
}

@include gala-mobile {
    .laureat {
        padding: 6px;
    }

    .laureat__cup {
        width: 48px;
        top: -16px;
        right: -8px;
    }

    .laureat__body {
        padding: 8px 4px 4px;
    }

    .laureat__cat {
        font-size: 26px;
    }

    .laureat__title {
        font-size: 16px;
    }

    .laureat__author {
        font-size: 10px;
        letter-spacing: .14em;
    }
}

@include gala-phone {
    .laureat__step-author {
        display: none;
    }

    .laureat__step-title {
        font-size: 14px;
    }

    .laureat__more {
        font-size: 10.5px;
        letter-spacing: .14em;
    }
}
</style>
