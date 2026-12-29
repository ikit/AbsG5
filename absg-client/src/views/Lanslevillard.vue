<template>
  <div class="lans">
    <header class="lans__header">
      <div>
        <h1 class="lans__title">
          Lanslevillard
        </h1>
        <div class="lans__subtitle">
          Qui prend l'appartement, et quand
        </div>
      </div>
      <v-btn
        class="gala-btn lans__add"
        prepend-icon="fas fa-plus"
        @click="createStay()"
      >
        Ajouter un séjour
      </v-btn>
    </header>

    <nav
      class="lans__nav"
      aria-label="Période affichée"
    >
      <router-link
        :to="previousLink"
        class="gala-icon-btn"
        :aria-label="month ? 'Mois précédent' : 'Année précédente'"
      >
        <v-icon size="14">
          fas fa-chevron-left
        </v-icon>
      </router-link>
      <h2 class="lans__period">
        {{ month ? `${monthLabel} ${year}` : year }}
      </h2>
      <router-link
        :to="nextLink"
        class="gala-icon-btn"
        :aria-label="month ? 'Mois suivant' : 'Année suivante'"
      >
        <v-icon size="14">
          fas fa-chevron-right
        </v-icon>
      </router-link>
      <router-link
        v-if="month"
        :to="`/lanslevillard/${year}`"
        class="lans__back"
      >
        Toute l'année
      </router-link>
      <router-link
        v-else-if="year !== currentYear"
        to="/lanslevillard"
        class="lans__back"
      >
        Cette année
      </router-link>
    </nav>

    <v-progress-linear
      v-if="loading"
      indeterminate
      color="primary"
      height="2"
    />
    <div
      v-if="failed"
      class="lans__failed"
      role="alert"
    >
      Le planning n'a pas pu être chargé.
      <button
        type="button"
        @click="load()"
      >
        Réessayer
      </button>
    </div>

    <template v-if="loaded">
      <MonthPlanner
        v-if="month"
        :stays="stays"
        :items="items"
        :year="year"
        :month="month"
        :today="today"
        @open="openStay"
        @create="createStay"
      />
      <YearPlanner
        v-else
        :stays="stays"
        :year="year"
        :today="today"
        @open="openStay"
      />

      <ul class="lans__legend">
        <li
          v-for="kind in kinds"
          :key="kind.value"
        >
          <span
            class="lans__swatch"
            :style="{ background: kind.color }"
          />
          {{ kind.label }}
        </li>
      </ul>

      <div
        class="lans__panels"
        :class="{ 'lans__panels--single': month || !showFree }"
      >
        <section
          v-if="!month && showFree"
          class="lans__panel"
        >
          <h3 class="lans__panel-title">
            Quand c'est libre
          </h3>
          <ul
            v-if="free.length"
            class="lans__free"
          >
            <li
              v-for="period in free"
              :key="period.startDate"
            >
              <button
                type="button"
                @click="createStay(period.startDate, period.endDate)"
              >
                <span class="lans__free-label">{{ freeLabel(period) }}</span>
                <span
                  v-if="period.nights"
                  class="lans__free-nights"
                >{{ formatNights(period.nights) }}</span>
                <v-icon size="12">
                  fas fa-plus
                </v-icon>
              </button>
            </li>
          </ul>
          <p
            v-else
            class="lans__empty"
          >
            Plus aucune période libre en {{ year }}.
          </p>
        </section>

        <ItemsPanel
          class="lans__panel"
          :items="items"
          :users="users"
          :today="today"
          :user="user"
          :save="saveItem"
          :remove="removeItem"
        />

        <!-- Inventaire et finances : uniquement sur la page principale, le mois reste centré sur les séjours -->
        <template v-if="!month">
          <FinancePanel
            class="lans__panel"
            :expenses="expenses"
            :contributions="contributions"
            :users="users"
            :user="user"
            :today="today"
            :save="saveEntry"
            :remove="removeEntry"
          />
          <InventoryPanel
            class="lans__panel"
            :inventory="inventory"
            :user="user"
            :save="saveEntry"
            :remove="removeEntry"
          />
        </template>
      </div>
    </template>

    <StayDetails
      v-model="details.open"
      :stay="detailsStay"
      :items="items"
      :can-edit="canEdit(detailsStay)"
      :busy="saving"
      @edit="editStay"
      @remove="removeStay"
    />
    <StayEditor
      v-model="editor.open"
      :initial="editor.stay"
      :stays="stays"
      :saving="saving"
      @save="saveStay"
    />
  </div>
</template>

