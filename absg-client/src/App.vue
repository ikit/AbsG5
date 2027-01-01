<template>
  <v-app id="mainContent">
    <!-- Tiroir de navigation (téléphone) -->
    <v-navigation-drawer
      v-if="isLogged && !isDesktop"
      v-model="drawerOpen"
      temporary
      :width="260"
      class="gala-drawer"
    >
      <div class="gala-drawer__brand">
        <img
          src="/img/zaffa/ceremonie.png"
          alt=""
          class="gala-drawer__zaffa"
        >
        <span class="gala-logo gala-logo--small">Absolument <span class="gala-logo__g">G</span></span>
      </div>
      <nav
        class="gala-drawer__nav"
        data-cy="menuDrawer"
      >
        <template
          v-for="item in navItems"
          :key="item.id"
        >
          <div class="gala-drawer__row">
            <router-link
              :to="item.url"
              class="gala-drawer__item"
              :class="{ 'is-active': isActive(item) }"
              @click="drawerOpen = false"
            >
              <v-icon size="18">
                {{ item.icon }}
              </v-icon>
              <span>{{ item.label }}</span>
            </router-link>
            <button
              v-if="item.id === 'agpa'"
              type="button"
              class="gala-drawer__toggle"
              :aria-expanded="agpaOpen ? 'true' : 'false'"
              aria-label="Afficher les onglets AGPA"
              @click="agpaOpen = !agpaOpen"
            >
              <v-icon size="14">
                {{ agpaOpen ? 'fas fa-chevron-up' : 'fas fa-chevron-down' }}
              </v-icon>
            </button>
          </div>
          <v-expand-transition v-if="item.id === 'agpa'">
            <div
              v-show="agpaOpen"
              class="gala-drawer__sub"
            >
              <router-link
                v-for="tab in agpaTabs"
                :key="tab.id"
                :to="tab.url"
                class="gala-drawer__subitem"
                :class="{ 'is-active': isActive(tab) }"
                @click="drawerOpen = false"
              >
                <v-icon size="14">
                  {{ tab.icon }}
                </v-icon>
                <span>{{ tab.label }}</span>
              </router-link>
            </div>
          </v-expand-transition>
        </template>
      </nav>
    </v-navigation-drawer>

    <!-- Barre du haut -->
    <v-app-bar
      v-if="isLogged"
      flat
      :height="isDesktop ? 72 : 56"
      class="gala-appbar"
      :class="{ 'gala-appbar--mobile': !isDesktop }"
    >
      <button
        v-if="!isDesktop"
        type="button"
        class="gala-icon-btn gala-appbar__burger"
        aria-label="Ouvrir le menu"
        data-cy="menuButton"
        @click.stop="drawerOpen = !drawerOpen"
      >
        <v-icon size="18">
          fas fa-bars
        </v-icon>
      </button>

      <router-link
        v-if="isDesktop"
        to="/"
        class="gala-appbar__brand"
        data-cy="title"
      >
        <img
          src="/img/zaffa/ceremonie.png"
          alt=""
          class="gala-appbar__zaffa"
        >
        <span class="gala-logo">Absolument <span class="gala-logo__g">G</span></span>
      </router-link>

      <v-spacer />

      <nav
        v-if="isDesktop"
        class="gala-appbar__nav"
        data-cy="menu"
      >
        <router-link
          v-for="item in navItems"
          :key="item.id"
          :to="item.url"
          class="gala-appbar__link"
          :class="{ 'is-active': isActive(item) }"
        >
          {{ item.label }}
        </router-link>
      </nav>

      <v-spacer />

      <v-menu location="bottom end">
        <template #activator="{ props }">
          <button
            type="button"
            class="gala-appbar__user"
            v-bind="props"
            data-cy="user"
          >
            <span class="gala-appbar__avatar">
              <img
                :src="user.avatarUrl"
                alt=""
                @error="(e) => e.target.style.visibility = 'hidden'"
              >
            </span>
            <span
              v-if="isDesktop"
              class="gala-appbar__username"
            >{{ user.username }}</span>
          </button>
        </template>
        <v-list
          nav
          class="gala-user-menu"
        >
          <v-list-item :to="{ path: '/profile' }">
            <v-list-item-title>
              <v-icon class="app-menu-icon">
                fas fa-user
              </v-icon>Mon profil
            </v-list-item-title>
          </v-list-item>
          <v-list-item
            v-if="isAdmin"
            :to="{ path: adminLink.url }"
          >
            <v-list-item-title>
              <v-icon class="app-menu-icon">
                {{ adminLink.icon }}
              </v-icon>{{ adminLink.label }}
            </v-list-item-title>
          </v-list-item>
          <v-list-item @click="logout()">
            <v-list-item-title>
              <v-icon class="app-menu-icon">
                fas fa-power-off
              </v-icon>Se déconnecter
            </v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
    </v-app-bar>

    <v-main>
      <router-view
        :socket="ws"
        class="app-content"
      />
      <div
        v-if="user && user.id > 0 && photosGalleryDisplayed"
        class="gallery"
        role="dialog"
        aria-label="Visionneuse de photos"
        aria-modal="true"
        @keyup.esc="photosGalleryHide()"
      >
        <div
          class="gallery__wrapper"
          @click="photosGalleryAuto()"
        >
          <div class="galleryControl">
            <div
              v-if="photosGallery.length > 1"
              class="count"
              aria-live="polite"
            >
              {{ photosGalleryIndex + 1 }} / {{ photosGallery.length }}
            </div>

            <button
              v-if="photosGallery.length > 1"
              type="button"
              class="button"
              aria-label="Photo précédente"
              @click.stop="photosGalleryPrev()"
              @keyup.left.stop="photosGalleryPrev()"
            >
              <i class="fas fa-chevron-left" />
            </button>
            <button
              v-if="photosGallery.length > 1"
              type="button"
              class="button"
              aria-label="Lecture automatique"
              @click.stop="photosGalleryPlayPause()"
              @keyup.space.stop="photosGalleryPlayPause()"
            >
              <i class="fas fa-play" />
            </button>
            <button
              v-if="photosGallery.length > 1"
              type="button"
              class="button"
              aria-label="Photo suivante"
              @click.stop="photosGalleryNext()"
              @keyup.right.stop="photosGalleryNext()"
            >
              <i class="fas fa-chevron-right" />
            </button>

            <button
              type="button"
              class="close"
              aria-label="Fermer la visionneuse"
              @click.stop="photosGalleryHide()"
            >
              <i class="fas fa-times" /> Fermer
            </button>
          </div>
          <div class="gallery__content">
            <!-- La photo -->
            <div class="gallery__photo-container">
              <img
                :src="photoDisplayed.url"
                :alt="photoDisplayed.title || 'Photo de la galerie'"
              >
              <div
                v-if="photoDisplayed.hasOwnProperty('title')"
                class="gallery__photo-title"
              >
                {{ photoDisplayed.title }}
              </div>
              <div
                v-if="photoDisplayed.hasOwnProperty('username')"
                class="gallery__photo-author"
              >
                {{ photoDisplayed.username }}
              </div>
            </div>
            <!-- L'éditeur de meta data -->
            <PhotoMetadataEditor
              v-if="photoMetadataEditorDisplayed"
              :photo="photoDisplayed"
              class="gallery__metadata-editor"
            />
          </div>
        </div>
      </div>
    </v-main>

    <v-dialog
      v-model="notif.displayed"
      class="msgDiallog"
      width="500px"
    >
      <v-card>
        <v-card-title class="annonce">
          <v-icon
            color="white"
            left
          >
            fas fa-info-circle
          </v-icon> {{ notif.title }}
        </v-card-title>
        <v-container
          grid-list-sm
          class="pa-4"
        >
          <div v-html="notif.msg" />
        </v-container>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            @click="notif.displayed=false"
          >
            OK
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog
      v-model="warning.displayed"
      class="msgDiallog"
      width="500px"
    >
      <v-card>
        <v-card-title class="warning">
          <v-icon
            color="white"
            left
          >
            fas fa-exclamation-triangle
          </v-icon> Attention
        </v-card-title>
        <v-container
          grid-list-sm
          class="pa-4"
        >
          <div v-html="warning.msg" />
        </v-container>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            @click="warning.displayed=false"
          >
            OK
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog
      v-model="error.displayed"
      class="msgDiallog"
      width="500px"
    >
      <v-card>
        <v-card-title class="error">
          <v-icon
            color="white"
            left
          >
            fas fa-exclamation-circle
          </v-icon> Une erreur s'est produite
        </v-card-title>
        <v-container
          grid-list-sm
          class="pa-4"
        >
          <pre><span class="font-weight-bold">Date:    </span> {{ error.log }}</pre>
          <pre><span class="font-weight-bold">Requête: </span> {{ error.query ? error.query : "-" }}</pre>
          <pre><span class="font-weight-bold">Status:  </span> {{ error.htmlError ? error.htmlError : "-" }}</pre>
          <pre class="app-error-detail">{{ error.msg ? error.msg : "Aucune information sur l'erreur :(" }}</pre>
        </v-container>
        <v-card-actions>
          <v-btn
            variant="text"
            @click="copyError()"
          >
            <v-icon left>
              far fa-copy
            </v-icon> Copier l'erreur
          </v-btn>
          <v-spacer />
          <v-btn
            variant="text"
            @click="error.displayed=false"
          >
            OK
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-snackbar
      v-model="snack.displayed"
    >
      {{ snack.msg }}

      <template #actions>
        <v-btn
          color="secondary"
          variant="text"
          @click="snack.displayed = false"
        >
          Close
        </v-btn>
      </template>
    </v-snackbar>
  </v-app>
