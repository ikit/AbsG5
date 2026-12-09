<template>
  <div class="monitoring-cues pa-4">
    <h2>Calage de la séquence « Meilleur photographe »</h2>

    <v-alert
      type="info"
      variant="tonal"
      class="mb-4"
    >
      <div class="text-body-2">
        Chaque repère déclenche un changement de slide pendant la cérémonie.
        <strong>Taper</strong> : la musique démarre un peu avant le repère sélectionné ; appuyez sur <kbd>Espace</kbd>
        à chaque transition (<kbd>Échap</kbd> pour arrêter). Les repères suivants sont décalés d'autant.
        <strong>Ajuster</strong> : faites glisser un repère sur la forme d'onde (aimanté aux temps forts, <kbd>Alt</kbd> pour l'en
        empêcher), ou utilisez <kbd>←</kbd> <kbd>→</kbd> (<kbd>Maj</kbd> : pas de 0,5 s). Molette : zoom ;
        <kbd>Maj</kbd> + molette : défilement ; clic : se placer dans le morceau.
      </div>
    </v-alert>

    <v-alert
      v-if="loadError"
      type="error"
      variant="tonal"
    >
      {{ loadError }}
    </v-alert>

    <div
      v-else-if="!cues"
      class="pa-4 text-center"
    >
      <v-progress-circular
        indeterminate
        color="primary"
      />
      <div class="mt-2">
        Chargement de la musique...
      </div>
    </div>

    <div
      v-else
      ref="wrapper"
      class="monitoring-cues__editor"
      tabindex="0"
      @keydown="onKeydown"
    >
      <!-- Barre d'outils -->
      <div class="d-flex flex-wrap align-center ga-2 mb-2">
        <v-chip
          :color="source?.id === 'custom' ? 'success' : 'default'"
          size="small"
        >
          {{ source?.label }}
        </v-chip>
        <v-btn
          size="small"
          color="primary"
          :disabled="tapIdx !== null"
          @click="togglePlay()"
        >
          <v-icon start>
            {{ playing ? 'fas fa-pause' : 'fas fa-play' }}
          </v-icon>
          {{ playing ? 'Pause' : 'Lecture' }}
        </v-btn>
        <v-btn
          size="small"
          variant="tonal"
          :disabled="tapIdx !== null"
          @click="playFromSelected()"
        >
          <v-icon start>
            fas fa-step-forward
          </v-icon>
          Écouter le repère
        </v-btn>
        <v-btn
          size="small"
          :color="tapIdx !== null ? 'error' : 'secondary'"
          @click="tapIdx !== null ? stopTap() : startTap()"
        >
          <v-icon start>
            {{ tapIdx !== null ? 'fas fa-stop' : 'fas fa-hand-pointer' }}
          </v-icon>
          {{ tapIdx !== null ? `Arrêter (prochain : ${points[tapIdx]?.label})` : 'Taper à partir du repère' }}
        </v-btn>
        <span class="text-body-2 ml-2 monitoring-cues__time">{{ formatTime(currentTime) }} / {{ formatTime(duration) }}</span>

        <v-spacer />

        <v-btn
          size="small"
          variant="text"
          :disabled="!dirty"
          @click="cancelChanges()"
        >
          Annuler les modifications
        </v-btn>
        <v-btn
          size="small"
          variant="tonal"
          color="warning"
          :disabled="source?.id !== 'custom' || isSaving"
          @click="resetCues()"
        >
          Revenir au calage auto
        </v-btn>
        <v-btn
          size="small"
          color="success"
          :loading="isSaving"
          :disabled="!dirty || check.errors.length > 0"
          @click="saveCues()"
        >
          <v-icon start>
            fas fa-save
          </v-icon>
          Enregistrer
        </v-btn>
      </div>

      <!-- Forme d'onde et repères -->
      <div
        ref="timeline"
        class="monitoring-cues__timeline"
      >
        <canvas
          ref="canvas"
          @mousedown="onMouseDown"
          @wheel.prevent="onWheel"
        />
      </div>

      <v-row class="mt-2">
        <!-- Liste des repères -->
        <v-col
          cols="12"
          md="7"
        >
          <div class="monitoring-cues__list">
            <div
              v-for="(p, idx) of points"
              :key="p.key"
              class="monitoring-cues__row"
              :class="{
                selected: idx === selected,
                error: check.errors.includes(idx),
                warning: check.warnings.includes(idx),
                'no-slide': !p.slide
              }"
              @click="select(idx)"
            >
              <span class="label">{{ p.label }}</span>
              <span
                v-if="check.errors.includes(idx)"
                class="hint"
              >trop proche du précédent</span>
              <span
                v-else-if="check.warnings.includes(idx)"
                class="hint"
              >photo affichée moins de 4 s</span>
              <template v-if="!p.locked">
                <v-btn
                  size="x-small"
                  variant="text"
                  @click.stop="nudge(idx, -0.5)"
                >
                  -0,5
                </v-btn>
                <v-btn
                  size="x-small"
                  variant="text"
                  @click.stop="nudge(idx, -0.05)"
                >
                  -0,05
                </v-btn>
                <input
                  class="time-input"
                  type="number"
                  step="0.01"
                  :value="times[idx].toFixed(2)"
                  @click.stop
                  @change="e => setTime(idx, Number(e.target.value))"
                >
                <v-btn
                  size="x-small"
                  variant="text"
                  @click.stop="nudge(idx, 0.05)"
                >
                  +0,05
                </v-btn>
                <v-btn
                  size="x-small"
                  variant="text"
                  @click.stop="nudge(idx, 0.5)"
                >
                  +0,5
                </v-btn>
              </template>
              <span
                v-else
                class="time-input locked"
              >{{ times[idx].toFixed(2) }}</span>
            </div>
          </div>
        </v-col>

        <!-- Aperçu : le slide qui serait affiché à l'instant courant -->
        <v-col
          cols="12"
          md="5"
        >
          <div class="monitoring-cues__preview">
            <div class="caption">
              À l'écran
            </div>
            <div
              :key="currentSlideIdx"
              class="current"
            >
              {{ currentSlideIdx >= 0 ? points[currentSlideIdx].label : '—' }}
            </div>
            <div
              v-if="nextSlideIdx >= 0"
              class="next"
            >
              Ensuite : {{ points[nextSlideIdx].label }} dans {{ (times[nextSlideIdx] - currentTime).toFixed(1) }} s
            </div>
          </div>
        </v-col>
      </v-row>
    </div>
  </div>
