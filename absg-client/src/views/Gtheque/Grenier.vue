<template>
  <div>
    <div
      :class="{ stickyHeader: $vuetify.display.lgAndUp, stickyHeaderSmall: !$vuetify.display.lgAndUp }"
      class="grenier-header"
    >
      <router-link
        v-slot="{ navigate }"
        :to="{ path: `/gtheque/grenier` }"
        custom
      >
        <button
          @click="navigate"
        >
          <v-icon>fas fa-home</v-icon>
          <span
            v-if="$vuetify.display.lgAndUp"
            class="grenier-label"
          >Grenier</span>
        </button>
      </router-link>

      <router-link
        v-for="p of paths"
        v-slot="{ navigate }"
        :key="p.path"
        :to="{ path: '/gtheque/grenier' + p.path }"
        custom
      >
        <button
          class="grenier-breadcrumb"
          @click="navigate"
        >
          <v-icon>fas fa-chevron-right</v-icon>
          {{ p.label }}
        </button>
      </router-link>
    </div>
    
    <v-container fluid>
      <v-row
        row
        wrap
      >
        <v-col
          v-for="item in files"
          :key="item.name"
          class="grenier-item-col"
        >
          <router-link
            v-if="item.type === 'folder'"
            :to="{path: `/gtheque/grenier/${item.path}`}"
            class="grenier-link"
          >
            <v-card class="d-block">
              <v-img
                :src="item.thumb"
                aspect-ratio="1.5"
              />

              <v-card-title
                primary-title
                class="grenier-card-title"
              >
                {{ item.name }}
              </v-card-title>
              <v-card-subtitle>
                {{ item.comment }}
              </v-card-subtitle>
            </v-card>
          </router-link>

          <a 
            v-else 
            target="_blank" 
            :href="item.url"
            class="grenier-link"
            @click="logClickOnMedia(item)"
          >
            <v-card>
              <v-img
                :src="item.thumb"
                aspect-ratio="1.7"
              />

              <v-card-title
                primary-title
                class="grenier-card-title"
              >
                {{ item.name }}
              </v-card-title>
              <v-card-subtitle>
                {{ item.date }} par {{ item.author }} - {{ item.size }}
              </v-card-subtitle>
            </v-card>
          </a>
        </v-col>

        <!-- Catégorie virtuelle : archives du forum AbsolumentG (lecture seule) -->
        <v-col
          v-if="paths.length === 0"
          class="grenier-item-col"
        >
          <router-link
            :to="{ path: '/gtheque/grenier/forum' }"
            class="grenier-link"
          >
            <v-card class="d-block">
              <v-responsive
                :aspect-ratio="1.5"
                class="grenier-forum-thumb"
              >
                <div class="grenier-forum-icon">
                  <v-icon size="80">
                    fas fa-comments
                  </v-icon>
                </div>
              </v-responsive>

              <v-card-title
                primary-title
                class="grenier-card-title"
              >
                Forum
              </v-card-title>
              <v-card-subtitle>
                Les anciennes discussions d'AbsolumentG
              </v-card-subtitle>
            </v-card>
          </router-link>
        </v-col>
      </v-row>
    </v-container>
  </div>
</template>


<script>
import axios from 'axios';
import { parseAxiosResponse } from '../../middleware/CommonHelper';

export default {
    data: () => ({
        tree: [],
        files: [],
        paths: []
    }),
    watch: {
        $route(change) {
            console.log(change)
            this.loadPath(change.params[0]);
        }
    },
    mounted () {
        axios.get(`/api/gtheque/grenary`).then(response => {
            this.tree = parseAxiosResponse(response);
            this.files = this.tree;
            this.loadPath(this.$route.params[0])
        });
    },
    methods: {
        loadPath(path) {
            if (path && path.startsWith("/")) {
              path = path.substr(1);
            }
            const parts = path ? path.split("/") : [];
            let currentPath = "";
            this.paths = parts.map(p => {
                currentPath += "/" + p;
                return {
                    label: p,
                    path: currentPath
                };
            });

            let result = this.tree;
            for (const p of this.paths) {
              const found = result.find(f => p.path.startsWith(f.path));
              if (!found) break;
              result = found.content;
            }
            this.files = Array.isArray(result) ? result : (result && result.content ? result.content : []);
        },

        logClickOnMedia(item) {
          axios.post(`/api/gtheque/grenary/click-on-media`, item);
        }
    }
}
</script>


<style lang="scss" scoped>
@use '../../themes/global.scss' as *;
h1 {
    font-size: 200px;
    line-height: 400px;
}
hr {
    width: 200px;
    border: 1px;
    border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.3);
    margin: auto;
    margin-top: -50px;
    margin-bottom: 70px;
}
p {
    text-align: center;
    color: rgba(var(--v-theme-on-surface), 0.45);
    font-size: 1.5em;
}
.grenier-header {
    padding: 15px;
}

.grenier-label {
    margin-left: 15px;
}

.grenier-breadcrumb {
    margin-left: 10px;
}

.grenier-item-col {
    width: 300px;
    max-width: 300px;
    margin: 15px;
}

.grenier-link {
    text-decoration: none;
}

.grenier-card-title {
    position: relative;
}

.grenier-forum-thumb {
    background: rgba(var(--v-theme-primary), 0.12);
}

.grenier-forum-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    position: absolute;
    inset: 0;
    color: rgb(var(--v-theme-primary));
}

p.token {
    font-family: monospace;
    width: 210px;
    margin: auto;
    margin-top: 50px;
    border: 1px solid rgba(var(--v-theme-on-surface), 0.45);
    background: rgb(var(--v-theme-surface));
    text-align: center
}
</style>