</template>

<script>
import store from "./store";
import { mapState } from "./stores/helpers";
import { useUserStore } from "./stores/user";
import { MAIN_NAV, AGPA_TABS, ADMIN_LINK, isNavActive, userHasRole } from "./middleware/navigation";
import { logoutUser, PUBLIC_PAGES } from "./middleware/AuthHelper";
import PhotoMetadataEditor from "./components/PhotoMetadataEditor.vue";


export default {
    name: "App",
    store,
    components: {
        PhotoMetadataEditor
    },
    data: () => ({
        drawerOpen: false, // flag pour savoir si le menu-tiroir (écran mobile) est ouvert
        agpaOpen: false, // sous-onglets AGPA dépliés dans le tiroir
        adminLink: ADMIN_LINK,

        // Galerie photo editor
        photoDisplayedDateMenu: false,
        persons: ["olivier", "Annie", "Gérard", "Emmanuel", "Sébastien", "Fanny"]
    }),
    computed: {
        ...mapState([
            "agpaMeta",
            "error",
            "warning",
            "notif",
            "snack"
        ]),
        // Utiliser directement le store Pinia pour une meilleure réactivité
        user() {
            const userStore = useUserStore();
            return userStore.currentUser;
        },
        isLogged() {
            return !!(this.user && this.user.id > 0);
        },
        isDesktop() {
            return this.$vuetify.display.mdAndUp;
        },
        isAdmin() {
            return userHasRole({ roles: ["admin"] }, this.user);
        },
        navItems() {
            return MAIN_NAV.filter(item => userHasRole(item, this.user));
        },
        agpaTabs() {
            return AGPA_TABS
                .filter(tab => !tab.adminOnly || this.isAdmin)
                .map(tab => ({
                    ...tab,
                    label: tab.withYear && this.agpaMeta && this.agpaMeta.year ? `${tab.label} ${this.agpaMeta.year}` : tab.label
                }));
        },
        // WebSocket
        ws() {
            return this.$socket || null;
        },
        // Galerie photos
        photosGalleryDisplayed() {
            return this.$store.state.photosGalleryDisplayed;
        },
        photoMetadataEditorDisplayed() {
            return this.$store.state.photoMetadataEditorDisplayed;
        },
        photosGallery () {
            return this.$store.state.photosGallery;
        },
        photosGalleryIndex() {
            return this.$store.state.photosGalleryIndex;
        },
        photoDisplayed () {
            if (this.photosGalleryIndex >= 0 && this.photosGalleryIndex < this.photosGallery.length) {
                return this.photosGallery[this.photosGalleryIndex];
            }
            return "/img/zaffa-notfound.png";
        },
        // Editeur photos
        photosEditorDisplayed() {
            return this.$store.state.photosEditorDisplayed;
        },
    },
    watch: {
        user(newValue, oldValue) {
            if (newValue && !oldValue) {
                // On initialise qu'une fois quand on détecte qu'un user vient de se connecter
                this.init();
            }
        },
        "$route.path": {
            immediate: true,
            handler(path) {
                // Les sous-onglets AGPA sont dépliés quand on est dans la rubrique
                this.agpaOpen = !!path && path.startsWith("/agpa");
            }
        }
    },
    mounted() {
        // Initialiser le store (citations, settings) même si l'utilisateur n'est pas connecté
        this.init();
    },
    methods: {
        async init() {
            // On vérifie si l'utilisateur a une session active
            const user = await store.dispatch("checkSession");
            // Session expirée, ou ouverte depuis sur un autre appareil : on repasse par la connexion
            if (!user && localStorage.getItem("user")) {
                logoutUser(store);
                if (!PUBLIC_PAGES.includes(this.$route.path)) {
                    this.$router.push("/login");
                }
            }
            // On initialise le store (citations, settings)
            await store.dispatch("initStore");
        },
        logout() {
            logoutUser(store);
            this.$router.push("/login");
        },

        copyError() {
            navigator.clipboard.writeText(`Erreur Absolument G\nDate: ${this.error.log}\nRequête: ${this.error.query}\nStatus: ${this.error.htmlError}\nError: ${this.error.msg}`);;
        },

        isActive(item) {
            return isNavActive(item, this.$route.path);
        },
        photosGalleryHide() {
            store.commit("photosGalleryHide");
        },
        photosGalleryPrev() {
            store.commit("photosGalleryPrev");
        },
        photosGalleryNext() {
            store.commit("photosGalleryNext");
        },
        photosGalleryPlayPause() {
            console.debug("TODO: photosGalleryPlayPause");
        },
        photosGalleryAuto() {
            console.debug("TODO: photosGalleryAuto");
        },

    }
};
</script>


