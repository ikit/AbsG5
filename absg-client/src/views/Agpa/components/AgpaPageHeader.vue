<template>
  <header class="page-header">
    <div class="page-header__main">
      <div class="page-header__text">
        <h1 class="page-header__title">
          {{ title }}
        </h1>
        <div class="page-header__row">
          <div
            v-if="subtitle"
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
        <div
          v-if="$slots.bubble"
          class="page-header__bubble"
        >
          <slot name="bubble" />
        </div>
        <img
          :src="zaffa"
          alt=""
          class="page-header__zaffa"
        >
      </div>
    </div>
    <div
      v-if="$slots.bubble"
      class="page-header__bubble page-header__bubble--mobile"
    >
      <slot name="bubble" />
    </div>
  </header>
</template>

<script>
// En-tête des pages AGPA hors phases (Palmarès…) : même mise en page que PhaseHeader,
// sans la frise des phases.
export default {
    name: "AgpaPageHeader",
    props: {
        title: { type: String, required: true },
        subtitle: { type: String, default: "" },
        zaffa: { type: String, default: "/img/zaffa/ceremonie.png" }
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

.page-header__bubble {
    position: relative;
    margin-top: 10px;
    padding: 10px 16px;
    max-width: 230px;
    background: $gala-ivory;
    color: $gala-btn-text;
    border: 1px solid $gala-gold;
    border-radius: 14px;
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 600;
    font-size: 18px;
    line-height: 1.2;
    box-shadow: 0 6px 16px rgba(0, 0, 0, .35);

    :deep(strong) {
        font-weight: 700;
        color: $gala-gold-darker;
    }

    // Pointe de la bulle, vers Zaffa
    &::after {
        content: '';
        position: absolute;
        right: -8px;
        top: 18px;
        width: 14px;
        height: 14px;
        background: $gala-ivory;
        border-right: 1px solid $gala-gold;
        border-top: 1px solid $gala-gold;
        transform: rotate(45deg);
    }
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

    // Sur téléphone, la bulle passe sous le texte, pointe vers le haut (Zaffa)
    .page-header__bubble--mobile {
        display: block;
        max-width: none;
        margin: 14px 0 0;
        font-size: 16px;

        &::after {
            right: 40px;
            top: -8px;
            border-right: none;
            border-left: 1px solid $gala-gold;
        }
    }
}
</style>
