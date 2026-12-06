<template>
  <component
    :is="clickable ? 'button' : 'div'"
    :type="clickable ? 'button' : undefined"
    class="portrait"
    :class="{ 'portrait--clickable': clickable }"
    :style="person.title ? { '--badge-color': person.title.color } : undefined"
    :aria-label="clickable ? `Voir les succès de ${person.firstname}` : undefined"
    @click="clickable && $emit('select', person)"
  >
    <span class="portrait__frame">
      <span class="portrait__oval">
        <img
          v-if="photo"
          :src="photo"
          :alt="fullName"
          loading="lazy"
          class="portrait__img"
          @error="onPhotoError"
        >
        <i
          v-else
          class="fas fa-user portrait__placeholder"
        />
      </span>
    </span>

    <span class="portrait__plate">
      {{ person.firstname }} <span class="portrait__lastname">{{ (person.lastname || '').toUpperCase() }}</span>
    </span>
    <span
      v-if="years"
      class="portrait__years"
    >{{ years }}</span>

    <span
      v-if="person.title"
      class="portrait__title"
      :title="person.title.year ? `${person.title.title} · ${person.title.year}` : person.title.title"
    >
      <i :class="person.title.icon" />
      {{ person.title.title }}
    </span>
    <span
      v-if="person.title && isPastTitle"
      class="portrait__title-year"
    >en {{ person.title.year }}</span>
    <span
      v-if="!person.title"
      class="portrait__no-title"
    >Pas encore de titre</span>
  </component>
</template>

<script>
import { lifeYears } from '../../middleware/familyBook';

// Portrait d'une personne dans le livre de famille, façon galerie des présidents :
// photo ovale dans un cadre doré, plaque de laiton, années et titre principal.
export default {
    name: 'FamilyPortrait',
    props: {
        person: { type: Object, required: true },
        // Première des 3 dernières éditions : un titre plus ancien (ancien participant) affiche son année
        recentFrom: { type: Number, default: null }
    },
    emits: ['select'],
    data: () => ({
        photoFailed: false,
        fallbackTried: false
    }),
    computed: {
        clickable() {
            return !!this.person.userId;
        },
        fullName() {
            return `${this.person.firstname || ''} ${this.person.lastname || ''}`.trim();
        },
        years() {
            return lifeYears(this.person);
        },
        isPastTitle() {
            const year = this.person.title?.year;
            return !!this.recentFrom && !!year && year < this.recentFrom;
        },
        photo() {
            if (this.photoFailed) return null;
            // Photo du trombi introuvable : on se rabat sur l'avatar
            if (this.fallbackTried && this.person.userId) {
                return `/files/avatars/${String(this.person.userId).padStart(3, '0')}.png`;
            }
            return this.person.photo;
        }
    },
    watch: {
        'person.id'() {
            this.photoFailed = false;
            this.fallbackTried = false;
        }
    },
    methods: {
        onPhotoError() {
            if (!this.fallbackTried && this.person.userId && !String(this.person.photo).includes('/avatars/')) {
                this.fallbackTried = true;
            } else {
                this.photoFailed = true;
            }
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.portrait {
    // Dimensions réglables par le conteneur (réduites sur téléphone)
    --frame-w: var(--portrait-frame-w, 118px);
    --frame-h: var(--portrait-frame-h, 148px);
    --frame-border: var(--portrait-frame-border, 7px);
    --title-size: var(--portrait-title-size, 25px);
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    width: calc(var(--frame-w) + 2 * var(--frame-border) + var(--portrait-gutter, 24px));
    min-width: 0;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    text-align: center;

    &--clickable {
        cursor: pointer;

        &:hover .portrait__frame,
        &:focus-visible .portrait__frame {
            box-shadow:
                0 0 0 1px #2a1d00,
                0 10px 22px rgba(0, 0, 0, .6),
                0 0 22px 3px rgba(226, 192, 107, .55);
            transform: translateY(-2px);
        }

        &:focus-visible {
            outline: none;
        }
    }

    // Cadre doré biseauté : bordure en dégradé, liseré sombre, ombre portée, halo or
    &__frame {
        display: block;
        width: calc(var(--frame-w) + 2 * var(--frame-border));
        height: calc(var(--frame-h) + 2 * var(--frame-border));
        padding: var(--frame-border);
        border-radius: 50%;
        background: linear-gradient(145deg, #fbe9b0 0%, #c9a24a 28%, #8a6a1f 52%, #e2c06b 76%, #a67c1f 100%);
        box-shadow:
            0 0 0 1px #2a1d00,
            0 8px 18px rgba(0, 0, 0, .55),
            0 0 16px 1px rgba(226, 192, 107, .28);
        transition: box-shadow .2s ease, transform .2s ease;
    }

    &__oval {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        overflow: hidden;
        background: radial-gradient(circle at 50% 35%, #3a3c42, #17181b);
        // Biseau : ombre intérieure qui creuse la photo dans le cadre
        box-shadow: inset 0 0 0 1px rgba(42, 29, 0, .9), inset 0 3px 8px rgba(0, 0, 0, .6);
    }

    &__img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        filter: sepia(.15);
    }

    &__placeholder {
        font-size: calc(var(--frame-w) * .38);
        color: rgba(226, 192, 107, .35);
    }

    // Plaque de laiton
    &__plate {
        display: inline-block;
        max-width: 100%;
        margin-top: 4px;
        padding: 3px 10px 2px;
        border-radius: 3px;
        background: linear-gradient(180deg, #f6e3a6 0%, #d8b65e 45%, #b38a2e 100%);
        box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, .55),
            inset 0 -1px 0 rgba(0, 0, 0, .25),
            0 0 0 1px #6b5014,
            0 2px 5px rgba(0, 0, 0, .5);
        color: #2a1d00;
        font-family: $gala-font-serif;
        font-weight: 600;
        font-size: var(--portrait-plate-size, 14px);
        line-height: 1.2;
        letter-spacing: .03em;
        overflow-wrap: anywhere;
    }

    &__lastname {
        letter-spacing: .06em;
    }

    &__years {
        font-size: 12px;
        color: $gala-muted;
        font-variant-numeric: lining-nums;
    }

    // Titre principal en Tangerine, teinté de la couleur du badge
    &__title {
        display: inline-flex;
        align-items: baseline;
        justify-content: center;
        gap: 5px;
        max-width: 100%;
        font-family: $gala-font-script;
        font-weight: 700;
        font-size: var(--title-size);
        line-height: 1;
        color: color-mix(in srgb, var(--badge-color) 65%, white);
        text-shadow: 0 0 12px color-mix(in srgb, var(--badge-color) 50%, transparent);
        overflow-wrap: anywhere;

        i {
            font-size: calc(var(--title-size) * .48);
            transform: translateY(-1px);
        }
    }

    &__title-year {
        margin-top: -4px;
        font-family: $gala-font-serif;
        font-style: italic;
        font-size: 13px;
        color: $gala-muted;
    }

    &__no-title {
        font-family: $gala-font-serif;
        font-style: italic;
        font-size: 14px;
        color: $gala-muted;
    }
}
</style>