<style lang="scss" scoped>
@use '@/themes/gala' as *;

#mainContent {
    position: relative;
    width: 100%;
    height: 100%;
}

// ---------------------------------------------------------------------------
// Logo « Absolument G »
// ---------------------------------------------------------------------------
.gala-logo {
    font-family: $gala-font-script;
    font-size: 46px;
    line-height: 1;
    color: $gala-ivory;
    white-space: nowrap;

    &--small {
        font-size: 36px;
    }
}

.gala-logo__g {
    @include gala-gold-text;
    font-weight: 700;
    // Marge intérieure pour que background-clip ne coupe pas les boucles du G
    display: inline-block;
    padding: .08em .18em .14em .06em;
    margin: -.08em -.18em -.14em -.06em;
}

// ---------------------------------------------------------------------------
// Barre du haut
// ---------------------------------------------------------------------------
.gala-appbar {
    background: $gala-appbar-bg !important;
    border-bottom: 1px solid $gala-border-soft !important;
    box-shadow: $gala-appbar-shadow !important;
    color: $gala-ivory !important;

    :deep(.v-toolbar__content) {
        padding: 0 48px 0 25px;
        gap: 12px;
    }

    &--mobile :deep(.v-toolbar__content) {
        padding: 0 12px;
    }
}

.gala-appbar__brand {
    display: flex;
    align-items: center;
    gap: 12px;
    text-decoration: none;
    min-width: 0;
}

