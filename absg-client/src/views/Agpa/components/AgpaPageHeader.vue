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
          <img
            :src="zaffa"
            alt=""
            class="page-header__zaffa page-header__zaffa--mobile"
          >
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
        <img
          :src="zaffa"
          alt=""
          class="page-header__zaffa"
        >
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
// - bulle de Zaffa : prop « bubble » (texte, **gras**) ou slot « bubble ».
export default {
    name: "AgpaPageHeader",
    components: { ZaffaBubble },
    props: {
        title: { type: String, default: "" },
        subtitle: { type: String, default: "" },
        kicker: { type: String, default: "" },
        name: { type: String, default: "" },
        bubble: { type: String, default: "" },
        zaffa: { type: String, default: "/img/zaffa/ceremonie.png" }
    },
    computed: {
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
    height: 150px;
    width: auto;
    filter: drop-shadow(0 8px 12px rgba(0, 0, 0, .55));
}

.page-header__zaffa--mobile {
    display: none;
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

    .page-header__zaffa--mobile {
        display: block;
        height: 104px;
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
