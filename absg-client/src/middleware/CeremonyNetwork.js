// Qualité de la connexion d'un appareil à la visio de la cérémonie, à partir de ce que mesure Daily.
// On parle de qualité et non de débit : Daily connaît le débit utilisé, pas celui dont l'appareil dispose.

export const NETWORK_LABELS = { good: "Bonne", medium: "Moyenne", weak: "Faible" };

const RANKS = ["good", "medium", "weak"];
// Selon les versions, Daily appelle "low" ou "warning" l'état intermédiaire. "unknown" est ignoré
const FROM_DAILY = { good: "good", low: "medium", warning: "medium", bad: "weak", "very-low": "weak" };

/** Lisse les mesures : un incident passager ne change rien, et l'indicateur ne clignote pas */
export class CeremonyNetwork {
    static WORSE_DELAY = 6000;
    static BETTER_DELAY = 30000;
    /** Deux coupures dans cet intervalle : la connexion est faible, même si elle est bonne entre les deux */
    static CUTS_WINDOW = 60000;

    /** @param onChange callback(level) : "good", "medium" ou "weak" */
    constructor(onChange) {
        this.onChange = onChange;
        this.level = "good";
        this.measured = "good";
        this.interrupted = false;
        this.cuts = [];
        this.timer = null;
        this.trend = 0;
        this.worst = 0; // pire mesure de la dégradation en cours
    }

    /** @param state l'état du réseau donné par Daily */
    quality(state) {
        this.measured = FROM_DAILY[state] ?? this.measured;
        this.check();
    }

    /** @param event "interrupted" ou "connected" */
    connection(event) {
        const interrupted = event === "interrupted";
        if (interrupted && !this.interrupted) {
            const now = Date.now();
            this.cuts = [...this.cuts.filter(t => now - t < CeremonyNetwork.CUTS_WINDOW), now];
        }
        this.interrupted = interrupted;
        if (interrupted && this.cuts.length > 1) {
            this.setLevel("weak");
        }
        this.check();
    }

    get current() {
        return this.interrupted ? "weak" : this.measured;
    }

    check() {
        const rank = RANKS.indexOf(this.current);
        const trend = Math.sign(rank - RANKS.indexOf(this.level));
        this.worst = trend === this.trend ? Math.max(this.worst, rank) : rank;
        if (trend === this.trend) {
            return;
        }
        clearTimeout(this.timer);
        this.trend = trend;
        if (trend) {
            this.timer = setTimeout(
                () => this.setLevel(trend > 0 ? RANKS[this.worst] : this.current),
                trend > 0 ? CeremonyNetwork.WORSE_DELAY : CeremonyNetwork.BETTER_DELAY
            );
        }
    }

    setLevel(level) {
        clearTimeout(this.timer);
        this.trend = 0;
        if (level !== this.level) {
            this.level = level;
            this.onChange(level);
        }
    }

    stop() {
        clearTimeout(this.timer);
    }
}
