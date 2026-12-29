<template>
  <div>
    <div class="month">
      <div
        class="month__weekdays"
        aria-hidden="true"
      >
        <span
          v-for="day in weekdays"
          :key="day"
        >{{ day.substring(0, 3) }}</span>
      </div>
      <div
        v-for="week in weeks"
        :key="week.monday"
        class="month__week"
        :style="{ '--lanes': Math.max(week.lanes, 1) }"
      >
        <button
          v-for="(day, i) in week.days"
          :key="day.iso"
          type="button"
          class="month__day"
          :class="{ 'is-outside': !day.inMonth, 'is-weekend': i > 4, 'is-today': day.iso === today }"
          :aria-label="`Ajouter un séjour à partir du ${formatDay(day.iso, { weekday: true })}`"
          @click="$emit('create', day.iso)"
        >
          <span class="month__number">{{ day.number }}</span>
        </button>
        <StayBar
          v-for="segment in week.segments"
          :key="segment.stay.id"
          :segment="segment"
          :length="7"
          @open="$emit('open', $event)"
        />
        <MemoMark
          v-for="mark in week.marks"
          :key="`memo-${mark.index}`"
          class="month__memo"
          :mark="mark"
          :style="{ right: `calc(${(6 - mark.index) / 7 * 100}% + var(--mark-margin))` }"
          @open="$emit('open-memo', $event)"
        />
      </div>
    </div>

    <ul
      v-if="monthStays.length"
      class="month__list"
    >
      <li
        v-for="stay in monthStays"
        :key="stay.id"
      >
        <button
          type="button"
          class="month__stay"
          :style="{ '--stay-color': stayKind(stay.kind).color }"
          @click="$emit('open', stay)"
        >
          <span class="month__stay-head">
            <span class="month__stay-title">{{ stay.title }}</span>
            <span class="month__stay-kind">{{ stayKind(stay.kind).label }}</span>
          </span>
          <span class="month__dates">
            <span>
              <small>Arrivée</small>
              {{ formatDay(stay.startDate, { weekday: true }) }}<template v-if="stay.arrivalTime">, {{ stay.arrivalTime }}</template>
            </span>
            <span>
              <small>Départ</small>
              {{ formatDay(stay.endDate, { weekday: true }) }}<template v-if="stay.departureTime">, {{ stay.departureTime }}</template>
            </span>
          </span>
          <span class="month__meta">
            {{ formatNights(nights(stay)) }}<template v-if="stay.guests">, {{ stay.guests }} pers.</template>
            <span
              v-if="memoCount(stay)"
              class="month__memos"
            >{{ memoCount(stay) }} mémo{{ memoCount(stay) > 1 ? 's' : '' }}</span>
          </span>
        </button>
      </li>
    </ul>
    <p
      v-else
      class="month__free"
    >
      L'appartement est libre tout le mois. Touchez un jour pour y ajouter un séjour.
    </p>
  </div>
</template>

<script>
import { WEEKDAYS, formatDay, formatNights, memoMarks, memosOfStay, monthBands, nights, stayKind, staysOfMonth } from "../../middleware/lanslevillard";
import MemoMark from "./MemoMark.vue";
import StayBar from "./StayBar.vue";

// Un mois en détail : calendrier par semaines, puis les séjours avec leurs jours d'arrivée et de départ
export default {
    name: "MonthPlanner",
    components: { MemoMark, StayBar },
    props: {
        stays: { type: Array, required: true },
        memos: { type: Array, required: true },
        year: { type: Number, required: true },
        month: { type: Number, required: true },
        today: { type: String, required: true }
    },
    emits: ["open", "open-memo", "create"],
    data: () => ({ weekdays: WEEKDAYS }),
    computed: {
        weeks() {
            return monthBands(this.stays, this.year, this.month)
                .map(week => ({ ...week, marks: memoMarks(this.memos, week.monday, 7) }));
        },
        monthStays() {
            return staysOfMonth(this.stays, this.year, this.month);
        }
    },
    methods: {
        formatDay,
        formatNights,
        nights,
        stayKind,
        memoCount(stay) {
            return memosOfStay(this.memos, stay).length;
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.month {
    --bar-top: 36px;
    --bar-h: 26px;
    --bar-gap: 3px;
    --mark-size: 24px;
    --mark-margin: 8px;
    @include gala-card(false);
    overflow: hidden;
}

.month__weekdays {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    padding: 9px 0 7px;
    text-align: center;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 16px;
    color: $gala-silver;
}

.month__week {
    position: relative;
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    height: calc(var(--bar-top) + var(--lanes) * (var(--bar-h) + var(--bar-gap)) + 14px);
    border-top: 1px solid rgba(226, 192, 107, .22);
}

.month__day {
    display: flex;
    align-items: flex-start;
    padding: 5px;
    color: $gala-ivory;
    cursor: pointer;

    & + & {
        border-left: 1px solid rgba(255, 255, 255, .07);
    }

    &.is-weekend {
        background: rgba(0, 0, 0, .18);
    }

    &.is-outside .month__number {
        color: $gala-muted;
        opacity: .65;
    }

    &:hover {
        background: rgba(226, 192, 107, .1);
    }

    &:focus-visible {
        outline: 2px solid $gala-gold;
        outline-offset: -2px;
    }

    &.is-today .month__number {
        background: $gala-gold;
        color: $gala-btn-text;
        font-weight: 700;
    }
}

// En haut à droite de la case du jour, en face du numéro
.month__memo {
    top: 6px;
}

.month__number {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 26px;
    height: 26px;
    border-radius: 13px;
    font-size: 15px;
    font-variant-numeric: lining-nums tabular-nums;
}

.month__list {
    list-style: none;
    padding: 0;
    margin: 18px 0 0;
    display: grid;
    gap: 8px;
}

.month__stay {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 2fr) 120px;
    align-items: center;
    gap: 6px 24px;
    width: 100%;
    padding: 12px 18px;
    text-align: left;
    border-radius: $gala-radius;
    background: rgba(0, 0, 0, .2);
    color: $gala-ivory;
    cursor: pointer;

    &:hover {
        background: rgba(0, 0, 0, .32);
    }

    &:focus-visible {
        outline: 2px solid $gala-gold;
    }
}

.month__stay-head {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.month__stay-title {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 21px;
    line-height: 1.2;
    overflow-wrap: anywhere;
}

.month__stay-kind {
    font-size: 13px;
    color: var(--stay-color);
}

.month__dates {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;

    small {
        display: block;
        font-size: 12px;
        color: $gala-muted;
    }
}

.month__meta {
    text-align: right;
    font-size: 14px;
    color: $gala-silver;
}

.month__memos {
    display: block;
    color: $gala-gold-light;
}

.month__free {
    margin: 18px 0 0;
    color: $gala-silver;
}

@include gala-phone {
    .month {
        --mark-size: 18px;
        --mark-margin: 2px;
    }

    .month__memo {
        top: 9px;
    }

    .month__stay {
        grid-template-columns: minmax(0, 1fr);
        padding: 12px 14px;
    }

    .month__meta {
        text-align: left;
    }

    .month__memos {
        display: inline;
        margin-left: 8px;
    }
}
</style>