.gala-appbar__zaffa {
    height: 58px;
    width: auto;
    filter: drop-shadow(0 2px 4px rgba(0, 0, 0, .6));
}

.gala-appbar__nav {
    display: flex;
    align-items: stretch;
    height: 100%;
    gap: 4px;
}

.gala-appbar__link {
    @include gala-smallcaps(15px, .24em);
    display: flex;
    align-items: center;
    padding: 0 14px;
    color: $gala-silver;
    text-decoration: none;
    white-space: nowrap;
    transition: color .2s ease;

    &:hover {
        color: $gala-gold-light;
    }

    &.is-active {
        color: $gala-gold;
        @include gala-active-underline(14px);
    }
}

// Sous 1400 px, la barre se resserre pour que les 6 rubriques tiennent
@media (max-width: 1399.98px) {
    .gala-appbar__link {
        font-size: 13px;
        letter-spacing: .16em;
        padding: 0 9px;
    }
    .gala-logo:not(.gala-logo--small) {
        font-size: 40px;
    }
    .gala-appbar__username {
        display: none;
    }
}

// Sous 1100 px (tablette), encore un cran
@media (max-width: 1099.98px) {
    .gala-appbar__link {
        letter-spacing: .06em;
        padding: 0 7px;
    }
    .gala-appbar:not(.gala-appbar--mobile) :deep(.v-toolbar__content) {
        padding: 0 24px 0 16px;
    }
}

.gala-appbar__user {
    display: flex;
    align-items: center;
    gap: 10px;
    background: none;
    border: none;
    color: $gala-ivory;
    cursor: pointer;
    padding: 0;
}

.gala-appbar__avatar {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 1px solid $gala-gold;
    box-shadow: 0 0 8px rgba(226, 192, 107, .35);
    overflow: hidden;
    flex: 0 0 auto;
    background: $gala-field-bg;

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
}

.gala-appbar__username {
    font-family: $gala-font-serif;
    font-style: italic;
    font-weight: 500;
    font-size: 21px;
    color: $gala-ivory;
    text-transform: capitalize;
}

