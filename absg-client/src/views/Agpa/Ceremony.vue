<template>
  <div>
    <div
      class="ceremony"
      :class="{ 'music-paused': musicPaused }"
    >
      <div class="reveal">
        <div class="slides">
          <section>
            <h1>Absolument G Photos Awards</h1>
            <h2>{{ year }}</h2>
          </section>

          <section>
            <h3>Participation</h3>
            <highcharts
              ref="statsChart"
              :options="stats.diag1"
            />
          </section>

          <section
            v-for="(slide, cidx) in slides"
            :key="cidx"
            class="ceremony-slide-full"
            :data-transition="slide.transition"
          >
            <div v-if="slide.type === 'category'">
              <h3>{{ slide.title }}</h3>
              <img
                :src="`/img/agpa/cupesMaxi/c${slide.id}.png`"
                class="catIllustration"
              >
            </div>
            <div v-if="slide.type === 'photo'">
              <div class="ceremony-slide-overlay">
                <v-img
                  class="photo"
                  :src="slide.url"
                  :contain="true"
                  aspect-ratio="1"
                />
                <div class="photoInfo">
                  {{ slide.title }}
                  <img
                    :src="slide.avatar"
                    class="authorAvatar"
                  >
                </div>
              </div>
            </div>
            <div
              v-if="slide.type === 'awardWaiting'"
              class="ceremony-slide-full"
            >
              <div class="ceremony-deliberation-row">
                <div class="photoDeliberating">
                  <v-img
                    class="h-100"
                    :src="slide.photos[0]"
                    :contain="true"
                    aspect-ratio="1"
                  />
                </div>
                <div class="photoDeliberating">
                  <v-img
                    class="h-100"
                    :src="slide.photos[1]"
                    :contain="true"
                    aspect-ratio="1"
                  />
                </div>
              </div>
              <div class="ceremony-deliberation-row">
                <div class="photoDeliberating">
                  <v-img
                    class="h-100"
                    :src="slide.photos[2]"
                    :contain="true"
                    aspect-ratio="1"
                  />
                </div>
                <div class="photoDeliberating">
                  <v-img
                    class="h-100"
                    :src="slide.photos[3]"
                    :contain="true"
                    aspect-ratio="1"
                  />
                </div>
              </div>
            </div>
            <div v-if="slide.type === 'photoAward'">
              <div class="ceremony-slide-overlay">
                <v-img
                  class="photo"
                  :src="slide.url"
                  :contain="true"
                  aspect-ratio="1"
                />
                <div class="photoInfo">
                  {{ slide.title }}
                  <img
                    :src="slide.avatar"
                    class="authorAvatar"
                  >
                  <img
                    :src="slide.award"
                    class="award"
                  >
                </div>
              </div>
            </div>
            <div
              v-if="slide.type === 'bestAuthorWaiting'"
              class="allAuthors"
            >
              <img
                v-for="user of slide.users"
                :key="user.userId"
                :src="user.avatar"
              >
            </div>
            <div
              v-if="slide.type === 'bestAuthorAward'"
              class="ceremony-slide-full"
            >
              <img
                :src="slide.avatar"
                class="authorAvatar"
              >
              <h3>{{ slide.username }}</h3>
              <img
                :src="slide.award"
                class="award"
              >
              <!--
                        <div class="ceremony-deliberation-row">
                            <div class="photoDeliberating">
                                <img :src="slide.avatar" class="authorAvatar"/>
                            </div>
                            <div class="photoDeliberating"><v-img style="height: 100%;" :src="slide.photos[0]" :contain="true" aspect-ratio="1"></v-img></div>
                        </div>
                        <div class="ceremony-deliberation-row">
                            <div class="photoDeliberating"><v-img style="height: 100%;" :src="slide.photos[1]" :contain="true" aspect-ratio="1"></v-img></div>
                            <div class="photoDeliberating"><v-img style="height: 100%;" :src="slide.photos[2]" :contain="true" aspect-ratio="1"></v-img></div>
                        </div> -->
            </div>

            <!-- Séquence musicale du palmarès "Meilleur photographe" -->
            <div
              v-if="slide.type === 'bpThanks'"
              class="ceremony-slide-full bp-thanks"
            >
              <h3>Merci à tous les photographes</h3>
              <div class="allAuthors">
                <img
                  v-for="(u, idx) of slide.users"
                  :key="u.userId"
                  :src="u.avatar"
                  :style="{ '--d': `${slide.avatarsDelay + idx * Math.min(0.25, 10 / slide.users.length)}s` }"
                >
              </div>
            </div>
            <div
              v-if="slide.type === 'bpMosaic'"
              class="ceremony-slide-full bp-mosaic"
            >
              <div
                v-for="tile of slide.tiles"
                :key="tile.userId"
                class="tile"
                :style="{
                  '--d': `${tile.delay}s`, '--r': `${tile.rotation}deg`,
                  left: `${tile.x}px`, top: `${tile.y}px`, width: `${tile.w}px`, height: `${tile.h}px`, zIndex: tile.z
                }"
              >
                <img
                  :src="tile.url"
                  class="tile-photo"
                >
                <div class="tile-author">
                  <img :src="tile.avatar">
                  {{ tile.username }}
                </div>
              </div>
            </div>
            <div
              v-if="slide.type === 'bpAnnounce'"
              class="ceremony-slide-full bp-announce"
              :class="{ winner: slide.rank === 1 }"
            >
              <h1>{{ slide.label }}</h1>
              <img
                :src="slide.avatar"
                class="announce-avatar"
              >
              <h3>{{ slide.username }}</h3>
              <img
                :src="slide.award"
                class="announce-award"
              >
            </div>
            <div
              v-if="slide.type === 'bpPhoto'"
              class="ceremony-slide-overlay bp-photo"
            >
              <div class="photo">
                <img :src="slide.url">
              </div>
              <div class="photoInfo">
                {{ slide.title }}
                <img
                  :src="slide.avatar"
                  class="authorAvatar"
                >
                <img
                  :src="slide.award"
                  class="award"
                >
              </div>
            </div>
            <div
              v-if="slide.type === 'bpPodium'"
              class="ceremony-slide-full bp-podium"
            >
              <h1>Félicitations !</h1>
              <div class="podium">
                <div
                  v-for="a of slide.podium"
                  :key="a.userId"
                  class="step"
                  :class="[`rank${a.rank}`, a.award]"
                >
                  <img
                    :src="a.avatar"
                    class="step-avatar"
                  >
                  <div class="step-name">
                    {{ a.username }}
                  </div>
                  <div class="step-block">
                    <span class="step-number">{{ a.rank }}</span>
                    <img
                      :src="a.award"
                      class="step-award"
                    >
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section class="ceremony-slide-full">
            <h1>Merci !</h1>
            <div
              class="credits"
              :style="{ '--duration': `${creditsDuration}s` }"
            >
              <div class="credits-roll">
                <div
                  v-for="c of credits"
                  :key="c.userId"
                  class="credit"
                >
                  <span class="credit-name">{{ c.username }}</span>
                  <img
                    :src="c.avatar"
                    class="credit-avatar"
                  >
                  <img
                    :src="c.badgeImage"
                    class="credit-badge"
                  >
                  <span
                    class="credit-title"
                    :style="{ color: c.badge?.color }"
                  >{{ c.badge?.title }}</span>
                </div>
              </div>
            </div>
          </section>

          <section>
            <button
              type="button"
              class="button"
              @click="close()"
            >
              Quitter la cérémonie
            </button>
          </section>
        </div>
      </div>

      <div class="controls">
        <v-btn
          small
          color="primary"
        >
          Début
        </v-btn>
        <v-btn
          small
          color="primary"
        >
          Précédante
        </v-btn>
        <v-btn
          small
          color="primary"
        >
          Suivante
        </v-btn>
        <v-btn
          small
          color="primary"
          @click="close()"
        >
          Quitter
        </v-btn>
      </div>
    </div>
  </div>
