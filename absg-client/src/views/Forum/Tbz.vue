<template>
  <div>
    <div :class="{ stickyHeader: $vuetify.display.lgAndUp, stickyHeaderSmall: !$vuetify.display.lgAndUp }">
      <div
        v-if="archive"
        style="padding: 15px 15px 0 15px"
      >
        <router-link
          v-slot="{ navigate }"
          :to="{ path: `/gtheque/grenier` }"
          custom
        >
          <button @click="navigate">
            <v-icon>fas fa-home</v-icon>
            <span
              v-if="$vuetify.display.lgAndUp"
              style="margin-left: 15px"
            >Grenier</span>
          </button>
        </router-link>
        <router-link
          v-slot="{ navigate }"
          :to="{ path: `/gtheque/grenier/forum` }"
          custom
        >
          <button
            style="margin-left: 15px"
            @click="navigate"
          >
            <v-icon start>
              fas fa-chevron-right
            </v-icon> Forum
          </button>
        </router-link>
        <span style="margin-left: 15px">
          <v-icon start>
            fas fa-chevron-right
          </v-icon> T.B.Z.
        </span>
      </div>
      <v-row
        style="padding: 15px"
        align="center"
        justify="center"
      >
        <v-tooltip
          v-if="$vuetify.display.mdAndUp"
          bottom
        >
          <template #activator="{ props }">
            <v-btn
              variant="text"
              :disabled="isLoading || (currentYear == 2004 && currentMonth == 0)"
              v-bind="props"
              @click="go(2004, 0)"
            >
              Janvier 2004
            </v-btn>
          </template>
          <span>Premier message</span>
        </v-tooltip>

        <div>
          <v-tooltip bottom>
            <template #activator="{ props }">
              <v-btn
                icon
                small
                :disabled="isLoading || currentYear < 2015"
                v-bind="props"
                @click="goByMonths(-12)"
              >
                <v-icon>fas fa-angle-double-left</v-icon>
              </v-btn>
            </template>
            <span>Revenir un an en arrière</span>
          </v-tooltip>
          <v-tooltip bottom>
            <template #activator="{ props }">
              <v-btn
                icon
                small
                :disabled="isLoading || currentYear < 2004 || (currentYear == 2004 && currentMonth == 0)"
                v-bind="props"
                @click="goByMonths(-1)"
              >
                <v-icon>fa-chevron-left</v-icon>
              </v-btn>
            </template>
            <span>Revenir un mois en arrière</span>
          </v-tooltip>

          <v-tooltip bottom>
            <template #activator="{ props }">
              <v-btn
                variant="text"
                width="200px"
                :disabled="isLoading"
                v-bind="props"
              >
                {{ monthLabels[currentMonth] }} {{ currentYear }}
              </v-btn>
            </template>
            <span>Modifier directement la date en cours</span>
          </v-tooltip>
          <v-tooltip bottom>
            <template #activator="{ props }">
              <v-btn
                icon
                small
                :disabled="isLoading || currentYear > endYear || (currentYear == endYear && currentMonth >= endMonth)"
                v-bind="props"
                @click="goByMonths(1)"
              >
                <v-icon>fa-chevron-right</v-icon>
              </v-btn>
            </template>
            <span>Aller au mois suivant</span>
          </v-tooltip>
          <v-tooltip bottom>
            <template #activator="{ props }">
              <v-btn
                icon
                small
                :disabled="isLoading || currentYear >= endYear || (currentYear == endYear -1 && currentMonth > endMonth)"
                v-bind="props"
                @click="goByMonths(12)"
              >
                <v-icon>fas fa-angle-double-right</v-icon>
              </v-btn>
            </template>
            <span>Aller à l'année suivante</span>
          </v-tooltip>
        </div>

        <v-tooltip
          v-if="$vuetify.display.mdAndUp"
          bottom
        >
          <template #activator="{ props }">
            <v-btn
              variant="text"
              :disabled="isLoading || (currentYear === endYear && currentMonth === endMonth)"
              v-bind="props"
              @click="go(endYear, endMonth)"
            >
              {{ archive ? 'Dernier mois' : "Aujourd'hui" }}
            </v-btn>
          </template>
          <span>Dernier message</span>
        </v-tooltip>
      </v-row>
    </div>

    <Reader
      ref="messageReader"
      :topic-id="-1"
      :read-only="archive"
    />
  </div>
</template>

<script>
import axios from 'axios';
import { parseAxiosResponse } from '../../middleware/CommonHelper';
import { addMonths } from 'date-fns';
import Reader from "./Reader.vue";

export default {
    components: {
        Reader
    },
    props: {
        // Mode archive : forum consulté en lecture seule depuis le grenier
        archive: {
            type: Boolean,
            default: false,
        },
    },
    data: () => ({
        isLoading: false,
        monthLabels: ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"],
        todayYear: 0,
        todayMonth: 0,
        lastYear: null, // année du dernier message posté sur le TBZ
        lastMonth: null, // mois (0 à 11) du dernier message posté sur le TBZ
        currentYear: 0,
        currentMonth: 0,
    }),
    computed: {
        // Dernier mois consultable : celui du dernier message en archive, le mois en cours sinon
        endYear() {
            return this.archive && this.lastYear !== null ? this.lastYear : this.todayYear;
        },
        endMonth() {
            return this.archive && this.lastYear !== null ? this.lastMonth : this.todayMonth;
        },
    },
    mounted() {
        const today = new Date();
        this.todayYear = today.getFullYear();
        this.todayMonth = today.getMonth();

        // On récupère le mois du dernier message pour ouvrir le TBZ dessus par défaut
        axios.get(`/api/forum/tbz/last`).then(response => {
            const last = parseAxiosResponse(response);
            if (last) {
                this.lastYear = last.year;
                this.lastMonth = last.month;
            }
        }).catch(() => {
            // à défaut, on ouvre le TBZ sur le mois en cours
        }).finally(() => {
            // On récupère les paramètres de filtrage/pagination en query paramter
            const y = Number.parseInt(this.$route.query.y);
            const m = Number.parseInt(this.$route.query.m);
            if (Number.isSafeInteger(y) && Number.isSafeInteger(m) && m >= 0 && m <= 11) {
                this.go(y, m);
            } else if (this.lastYear !== null) {
                this.go(this.lastYear, this.lastMonth);
            } else {
                this.go(this.todayYear, this.todayMonth);
            }
        });

    },
    methods: {
        // Récupère les messages de la période demandé et les affiches
        go(year, month) {

            this.currentYear = year;
            this.currentMonth = month;
            axios.get(`/api/forum/tbz/${year}/${month}`).then(response => {
                const data = parseAxiosResponse(response);
                this.$refs.messageReader.initTopic(data);
            });
        },

        // Additionne (ou soustrait) le nombre de mois demandé et affiche les messages
        goByMonths(months) {
            const date = addMonths(new Date(this.currentYear, this.currentMonth), months);
            this.go(date.getFullYear(), date.getMonth());
        },



    }
};
</script>

<style lang="scss" scoped>
@use '../../themes/global.scss' as *;


h1 {
    font-size: 2em;
    line-height: 50px;
    margin-bottom: 50px;
}


</style>
