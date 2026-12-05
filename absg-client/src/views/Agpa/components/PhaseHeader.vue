<template>
  <header class="phase-header">
    <div class="phase-header__main">
      <div class="phase-header__text">
        <h1 class="phase-header__title">
          A.G.P.A. <span class="phase-header__year">{{ year }}</span>
        </h1>
        <div class="phase-header__row">
          <div class="phase-header__phase">
            <div class="phase-header__number">
              Phase <span class="phase-header__digit">{{ phase }}</span>
            </div>
            <div class="phase-header__name">
              {{ current.name }}
            </div>
          </div>
          <img
            :src="zaffaSrc"
            alt=""
            class="phase-header__zaffa phase-header__zaffa--mobile"
          >
        </div>
        <p class="phase-header__intro">
          {{ current.intro }}
          <a
            v-if="withHelp"
            href="#"
            class="phase-header__help"
            @click.prevent="$emit('help')"
          >Comment ça marche ?</a>
        </p>
      </div>
      <div class="phase-header__zaffa-box">
        <div class="phase-header__bubble">
          {{ current.bubble }}
        </div>
        <img
          :src="zaffaSrc"
          alt=""
          class="phase-header__zaffa"
        >
      </div>
    </div>

    <ol
      class="phase-timeline"
      aria-label="Étapes du concours"
    >
      <span
        class="phase-timeline__progress"
        :style="{ width: `calc((100% - 34px) * ${(phase - 1) / 4})` }"
      />
      <li
        v-for="step in steps"
        :key="step.number"
        class="phase-timeline__step"
        :class="{
          'is-done': step.number < phase,
          'is-current': step.number === phase,
          'is-labelled': step.number === phase || (step.number === 5 && phase < 4)
        }"
      >
        <span class="phase-timeline__medal">
          <v-icon
            v-if="step.number < phase"
            size="12"
          >fas fa-check</v-icon>
          <span v-else>{{ step.number }}</span>
        </span>
        <span class="phase-timeline__label">
          <span class="phase-timeline__name">{{ step.name }}</span>
          <span class="phase-timeline__date">{{ step.date }}</span>
        </span>
      </li>
    </ol>
  </header>
</template>

<script>
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { mapState } from '../../../stores/helpers';

// Noms, textes d'introduction et bulles de Zaffa pour chaque phase.
// {end} = fin de la phase, {ceremony} = date de la cérémonie.
const PHASES = {
    1: {
        name: "Enregistrement",
        title: "Enregistrement des photos",
        intro: "Déposez jusqu'à deux photos dans chacune des huit catégories. Vous pouvez les modifier ou les remplacer jusqu'au {end}.",
        bubble: "À vos photos !"
    },
    2: {
        name: "Vérification",
        title: "Vérification des photos",
        intro: "Chacun vérifie que les photos respectent le règlement. En cas de doute, ouvrez une discussion sur la photo concernée. Les votes commencent le {end}.",
        bubble: "Tout est en règle ?"
    },
    3: {
        name: "Votes",
        title: "Votes",
        intro: "Attribuez vos étoiles dans chaque catégorie et vos plumes aux meilleurs titres. Les votes sont clos le {end}.",
        bubble: "À vous de voter !"
    },
    4: {
        name: "Dépouillement",
        title: "Dépouillement",
        intro: "Les votes sont clos. Les résultats seront dévoilés lors de la cérémonie du {ceremony}.",
        bubble: "Les urnes sont scellées…"
    },
    5: {
        name: "Cérémonie",
        title: "Cérémonie",
        intro: "Le palmarès est connu ! Revivez la cérémonie et découvrez les lauréats de l'édition.",
        bubble: "Bravo aux lauréats !"
    }
};

function formatDate(date, pattern) {
    if (!date) {
        return "";
    }
    return format(new Date(date), pattern, { locale: fr });
}

