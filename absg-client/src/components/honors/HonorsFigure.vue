<template>
  <figure
    class="honors-figure"
    :class="{ 'honors-figure--featured': featured }"
  >
    <!-- Boîte de hauteur fixe : toutes les photos d'une ligne partagent le même axe -->
    <div class="honors-figure__box">
      <button
        type="button"
        class="honors-figure__frame"
        :aria-label="`Agrandir « ${photo.title} »`"
        @click="$emit('open')"
      >
        <img
          :src="photoUrl"
          :alt="photo.title"
          class="honors-figure__img"
          loading="lazy"
        >
      </button>
    </div>

    <figcaption class="honors-figure__caption">
      <div class="honors-figure__title-row">
        <span class="honors-figure__title">{{ photo.title || 'Sans titre' }}</span>
        <v-menu
          location="bottom"
          :close-on-content-click="false"
          offset="6"
        >
          <template #activator="{ props }">
            <button
              type="button"
              class="honors-figure__stats-btn"
              aria-label="Statistiques de la photo"
              v-bind="props"
            >
              <i class="fas fa-chart-simple" />
            </button>
          </template>
          <div class="honors-stats">
            <div class="honors-stats__title">
              {{ photo.title || 'Sans titre' }}
            </div>
            <dl class="honors-stats__figures">
              <div>
                <dt>Points</dt>
                <dd>{{ photo.points }}</dd>
              </div>
              <div>
                <dt>Plumes</dt>
                <dd>{{ photo.feathers }}</dd>
              </div>
              <div>
                <dt>Votants</dt>
                <dd>{{ photo.voters }}</dd>
              </div>
            </dl>
            <div
              v-if="families.length"
              class="honors-stats__families"
            >
              <div class="honors-stats__subhead">
                Par famille
              </div>
              <div
                v-for="family in families"
                :key="family.family"
                class="honors-stats__family"
              >
                <span class="honors-stats__family-name">{{ family.label }}</span>
                <span class="honors-stats__bar">
                  <span
                    class="honors-stats__bar-fill"
                    :style="{ width: `${family.ratio * 100}%` }"
                  />
                </span>
                <span class="honors-stats__family-value">
                  {{ family.points }} pt{{ family.points > 1 ? 's' : '' }} · {{ family.votes }} vote{{ family.votes > 1 ? 's' : '' }}<template v-if="family.feathers"> · {{ family.feathers }} <i class="fas fa-feather-alt" /></template>
                </span>
              </div>
            </div>
          </div>
        </v-menu>
      </div>

      <ul class="honors-figure__awards">
        <li
          v-for="award in photo.awards"
          :key="`${award.award}-${award.categoryId}`"
          class="honors-figure__award"
        >
          <span
            v-if="award.award !== 'honor'"
            class="award-pill"
            :class="`award-pill--${award.award}`"
          />
          <i
            v-else
            class="far fa-smile honors-figure__honor"
          />
          {{ awardLabel(award) }}
        </li>
      </ul>
    </figcaption>
  </figure>
</template>

<script>
import { honorsPhotoUrl, honorsAwardLabel } from '../../services/agpaHonors';
import { familyLabel } from '../../middleware/familyBook';

