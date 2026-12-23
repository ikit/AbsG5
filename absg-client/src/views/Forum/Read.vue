<template>
  <div>
    <div
      :class="{ stickyHeader: $vuetify.display.lgAndUp, stickyHeaderSmall: !$vuetify.display.lgAndUp }"
      style="padding: 15px"
    >
      <v-btn
        icon
        small
        @click="$router.push(archive ? `/gtheque/grenier` : `/forum/browse`)"
      >
        <v-icon>fas fa-home</v-icon>
      </v-btn>

      <div
        v-for="(path, idx) in [...breadcrumbRoot, ...breadcrumb]"
        :key="idx"
        style="display: inline-block; margin-left: 15px"
      >
        <router-link
          v-slot="{ navigate }"
          :to="{ path: path.url }"
          custom
        >
          <button
            @click="navigate"
          >
            <v-icon start>
              fas fa-chevron-right
            </v-icon> {{ path.label }}
          </button>
        </router-link>
      </div>


      <v-tooltip
        v-if="!archive && topicId && topicId > 0"
        bottom
      >
        <template #activator="{ props }">
          <v-btn
            icon
            small
            :color="pinned ? 'accent' : 'default'"
            style="margin-left: 20px"
            v-bind="props"
            @click.stop="switchPin()"
          >
            <v-icon>fas fa-thumbtack</v-icon>
          </v-btn>
        </template>
        <span v-if="!pinned">Mettre le sujet en accès direct</span>
        <span v-if="pinned">Retirer le sujet des accès direct</span>
      </v-tooltip>

      <!-- <v-btn
            style="position: absolute; right: 15px; top: 10px"
            @click.stop="newTopic()">
            <v-icon start>fas fa-plus</v-icon>Nouvelle discussion
        </v-btn> -->
    </div>

    <Reader
      ref="messageReader"
      :read-only="archive"
    />
  </div>
</template>

<script>
import axios from 'axios';
import { parseAxiosResponse } from '../../middleware/CommonHelper';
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
        breadcrumb: [],
        pinned: false,
        topicId: null,
    }),
    computed: {
        basePath() {
            return this.archive ? '/gtheque/grenier/forum' : '/forum';
        },
        // Fil d'Ariane affiché après l'icône maison
        breadcrumbRoot() {
            return this.archive ? [{ label: 'Forum', url: this.basePath }] : [];
        },
    },
    watch: {
        $route() {
            this.init();
        }
    },
    mounted() {
        this.init();
    },
    methods: {
        init() {
            this.isLoading = true;
            this.topicId = Number.parseInt(this.$route.params.topicId);
            axios.get(`/api/forum/read/${this.topicId}`).then(response => {
                const data = parseAxiosResponse(response);
                this.$refs.messageReader.initTopic(data);
                this.breadcrumb = [];
                this.breadcrumb.push({ label: data.topic.forum.name, url: data.topic.forum.id === 2 ? `${this.basePath}/tbz` : `${this.basePath}/browse/${data.topic.forum.id}` });
                this.breadcrumb.push({ label: data.topic.name, url: `${this.basePath}/read/${data.topic.id}` });
                this.pinned = data.topic.pinned;
            });
        },
        switchPin() {
            axios.get(`/api/forum/topic/${this.topicId}/switchPin`).then(response => {
                const topic = parseAxiosResponse(response);
                this.pinned = topic.pinned;
            });
        }
    }
};
</script>

<style lang="scss" scoped>
@use '../../themes/global.scss' as *;

.msgDetails {
    position: absolute;
    text-align: right;
    top: 0;
    right: 80px;
    width: 200px;
    font-size: 0.9em;
    font-family: "Comfortaa", sans-serif;

    span {
        display: block;
    }
    .name {
        font-weight: bold;
    }
    .date {
        opacity: 0.5;
    }
}

</style>