export default {
    props: {
        phase: { type: Number, required: true },
        withHelp: { type: Boolean, default: false }
    },
    emits: ['help'],
    computed: {
        ...mapState(['agpaMeta']),
        year() {
            return this.agpaMeta ? this.agpaMeta.year : new Date().getFullYear();
        },
        boundaries() {
            return this.agpaMeta && Array.isArray(this.agpaMeta.boudaries) ? this.agpaMeta.boudaries : [];
        },
        current() {
            const p = PHASES[this.phase] || PHASES[1];
            const end = this.boundaries[this.phase - 1] ? formatDate(this.boundaries[this.phase - 1].endDate, "EEEE d MMMM 'à' HH'h'mm") : "";
            const ceremony = this.boundaries[3] ? formatDate(this.boundaries[3].endDate, "EEEE d MMMM 'à' HH'h'mm") : "";
            return {
                name: p.title,
                bubble: p.bubble,
                intro: p.intro.replace("{end}", end).replace("{ceremony}", ceremony)
            };
        },
        steps() {
            return [1, 2, 3, 4, 5].map(n => ({
                number: n,
                name: PHASES[n].name,
                date: this.boundaries[n - 1] ? formatDate(this.boundaries[n - 1].startDate, "d MMM") : ""
            }));
        },
        zaffaSrc() {
            return this.phase === 1 ? "/img/zaffa/agpa-phase1.png" : "/img/zaffa/ceremonie.png";
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.phase-header {
    max-width: 1200px;
    margin: 0 auto;
    padding: 28px 32px 8px;
    text-align: left;
}

.phase-header__main {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
}

.phase-header__text {
    flex: 1 1 auto;
    min-width: 0;
}

.phase-header__title {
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

// Les chiffres de Tangerine sont petits : l'année est agrandie
.phase-header__year {
    font-size: 1.6em;
    line-height: 1;
}

.phase-header__row {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
}

.phase-header__number {
    @include gala-smallcaps(15px, .28em);
    color: $gala-gold;
}

.phase-header__digit {
    font-family: $gala-font-sans;
    font-weight: 500;
    letter-spacing: 0;
}

.phase-header__name {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 30px;
    line-height: 1.15;
    color: $gala-ivory;
    font-variant-numeric: lining-nums;
}

.phase-header__intro {
    max-width: 680px;
    margin: 10px 0 0;
    color: $gala-silver;
    line-height: 1.55;
}

.phase-header__help {
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 1.1em;
    color: $gala-gold;
    white-space: nowrap;
    margin-left: 6px;

    &:hover {
        color: $gala-gold-light;
    }
}

.phase-header__zaffa-box {
    position: relative;
    flex: 0 0 auto;
    display: flex;
    align-items: flex-start;
    gap: 6px;
}

.phase-header__zaffa {
    height: 150px;
    width: auto;
    filter: drop-shadow(0 8px 12px rgba(0, 0, 0, .55));
}

.phase-header__zaffa--mobile {
    display: none;
}

.phase-header__bubble {
    position: relative;
    margin-top: 10px;
    padding: 10px 16px;
    max-width: 200px;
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

// ---------------------------------------------------------------------------
// Frise des 5 phases
// ---------------------------------------------------------------------------
.phase-timeline {
    position: relative;
    list-style: none;
    display: flex;
    justify-content: space-between;
    margin: 26px 0 0;
    padding: 0 0 44px;

    // Trait de fond, du premier au dernier médaillon
    &::before {
        content: '';
        position: absolute;
        top: 17px;
        left: 17px;
        right: 17px;
        height: 1px;
        background: rgba(226, 192, 107, .25);
    }
}

// Trait doré jusqu'à la phase en cours
.phase-timeline__progress {
    position: absolute;
    top: 17px;
    left: 17px;
    height: 1px;
    background: $gala-gold;
    box-shadow: 0 0 6px rgba(226, 192, 107, .6);
}

.phase-timeline__step {
    position: relative;
    width: 34px;
    flex: 0 0 34px;
}

.phase-timeline__medal {
    position: relative;
    z-index: 1;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: $gala-font-sans;
    font-size: 14px;
    font-weight: 500;
    color: $gala-muted;
    background: $gala-field-bg;
    border: 1px solid $gala-border-soft;

    .is-done & {
        background: linear-gradient(180deg, #3a3c42, #26272b);
        border-color: $gala-border;
        color: $gala-gold;
    }

    .is-current & {
        background: $gala-gold-btn-gradient;
        border-color: $gala-gold-light;
        color: $gala-btn-text;
        box-shadow: 0 0 14px 2px rgba(226, 192, 107, .55);
    }
}

// Libellés sous les médaillons : centrés, sauf le premier (à gauche) et le dernier (à droite)
.phase-timeline__label {
    position: absolute;
    top: 42px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    white-space: nowrap;

    .phase-timeline__step:first-of-type & {
        left: 0;
        transform: none;
        align-items: flex-start;
    }

    .phase-timeline__step:last-of-type & {
        left: auto;
        right: 0;
        transform: none;
        align-items: flex-end;
    }
}

.phase-timeline__name {
    @include gala-smallcaps(13px, .2em);
    color: $gala-silver-2;

    .is-current & {
        color: $gala-gold;
    }
}

.phase-timeline__date {
    font-size: 12px;
    color: $gala-muted;
    font-variant-numeric: lining-nums;
}

// ---------------------------------------------------------------------------
// Téléphone
// ---------------------------------------------------------------------------
@include gala-mobile {
    .phase-header {
        padding: 18px 16px 4px;
    }

    .phase-header__title {
        // Tient sur une ligne à 390 px
        font-size: clamp(40px, 14.5vw, 64px);
        text-align: center;
        margin: -.3em 0 0;
        padding: .3em .1em .1em;
    }

    .phase-header__zaffa-box {
        display: none;
    }

    .phase-header__zaffa--mobile {
        display: block;
        height: 104px;
        margin-bottom: -4px;
    }

    .phase-header__name {
        font-size: 24px;
    }

    .phase-header__intro {
        font-size: 14px;
    }

    .phase-timeline__label {
        visibility: hidden;
    }

    .phase-timeline__step.is-labelled .phase-timeline__label {
        visibility: visible;
    }

    .phase-timeline__name {
        font-size: 11px;
        letter-spacing: .14em;
    }
}
</style>