// Une photo de la Salle des honneurs : cadre doré pour la plus primée de l'édition,
// sinon marie-louise blanche et filet noir ; titre, récompenses et statistiques des votes.
export default {
    name: 'HonorsFigure',
    props: {
        photo: { type: Object, required: true },
        // Photo la plus primée de l'édition : cadre doré « tableau de musée »
        featured: { type: Boolean, default: false }
    },
    emits: ['open'],
    computed: {
        photoUrl() {
            return honorsPhotoUrl(this.photo);
        },
        families() {
            const list = this.photo.families || [];
            const max = Math.max(1, ...list.map(f => f.points));
            return list.map(f => ({
                ...f,
                label: f.family === 'autre' ? 'Autres' : familyLabel(f.family),
                ratio: f.points / max
            }));
        }
    },
    methods: {
        awardLabel: honorsAwardLabel
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.honors-figure {
    margin: 0;
    width: 300px;
    max-width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;

    &__box {
        height: 290px;
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    &__frame {
        display: block;
        padding: 0;
        border: none;
        background: none;
        cursor: zoom-in;
        line-height: 0;
    }

    // Photo ordinaire : marie-louise blanche de 1px, filet noir de 1px, ombre douce
    &__img {
        display: block;
        max-width: 280px;
        max-height: 260px;
        width: auto;
        height: auto;
        object-fit: contain;
        padding: 1px;
        background: #fff;
        border: 1px solid #000;
        box-shadow: 0 12px 26px rgba(0, 0, 0, .5);
    }

    // Photo la plus primée : cadre doré biseauté, la photo n'a plus ni marie-louise ni filet
    &--featured &__frame {
        padding: 9px;
        border-radius: 2px;
        background: linear-gradient(135deg, #f6dc8e 0%, #d4a73c 22%, #a67c1f 45%, #e2c06b 62%, #f6dc8e 78%, #a67c1f 100%);
        box-shadow:
            inset 1px 1px 0 rgba(255, 255, 255, .55),
            inset -1px -1px 0 rgba(0, 0, 0, .45),
            0 16px 32px rgba(0, 0, 0, .6),
            0 0 14px rgba(226, 192, 107, .35);
    }

    &--featured &__img {
        max-width: 262px;
        max-height: 242px;
        padding: 0;
        background: none;
        border: none;
        // Biseau intérieur entre le cadre et la photo
        box-shadow:
            0 0 0 1px rgba(60, 40, 6, .8),
            0 0 0 3px rgba(246, 220, 142, .35);
    }

    &__caption {
        margin-top: 12px;
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        text-align: center;
    }

    &__title-row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        max-width: 100%;
    }

    &__title {
        font-family: $gala-font-serif;
        font-style: italic;
        font-weight: 600;
        font-size: 18px;
        line-height: 1.2;
        color: $gala-ivory;
        font-variant-numeric: lining-nums;
        overflow-wrap: anywhere;
    }

    &__stats-btn {
        flex: 0 0 auto;
        width: 26px;
        height: 26px;
        border-radius: 50%;
        border: 1px solid $gala-border-soft;
        background: rgba(0, 0, 0, .2);
        color: $gala-gold;
        font-size: 11px;
        cursor: pointer;
        transition: box-shadow .2s ease, background .2s ease;

        &:hover,
        &[aria-expanded='true'] {
            background: rgba(226, 192, 107, .14);
            box-shadow: 0 0 8px rgba(226, 192, 107, .4);
        }
    }

    &__awards {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 6px;
    }

    &__award {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 24px;
        padding: 0 10px 0 6px;
        border-radius: 999px;
        border: 1px solid rgba(226, 192, 107, .3);
        background: rgba(0, 0, 0, .22);
        font-size: 12px;
        color: $gala-silver;
        white-space: nowrap;

        .award-pill {
            width: 12px;
            height: 12px;
        }
    }

    &__honor {
        color: $gala-gold;
        font-size: 12px;
    }
}

// Popover des statistiques (téléporté, mais garde les styles du composant)
.honors-stats {
    min-width: 240px;
    max-width: min(320px, calc(100vw - 24px));
    padding: 14px 16px;
    border-radius: $gala-radius;
    border: 1px solid $gala-border;
    background: $gala-card-bg;
    box-shadow: 0 14px 32px rgba(0, 0, 0, .5), 0 0 10px rgba(226, 192, 107, .34);
    color: $gala-ivory;

    &__title {
        font-family: $gala-font-serif;
        font-style: italic;
        font-weight: 600;
        font-size: 17px;
        margin-bottom: 10px;
    }

    &__figures {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        margin: 0;

        div {
            text-align: center;
        }

        dt {
            @include gala-smallcaps(11px, .16em);
            color: $gala-muted;
        }

        dd {
            margin: 0;
            font-family: $gala-font-serif;
            font-weight: 700;
            font-size: 26px;
            line-height: 1.1;
            font-variant-numeric: lining-nums;
            color: $gala-gold;
        }
    }

    &__families {
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1px solid rgba(226, 192, 107, .2);
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    &__subhead {
        @include gala-smallcaps(11px, .2em);
        color: $gala-gold;
    }

    &__family {
        display: grid;
        grid-template-columns: 74px 1fr;
        grid-template-areas: 'name bar' 'name value';
        column-gap: 10px;
        align-items: center;
    }

    &__family-name {
        grid-area: name;
        font-family: $gala-font-serif;
        font-weight: 600;
        font-size: 14px;
        color: $gala-ivory;
    }

    &__bar {
        grid-area: bar;
        height: 6px;
        border-radius: 3px;
        background: rgba(255, 255, 255, .08);
        overflow: hidden;
    }

    &__bar-fill {
        display: block;
        height: 100%;
        border-radius: 3px;
        background: linear-gradient(90deg, $gala-gold-darker, $gala-gold, $gala-gold-light);
    }

    &__family-value {
        grid-area: value;
        font-size: 11px;
        color: $gala-muted;
        font-variant-numeric: lining-nums;

        i {
            font-size: 10px;
        }
    }
}

@include gala-mobile {
    .honors-figure {
        width: 100%;

        &__box {
            height: auto;
        }

        &__img {
            max-width: calc(100vw - 60px);
            max-height: 360px;
        }

        &--featured &__img {
            max-width: calc(100vw - 80px);
            max-height: 340px;
        }
    }
}
</style>