.gala-appbar__burger {
    flex: 0 0 auto;
}

// ---------------------------------------------------------------------------
// Tiroir (téléphone)
// ---------------------------------------------------------------------------
.gala-drawer {
    background: $gala-drawer-bg !important;
    border-right: 1px solid $gala-border !important;
    color: $gala-ivory !important;
}

.gala-drawer__brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 16px 14px;
    border-bottom: 1px solid $gala-border-soft;
}

.gala-drawer__zaffa {
    height: 52px;
    width: auto;
    filter: drop-shadow(0 2px 4px rgba(0, 0, 0, .6));
}

.gala-drawer__nav {
    padding: 10px 0;
}

.gala-drawer__row {
    display: flex;
    align-items: stretch;
}

.gala-drawer__item {
    @include gala-smallcaps(14px, .2em);
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 13px 18px;
    color: $gala-silver;
    text-decoration: none;
    border-left: 2px solid transparent;

    .v-icon {
        width: 20px;
        color: $gala-muted;
    }

    &.is-active {
        color: $gala-gold;
        border-left-color: $gala-gold;
        background: linear-gradient(90deg, rgba(226, 192, 107, .16), transparent 85%);

        .v-icon {
            color: $gala-gold;
        }
    }
}

.gala-drawer__toggle {
    width: 48px;
    background: none;
    border: none;
    color: $gala-gold;
    cursor: pointer;
}

.gala-drawer__sub {
    padding: 2px 0 8px;
}

.gala-drawer__subitem {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 9px 18px 9px 52px;
    font-family: $gala-font-serif;
    font-size: 16px;
    font-weight: 500;
    font-variant-numeric: lining-nums;
    color: $gala-silver-2;
    text-decoration: none;

    .v-icon {
        width: 16px;
        color: $gala-muted;
    }

    &.is-active {
        color: $gala-gold;

        .v-icon {
            color: $gala-gold;
        }
    }
}

// ---------------------------------------------------------------------------
// Menu utilisateur
// ---------------------------------------------------------------------------
.gala-user-menu {
    min-width: 220px;

    :deep(.v-list-item-title) {
        font-family: $gala-font-serif;
        font-size: 17px;
        font-weight: 500;
    }

    :deep(.v-icon) {
        color: $gala-gold;
    }
}

.unreadNotification {
    font-weight: bold;
    color: rgb(var(--v-theme-accent));
    cursor: pointer;
}

.gallery {
    position: fixed;
    z-index:20000;
    top: 0;
    left: 0;
    right:0;
    bottom: 0;
    background: rgba(0,0,0,0.95);
    text-align: center;
    color: rgba(255, 255, 255, 0.7);

    .galleryControl {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 50px;
        text-align: center;
        line-height: 50px;

        .count {
            position: absolute;
            top: 0;
            left: 10px;
            line-height: 50px;
        }

        .button {
            width: 30px;
            text-align: center;
            font-size: 1.2em;
        }

        .close {
            position: absolute;
            top: 0;
            right: 10px;
            line-height: 50px;
            font-size: 1.2em;
        }
    }

    img {
        background: #fff!important;
        padding: 1px!important;
        border: 1px solid #000!important;
        max-height: 100%;
        max-width: 100%;
    }

    &__wrapper {
        position: relative;
        padding: 50px;
        height: 100%;
    }

    &__content {
        display: flex;
        max-height: 100%;
    }

    &__photo-container {
        flex: 1 1 0;
        max-height: 100%;
    }

    &__photo-title {
        text-align: center;
    }

    &__photo-author {
        text-align: center;
        font-style: italic;
        opacity: 0.5;
    }

    &__metadata-editor {
        flex: 0 1 0;
        min-width: 330px;
        padding: 15px;
        margin-left: 15px;
        margin-right: -30px;
        overflow: auto;
    }
}



.vlb-arrows {
    position: absolute!important;
    top: 10px!important;
}
.vlb-close-wrapper {
    position: absolute;
    top: 10px;
    right: 10px;
}


.vlb-caption-count {
    position: absolute;
    top: 10px;
    left: 10px;
}
.vlb-caption-title {
    font-size: 1.5em;
    color: #fff;
}


.app-menu-icon {
    width: 38px;
    margin-right: 8px;
    text-align: center;
}



.app-content {
    min-height: 100%;
}

.app-error-detail {
    border: 1px solid rgba(var(--v-theme-on-surface), 0.3);
    margin-top: 10px;
    padding: 5px;
    white-space: pre-line;
}
</style>
