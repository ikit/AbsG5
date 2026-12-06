<template>
  <header class="page-header">
    <div class="page-header__main">
      <div class="page-header__text">
        <h1 class="page-header__title">
          <slot name="title">
            {{ title }}
          </slot>
        </h1>
        <div class="page-header__row">
          <div
            v-if="kicker || name"
            class="page-header__heading"
          >
            <div
              v-if="kicker"
              class="page-header__kicker"
            >
              {{ kicker }}
            </div>
            <div
              v-if="name"
              class="page-header__name"
            >
              {{ name }}
            </div>
          </div>
          <div
            v-else-if="subtitle"
            class="page-header__subtitle"
          >
            {{ subtitle }}
          </div>
          <span class="page-header__zaffa-frame page-header__zaffa--mobile">
            <img
              :src="zaffa"
              alt=""
              class="page-header__zaffa"
            >
            <span
              v-if="zaffaLabel && zaffaLabelBox"
              class="page-header__zaffa-label"
              :style="labelStyle"
              aria-hidden="true"
            >{{ zaffaLabel }}</span>
          </span>
        </div>
        <div
          v-if="$slots.intro"
          class="page-header__intro"
        >
          <slot name="intro" />
        </div>
      </div>
      <div class="page-header__zaffa-box">
        <ZaffaBubble
          v-if="hasBubble"
          class="page-header__bubble"
          :text="bubble"
        >
          <slot
            v-if="$slots.bubble"
            name="bubble"
          />
        </ZaffaBubble>
        <span class="page-header__zaffa-frame">
          <img
            :src="zaffa"
            alt=""
            class="page-header__zaffa"
          >
          <span
            v-if="zaffaLabel && zaffaLabelBox"
            class="page-header__zaffa-label"
            :style="labelStyle"
            aria-hidden="true"
          >{{ zaffaLabel }}</span>
        </span>
      </div>
    </div>
    <ZaffaBubble
      v-if="hasBubble"
      class="page-header__bubble page-header__bubble--mobile"
      :text="bubble"
      mobile
    >
      <slot
        v-if="$slots.bubble"
        name="bubble"
      />
    </ZaffaBubble>
  </header>
</template>

<script>
import ZaffaBubble from './ZaffaBubble.vue';

// En-tête des pages AGPA hors phases (Palmarès, Archives…) : même mise en page que PhaseHeader,
// sans la frise des phases.
// - titre : prop « title » ou slot « title » (ex. « A.G.P.A. » + année agrandie, classe page-header__year) ;
// - sous-titre : « kicker » (petites capitales dorées) + « name » (serif ivoire), ou « subtitle » seul ;
// - bulle de Zaffa : prop « bubble » (texte, **gras**) ou slot « bubble » ;
// - texte écrit sur l'illustration (ex. l'année sur l'étiquette d'un carton) : « zaffaLabel », placé dans
//   « zaffaLabelBox » = { left, top, width, height } en % de l'image.
export default {
    name: "AgpaPageHeader",
    components: { ZaffaBubble },
    props: {
        title: { type: String, default: "" },
        subtitle: { type: String, default: "" },
        kicker: { type: String, default: "" },
        name: { type: String, default: "" },
        bubble: { type: String, default: "" },
        zaffa: { type: String, default: "/img/zaffa/ceremonie.png" },
        zaffaLabel: { type: String, default: "" },
        zaffaLabelBox: { type: Object, default: null }
    },
    computed: {
        labelStyle() {
            const box = this.zaffaLabelBox;
            return {
                left: `${box.left}%`,
                top: `${box.top}%`,
                width: `${box.width}%`,
                height: `${box.height}%`
            };
        },
        hasBubble() {
            return !!(this.bubble || this.$slots.bubble);
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.page-header {
    max-width: 1200px;
    margin: 0 auto;
    padding: 28px 32px 8px;
    text-align: left;
}

.page-header__main {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
}

.page-header__text {
    flex: 1 1 auto;
    min-width: 0;
}

.page-header__title {
    @include gala-gold-text;
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 96px;
    line-height: 1.1;
    white-space: nowrap;
    // Marges intérieures : background-clip ne doit pas couper les fioritures
    margin: -.3em 0 0 -.1em;
    padding: .3em .2em .1em .1em;
    text-align: left;
    text-shadow: none;
}

.page-header__row {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
}

.page-header__subtitle {
    @include gala-smallcaps(15px, .28em);
    color: $gala-gold;
}

.page-header__intro {
    max-width: 680px;
    margin: 12px 0 0;
    color: $gala-silver;
    line-height: 1.55;

    :deep(p) {
        margin: 0;
    }

    :deep(strong) {
        color: $gala-gold-light;
        font-weight: 600;
    }
}

.page-header__zaffa-box {
    position: relative;
    flex: 0 0 auto;
    display: flex;
    align-items: flex-start;
    gap: 6px;
}

.page-header__zaffa {
    height: var(--zaffa-h, 150px);
    width: auto;
    filter: drop-shadow(0 8px 12px rgba(0, 0, 0, .55));
}

// Cadre de l'illustration : sert de repère au texte écrit dessus, dont la taille suit celle de l'image
.page-header__zaffa-frame {
    --zaffa-h: 150px;
    position: relative;
    display: inline-block;
    line-height: 0;

    &.page-header__zaffa--mobile {
        display: none;
    }
}

// Écriture à la plume sur l'étiquette du carton
.page-header__zaffa-label {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: 'Pinyon Script', $gala-font-script;
    font-weight: 400;
    font-size: calc(var(--zaffa-h) * .125);
    line-height: 1;
    color: #3b2714;
    // Encre posée sur le papier : légèrement fondue dans la texture
    mix-blend-mode: multiply;
    opacity: .9;
    text-shadow: 0 0 .5px rgba(59, 39, 20, .6);
    transform: rotate(-2deg);
    white-space: nowrap;
    pointer-events: none;
    user-select: none;
}

.page-header__zaffa-box .page-header__bubble {
    max-width: 230px;
}

// Les chiffres de Tangerine sont petits : l'année est agrandie (slot « title »)
.page-header__title :deep(.page-header__year) {
    font-size: 1.6em;
    line-height: 1;
}

.page-header__kicker {
    @include gala-smallcaps(15px, .28em);
    color: $gala-gold;
}

.page-header__name {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 30px;
    line-height: 1.15;
    color: $gala-ivory;
    font-variant-numeric: lining-nums;
}

.page-header__bubble--mobile {
    display: none;
}

@include gala-mobile {
    .page-header {
        padding: 18px 16px 4px;
    }

    .page-header__title {
        font-size: clamp(40px, 14.5vw, 64px);
        text-align: center;
        margin: -.3em 0 0;
        padding: .3em .1em .1em;
    }

    .page-header__zaffa-box {
        display: none;
    }

    .page-header__zaffa-frame.page-header__zaffa--mobile {
        --zaffa-h: 104px;
        display: inline-block;
        margin-bottom: -4px;
    }

    .page-header__subtitle {
        font-size: 13px;
        letter-spacing: .2em;
    }

    .page-header__intro {
        font-size: 14px;
    }

    .page-header__kicker {
        font-size: 13px;
        letter-spacing: .2em;
    }

    .page-header__name {
        font-size: 24px;
    }

    .page-header__bubble--mobile {
        display: block;
    }
}
</style>
