<template>
  <div class="year">
    <div
      class="year__row year__row--head"
      aria-hidden="true"
    >
      <span />
      <div class="year__days">
        <span
          v-for="day in 31"
          :key="day"
          :class="{ 'is-minor': day % 5 && day !== 1 }"
        >{{ day }}</span>
      </div>
    </div>
    <div
      v-for="band in bands"
      :key="band.month"
      class="year__row"
      :class="{ 'has-memos': band.marks.length }"
      :style="{ '--lanes': Math.max(band.lanes, 1) }"
    >
      <router-link
        :to="`/lanslevillard/${year}/${band.month}`"
        class="year__month"
        :aria-label="`Voir ${band.label.toLowerCase()} ${year} en détail`"
      >
        <span class="year__month-full">{{ band.label }}</span>
        <span
          class="year__month-short"
          aria-hidden="true"
        >{{ band.short }}</span>
      </router-link>
      <!-- Les 31 colonnes sont communes à tous les mois ; la bande s'arrête au dernier jour du mois -->
      <div class="year__track">
        <div
          class="year__band"
          :style="{ width: `${band.length / 31 * 100}%` }"
          @click="$router.push(`/lanslevillard/${year}/${band.month}`)"
        >
          <span
            v-for="day in band.length"
            :key="day"
            class="year__cell"
            :class="{
              'is-weekend': weekday(band.first + day - 1) > 4,
              'is-today': band.first + day - 1 === todayDay
            }"
          />
          <StayBar
            v-for="segment in band.segments"
            :key="segment.stay.id"
            :segment="segment"
            :length="band.length"
            @open="$emit('open', $event)"
          />
          <MemoMark
            v-for="mark in band.marks"
            :key="`memo-${mark.index}`"
            class="year__memo"
            :mark="mark"
            :style="{ left: `${(mark.index + 0.5) / band.length * 100}%` }"
            @open="$emit('open-memo', $event)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { memoMarks, toDay, weekday, yearBands } from "../../middleware/lanslevillard";
import MemoMark from "./MemoMark.vue";
import StayBar from "./StayBar.vue";

// L'année d'un coup d'œil : une ligne par mois, une colonne par jour. Un clic sur un mois l'ouvre en détail.
export default {
    name: "YearPlanner",
    components: { MemoMark, StayBar },
    props: {
        stays: { type: Array, required: true },
        memos: { type: Array, required: true },
        year: { type: Number, required: true },
        today: { type: String, required: true }
    },
    emits: ["open", "open-memo"],
    computed: {
        bands() {
            return yearBands(this.stays, this.year)
                .map(band => ({ ...band, marks: memoMarks(this.memos, band.first, band.length) }));
        },
        todayDay() {
            return toDay(this.today);
        }
    },
    methods: { weekday }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.year {
    --bar-top: 6px;
    --bar-h: 24px;
    --bar-gap: 3px;
    --month-w: 116px;
    --mark-size: 22px;
    // Hauteur de la ligne des mémos, sous les séjours
    --memo-h: 0px;
    @include gala-card(false);
    padding: 10px 16px 14px;
}

.year__row {
    display: grid;
    grid-template-columns: var(--month-w) minmax(0, 1fr);

    & + & {
        border-top: 1px solid rgba(226, 192, 107, .16);
    }
}

.year__row.has-memos {
    --memo-h: calc(var(--mark-size) + 4px);
}

.year__days {
    display: grid;
    grid-template-columns: repeat(31, minmax(0, 1fr));
    padding-bottom: 5px;
    text-align: center;
    font-size: 12px;
    color: $gala-muted;
    font-variant-numeric: lining-nums tabular-nums;
}

.year__month {
    display: flex;
    align-items: center;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 19px;
    color: $gala-ivory;
    text-decoration: none;

    &:hover {
        color: $gala-gold-light;
    }
}

.year__month-short {
    display: none;
}

.year__band {
    position: relative;
    display: flex;
    height: calc(var(--bar-top) * 2 + var(--lanes) * (var(--bar-h) + var(--bar-gap)) - var(--bar-gap) + var(--memo-h));
    cursor: pointer;

    &:hover {
        background: rgba(226, 192, 107, .06);
    }
}

.year__memo {
    bottom: var(--bar-top);
    transform: translateX(-50%);
}

.year__cell {
    flex: 1 1 0;
    border-left: 1px solid rgba(255, 255, 255, .05);

    &.is-weekend {
        background: rgba(0, 0, 0, .2);
    }

    &.is-today {
        background: rgba(226, 192, 107, .3);
        box-shadow: inset 0 0 0 1px $gala-gold;
    }
}

@include gala-mobile {
    .year__days .is-minor {
        visibility: hidden;
    }
}

@include gala-phone {
    .year {
        --bar-top: 8px;
        --bar-h: 26px;
        --month-w: 42px;
        --mark-size: 18px;
        padding: 8px 8px 10px;
    }

    .year__days {
        font-size: 11px;

        span {
            // Les nombres à deux chiffres débordent de leur colonne : on les laisse centrés dessus
            display: flex;
            justify-content: center;
        }
    }

    .year__month {
        font-size: 16px;
    }

    .year__month-full {
        display: none;
    }

    .year__month-short {
        display: inline;
    }
}
</style>
