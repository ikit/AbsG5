<template>
  <v-container
    v-if="settings"
    fluid
    :style="{
      padding: $vuetify.display.xs ? '10px' : '20px',
      maxWidth: '800px',
      margin: 'auto'
    }"
  >
    <!-- Section Edition Spéciale -->
    <v-card
      :style="{ marginBottom: $vuetify.display.xs ? '15px' : '20px' }"
      elevation="2"
    >
      <v-card-title class="bg-grey-lighten-4">
        <i
          class="fas fa-star"
          style="margin-right: 10px;"
        />
        Edition spéciale des AGPA {{ settings.agpaSpecialEdition ? settings.agpaSpecialEdition.year : '' }}
      </v-card-title>
      <v-card-text>
        <p class="details">
          Configurer la catégorie spéciale de l'année en cours.
        </p>
        <v-text-field
          v-model="settings.agpaSpecialEdition.title"
          label="Thème de la catégorie spéciale"
          density="comfortable"
        />
        <v-text-field
          v-model="settings.agpaSpecialEdition.description"
          label="Description"
          density="comfortable"
        />
      </v-card-text>
    </v-card>

    <!-- Section Calendrier AGPA -->
    <v-card
      :style="{ marginBottom: $vuetify.display.xs ? '15px' : '20px' }"
      elevation="2"
    >
      <v-card-title class="bg-grey-lighten-4">
        <i
          class="far fa-calendar-alt"
          style="margin-right: 10px;"
        />
        Calendrier des AGPA {{ schedule.year }}
      </v-card-title>
      <v-card-text>
        <p class="details">
          Choisir le début de chaque phase, à l'heure de Paris. Modifier une phase décale d'autant toutes les suivantes.
        </p>

        <div class="step">
          <h3 class="step__title">
            Phase 1 : enregistrement des photos
          </h3>
          <p class="step__summary">
            Débute toujours le {{ formatDateTime(editionStart(schedule.year)) }}, dure {{ formatDuration(editionStart(schedule.year), schedule.phase2) }}
          </p>
        </div>

        <div
          v-for="(step, idx) in steps"
          :key="step.key"
          class="step"
        >
          <h3 class="step__title">
            {{ step.label }}
          </h3>
          <div class="step__fields">
            <v-text-field
              :model-value="schedule[step.key].substring(0, 10)"
              type="date"
              label="Date"
              :min="editionStart(schedule.year).substring(0, 10)"
              :max="editionEnd(schedule.year).substring(0, 10)"
              density="comfortable"
              hide-details
              @update:model-value="setStart(step.key, $event, schedule[step.key].substring(11))"
            />
            <v-text-field
              :model-value="schedule[step.key].substring(11)"
              type="time"
              label="Heure"
              density="comfortable"
              hide-details
              @update:model-value="setStart(step.key, schedule[step.key].substring(0, 10), $event)"
            />
          </div>
          <p
            v-if="errors[step.key]"
            class="step__error"
            role="alert"
          >
            {{ errors[step.key] }}
          </p>
          <p
            v-else
            class="step__summary"
          >
            Débute le {{ formatDateTime(schedule[step.key]) }}<template v-if="steps[idx + 1] && !errors[steps[idx + 1].key]">
              , dure {{ formatDuration(schedule[step.key], schedule[steps[idx + 1].key]) }}
            </template>
          </p>
        </div>
      </v-card-text>
    </v-card>

    <v-btn
      :style="{
        margin: $vuetify.display.xs ? '15px auto' : '20px auto',
        display: 'block'
      }"
      color="primary"
      :size="$vuetify.display.xs ? 'default' : 'large'"
      elevation="2"
      :disabled="hasErrors"
      :loading="saving"
      @click="save()"
    >
      <i
        class="fas fa-save"
        style="margin-right: 8px;"
      />
      Sauvegarder les paramètres
    </v-btn>
  </v-container>
</template>


<script>
import axios from 'axios';
import store from '../../stores/helpers';
import { parseAxiosResponse } from '../../middleware/CommonHelper';
import {
    SCHEDULE_STEPS, editionEnd, editionStart, formatDateTime, formatDuration, scheduleErrors, shiftSchedule
} from '../../middleware/agpaSchedule';

export default {
    data: () => ({
        settings: null,
        saving: false,
        steps: SCHEDULE_STEPS
    }),
    computed: {
        schedule() {
            return this.settings.agpaPhasesSchedule;
        },
        errors() {
            return this.settings ? scheduleErrors(this.schedule) : {};
        },
        hasErrors() {
            return Object.keys(this.errors).length > 0;
        }
    },
    mounted() {
        axios.get(`/api/settings`).then(response => {
            this.settings = parseAxiosResponse(response);
        }).catch( err => {
            store.commit('onError', err);
        });
    },
    methods: {
        editionStart,
        editionEnd,
        formatDateTime,
        formatDuration,

        setStart(key, date, time) {
            this.settings.agpaPhasesSchedule = shiftSchedule(this.schedule, key, `${date}T${time}`);
        },

        save() {
            this.saving = true;
            // Uniquement ce qui est modifiable sur cette page
            const { agpaSpecialEdition, agpaPhasesSchedule } = this.settings;
            axios.post(`/api/settings`, { agpaSpecialEdition, agpaPhasesSchedule }).then(response => {
                this.settings = parseAxiosResponse(response);
                // Les pages AGPA affichent aussitôt les nouvelles dates
                store.dispatch('initAGPA', true);
            }).catch( err => {
                store.commit('onError', err);
            }).finally(() => {
                this.saving = false;
            });
        }
    }
}
</script>

<style lang="scss" scoped>
@use '../../themes/global.scss' as *;

h2 {
    line-height: initial;
    text-align: left;
    margin-bottom: 10px;
    display: inline-block;
    margin-left: 17px;
    font-family: "Comfortaa", sans-serif;
}

.details {
    color: #666;
    font-size: 0.9em;
    margin-bottom: 15px;
    display: block;
}


.step {
    padding: 14px 0;
    border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    text-align: left;
}

.step__title {
    margin: 0 0 8px;
    font-size: 1em;
    font-weight: 500;
}

.step__fields {
    display: grid;
    grid-template-columns: 3fr 2fr;
    gap: 12px;
    margin-bottom: 8px;
}

.step__summary,
.step__error {
    margin: 0;
    font-size: 0.9em;
}

.step__summary {
    opacity: 0.75;
}

.step__error {
    color: rgb(var(--v-theme-error));
}

</style>
