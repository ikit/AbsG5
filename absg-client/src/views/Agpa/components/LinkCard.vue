<template>
  <component
    :is="href ? 'a' : 'router-link'"
    v-bind="linkAttrs"
    class="link-card"
    :class="{ 'link-card--featured': featured }"
  >
    <span class="link-card__icon"><v-icon :size="featured ? 22 : 20">{{ icon }}</v-icon></span>
    <span class="link-card__text">
      <span class="link-card__title">{{ title }}</span>
      <span
        v-if="desc"
        class="link-card__desc"
      >{{ desc }}</span>
    </span>
    <v-icon
      size="14"
      class="link-card__arrow"
    >
      {{ href ? 'fas fa-arrow-up-right-from-square' : 'fas fa-chevron-right' }}
    </v-icon>
  </component>
</template>

<script>
// Carte de lien des pages de phase (interne via `to`, externe via `href`)
export default {
    name: 'LinkCard',
    props: {
        to: { type: String, default: null },
        href: { type: String, default: null },
        icon: { type: String, required: true },
        title: { type: String, required: true },
        desc: { type: String, default: "" },
        featured: { type: Boolean, default: false }
    },
    computed: {
        linkAttrs() {
            return this.href
                ? { href: this.href, target: "_blank", rel: "noopener" }
                : { to: this.to };
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.link-card {
    @include gala-card(true);
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 18px 18px 18px 16px;
    color: $gala-ivory;
    text-decoration: none;
}

.link-card__icon {
    flex: 0 0 auto;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid $gala-border;
    color: $gala-gold;
    background: rgba(0, 0, 0, .25);
}

.link-card__text {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    flex: 1 1 auto;
}

.link-card__title {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 21px;
    line-height: 1.15;
}

.link-card__desc {
    font-size: 13px;
    line-height: 1.4;
    color: $gala-muted;
}

.link-card__arrow {
    color: $gala-gold;
    flex: 0 0 auto;
}

.link-card--featured {
    border-color: $gala-border-strong;
    box-shadow: $gala-card-shadow, 0 0 18px rgba(226, 192, 107, .28);

    .link-card__icon {
        background: $gala-gold-btn-gradient;
        border-color: $gala-gold-light;
        color: $gala-btn-text;
    }

    .link-card__title {
        color: $gala-gold-light;
    }
}

@include gala-mobile {
    .link-card__title {
        font-size: 19px;
    }
}
</style>
