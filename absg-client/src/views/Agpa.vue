<template>
  <div class="agpa">
    <nav
      class="agpa-tabs"
      aria-label="Onglets AGPA"
    >
      <router-link
        v-for="tab in tabs"
        :key="tab.id"
        :to="tab.url"
        class="agpa-tabs__tab"
        :class="{ 'is-active': isActive(tab) }"
      >
        <v-icon size="14">
          {{ tab.icon }}
        </v-icon>
        <span>{{ tab.label }}</span>
      </router-link>
    </nav>
    <router-view />
  </div>
</template>



<script>
import store from '../stores/helpers';
import { mapState } from '../stores/helpers';
import { AGPA_TABS, isNavActive } from '../middleware/navigation';

export default {
    store,
    data: () => ({
        isAdmin: false
    }),
    computed: {
        ...mapState([
            'agpaMeta',
            'user'
        ]),
        tabs() {
            return AGPA_TABS
                .filter(tab => !tab.adminOnly || this.isAdmin)
                .map(tab => ({
                    ...tab,
                    label: tab.withYear && this.agpaMeta && this.agpaMeta.year ? `${tab.label} ${this.agpaMeta.year}` : tab.label
                }));
        }
    },
    mounted() {
        if (this.user) {
            this.isAdmin = this.user.roles.indexOf("admin") > -1;
        }
        store.dispatch('initAGPA');
    },
    methods: {
        isActive(tab) {
            return isNavActive(tab, this.$route.path);
        }
    }
};
</script>

<style lang="scss" scoped>
@use '@/themes/gala' as *;

// Barre d'onglets AGPA (ordinateur) ; sur téléphone, les onglets sont dans le tiroir
.agpa-tabs {
    position: sticky;
    top: var(--gala-appbar-h);
    z-index: 100;
    height: var(--gala-tabs-h);
    display: flex;
    justify-content: center;
    align-items: stretch;
    gap: 6px;
    background: $gala-tabs-bg;
    border-bottom: 1px solid rgba(226, 192, 107, .2);
    box-shadow: 0 4px 10px rgba(0, 0, 0, .25);

    @include gala-mobile {
        display: none;
    }
}

.agpa-tabs__tab {
    @include gala-smallcaps(14px, .2em);
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 0 16px;
    color: $gala-silver;
    text-decoration: none;
    white-space: nowrap;
    transition: color .2s ease;

    .v-icon {
        color: $gala-muted;
    }

    &:hover {
        color: $gala-gold-light;
    }

    &.is-active {
        color: $gala-gold;
        @include gala-active-underline(4px);

        .v-icon {
            color: $gala-gold;
        }
    }
}
</style>