</template>


<script>
import axios from 'axios';
import { mapState } from '../../stores/helpers';
import { parseAxiosResponse } from '../../middleware/CommonHelper';
import { padNumber } from '../../middleware/CommonHelper';
import {Chart} from 'highcharts-vue';
import md5 from "md5";
import Reveal from 'reveal.js';
import store from '../../stores/helpers';
import { loadMusicCues, buildMusicSlides, MusicSequence } from '../../middleware/CeremonyMusicHelper';

export default {
    name: "Ceremony",
    store,
    components: {
        highcharts: Chart
    },
    data: () => ({
        isLoading: false,
        year: 2018,
        slides: [],
        isMaster: false,
        musicPaused: false,
        credits: [],
        creditsDuration: 60,
        stats: {
            diag1: {
                chart: {
                    styledMode: true
                },
                xAxis: [{
                    categories: [],
                    crosshair: true
                }],
                yAxis: [
                    {
                        title: {
                            text: 'Photos',
                        },
                        labels: {
                            format: '{value}',
                        }
                    },
                    {
                        opposite: true,
                        title: {
                            text: 'Participants',
                        },
                        labels: {
                            format: '{value}',
                        }
                    }],
                tooltip: {
                    shared: true
                },
                series: [],
                plotOptions: {
                    series: {
                        label: {
                            connectorAllowed: false
                        },
                        pointStart: 2006
                    }
                }
            }
        }
    }),
    computed: { ...mapState([
        "user",
        "wsMessage",
    ])},
    watch: {
        wsMessage(newValue) {
            if (newValue.message === "agpaSynchSlide") {
                // On va au slide du maitre de cérémonie automatiquement
                const slideIdx = newValue.payload.slide;
                const slideHash = newValue.payload.hash;
                const remoteUser = newValue.payload.user;
                if (!this.isMaster && remoteUser.id != this.user.id) {
                    const hashIdx = this.slides.findIndex(s => s.hash === slideHash);
                    Reveal.slide(hashIdx > -1 ? hashIdx + 2 : slideIdx, 0, 0);
                }
            }
        }
    },
    mounted() {
        this.year = Number.parseInt(this.$route.params.year);
        this.initView()
    },
    beforeUnmount() {
        this.music?.sequence?.stop(0);
        this.creditsMusic?.stop(0);
        window.removeEventListener("keydown", this.onMusicKeydown, true);
    },
    methods: {
        initView() {
            // Les admins sont maîtres de cérémonie
            this.isMaster = !!this.user.roles.find(e => e === "admin");
            // Reset photos list
            this.photosGalery = [];
            this.photosGalleryIndex = 0;
            Promise.all([axios.get(`/api/agpa/ceremony/${this.year}`), loadMusicCues()]).then(([response, cues]) => {
                const data = parseAxiosResponse(response);
                if (data) {
                    // Participations
                    this.stats.diag1.series = [
                        {
                            name: 'Photos',
                            type: 'column',
                            yAxis: 0,
                            data: data.stats.totalPhotos.map(e => +e.total)
                        },
                        {
                            name: 'Participants',
                            type: 'spline',
                            yAxis: 1,
                            data: data.stats.totalAuthors.map(e => +e.total)
                        }
                    ];

                    // Categories
                    const catIds = [...data.categoriesOrders, "-4", "-3", "-2", "-1"]
                    for(let catId of catIds) {
                        const cat = data.categories[catId];
                        // Catégorie absente cette année-là (ex : pas d'AGPA d'honneur)
                        if (!cat) {
                            continue;
                        }
                        // Meilleurs photographes
                        if (catId == -1 && cues && data.bestPhotographers?.length > 0) {
                            // Séquence en musique, synchronisée sur le découpage du morceau
                            this.slides.push({ type: "category", id: catId, title: cat.title});
                            const music = buildMusicSlides(cues, data);
                            this.musicStart = this.slides.length;
                            this.slides = this.slides.concat(music.slides);
                            this.music = { ...music, sequence: null };
                        } else if (catId == -1) {
                            this.slides.push({ type: "category", id: catId, title: cat.title});
                            this.slides.push({ type: "bestAuthorWaiting",
                                users: data.authors.sort(() => Math.random() - 0.5).map(
                                    e => ({
                                        ...e,
                                        avatar: `/files/avatars/${padNumber(e.userId, 3)}.png`,
                                    }))}
                                );
                            for (const s of data.categories[-1].nominated.reverse()) {
                                this.slides.push({
                                    type: "bestAuthorAward",
                                    ...s,
                                    photos:[],
                                    avatar: `/files/avatars/${padNumber(s.userId, 3)}.png`,
                                    award: `/img/agpa/cupes/cx1-${s.award}.png`});
                            }
                        } else
                        // AGPA d'honneurs
                        if (catId == -4) {
                            this.slides.push({ type: "category", id: catId, title: cat.title});
                            const awards = cat.nominated.map(photo => ({
                                type: "photoAward",
                                url: `/files/agpa/${photo.year}/mini/${photo.filename}`,
                                title: photo.title,
                                username: photo.username,
                                avatar: `/files/avatars/${padNumber(photo.userId, 3)}.png`,
                                award: `/img/agpa/cupes/c${`${catId}`.replace("-", "x")}-${photo.award}.png`,

                            }));
                            this.slides = this.slides.concat(awards);
                        }
                        // Les autres catégories
                        else {

                            this.slides.push({ type: "category", id: catId, title: cat.title});
                            let nominated = cat.nominated.map(photo => ({
                                url: `/files/agpa/${photo.year}/mini/${photo.filename}`,
                                title: photo.title,
                                username: photo.username,
                                avatar: `/files/avatars/${padNumber(photo.userId, 3)}.png`,
                            }));
                            nominated = nominated.map(photo => { photo.type = "photo"; return photo; }).sort(() => Math.random() - 0.5);
                            this.slides = this.slides.concat(nominated);
                            this.slides.push({ type:"awardWaiting", photos: nominated.map(e => e.url)});
                            const awards = cat.nominated.map(photo => ({
                                url: `/files/agpa/${photo.year}/mini/${photo.filename}`,
                                title: photo.title,
                                username: photo.username,
                                avatar: `/files/avatars/${padNumber(photo.userId, 3)}.png`,
                                award: `/img/agpa/cupes/c${`${catId}`.replace("-", "x")}-${photo.award}.png`,

                            }));
                            awards.pop();
                            awards.reverse();
                            this.slides = this.slides.concat(awards.map(photo => { photo.type = "photoAward"; return photo; }));
                        }
                    }

                    // Générique de fin : tous les participants, dans le désordre
                    this.credits = [...data.authors]
                        .sort(() => Math.random() - 0.5)
                        .map(e => {
                            const avatar = `/files/avatars/${padNumber(e.userId, 3)}.png`;
                            // TODO: remplacer par l'illustration du badge quand elles seront disponibles
                            return { ...e, avatar, badgeImage: avatar };
                        });

                    // POur la visio syncrhonisé des cérémonie, on ajoute à chaque slide une signature unique
                    // pour pouvoir retrouver un slide malgrès l'ordre aléatoire de certains slide
                    for (const s of this.slides) {
                        s.hash = md5(JSON.stringify(s));
                    }
                }

                this.isLoading = false;
                Reveal.initialize({transition: "fade", progress: false, controls: false });

                // On s'abonne aux événements
                Reveal.on( 'slidechanged', event => {
                    // Reflow du graphique Highcharts quand on arrive sur le slide des stats (index 1)
                    if (event.indexh === 1 && this.$refs.statsChart) {
                        // Attendre que le DOM soit mis à jour et que le slide soit visible
                        this.$nextTick(() => {
                            const chart = this.$refs.statsChart.chart;
                            if (chart) {
                                chart.reflow();
                            }
                        });
                    }

                    if (this.isMaster) {
                        const slide = this.slides[event.indexh - 2];
                        let hash = slide ? slide.hash : "-";
                        axios.get(`/api/agpa/ceremony/${this.year}/notifyMasterSlide/${event.indexh}/${hash}`);

                        // Arrivée sur le palmarès "Meilleur photographe" : on lance la musique
                        if (slide?.type === "bpThanks" && this.music?.sequence && !this.music.sequence.playing) {
                            this.startMusic();
                        }

                        // Slide "Merci !" (juste après les slides générés) : musique du générique
                        if (event.indexh === this.slides.length + 2) {
                            this.creditsMusic.start();
                        } else {
                            this.creditsMusic.stop();
                        }
                    }
                });

                // Musique du générique : sa durée règle la vitesse de défilement
                this.creditsMusic = new MusicSequence({
                    audioUrl: "/files/agpa/credit.mp3",
                    cues: [],
                    endTime: Infinity,
                    onCue: () => {}
                });
                this.creditsMusic.audio.addEventListener("loadedmetadata", () => {
                    this.creditsDuration = this.creditsMusic.audio.duration;
                });

                // Préchargement des images et de la musique de la séquence musicale
                if (this.music) {
                    this.music.preload = this.music.slides
                        .flatMap(s => [s.url, s.avatar, s.award, ...(s.tiles ?? []).map(t => t.url)])
                        .filter(Boolean)
                        .map(url => Object.assign(new Image(), { src: url }));
                    if (this.isMaster) {
                        this.initMusic();
                    }
                }
            });
        },

        initMusic() {
            const { slides, endTime, audioUrl } = this.music;
            this.music.sequence = new MusicSequence({
                audioUrl,
                endTime,
                cues: slides.map(s => s.cue),
                // +2 : slides fixes du début (titre et participation)
                onCue: idx => Reveal.slide(this.musicStart + idx + 2),
                onEnd: () => {
                    this.releaseNavigation();
                    Reveal.next();
                }
            });
        },

        startMusic() {
            // Pendant la musique, on ne navigue plus manuellement
            Reveal.configure({ keyboard: false, touch: false });
            window.addEventListener("keydown", this.onMusicKeydown, true);
            this.music.sequence.start();
        },

        // Espace : pause / reprise ; Échap : arrêt de la musique et retour au contrôle manuel
        onMusicKeydown(event) {
            const sequence = this.music?.sequence;
            if (!sequence?.playing) {
                return;
            }
            if (event.key === " ") {
                event.preventDefault();
                sequence.togglePause();
                this.musicPaused = sequence.audio.paused;
            } else if (event.key === "Escape") {
                event.preventDefault();
                sequence.stop();
                this.releaseNavigation();
            }
        },

        releaseNavigation() {
            this.musicPaused = false;
            window.removeEventListener("keydown", this.onMusicKeydown, true);
            Reveal.configure({ keyboard: true, touch: true });
        },

        close() {
            window.close();
        },
    },
};
</script>


