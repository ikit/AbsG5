<template>
  <div
    class="zaffa-bubble"
    :class="{ 'zaffa-bubble--mobile': mobile }"
  >
    <slot>
      <template
        v-for="(seg, i) in segments"
        :key="i"
      >
        <strong v-if="seg.bold">{{ seg.text }}</strong>
        <template v-else>
          {{ seg.text }}
        </template>
      </template>
    </slot>
  </div>
</template>

<script>
// Bulle de Zaffa (fond ivoire, filet or, pointe vers Zaffa).
// Le texte peut marquer du gras avec **…** : il est découpé en segments, sans v-html,
// car les titres et les noms viennent des utilisateurs.
export function bubbleSegments(text) {
    if (!text) {
        return [];
    }
    return String(text)
        .split(/\*\*(.+?)\*\*/g)
        .map((part, i) => ({ text: part, bold: i % 2 === 1 }))
        .filter(seg => seg.text !== "");
}

export default {
    name: "ZaffaBubble",
    props: {
        text: { type: String, default: "" },
        // Variante téléphone : sous le texte, pointe vers le haut
        mobile: { type: Boolean, default: false }
    },
    computed: {
        segments() {
            return bubbleSegments(this.text);
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.zaffa-bubble {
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
    font-variant-numeric: lining-nums;
    overflow-wrap: anywhere;
    box-shadow: 0 6px 16px rgba(0, 0, 0, .35);

    strong,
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

// Sur téléphone, la bulle passe sous le texte, pointe vers le haut (Zaffa)
.zaffa-bubble--mobile {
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
</style>
