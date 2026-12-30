<template>
  <div>
    <div
      class="ceremony"
      :class="{ 'music-paused': musicPaused, 'ceremony--visio': inVisio && !big }"
      :style="background && { '--ceremony-background': `url(${background})` }"
    >
      <div
        ref="stage"
        class="ceremony__stage reveal-viewport"
      >
        <div class="reveal">
          <div class="slides">
            <section
              v-for="(slide, cidx) in slides"
              :key="cidx"
              :class="{ 'ceremony-slide-full': !['title', 'stats'].includes(slide.type) }"
              :data-transition="slide.transition"
            >
              <template v-if="slide.type === 'title'">
                <h1>Absolument G Photos Awards</h1>
                <h2>{{ slide.year }}</h2>
              </template>
              <template v-if="slide.type === 'stats'">
                <h3>Participation</h3>
                <highcharts
                  :ref="setStatsChart"
                  :options="stats.diag1"
                />
              </template>
              <CeremonyCustomSlide
                v-if="slide.type === 'custom'"
                :slide="slide"
              />
              <div
                v-if="slide.type === 'category'"
                class="ceremony-slide-full category-slide"
              >
                <h3>{{ slide.title }}</h3>
                <img
                  :src="slide.cupUrl"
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
                <div class="announce-row">
                  <div class="announce-author">
                    <img
                      :src="slide.avatar"
                      class="announce-avatar"
                    >
                    <h3>{{ slide.username }}</h3>
                  </div>
                  <div class="announce-cup">
                    <img
                      :src="slide.award"
                      class="announce-award"
                    >
                  </div>
                </div>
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
                    <BadgeMedallion
                      v-if="c.badge"
                      :icon="c.badge.icon"
                      :color="c.badge.color"
                      :size="66"
                      class="credit-badge"
                    />
                    <span v-else />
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

        <p
          v-if="loading && !inWaitingRoom"
          class="ceremony__loading"
          role="status"
        >
          {{ loadingLabel }}
        </p>

        <!-- En direct : salle d'attente, puis décompte et vidéo, par-dessus les diapos -->
        <CeremonyWaiting
          v-if="inWaitingRoom"
          :remaining="live.start - now"
          :open="canEnter"
          :progress="preload"
          :visio="canJoinVisio"
          @join="joinVisio($event)"
        />
        <CeremonyIntro
          v-if="live && canEnter && ['waiting', 'countdown', 'video'].includes(state.stage)"
          ref="intro"
          :stage="state.stage"
          :stage-at="state.stageAt"
          :url="introUrl"
          :pilot="isPilot"
          @ended="onIntroEnded()"
          @failed="onIntroFailed()"
        />
      </div>

      <CeremonyFaces
        v-if="inVisio"
        :call="call"
        :pilot-id="state.pilot?.userId"
        :pip="big"
        :pip-allowed="!silence"
        :backup-url="visio.backupUrl"
        :reconnecting="reconnecting"
        class="ceremony__faces"
        @rejoin="rejoinVisio()"
      />
      <CeremonyNetworkNotice
        v-if="inVisio"
        :call="call"
        @audio-only="visioCall.setAudioOnly(true)"
      />

      <CeremonyBar
        ref="bar"
        :state="state"
        :live="!!live"
        :loading="!!loading"
        :early="!!live && now < live.start"
        :is-admin="isAdmin"
        :is-pilot="isPilot"
        :music-blocked="musicBlocked"
        :music-playing="musicPlaying"
        :call="inVisio ? call : null"
        :can-join-call="canJoinVisio && !inWaitingRoom"
        :big="big"
        @mic="visioCall.setMic($event)"
        @cam="visioCall.setCam($event)"
        @audio-only="visioCall.setAudioOnly($event)"
        @join-call="joinVisio(true)"
        @toggle-big="toggleBig()"
        @prev="navigate(-1)"
        @next="navigate(1)"
        @take="session.take()"
        @give="session.give($event)"
        @launch="session.launch($event)"
        @stage="session.sendStage($event)"
        @resume-music="playSlideMusic()"
        @stop-music="stopMusic()"
        @close="close()"
      />
    </div>
  </div>
</template>