<style src='reveal.js/dist/reveal.css'></style>
<style src='../../themes/agpa-highchart-theme.css'></style>

<style lang="scss" scoped>
@use '../../themes/global.scss' as *;

.ceremony {
    position: fixed;
    top: 0;
    left:0;
    right: 0;
    bottom: 0;
    background-color: #000;
    background-image: url('/img/agpa/ceremony-background.jpg');
    z-index: 10000;
    color: #d0d0d0;

    font-family: 'Tangerine', serif;

    h1 {
        display: block;
        font-family: 'Tangerine', serif;
        font-size: 100px;
        margin-block-start: 0.67em;
        margin-block-end: 0.67em;
        margin-inline-start: 0px;
        margin-inline-end: 0px;
        font-weight: 100;
        text-align: center;
        color: #e9a039;
        text-shadow: 0 2px #000;
        text-shadow: 0 -2px white;
        margin: 10vh 0 -100px 0;
    }
    h2 {
        color: #6f6f6f;
        font-size: 250px;
        font-weight: 100;
        text-shadow: 0 2px #000;
        text-shadow: 0 -2px white;
    }
    h3 {
        color: #f1d99f;
        font-size: 100px;
        font-weight: 100;
        text-shadow: 0 1px #000;
        text-shadow: 0 -1px white;
    }

    section {
        padding: 0
    }

    img.catIllustration {
        display: absolute;
        height: 60vh;
        margin: auto;
        bottom: 50px;
        border: none;
        background: none;
        padding: 0;
    }

    .photo {
        // background: #fff;
        // padding: 1px;
        // border: 1px solid #000;
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 100px;
        filter:  drop-shadow(0 0 10px #000)
    }
    .photoDeliberating {
        flex-grow: 1;
        max-height: 95%;
        max-width: 95%;
        margin: 10px;
        filter:  drop-shadow(0 0 10px #000)
    }

    .photoInfo {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 100px;
        padding: 0 100px;
        font-size: 40px;
        line-height: 1em;

        // Alignement vertical du text
        display: flex; // contexte sur le parent
        flex-direction: column; // direction d'affichage verticale
        justify-content: center; // alignement vertical


        .authorAvatar {
            position: absolute;
            top: 0;
            left: 0;
            width: 100px;
        }

        .award {
            position: absolute;
            top: 0;
            right: 0;
            width: 100px;
        }
    }

    .allAuthors {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        height: 100%;

        img {
            height: 100px
        }
    }

    // Léger halo blanc autour de tous les avatars (détoure proprement les PNG sur le fond sombre)
    .allAuthors img, .authorAvatar, .announce-avatar, .step-avatar, .tile-author img, .credit-avatar {
        filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 10px rgba(255, 255, 255, 0.35));
    }
    // Même halo derrière toutes les coupes (celles du podium ont en plus le halo de leur métal)
    .catIllustration, .award, .announce-award {
        filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 10px rgba(255, 255, 255, 0.35));
    }

    // Séquence musicale du palmarès "Meilleur photographe"
    // Les animations ne démarrent que sur le slide affiché (.present) et se figent quand la musique est en pause
    &.music-paused * {
        animation-play-state: paused !important;
    }

    // Titre en haut, avatars centrés verticalement dans l'espace restant
    .bp-thanks {
        display: flex;
        flex-direction: column;

        h3 {
            font-size: 80px;
            margin: 20px 0 0;
            opacity: 0;
        }
        .allAuthors {
            flex: 1;
            height: auto;
            align-content: center;
            align-items: center;

            img {
                margin: 4px;
                opacity: 0;
            }
        }
    }
    // Fondu lent du titre, en même temps que l'intro douce de la musique, puis les avatars
    .present .bp-thanks {
        h3 {
            animation: bp-fade 4s ease-in-out 0.5s forwards;
        }
        .allAuthors img {
            animation: bp-pop 1.2s ease-out var(--d) forwards;
        }
    }

    .bp-mosaic {
        position: relative;

        .tile {
            position: absolute;
            box-sizing: border-box;
            opacity: 0;
            transform: rotate(var(--r));
            background: #fff;
            padding: 3px;
            box-shadow: 0 0 12px #000;
        }
        .tile-photo {
            width: 100%;
            height: 100%;
            object-fit: cover;
            margin: 0;
            border: none;
        }
        .tile-author {
            position: absolute;
            left: 3px;
            right: 3px;
            bottom: 3px;
            background: rgba(0, 0, 0, 0.6);
            color: #f1d99f;
            font-family: 'Lucida Sans', Verdana, sans-serif;
            font-size: 12px;
            line-height: 24px;
            text-align: left;
            white-space: nowrap;
            overflow: hidden;

            img {
                height: 24px;
                margin: 0 4px 0 0;
                vertical-align: middle;
                border: none;
            }
        }
    }
    .present .bp-mosaic .tile {
        animation: bp-drop 0.8s cubic-bezier(.2, 1.4, .4, 1) var(--d) forwards;
    }

    .bp-announce {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;

        h1 {
            margin: 0;
        }
        h3 {
            margin: 10px 0;
        }
        .announce-avatar {
            height: 220px;
            margin: 0;
            border: none;
        }
        .announce-award {
            height: 140px;
            margin: 0;
            border: none;
        }
        &.winner .announce-avatar {
            height: 300px;
            filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 30px #e9a039);
        }
    }
    .present .bp-announce {
        .announce-avatar {
            animation: bp-pop 1s ease-out both;
        }
        h3 {
            animation: bp-pop 1s ease-out 0.6s both;
        }
        .announce-award {
            animation: bp-pop 1s ease-out 1.2s both;
        }
        &.winner {
            .announce-avatar {
                animation: bp-pop 2s ease-out both, bp-glow 2s ease-in-out 2s infinite alternate;
            }
            h3 {
                animation-delay: 1.5s;
            }
            .announce-award {
                animation-delay: 2.5s;
            }
        }
    }

    // Photo à sa taille naturelle (dans la limite du slide), avec l'ombre noire des autres sections
    // portée par l'image (et non le conteneur) pour qu'elle épouse la photo
    .bp-photo .photo {
        display: flex;
        align-items: center;
        justify-content: center;
        filter: none;

        img {
            max-width: 100%;
            max-height: 100%;
            width: auto;
            height: auto;
            margin: 0;
            border: none;
            filter: drop-shadow(0 0 10px #000);
        }
    }
    .present .bp-photo .photo img {
        animation: bp-kenburns 8s ease-out both;
    }

    .bp-podium {
        h1 {
            margin: 20px 0;
        }
        .podium {
            display: flex;
            justify-content: center;
            align-items: flex-end;
            height: 540px;
        }
        .step {
            // Couleur de la médaille (texte gravé, arête et halo de la coupe)
            --metal-light: #fff3c4;
            --metal: #e9b949;
            --metal-dark: #7a5512;
            display: flex;
            flex-direction: column;
            align-items: center;
            width: 270px;
            margin: 0 4px;

            img {
                margin: 0;
                border: none;
            }

            &.sylver, &.diamond {
                --metal-light: #ffffff;
                --metal: #c9ced6;
                --metal-dark: #5d636b;
            }
            &.diamond {
                --metal: #e4d8ff;
            }
            &.bronze, &.nominated {
                --metal-light: #f6d2b4;
                --metal: #c07f55;
                --metal-dark: #5a3219;
            }
        }
        .step-avatar {
            height: 120px;
        }
        .step-name {
            font-size: 50px;
            line-height: 1.2;
            color: #f1d99f;
        }
        // Marche en laque noire, arête métallique et reflet qui balaye la surface
        .step-block {
            position: relative;
            overflow: hidden;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            box-sizing: border-box;
            padding: 14px 0 16px;
            width: 100%;
            border-top: 5px solid var(--metal);
            border-radius: 6px 6px 0 0;
            background:
                repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0 2px, transparent 2px 5px),
                radial-gradient(ellipse at 50% 0%, rgba(255,255,255,0.18), transparent 60%),
                linear-gradient(#2c2c33, #0b0b0e);
            box-shadow:
                inset 0 1px 0 var(--metal-light),
                inset 0 -30px 40px rgba(0,0,0,0.6),
                0 20px 40px rgba(0,0,0,0.8);

            &::after {
                content: "";
                position: absolute;
                top: 0;
                bottom: 0;
                width: 40%;
                left: -60%;
                background: linear-gradient(100deg, transparent, rgba(255,255,255,0.12), transparent);
                animation: bp-sheen 5s ease-in-out 3s infinite;
            }
        }
        // Chiffre gravé dans le métal
        .step-number {
            font-family: 'Cinzel', serif;
            font-weight: 900;
            font-size: 90px;
            line-height: 1;
            background: linear-gradient(var(--metal-light), var(--metal) 45%, var(--metal-dark));
            -webkit-background-clip: text;
            background-clip: text;
            color: transparent;
            filter: drop-shadow(0 -1px 0 rgba(0,0,0,0.9)) drop-shadow(0 2px 1px rgba(255,255,255,0.15));
        }
        .step-award {
            height: 150px;
            filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 14px var(--metal)) drop-shadow(0 6px 6px rgba(0,0,0,0.8));
        }
        // Hauteurs > chiffre + coupe (≈ 270px) pour que les trois coupes restent alignées en bas
        .rank1 .step-block { height: 360px; }
        .rank2 .step-block { height: 325px; }
        .rank3 .step-block { height: 290px; }
    }
    .present .bp-podium .step {
        animation: bp-rise 1.2s ease-out both;
        &.rank1 { animation-delay: 1.6s; }
        &.rank2 { animation-delay: 0.8s; }
    }

    // Générique de fin : défilement vertical sur toute la durée de credit.mp3
    .credits {
        position: absolute;
        top: 250px;
        left: 0;
        right: 0;
        height: 450px;
        overflow: hidden;
        mask-image: linear-gradient(transparent, #000 15%, #000 85%, transparent);
    }
    .credits-roll {
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
    }
    .present .credits-roll {
        animation: credits-roll var(--duration) linear forwards;
    }
    // Nom (aligné à droite) | avatar | badge | titre (aligné à gauche) : colonnes identiques sur chaque ligne
    .credit {
        display: grid;
        grid-template-columns: 1fr 80px 80px 1fr;
        align-items: center;
        column-gap: 24px;
        margin: 20px 0;
        font-size: 50px;
        line-height: 1.1;
        color: #f1d99f;

        img {
            width: 80px;
            height: 80px;
            object-fit: contain;
            margin: 0;
            border: none;
        }
    }
    .credit-name {
        text-align: right;
    }
    .credit-title {
        text-align: left;
    }
}

@keyframes bp-sheen {
    0% { left: -60%; }
    40%, 100% { left: 120%; }
}
@keyframes credits-roll {
    from { transform: translateY(0); }
    to { transform: translateY(calc(-100% - 450px)); }
}

@keyframes bp-fade {
    from { opacity: 0; }
    to { opacity: 1; }
}
@keyframes bp-pop {
    from { opacity: 0; transform: scale(0.5); }
    to { opacity: 1; transform: scale(1); }
}
@keyframes bp-drop {
    from { opacity: 0; transform: scale(1.8) rotate(0deg); }
    to { opacity: 1; transform: scale(1) rotate(var(--r)); }
}
@keyframes bp-glow {
    from { filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 10px #e9a039); }
    to { filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 40px #ffd27a); }
}
@keyframes bp-kenburns {
    from { transform: scale(1); }
    to { transform: scale(1.08); }
}
@keyframes bp-rise {
    from { opacity: 0; transform: translateY(200px); }
    to { opacity: 1; transform: translateY(0); }
}

.ceremony-slide-full {
    width: 100%;
    height: 100%;
}

.ceremony-slide-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
}

.ceremony-deliberation-row {
    position: relative;
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    height: 50%;
}

.controls {
    background: rgba(0,0,0,0.8);
    position: absolute;
    bottom: 0;
    right: 0;
    left: 0;
    height: 30px;
    opacity: 0;
    text-align: center;

    button {
        color: #fff;
        margin: 3px 10px;
        font-family: 'Lucida Sans', Verdana, sans-serif;

    }
}

.controls:hover {
    opacity: 1;
}


</style>
