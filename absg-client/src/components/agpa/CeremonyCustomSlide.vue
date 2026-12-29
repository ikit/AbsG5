<template>
  <div
    class="custom"
    :class="`custom--${slide.template}`"
  >
    <h3
      v-if="slide.heading"
      class="custom__heading"
    >
      {{ slide.heading }}
    </h3>

    <template v-if="slide.template === 'title'">
      <h1>{{ slide.title }}</h1>
      <img
        v-if="slide.url"
        :src="slide.url"
        alt=""
        class="custom__illustration"
      >
      <p>{{ slide.subtitle }}</p>
    </template>

    <div
      v-else-if="slide.template === 'text'"
      class="custom__body"
    >
      <!-- Les éléments à venir gardent leur place : rien ne bouge d'une étape à l'autre -->
      <div
        v-for="(p, idx) of slide.paragraphs"
        :key="idx"
        class="custom__paragraph"
        :class="[itemClass(idx), { 'custom__paragraph--scroll': p.scroll }]"
      >
        <p
          v-for="line of p.lines"
          :key="line"
        >
          {{ line }}
        </p>
        <small v-if="p.note">{{ p.note }}</small>
      </div>
    </div>

    <div
      v-else-if="slide.template === 'stats'"
      class="custom__body custom__stats"
    >
      <div
        v-for="(item, idx) of slide.items"
        :key="idx"
        class="custom__stat"
        :class="itemClass(idx)"
      >
        <strong>{{ item.value }}</strong>
        <span>{{ item.label }}</span>
      </div>
    </div>

    <template v-else>
      <span
        v-if="slide.number"
        class="custom__number"
      >{{ slide.number }}</span>
      <div
        v-if="slide.question"
        class="custom__question"
      >
        <p>{{ slide.question }}</p>
        <small v-if="slide.note">{{ slide.note }}</small>
      </div>
      <div
        class="custom__answer"
        :class="itemClass(1)"
      >
        <template v-if="slide.template === 'photo'">
          <div class="custom__photo">
            <img
              :src="slide.url"
              :alt="slide.caption"
            >
          </div>
          <div class="custom__caption">
            <span class="custom__side"><img
              v-if="slide.avatar"
              :src="slide.avatar"
              alt=""
            ></span>
            <p>{{ slide.caption }}</p>
            <span class="custom__side"><img
              v-if="slide.award"
              :src="slide.award"
              alt=""
            ></span>
          </div>
        </template>
        <template v-else>
          <img
            :src="slide.avatar"
            alt=""
          >
          <img
            v-if="slide.award"
            :src="slide.award"
            alt=""
          >
        </template>
      </div>
    </template>
  </div>
</template>

<script>
// Une diapo propre à une édition (cf. src/ceremonies/index.js pour les modèles)
export default {
  props: {
    slide: { type: Object, required: true }
  },
  methods: {
    // À venir, ou qui apparaît à cette étape
    itemClass(idx) {
      if (!this.slide.steps) return 'is-new';
      return { 'is-hidden': idx > this.slide.step, 'is-new': idx === this.slide.step };
    }
  }
};
</script>

<style lang="scss" scoped>
.custom {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  color: #f1d99f;
  font-family: 'Tangerine', serif;
  font-size: 52px;
  line-height: 1.1;
  text-align: center;

  h1 {
    margin: 0;
    color: #e9a039;
    font-size: 130px;
    font-weight: 100;
    line-height: 1.1;
    text-shadow: 0 -2px white;
  }

  p {
    margin: 0;
  }

  small {
    display: block;
    margin-top: 4px;
    color: #b9b2a2;
    font: 22px/1.3 'Lucida Sans', Verdana, sans-serif;
  }

  img {
    margin: 0;
    filter: drop-shadow(0 0 4px rgba(255, 255, 255, .9)) drop-shadow(0 0 10px rgba(255, 255, 255, .35));
  }
}

.custom--title {
  justify-content: center;
  gap: 10px;

  p {
    font-size: 76px;
  }
}

.custom__illustration {
  height: 380px;
}

.custom__heading {
  align-self: flex-start;
  flex: none;
  margin: 0;
  color: #e9a039;
  font-size: 50px;
  font-weight: 100;
  line-height: 1.1;
}

.custom__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 44px;
  width: 100%;
}

.custom__paragraph--scroll {
  align-self: center;
  padding: 26px 60px;
  border: 1px solid #a5813f;
  border-radius: 6px;
  background: linear-gradient(#f3e3b8, #dcc286);
  box-shadow: 0 8px 26px #000;
  color: #3d2a10;

  p + p {
    margin-top: 12px;
  }
}

.custom .custom__stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-content: center;
  gap: 60px 30px;
}

.custom__stat {
  display: flex;
  flex-direction: column;

  strong {
    color: #e9a039;
    font: 700 100px/1.1 'Cinzel', serif;
  }
}

.custom__question {
  flex: none;
  margin-top: 6px;
}

.custom__answer {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 50px;
  width: 100%;
  min-height: 0;
}

.custom--person {
  .custom__question {
    margin-top: 60px;
    font-size: 66px;
  }

  .custom__answer img {
    height: 270px;
  }
}

.custom__number {
  position: absolute;
  top: -10px;
  right: 0;
  color: #e9a039;
  font: 900 100px/1 'Cinzel', serif;
}

.custom--photo .custom__answer {
  flex-direction: column;
  gap: 8px;
}

.custom__photo {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 0;
  padding: 12px 0;

  img {
    max-width: 780px;
    max-height: 100%;
    filter: drop-shadow(0 0 10px #000);
  }
}

.custom__caption {
  flex: none;
  display: grid;
  grid-template-columns: 110px 1fr 110px;
  align-items: center;
  gap: 16px;
  width: 100%;
  min-height: 110px;
  font-size: 44px;
  line-height: 1;
}

.custom__side img {
  display: block;
  max-width: 110px;
  height: 110px;
  object-fit: contain;
}

.is-hidden {
  visibility: hidden;
}

// Le nouvel élément n'apparaît que sur la diapo affichée
.present .is-new {
  animation: custom-in .9s ease-out both;
}

.present .custom__number {
  animation: custom-pop .8s ease-out both;
}

.present .custom__number ~ .custom__answer.is-new {
  animation-delay: 1.2s;
}

@keyframes custom-in {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: none; }
}

@keyframes custom-pop {
  from { opacity: 0; transform: scale(2); }
  to { opacity: 1; transform: none; }
}

@media (prefers-reduced-motion: reduce) {
  .present .is-new,
  .present .custom__number {
    animation: none;
  }
}
</style>