<script>
import axios from 'axios';
import { mapState } from '../../stores/helpers';
import {Chart} from 'highcharts-vue';
import Reveal from 'reveal.js';
import store from '../../stores/helpers';
import { loadMusicCues, MusicMixer, MusicSequence } from '../../middleware/CeremonyMusicHelper';
import { loadCeremonyData } from '../../middleware/CeremonyData';
import { askUntilAnswered, fetchCeremonyLive, fetchCeremonyVisio } from '../../middleware/CeremonyLive';
import { buildCeremonySlides, collectCeremonyAssets, applyLocalAssets, CEREMONY_BACKGROUND_URL, CREDITS_MUSIC_URL, INTRO_VIDEO_URL } from '../../middleware/CeremonySlidesHelper';
import { preloadMedia } from '../../middleware/CeremonyPreload';
import { GENTLE_CONCURRENCY, localizeCeremonyAssets, revokeLocalAssets } from '../../middleware/CeremonyAssetCache';
import { CeremonySession } from '../../middleware/CeremonySession';
import { CeremonyCall, NETWORK_LOSSES } from '../../middleware/CeremonyCall';
import CeremonyFaces from '../../components/agpa/CeremonyFaces.vue';
import CeremonyBar from '../../components/agpa/CeremonyBar.vue';
import CeremonyCustomSlide from '../../components/agpa/CeremonyCustomSlide.vue';
import CeremonyIntro from '../../components/agpa/CeremonyIntro.vue';
import CeremonyNetworkNotice from '../../components/agpa/CeremonyNetworkNotice.vue';
import CeremonyWaiting from '../../components/agpa/CeremonyWaiting.vue';
import BadgeMedallion from '../../components/badges/BadgeMedallion.vue';

// Retour automatique dans la visio après une coupure du réseau : délai avant chaque essai
const REJOIN_DELAYS = [3000, 8000, 15000];
// Une visio qui a tenu ce temps-là donne droit à de nouveaux essais
const STABLE_VISIO = 30000;