</template>

<script>
import axios from 'axios';
import {
    loadMusicCuesWithSource, extractCuePoints, applyCuePoints, checkCuePoints
} from '../../../../middleware/CeremonyMusicHelper';

const PEAKS_PER_SECOND = 200;
const CANVAS_HEIGHT = 220;
const LABELS_HEIGHT = 48;
const SNAP_PX = 8;
const MIN_GAP = 0.1;

export default {
    name: 'MonitoringCeremonyCues',
    props: {
        // Onglet affiché : on coupe la musique quand on le quitte
        active: { type: Boolean, default: true }
    },
    data: () => ({
        cues: null,
        source: null,
        loadError: null,
        points: [],
        times: [],
        savedTimes: [],
        duration: 0,
        currentTime: 0,
        playing: false,
        selected: 1,
        tapIdx: null,
        isSaving: false,
        // Vue de la timeline : début (s) et zoom (px par seconde)
        viewStart: 0,
        pps: 5
    }),
    computed: {
        dirty() {
            return this.times.some((t, idx) => t !== this.savedTimes[idx]);
        },
        check() {
            return this.points.length ? checkCuePoints(this.points, this.times) : { errors: [], warnings: [] };
        },
        currentSlideIdx() {
            let idx = -1;
            this.points.forEach((p, i) => {
                if (p.slide && this.times[i] <= this.currentTime) {
                    idx = i;
                }
            });
            return idx;
        },
        nextSlideIdx() {
            return this.points.findIndex((p, i) => p.slide && this.times[i] > this.currentTime);
        }
    },
    watch: {
        active(value) {
            cancelAnimationFrame(this.raf);
            if (!value) {
                this.stopTap();
                this.audio?.pause();
            } else if (this.peaks) {
                this.loop();
            }
        }
    },
    mounted() {
        this.audio = null;
        this.peaks = null;
        this.raf = null;
        this.dragging = null;
        window.addEventListener('mousemove', this.onMouseMove);
        window.addEventListener('mouseup', this.onMouseUp);
        this.load();
    },
    beforeUnmount() {
        cancelAnimationFrame(this.raf);
        this.resizeObserver?.disconnect();
        this.audio?.pause();
        window.removeEventListener('mousemove', this.onMouseMove);
        window.removeEventListener('mouseup', this.onMouseUp);
    },
    methods: {
        async load() {
            const loaded = await loadMusicCuesWithSource();
            if (!loaded) {
                this.loadError = "Aucun découpage de la musique (final.json) n'est disponible dans ABSG_FILES/agpa.";
                return;
            }
            const url = `/files/agpa/${loaded.cues.audio_file}`;
            try {
                // Forme d'onde : amplitude max par tranche de 1/PEAKS_PER_SECOND s
                const buffer = await (await fetch(url)).arrayBuffer();
                const context = new AudioContext();
                const decoded = await context.decodeAudioData(buffer);
                context.close();
                const data = decoded.getChannelData(0);
                const step = decoded.sampleRate / PEAKS_PER_SECOND;
                const peaks = new Float32Array(Math.ceil(data.length / step));
                for (let i = 0; i < data.length; i++) {
                    const b = Math.floor(i / step);
                    const v = Math.abs(data[i]);
                    if (v > peaks[b]) {
                        peaks[b] = v;
                    }
                }
                this.peaks = peaks;
                this.duration = decoded.duration;
            } catch (err) {
                this.loadError = `Impossible de charger la musique ${url} : ${err.message}`;
                return;
            }

            this.audio = new Audio(url);
            this.audio.preload = 'auto';
            this.audio.addEventListener('play', () => { this.playing = true; });
            this.audio.addEventListener('pause', () => { this.playing = false; });
            this.setCues(loaded);

            await this.$nextTick();
            this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
            this.resizeObserver.observe(this.$refs.timeline);
            this.resizeCanvas();
            this.pps = this.canvasWidth / this.duration;
            this.loop();
        },

        setCues({ cues, source }) {
            this.cues = cues;
            this.source = source;
            this.points = extractCuePoints(cues);
            this.times = this.points.map(p => p.time);
            this.savedTimes = [...this.times];
        },

        // --- Lecture ---

        loop() {
            if (this.audio) {
                this.currentTime = this.audio.currentTime;
                // La vue suit la lecture
                const span = this.canvasWidth / this.pps;
                if (this.playing && (this.currentTime < this.viewStart || this.currentTime > this.viewStart + span * 0.9)) {
                    this.viewStart = this.clampView(this.currentTime - span * 0.1);
                }
            }
            this.draw();
            this.raf = requestAnimationFrame(() => this.loop());
        },

        togglePlay() {
            if (this.audio.paused) {
                this.audio.play();
            } else {
                this.audio.pause();
            }
        },

        playFrom(t) {
            this.audio.currentTime = Math.max(0, t);
            this.audio.play();
            this.$refs.wrapper?.focus();
        },

        playFromSelected() {
            this.playFrom(this.times[this.selected] - 3);
        },

        // --- Tap ---

        startTap() {
            let idx = this.selected;
            while (idx < this.points.length && this.points[idx].locked) {
                idx++;
            }
            if (idx >= this.points.length) {
                return;
            }
            this.tapIdx = idx;
            this.selected = idx;
            this.playFrom(this.times[idx] - 4);
        },

        tap() {
            const idx = this.tapIdx;
            const t = this.audio.currentTime;
            // Double appui accidentel : on ignore
            if (idx > 0 && t < this.times[idx - 1] + 0.3) {
                return;
            }
            // Le repère prend le temps tapé, les suivants sont décalés d'autant
            const delta = t - this.times[idx];
            for (let j = idx; j < this.times.length; j++) {
                this.times[j] = this.round(Math.min(this.duration, this.times[j] + delta));
            }
            this.tapIdx = idx + 1 < this.points.length ? idx + 1 : null;
            this.selected = this.tapIdx ?? idx;
            if (this.tapIdx === null) {
                this.audio.pause();
            }
        },

        stopTap() {
            if (this.tapIdx !== null) {
                this.tapIdx = null;
                this.audio?.pause();
            }
        },

        // --- Édition ---

        round(t) {
            return Math.round(t * 1000) / 1000;
        },

        select(idx) {
            this.selected = idx;
            const span = this.canvasWidth / this.pps;
            const t = this.times[idx];
            if (t < this.viewStart || t > this.viewStart + span) {
                this.viewStart = this.clampView(t - span / 2);
            }
        },

        setTime(idx, t) {
            if (this.points[idx].locked || !Number.isFinite(t)) {
                return;
            }
            const min = idx > 0 ? this.times[idx - 1] + MIN_GAP : 0;
            const max = idx + 1 < this.times.length ? this.times[idx + 1] - MIN_GAP : this.duration;
            this.times[idx] = this.round(Math.min(max, Math.max(min, t)));
        },

        nudge(idx, delta) {
            this.selected = idx;
            this.setTime(idx, this.times[idx] + delta);
        },

        cancelChanges() {
            this.stopTap();
            this.times = [...this.savedTimes];
        },

        async saveCues() {
            this.isSaving = true;
            try {
                const cues = applyCuePoints(this.cues, this.times);
                await axios.post('/api/agpa/ceremony/cues', cues);
                this.setCues((await loadMusicCuesWithSource()) ?? { cues, source: this.source });
            } catch (err) {
                window.alert(`Enregistrement impossible : ${err.response?.data?.message ?? err.message}`);
            } finally {
                this.isSaving = false;
            }
        },

        async resetCues() {
            if (!window.confirm("Supprimer le calage personnalisé et revenir au calage automatique ?")) {
                return;
            }
            this.isSaving = true;
            try {
                await axios.delete('/api/agpa/ceremony/cues');
                this.setCues(await loadMusicCuesWithSource());
            } finally {
                this.isSaving = false;
            }
        },

        onKeydown(event) {
            if (event.target.tagName === 'INPUT') {
                return;
            }
            if (event.key === ' ') {
                event.preventDefault();
                if (this.tapIdx !== null) {
                    this.tap();
                } else {
                    this.togglePlay();
                }
            } else if (event.key === 'Escape') {
                event.preventDefault();
                this.stopTap();
                this.audio.pause();
            } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                const step = event.shiftKey ? 0.5 : 0.05;
                this.nudge(this.selected, event.key === 'ArrowLeft' ? -step : step);
            }
        },

        // --- Timeline ---

        resizeCanvas() {
            const canvas = this.$refs.canvas;
            if (!canvas) {
                return;
            }
            const ratio = window.devicePixelRatio || 1;
            this.canvasWidth = this.$refs.timeline.clientWidth;
            canvas.width = this.canvasWidth * ratio;
            canvas.height = CANVAS_HEIGHT * ratio;
            canvas.style.width = `${this.canvasWidth}px`;
            canvas.style.height = `${CANVAS_HEIGHT}px`;
            canvas.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
            this.pps = Math.max(this.pps, this.minPps());
        },

        minPps() {
            return this.canvasWidth / (this.duration || 1);
        },

        clampView(start) {
            const span = this.canvasWidth / this.pps;
            return Math.min(Math.max(0, start), Math.max(0, this.duration - span));
        },

        timeToX(t) {
            return (t - this.viewStart) * this.pps;
        },

        xToTime(x) {
            return this.viewStart + x / this.pps;
        },

        eventX(event) {
            return event.clientX - this.$refs.canvas.getBoundingClientRect().left;
        },

        onMouseDown(event) {
            this.$refs.wrapper?.focus();
            const x = this.eventX(event);
            // Repère le plus proche du clic
            let best = -1;
            this.times.forEach((t, idx) => {
                const d = Math.abs(this.timeToX(t) - x);
                if (d <= 6 && (best < 0 || d < Math.abs(this.timeToX(this.times[best]) - x) || idx === this.selected)) {
                    best = idx;
                }
            });
            if (best >= 0) {
                this.selected = best;
                if (!this.points[best].locked && this.tapIdx === null) {
                    this.dragging = best;
                }
            } else {
                this.audio.currentTime = Math.max(0, Math.min(this.duration, this.xToTime(x)));
            }
        },

        onMouseMove(event) {
            if (this.dragging === null) {
                return;
            }
            let t = this.xToTime(this.eventX(event));
            // Aimantation au temps fort le plus proche
            const beats = this.cues.beats ?? [];
            if (!event.altKey && beats.length) {
                const beat = beats.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a));
                if (Math.abs(this.timeToX(beat) - this.timeToX(t)) <= SNAP_PX) {
                    t = beat;
                }
            }
            this.setTime(this.dragging, t);
        },

        onMouseUp() {
            this.dragging = null;
        },

        onWheel(event) {
            if (event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
                const delta = event.shiftKey ? event.deltaY : event.deltaX;
                this.viewStart = this.clampView(this.viewStart + delta / this.pps);
                return;
            }
            // Zoom autour du curseur
            const x = this.eventX(event);
            const t = this.xToTime(x);
            this.pps = Math.min(400, Math.max(this.minPps(), this.pps * Math.exp(-event.deltaY * 0.002)));
            this.viewStart = this.clampView(t - x / this.pps);
        },

        draw() {
            const canvas = this.$refs.canvas;
            if (!canvas || !this.peaks || !this.canvasWidth) {
                return;
            }
            const ctx = canvas.getContext('2d');
            const w = this.canvasWidth;
            const h = CANVAS_HEIGHT;
            const waveTop = LABELS_HEIGHT;
            const waveMid = waveTop + (h - waveTop) / 2;
            const waveAmp = (h - waveTop) / 2 - 4;

            ctx.fillStyle = '#1e1e24';
            ctx.fillRect(0, 0, w, h);

            // Temps forts
            ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
            for (const b of this.cues.beats ?? []) {
                const x = this.timeToX(b);
                if (x >= 0 && x <= w) {
                    ctx.fillRect(Math.round(x), waveTop, 1, h - waveTop);
                }
            }

            // Forme d'onde
            ctx.fillStyle = '#5c8fb8';
            for (let x = 0; x < w; x++) {
                const b0 = Math.floor(this.xToTime(x) * PEAKS_PER_SECOND);
                const b1 = Math.max(b0 + 1, Math.floor(this.xToTime(x + 1) * PEAKS_PER_SECOND));
                let peak = 0;
                for (let b = Math.max(0, b0); b < Math.min(b1, this.peaks.length); b++) {
                    peak = Math.max(peak, this.peaks[b]);
                }
                const ph = Math.max(1, peak * waveAmp);
                ctx.fillRect(x, waveMid - ph, 1, ph * 2);
            }

            // Repères
            ctx.font = '11px sans-serif';
            ctx.textBaseline = 'top';
            this.times.forEach((t, idx) => {
                const x = this.timeToX(t);
                if (x < -200 || x > w + 10) {
                    return;
                }
                const p = this.points[idx];
                let color = p.slide ? '#e9a039' : '#9e9e9e';
                if (this.check.errors.includes(idx)) {
                    color = '#ff5252';
                } else if (this.check.warnings.includes(idx)) {
                    color = '#ffab40';
                }
                const isSelected = idx === this.selected;
                ctx.fillStyle = color;
                ctx.fillRect(Math.round(x) - (isSelected ? 1 : 0), 0, isSelected ? 3 : 1, h);
                // Étiquettes sur 3 lignes pour limiter les chevauchements
                const row = idx % 3;
                ctx.fillStyle = isSelected ? '#ffffff' : color;
                ctx.fillText(p.label, x + 3, 2 + row * 15);
            });

            // Tête de lecture
            ctx.fillStyle = '#ff5252';
            ctx.fillRect(Math.round(this.timeToX(this.currentTime)), 0, 2, h);
        },

        formatTime(t) {
            const m = Math.floor(t / 60);
            return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`;
        }
    }
};
</script>

<style lang="scss" scoped>
.monitoring-cues__editor {
    outline: none;
}

.monitoring-cues__time {
    font-variant-numeric: tabular-nums;
}

.monitoring-cues__timeline {
    width: 100%;
    border-radius: 4px;
    overflow: hidden;

    canvas {
        display: block;
        cursor: crosshair;
    }
}

.monitoring-cues__list {
    max-height: 420px;
    overflow-y: auto;
    border: 1px solid rgba(128, 128, 128, 0.3);
    border-radius: 4px;
}

.monitoring-cues__row {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 2px 8px;
    cursor: pointer;
    font-size: 13px;
    border-left: 3px solid #e9a039;

    &.no-slide {
        border-left-color: #9e9e9e;
        opacity: 0.75;
    }
    &.selected {
        background: rgba(233, 160, 57, 0.18);
    }
    &.warning {
        border-left-color: #ffab40;
    }
    &.error {
        border-left-color: #ff5252;
    }

    .label {
        flex: 1;
    }
    .hint {
        font-size: 11px;
        opacity: 0.8;
        margin-right: 8px;
    }
    .time-input {
        width: 70px;
        text-align: right;
        font-variant-numeric: tabular-nums;
        color: inherit;
        border: 1px solid rgba(128, 128, 128, 0.4);
        border-radius: 3px;
        padding: 0 4px;

        &.locked {
            border-color: transparent;
        }
    }
}

.monitoring-cues__preview {
    height: 100%;
    min-height: 160px;
    padding: 16px;
    border-radius: 4px;
    background: #000;
    color: #f1d99f;
    text-align: center;

    .caption {
        font-size: 12px;
        opacity: 0.6;
        text-transform: uppercase;
    }
    .current {
        font-family: 'Tangerine', serif;
        font-size: 56px;
        line-height: 1.3;
        animation: cue-flash 0.6s ease-out;
    }
    .next {
        font-size: 13px;
        opacity: 0.7;
        font-variant-numeric: tabular-nums;
    }
}

@keyframes cue-flash {
    from {
        color: #ffffff;
        text-shadow: 0 0 20px #e9a039;
        transform: scale(1.08);
    }
    to {
        text-shadow: none;
        transform: scale(1);
    }
}
</style>