<script>
import axios from "axios";
import store from "../store";
import { useUserStore } from "../stores/user";
import { parseAxiosResponse } from "../middleware/CommonHelper";
import {
    MONTHS, STAY_KINDS, formatDay, formatNights, freePeriods, fromDay, toDay, todayIso
} from "../middleware/lanslevillard";
import YearPlanner from "./Lanslevillard/YearPlanner.vue";
import MonthPlanner from "./Lanslevillard/MonthPlanner.vue";
import ItemsPanel from "./Lanslevillard/ItemsPanel.vue";
import FinancePanel from "./Lanslevillard/FinancePanel.vue";
import InventoryPanel from "./Lanslevillard/InventoryPanel.vue";
import StayDetails from "./Lanslevillard/StayDetails.vue";
import StayEditor from "./Lanslevillard/StayEditor.vue";

const API = "/api/lanslevillard";

export default {
    name: "Lanslevillard",
    components: { YearPlanner, MonthPlanner, ItemsPanel, FinancePanel, InventoryPanel, StayDetails, StayEditor },
    data: () => ({
        stays: [],
        items: [],
        users: [],
        inventory: [],
        expenses: [],
        contributions: [],
        loading: false,
        loaded: false,
        failed: false,
        saving: false,
        today: todayIso(),
        kinds: STAY_KINDS,
        details: { open: false, id: null },
        editor: { open: false, stay: null }
    }),
    computed: {
        user() {
            return useUserStore().currentUser;
        },
        currentYear() {
            return Number(this.today.substring(0, 4));
        },
        year() {
            return Number(this.$route.params.year) || this.currentYear;
        },
        // Mois affiché (1 à 12), ou null pour la vue de l'année
        month() {
            const month = Number(this.$route.params.month);
            return month >= 1 && month <= 12 ? month : null;
        },
        monthLabel() {
            return MONTHS[this.month - 1];
        },
        previousLink() {
            return this.linkTo(-1);
        },
        nextLink() {
            return this.linkTo(1);
        },
        showFree() {
            return this.year >= this.currentYear;
        },
        free() {
            return freePeriods(this.stays, this.year, this.today);
        },
        detailsStay() {
            return this.stays.find(s => s.id === this.details.id) ?? null;
        }
    },
    mounted() {
        this.load();
    },
    methods: {
        formatNights,
        linkTo(step) {
            if (!this.month) {
                return `/lanslevillard/${this.year + step}`;
            }
            const index = this.year * 12 + this.month - 1 + step;
            return `/lanslevillard/${Math.floor(index / 12)}/${index % 12 + 1}`;
        },
        freeLabel(period) {
            return period.endDate
                ? `Du ${formatDay(period.startDate)} au ${formatDay(period.endDate)}`
                : `À partir du ${formatDay(period.startDate)}`;
        },
        canEdit(stay) {
            return !!stay && !!this.user && (stay.author?.id === this.user.id || !!this.user.roles?.includes("admin"));
        },
        async load() {
            this.loading = true;
            const data = await this.request(() => axios.get(API));
            this.loading = false;
            this.failed = !data;
            if (data) {
                this.stays = data.stays;
                this.items = data.items;
                this.users = data.users;
                this.inventory = data.inventory;
                this.expenses = data.expenses;
                this.contributions = data.contributions;
                this.loaded = true;
            }
        },
        // Renvoie null en cas d'échec : les erreurs 400 et 500 sont déjà affichées par l'intercepteur du routeur
        async request(call) {
            try {
                return parseAxiosResponse(await call());
            } catch (error) {
                if (error.response?.status !== 409) {
                    store.commit("onSnack", "La connexion au serveur a échoué, rien n'a été enregistré.");
                }
                return error.response?.status === 409 ? { conflict: true } : null;
            }
        },

        // --- Séjours ---
        openStay(stay) {
            this.details = { open: true, id: stay.id };
        },
        // Nouveau séjour : une semaine à partir de la date choisie, ou moins si la période libre est plus courte
        createStay(startDate = null, freeUntil = null) {
            let endDate = startDate ? fromDay(toDay(startDate) + 7) : null;
            if (freeUntil && freeUntil < endDate) {
                endDate = freeUntil;
            }
            this.editor = { open: true, stay: { startDate, endDate, kind: this.user?.rootFamily, title: this.user?.username } };
        },
        editStay() {
            this.editor = { open: true, stay: { ...this.detailsStay } };
            this.details.open = false;
        },
        async saveStay(stay) {
            this.saving = true;
            const saved = await this.request(() => axios.post(`${API}/stay`, stay));
            if (saved?.conflict) {
                // Quelqu'un a réservé entre-temps : on recharge, la fenêtre affiche alors le chevauchement
                await this.load();
                store.commit("onSnack", "Quelqu'un vient de réserver sur ces dates.");
            } else if (saved) {
                await this.load();
                this.editor.open = false;
                store.commit("onSnack", "Séjour enregistré.");
            }
            this.saving = false;
        },
        async removeStay() {
            this.saving = true;
            if (await this.request(() => axios.delete(`${API}/stay/${this.details.id}`))) {
                this.details.open = false;
                await this.load();
                store.commit("onSnack", "Séjour annulé.");
            }
            this.saving = false;
        },

        // --- Choses à prévoir (renvoient true si c'est enregistré) ---
        async saveItem(item) {
            const saved = await this.request(() => axios.post(`${API}/item`, item));
            if (!saved) {
                return false;
            }
            const index = this.items.findIndex(i => i.id === saved.id);
            if (index > -1) {
                this.items.splice(index, 1, saved);
            } else {
                this.items.push(saved);
            }
            return true;
        },
        async removeItem(item) {
            if (await this.request(() => axios.delete(`${API}/item/${item.id}`))) {
                this.items = this.items.filter(i => i.id !== item.id);
                return true;
            }
            return false;
        },

        // --- Inventaire et finances : type = inventory, expense ou contribution ---
        // On recharge tout : ces données dépendent les unes des autres (le solde, les participations d'une dépense…)
        async saveEntry(type, entry) {
            const saved = await this.request(() => axios.post(`${API}/${type}`, entry));
            if (saved) {
                await this.load();
            }
            return !!saved;
        },
        async removeEntry(type, id) {
            const removed = await this.request(() => axios.delete(`${API}/${type}/${id}`));
            if (removed) {
                await this.load();
            }
            return !!removed;
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

.lans {
    max-width: 1200px;
    margin: 0 auto;
    padding: 24px 32px 48px;
}

.lans__header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
}

.lans__title {
    @include gala-gold-text;
    font-family: $gala-font-script;
    font-weight: 700;
    font-size: 80px;
    line-height: 1.1;
    // Marges intérieures : background-clip ne doit pas couper les fioritures
    margin: -.2em 0 0 -.1em;
    padding: .2em .2em .05em .1em;
}

.lans__subtitle {
    font-family: $gala-font-serif;
    font-size: 20px;
    font-weight: 500;
    color: $gala-silver;
}

.lans__add {
    flex: 0 0 auto;
}

.lans__nav {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 26px 0 14px;

    a {
        text-decoration: none;
    }
}

.lans__period {
    min-width: 72px;
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 30px;
    line-height: 1;
    text-align: center;
    color: $gala-ivory;
    font-variant-numeric: lining-nums;
}

.lans__back {
    @include gala-pill(38px);
    margin-left: auto;

    &:hover {
        color: $gala-gold-light;
    }
}

.lans__failed {
    padding: 24px;
    text-align: center;
    color: $gala-silver;

    button {
        margin-left: 8px;
        color: $gala-gold;
        text-decoration: underline;
    }
}

.lans__legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 20px;
    margin: 14px 0 0;
    padding: 0;
    list-style: none;
    font-size: 13px;
    color: $gala-silver;

    li {
        display: inline-flex;
        align-items: center;
        gap: 7px;
    }
}

.lans__swatch {
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

.lans__panels {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    align-items: start;
    gap: 24px;
    margin-top: 28px;
}

.lans__panels--single {
    grid-template-columns: minmax(0, 1fr);
}

.lans__panel {
    @include gala-card(false);
    padding: 18px 20px;
}

.lans__panel-title {
    font-family: $gala-font-serif;
    font-weight: 600;
    font-size: 24px;
    line-height: 1.2;
    color: $gala-ivory;
    margin-bottom: 8px;
}

.lans__free {
    list-style: none;
    padding: 0;
    margin: 0;

    li + li {
        border-top: 1px solid rgba(226, 192, 107, .16);
    }

    button {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 44px;
        text-align: left;
        color: $gala-ivory;

        &:hover {
            color: $gala-gold-light;
        }
    }

    .v-icon {
        color: $gala-gold;
    }
}

.lans__free-label {
    flex: 1 1 auto;
}

.lans__free-nights {
    white-space: nowrap;
    font-size: 13px;
    color: $gala-muted;
}

.lans__empty {
    color: $gala-muted;
    margin: 0;
}

@include gala-mobile {
    .lans__panels {
        grid-template-columns: minmax(0, 1fr);
    }
}

@include gala-phone {
    .lans {
        padding: 14px 12px 32px;
    }

    .lans__header {
        flex-direction: column;
        align-items: stretch;
        gap: 14px;
    }

    .lans__title {
        font-size: 56px;
    }

    .lans__subtitle {
        font-size: 18px;
    }

    .lans__nav {
        gap: 8px;
        margin-top: 18px;
    }

    .lans__period {
        font-size: 24px;
    }

    .lans__back {
        padding: 0 12px;
        font-size: 15px;
    }

    .lans__panel {
        padding: 14px;
    }
}
</style>