export default {
    name: "Ceremony",
    store,
    components: {
        highcharts: Chart,
        BadgeMedallion,
        CeremonyBar,
        CeremonyCustomSlide,
        CeremonyFaces,
        CeremonyIntro,
        CeremonyNetworkNotice,
        CeremonyWaiting
    },
    data: () => ({
        // Tant que les diapos ne sont pas prêtes : "first", "retry" (le site ne répond pas), "failed", puis null
        loading: "first",
        year: 2018,
        slides: [],
        isAdmin: false,
        isPilot: false,
        state: {
            pilot: null, lost: false, online: false, slide: null, seq: 0, participants: [], stage: "waiting", stageAt: 0, quiet: false
        },
        // Cérémonie en direct (cf. CeremonyLive), ou null pour une ancienne cérémonie, que chacun revoit librement
        live: null,
        now: Date.now(),
        preload: { done: 0, total: 0 },
        musicBlocked: false,
        musicPlaying: false,
        // Visio (cf. CeremonyCall) : proposée par le serveur, et état
        visio: { open: false, backupUrl: null },
        call: null,
        reconnecting: false,
        // Copies locales du fond et de la vidéo (cf. useLocalAssets)
        background: null,
        introUrl: null,
        big: false,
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
    computed: {
        ...mapState(["user"]),
        inVisio() {
            return !!this.call && this.call.status !== "idle";
        },
        canJoinVisio() {
            return this.canEnter && this.visio.open && !this.inVisio;
        },
        inWaitingRoom() {
            return !!this.live && (this.state.stage === "waiting" || !this.canEnter);
        },
        loadingLabel() {
            return {
                first: "Chargement de la cérémonie…",
                retry: "Le site met du temps à répondre. Nouvel essai en cours…",
                failed: "La cérémonie n'a pas pu s'afficher. Rechargez la page."
            }[this.loading];
        },
        // La salle d'attente est ouverte (à tout moment pour les admins, qui peuvent faire un essai)
        canEnter() {
            return !this.live || this.isAdmin || this.now >= this.live.openAt;
        },
        // Vidéo ou musique en cours : tous les micros sont coupés, et reviennent ensuite comme avant
        silence() {
            return (!!this.live && ["countdown", "video"].includes(this.state.stage)) || this.state.quiet || this.musicPlaying;
        }
    },
    watch: {
        silence() {
            this.updateVisio();
        },
        canEnter(can) {
            if (can && this.live && !this.loading) {
                this.initVisio();
            }
        }
    },
    mounted() {
        this.year = Number.parseInt(this.$route.params.year);
        // La page ne défile pas pendant la cérémonie
        document.documentElement.classList.add("reveal-full-page");
        document.addEventListener("fullscreenchange", this.onFullscreenChange);
        document.addEventListener("click", this.unlockIntro, true);
        this.initView();
    },
    beforeUnmount() {
        this.closed = true;
        this.visioRequest?.stop();
        this.liveRequest?.stop();
        this.dataRequest?.stop();
        clearTimeout(this.rejoinTimer);
        clearInterval(this.clock);
        this.session?.stop();
        this.visioCall?.leave();
        this.mixer?.close();
        this.stageObserver?.disconnect();
        document.documentElement.classList.remove("reveal-full-page");
        document.removeEventListener("fullscreenchange", this.onFullscreenChange);
        document.removeEventListener("click", this.unlockIntro, true);
        if (document.fullscreenElement) {
            document.exitFullscreen();
        }
        this.music?.sequence?.stop(0);
        this.creditsMusic?.stop(0);
        window.removeEventListener("keydown", this.onMusicKeydown, true);
        this.introLoading?.abort();
        revokeLocalAssets(this.localAssets);
        this.deck?.destroy();
    },
    methods: {
        initView() {
            // Les admins peuvent piloter la cérémonie, un seul à la fois (cf. CeremonySession)
            this.isAdmin = !!this.user.roles?.includes("admin");
            // Reset photos list
            this.photosGalery = [];
            this.photosGalleryIndex = 0;
            // Dès maintenant : l'animateur qui recharge sa page garde la main sans attendre le chargement des diapos
            this.session = new CeremonySession({
                year: this.year,
                // Le jeton utilisé pour les appels à l'API (absent de user après la vérification de session)
                token: `${axios.defaults.headers.common.Authorization ?? ""}`.replace(/^Bearer /, ""),
                onState: (state, former) => this.onSessionState(state, former)
            });
            this.session.start();
            // La vidéo est lourde : on la prépare à part, sans retarder les diapos
            this.introLookup = this.useLocalAssets([INTRO_VIDEO_URL]).then(() => {
                this.introChecked = true;
                this.ensureIntro();
            });
            Promise.all([
                new Promise(resolve => {
                    this.dataRequest = loadCeremonyData(this.year, resolve, () => { this.loading = "retry"; });
                }),
                loadMusicCues(),
                this.initLive()
            ]).then(async ([data, cues]) => {
                let assets = [];
                if (data) {
                    const built = buildCeremonySlides(data, cues);
                    // Médias lus depuis le cache local quand la cérémonie a été préchargée (cf. CeremonyPreload)
                    assets = collectCeremonyAssets(built);
                    const local = await this.useLocalAssets(assets);
                    applyLocalAssets(built, local);

                    this.stats.diag1.series = built.statsSeries;
                    this.slides = built.slides;
                    this.credits = built.credits;
                    this.music = built.music;
                    this.musicStart = built.musicStart;
                }
                await this.$nextTick();
                if (this.closed) {
                    return;
                }

                // Une instance par ouverture : l'instance globale de reveal.js resterait liée à l'ancienne page
                this.deck = new Reveal(this.$el.querySelector(".reveal"), {
                    transition: "fade",
                    progress: false,
                    controls: false,
                    // Les diapos occupent leur cadre, et non toute la page (la visio est à côté)
                    embedded: true,
                    // En direct, seul le pilote change de diapo : personne ne voit les résultats en avance
                    keyboard: !this.live && this.keyBindings(),
                    touch: !this.live,
                    // Pas de mode défilement sur téléphone : on y suit les diapos du pilote comme ailleurs
                    scrollActivationWidth: null
                });
                const initialized = this.deck.initialize();

                // On s'abonne aux événements
                this.deck.on( 'slidechanged', event => {
                    const slide = this.slides[event.indexh];
                    // Reflow du graphique Highcharts quand on arrive sur le slide des stats
                    if (slide?.type === "stats") {
                        // Attendre que le DOM soit mis à jour et que le slide soit visible
                        this.$nextTick(() => {
                            const chart = this.statsChart?.chart;
                            if (chart) {
                                chart.reflow();
                            }
                        });
                    }

                    if (this.isPilot) {
                        this.sendSlide();
                    }
                    if (this.leads()) {
                        // Arrivée sur le palmarès "Meilleur photographe" ou sur le générique : on lance la musique
                        if (slide?.type === "bpThanks" || this.isCreditsSlide()) {
                            this.playSlideMusic();
                        } else {
                            this.creditsMusic.stop();
                        }
                    }
                    // Dernière diapo : la cérémonie est terminée, chacun peut la revoir librement
                    if (this.live && this.isPilot && this.state.stage === "slides" && this.deck.isLastSlide()) {
                        this.session.sendStage("finished");
                    }
                    this.checkMusic();
                });

                // Musique du générique : sa durée règle la vitesse de défilement
                this.creditsMusic = new MusicSequence({
                    audioUrl: this.localAssets?.get(CREDITS_MUSIC_URL) ?? CREDITS_MUSIC_URL,
                    cues: [],
                    endTime: Infinity,
                    onCue: () => {},
                    // Fin de la musique : la famille retrouve ses micros
                    onEnd: () => this.checkMusic(),
                    onBlocked: () => this.checkMusic()
                });
                this.creditsMusic.audio.addEventListener("loadedmetadata", () => {
                    this.creditsDuration = this.creditsMusic.audio.duration;
                });

                if (this.music && this.isAdmin) {
                    this.initMusic();
                }

                await initialized;
                if (this.closed) {
                    return;
                }
                // Le cadre change de taille quand on rejoint la visio ou qu'on passe en plein écran
                this.stageObserver = new ResizeObserver(() => this.deck.layout());
                this.stageObserver.observe(this.$refs.stage);
                this.loading = null;
                // Les diapos sont prêtes : on y applique ce que le serveur a déjà annoncé
                const { state } = this.session;
                this.isPilot = false;
                this.onLiveState(state, { ...state, stage: "waiting", online: false });
                if (this.canEnter) {
                    this.initVisio();
                }
                if (this.live) {
                    this.preloadAssets(assets);
                }
            }).catch(err => {
                console.error("Cérémonie impossible à afficher", err);
                this.loading = "failed";
            });
        },

        // Cérémonie en direct ou à venir : on passe par la salle d'attente
        async initLive() {
            // On attend la réponse : sans elle, la cérémonie passerait pour une ancienne, avec ses résultats visibles
            const live = await new Promise(resolve => {
                this.liveRequest = askUntilAnswered(() => fetchCeremonyLive(this.year), resolve);
            });
            if (!live.live || this.closed) {
                return;
            }
            const tick = () => { this.now = Date.now() + live.offset; };
            tick();
            this.live = live;
            this.clock = setInterval(tick, 500);
            this.ensureIntro();
        },

        // Lancée avant que la vidéo soit chargée : on la lit depuis le site, sans la télécharger deux fois
        ensureIntro() {
            if (this.live && this.introChecked && !this.introUrl && ["countdown", "video"].includes(this.state.stage)) {
                this.introLoading?.abort();
                this.introUrl = INTRO_VIDEO_URL;
            }
        },

        // Le premier clic sur la page, où qu'il soit, autorise le son de la vidéo
        unlockIntro() {
            if (this.$refs.intro) {
                document.removeEventListener("click", this.unlockIntro, true);
                this.$refs.intro.unlock();
            }
        },

        /**
         * Crée les copies locales des médias en cache qui n'en ont pas encore, et s'en sert pour le fond et la vidéo
         * @return toutes les copies locales : Map url d'origine -> url locale
         */
        async useLocalAssets(urls) {
            this.localAssets ??= new Map();
            const local = await localizeCeremonyAssets(this.year, urls.filter(url => !this.localAssets.has(url)));
            if (this.closed) {
                revokeLocalAssets(local);
                return this.localAssets;
            }
            local.forEach((value, url) => this.localAssets.set(url, value));
            this.background = this.localAssets.get(CEREMONY_BACKGROUND_URL) ?? null;
            // Une vidéo déjà lancée garde sa source
            this.introUrl ??= this.localAssets.get(INTRO_VIDEO_URL) ?? null;
            return this.localAssets;
        },

        // Charge ce qui manque encore, puis lit tout depuis l'appareil, même si la cérémonie a commencé entre-temps
        async preloadAssets(urls) {
            await this.introLookup;
            if (this.closed) {
                return;
            }
            this.introLoading = new AbortController();
            // Sinon chargée au premier texte en gras, en pleine cérémonie
            document.fonts?.load("700 1em Roboto").catch(() => {});
            await preloadMedia(this.year, urls, {
                concurrency: GENTLE_CONCURRENCY,
                signal: this.introLoading.signal,
                video: () => !this.closed && !this.introUrl && this.state.stage === "waiting",
                onProgress: progress => { this.preload = progress; },
                onSlidesReady: async () => {
                    const local = await this.useLocalAssets(urls);
                    if (this.closed) {
                        return;
                    }
                    // La diapo affichée ne change pas sous les yeux de la famille
                    const shown = this.beforeSlides() ? null : this.currentSlide();
                    applyLocalAssets({ slides: this.slides.filter(s => s !== shown), credits: this.credits, music: this.music }, local);
                    this.music?.sequence?.setUrl(this.music.audioUrl);
                    this.creditsMusic.setUrl(local.get(CREDITS_MUSIC_URL));
                }
            });
            if (!this.closed) {
                await this.useLocalAssets([INTRO_VIDEO_URL]);
            }
        },

        setStatsChart(el) {
            this.statsChart = el;
        },

        // Fin de la vidéo chez le pilote : les diapos s'ouvrent pour tout le monde
        onIntroEnded() {
            this.introEnded = true;
            if (this.isPilot) {
                this.session.sendStage("slides");
            }
        },

        onIntroFailed() {
            // Copie locale illisible : on tente celle du site
            if (this.introUrl !== INTRO_VIDEO_URL) {
                this.introUrl = INTRO_VIDEO_URL;
                return;
            }
            if (this.isPilot) {
                this.$refs.bar?.notify("La vidéo ne se lit pas ici. « Passer la vidéo » ouvrira les diapos pour tout le monde.", 15000);
            }
        },

        // Propose la visio si elle est ouverte (cérémonie de l'édition en cours). Rend la main après le premier
        // essai ; en cas d'échec, les suivants feront apparaître les boutons de la visio
        initVisio() {
            this.visioRequest?.stop();
            this.visioRequest = askUntilAnswered(() => fetchCeremonyVisio(this.year), visio => { this.visio = visio; });
            return this.visioRequest.first;
        },

        // Revient dans la visio comme on y était (caméra, son seul)
        rejoinVisio(auto = false) {
            const { cam, camBefore, audioOnly } = this.visioCall;
            return this.joinVisio(audioOnly ? camBefore : cam, audioOnly, auto);
        },

        onVisioLost(cause) {
            if (Date.now() - this.visioJoinedAt > STABLE_VISIO) {
                this.rejoins = 0;
            }
            this.visioJoinedAt = Infinity;
            this.networkLoss = NETWORK_LOSSES.includes(cause);
            this.reconnecting = this.networkLoss && this.rejoins < REJOIN_DELAYS.length;
            if (this.reconnecting) {
                this.rejoinTimer = setTimeout(() => this.rejoinVisio(true), REJOIN_DELAYS[this.rejoins++]);
            }
        },

        /**
         * @param camera vrai pour entrer avec la caméra allumée
         * @param audioOnly vrai pour entrer en son seul
         * @param auto vrai si c'est un retour automatique après une coupure
         */
        async joinVisio(camera, audioOnly = false, auto = false) {
            clearTimeout(this.rejoinTimer);
            this.reconnecting = false;
            if (!auto) {
                this.rejoins = 0;
            }
            // L'animateur diffusera la musique dans la visio (à préparer pendant le clic, cf. MusicMixer)
            if (this.isAdmin && !this.mixer) {
                try {
                    this.mixer = new MusicMixer([this.creditsMusic, this.music?.sequence].filter(Boolean).map(m => m.audio));
                } catch (err) {
                    console.error("Musique non diffusée dans la visio", err);
                }
            }
            this.visioCall?.leave();
            const visioCall = new CeremonyCall({
                onChange: state => {
                    if (this.visioCall === visioCall) {
                        this.call = state;
                    }
                },
                onDeviceError: message => this.$refs.bar?.notify(message, 10000),
                onLost: cause => {
                    if (this.visioCall === visioCall && !this.closed) {
                        this.onVisioLost(cause);
                    }
                }
            });
            this.visioCall = visioCall;
            // Retenus dès maintenant, pour un nouvel essai si la demande d'accès échoue
            Object.assign(visioCall, { cam: camera && !audioOnly, camBefore: camera, audioOnly });
            visioCall.setStatus("joining");
            const response = await axios.post(`/api/agpa/ceremony/${this.year}/visio`, undefined, { timeout: 20000 }).catch(() => null);
            if (this.closed || this.visioCall !== visioCall) {
                return;
            }
            if (!response?.data?.available) {
                visioCall.drop("lost", response ? null : "connection-error");
                return;
            }
            if (await visioCall.join(response.data, camera, audioOnly)) {
                this.visioJoinedAt = Date.now();
                this.updateVisio();
                const welcome = camera || audioOnly
                    ? "Votre micro est coupé. Touchez « Micro coupé » pour parler."
                    : "Vous regardez sans être vu ni entendu.";
                this.$refs.bar?.notify(auto ? "Vous êtes de retour dans la visio. Votre micro est coupé." : welcome, 8000);
            }
        },

        // Musique : diffusée par l'animateur. Les micros sont coupés pendant la musique et la vidéo
        updateVisio() {
            this.visioCall?.shareMusic(this.isPilot && this.mixer ? this.mixer.track : null);
            this.visioCall?.setMuted(this.silence);
        },

        // Plein écran du navigateur quand il existe ; sinon (iPhone), les diapos occupent toute la page
        toggleBig() {
            this.big = !this.big;
            if (this.big) {
                // Toute la page, pour que les fenêtres de confirmation restent visibles
                document.documentElement.requestFullscreen?.()?.catch(() => {});
            } else if (document.fullscreenElement) {
                document.exitFullscreen();
            }
        },

        onFullscreenChange() {
            this.big = !!document.fullscreenElement;
        },

        // Touche F : notre plein écran, celui de reveal.js masquerait la barre
        keyBindings() {
            return { 70: () => this.toggleBig() };
        },

        // Avant l'arrivée des diapos, on retient seulement où en est la cérémonie et qui l'anime
        onSessionState(state, former) {
            if (!this.loading) {
                this.onLiveState(state, former);
                return;
            }
            this.state = state;
            this.isPilot = this.session.isPilot;
            this.ensureIntro();
        },

        // Nouvel état reçu du serveur : changement de pilote ou de diapo, suivi des participants
        onLiveState(state, former) {
            const wasPilot = this.isPilot;
            this.state = state;
            this.isPilot = this.session.isPilot;
            this.ensureIntro();
            if (!state.online) {
                return;
            }
            // La liaison avec le site est revenue : on peut retrouver la visio aussi
            if (!former.online && this.networkLoss && this.call?.status === "lost") {
                this.rejoinVisio(true);
            }
            if (this.live && state.stage !== former.stage) {
                this.introEnded = false;
                if (state.stage === "waiting" && former.online) {
                    // Retour à la salle d'attente : on repart du début
                    this.music?.sequence?.stop(0);
                    this.releaseNavigation();
                    this.deck.slide(0);
                }
            }
            // Le pilote a repris la main après avoir vu la fin de la vidéo
            if (this.isPilot && state.stage === "video" && this.introEnded) {
                this.session.sendStage("slides");
            }

            // On suit la diapo du pilote. Celui qui reprend une cérémonie en cours s'aligne aussi dessus
            if (state.slide !== null && (!this.isPilot || !wasPilot)) {
                this.followSlide(state);
            }

            if (!this.leads()) {
                // Un autre admin a la main : plus de musique ni de navigation ici
                this.music?.sequence?.stop();
                this.creditsMusic.stop();
                window.removeEventListener("keydown", this.onMusicKeydown, true);
                this.musicPaused = false;
                this.setNavigation(!state.pilot && !this.locked());
            } else if (!this.music?.sequence?.playing) {
                this.setNavigation(!this.locked());
            }

            const starting = !!this.live && state.stage === "slides" && former.stage !== "slides";
            if (this.isPilot && (!wasPilot || starting) && !this.beforeSlides()) {
                // Première prise de main, ou début des diapos : tout le monde vient sur la diapo du pilote
                if (state.slide === null) {
                    this.sendSlide();
                }
                // Le podium se passe de musique une fois sa séquence terminée
                if (this.currentSlide()?.type !== "bpPodium") {
                    this.playSlideMusic();
                }
            } else if (this.isPilot && !former.online) {
                // Retour après une coupure : le pilote a pu changer de diapo entre-temps
                this.sendSlide();
            }
            if (!this.isPilot && state.pilot && (state.seq !== former.seq || !former.online || wasPilot)) {
                this.session.ack();
            }
            this.checkMusic();
        },

        // Vrai si cet appareil gère les diapos et la musique : pilote, ou admin qui revoit seul une cérémonie
        leads() {
            return this.isPilot || (this.isAdmin && !this.state.pilot && !this.live);
        },

        // En direct, avant l'arrivée des diapos
        beforeSlides() {
            return !!this.live && !["slides", "finished"].includes(this.state.stage);
        },

        // En direct, seul le pilote change de diapo, même s'il s'absente, jusqu'à la fin de la cérémonie
        locked() {
            return this.beforeSlides() || (!!this.live && !this.isPilot && this.state.stage !== "finished");
        },

        currentSlide() {
            return this.slides[this.deck.getIndices().h];
        },

        followSlide({ slide, hash }) {
            // La signature sert de secours si les diapos ne sont pas dans le même ordre sur cet appareil
            const idx = this.slides[slide]?.hash === hash ? -1 : this.slides.findIndex(s => s.hash === hash);
            const target = idx > -1 ? idx : slide;
            if (this.deck.getIndices().h !== target) {
                this.deck.slide(target, 0, 0);
            }
        },

        sendSlide() {
            // Rien à suivre tant que la cérémonie en direct n'en est pas aux diapos
            if (!this.beforeSlides()) {
                this.session.sendSlide(this.deck.getIndices().h, this.currentSlide()?.hash ?? "-");
            }
        },

        setNavigation(enabled) {
            this.deck.configure({ keyboard: enabled && this.keyBindings(), touch: enabled });
        },

        navigate(step) {
            // Pendant la musique, c'est elle qui fait avancer les diapos
            if (this.loading || this.music?.sequence?.playing || this.locked()) {
                return;
            }
            if (step > 0) {
                this.deck.next();
            } else {
                this.deck.prev();
            }
        },

        isCreditsSlide() {
            // Slide "Merci !" (juste après les slides générés)
            return this.deck.getIndices().h === this.slides.length;
        },

        // Repère musical du slide affiché, ou null s'il ne fait pas partie de la séquence musicale
        slideCue() {
            return this.currentSlide()?.cue ?? null;
        },

        // Lance la musique du slide affiché. En cours de séquence, elle reprend au début de ce slide
        playSlideMusic() {
            const cue = this.slideCue();
            if (cue !== null && this.music?.sequence && !this.music.sequence.playing) {
                this.startMusic(this.currentSlide().type === "bpThanks" ? 0 : cue + 0.05);
            } else if (this.isCreditsSlide() && !this.creditsMusic.playing) {
                this.creditsMusic.start();
            }
            this.checkMusic();
        },

        // Propose au pilote de lancer la musique si le slide affiché devrait en avoir
        checkMusic() {
            this.musicPlaying = !!this.music?.sequence?.playing;
            // Sur le podium, la musique est terminée : l'animateur passe à la suite quand il le souhaite
            const expected = this.slideCue() !== null && this.currentSlide().type !== "bpPodium";
            this.musicBlocked = this.isPilot && !this.beforeSlides() && (
                (expected && !!this.music?.sequence && !this.music.sequence.playing) ||
                (this.isCreditsSlide() && !this.creditsMusic.playing)
            );
            // Séquence du palmarès ou générique : les micros de tout le monde sont coupés
            const quiet = this.musicPlaying || !!this.creditsMusic?.playing;
            if (this.isPilot && quiet !== this.state.quiet) {
                this.session.sendQuiet(quiet);
            }
            this.updateVisio();
        },

        initMusic() {
            const { slides, endTime, audioUrl } = this.music;
            this.music.sequence = new MusicSequence({
                audioUrl,
                endTime,
                cues: slides.map(s => s.cue),
                onCue: idx => this.deck.slide(this.musicStart + idx),
                onBlocked: () => {
                    this.releaseNavigation();
                    this.checkMusic();
                },
                // On reste sur le podium : la famille se reparle, et l'animateur passe à la suite
                onEnd: () => {
                    this.releaseNavigation();
                    this.checkMusic();
                }
            });
        },

        startMusic(from = 0) {
            // Pendant la musique, on ne navigue plus manuellement
            this.setNavigation(false);
            window.addEventListener("keydown", this.onMusicKeydown, true);
            this.music.sequence.start(from);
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
                this.stopMusic();
            }
        },

        // Arrêt de la musique et retour au contrôle manuel
        stopMusic() {
            this.music.sequence.stop();
            this.releaseNavigation();
            this.checkMusic();
        },

        releaseNavigation() {
            this.musicPaused = false;
            window.removeEventListener("keydown", this.onMusicKeydown, true);
            this.setNavigation(!this.locked());
        },

        close() {
            // Le pilote qui quitte pendant le générique a terminé la cérémonie
            if (this.live && this.isPilot && this.state.stage === "slides" && !this.loading && this.isCreditsSlide()) {
                this.session.sendStage("finished");
            }
            // Les anciennes cérémonies s'ouvrent dans leur propre onglet ; sinon, retour au menu
            window.close();
            if (!window.closed) {
                this.$router.push("/agpa/ceremony");
            }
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
    background-image: var(--ceremony-background, url('/img/agpa/ceremony-background.jpg'));
    z-index: 10000;

    .ceremony__stage {
        position: absolute;
        inset: 0;
        background: none;
        color: inherit;
    }

    .ceremony__loading {
        position: absolute;
        inset: 0;
        display: grid;
        place-content: center;
        margin: 0;
        padding: 24px;
        font-size: 1.3rem;
        text-align: center;
    }

    // Avec la visio : les diapos, les visages à côté, les commandes en dessous
    &.ceremony--visio {
        display: grid;
        grid-template: "stage faces" minmax(0, 1fr) "bar bar" auto / minmax(0, 1fr) clamp(170px, 21vw, 290px);
        gap: 10px;
        padding: 10px;
        background: #050506;

        .ceremony__stage {
            grid-area: stage;
            position: relative;
            inset: auto;
            border: 1px solid rgba(226, 192, 107, .35);
            border-radius: 8px;
            background: #000 var(--ceremony-background, url('/img/agpa/ceremony-background.jpg')) center / cover;
        }

        .ceremony__faces {
            grid-area: faces;
        }

        // Téléphone debout
        @media (max-aspect-ratio: 1/1) {
            grid-template: "stage" minmax(0, 1.15fr) "faces" minmax(0, 1fr) "bar" auto / minmax(0, 1fr);
            gap: 8px;
            padding: 8px;
        }

        // Téléphone couché
        @media (max-height: 500px) and (min-aspect-ratio: 1/1) {
            grid-template-columns: minmax(0, 1fr) clamp(120px, 19vw, 170px);
            gap: 6px;
            padding: 6px;
        }
    }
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

    // Titre en haut, coupe centrée dans l'espace restant quelles que soient ses proportions
    .category-slide {
        display: flex;
        flex-direction: column;
        align-items: center;

        h3 {
            flex: none;
        }
    }
    img.catIllustration {
        flex: 1 1 0;
        min-height: 0;
        width: 100%;
        max-width: 100%;
        max-height: none;
        object-fit: contain;
        margin: 0 0 40px;
        border: none;
        background: none;
        box-shadow: none;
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
        // Avatar + nom centrés dans la moitié gauche, coupe dans la moitié droite
        .announce-row {
            flex: 1;
            display: flex;
            align-items: center;
            width: 100%;
        }
        .announce-author, .announce-cup {
            flex: 1;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
        }
        .announce-avatar {
            height: 260px;
            margin: 0;
            border: none;
        }
        .announce-award {
            height: 280px;
            margin: 0;
            border: none;
        }
        &.winner .announce-avatar {
            height: 340px;
            filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 30px #e9a039);
        }
        &.winner .announce-award {
            height: 340px;
        }
    }
    // Avatar et nom apparaissent ensemble, la coupe arrive en décalé
    .present .bp-announce {
        .announce-avatar, h3 {
            animation: bp-pop 1s ease-out both;
        }
        .announce-award {
            animation: bp-pop 1s ease-out 1.2s both;
        }
        &.winner {
            h3 {
                animation: bp-pop 2s ease-out both;
            }
            .announce-avatar {
                animation: bp-pop 2s ease-out both, bp-glow 2s ease-in-out 2s infinite alternate;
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
    .credit-badge {
        justify-self: center;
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
</style>
