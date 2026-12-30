// Données d'une cérémonie AGPA (catégories, photos, lauréats), à partir desquelles la page construit ses diapos
import axios from "axios";
import { parseAxiosResponse } from "./CommonHelper";
import { askUntilAnswered } from "./CeremonyLive";

const TIMEOUT = 20000;
// Au-delà, une page rechargée repart de sa copie plutôt que de faire attendre toute la famille
const PATIENCE = 1500;

const copyKey = year => `agpa-ceremony-data-${year}`;

// Copie gardée le temps de l'onglet seulement : elle ne sert qu'à une page rechargée
function readCopy(year) {
    try {
        return JSON.parse(sessionStorage.getItem(copyKey(year)));
    } catch {
        return null;
    }
}

function saveCopy(year, data) {
    try {
        sessionStorage.setItem(copyKey(year), JSON.stringify(data));
    } catch {
        // Stockage plein ou interdit : on s'en passe
    }
}

/**
 * Charge les données d'une cérémonie, en insistant tant que le site ne répond pas.
 * Une page rechargée repart de sa copie si la réponse tarde ou échoue.
 * @param year l'édition
 * @param onData callback(data), appelé une seule fois ; data est null si cette cérémonie n'existe pas
 * @param onRetry callback appelé quand le premier essai a échoué, sans copie pour s'en passer
 * @return { stop }
 */
export function loadCeremonyData(year, onData, onRetry = () => {}) {
    let done = false;
    const finish = data => {
        if (!done) {
            done = true;
            clearTimeout(timer);
            onData(data);
        }
    };
    const restore = () => {
        const copy = done ? null : readCopy(year);
        if (copy) {
            asked.stop();
            finish(copy);
        }
    };
    const timer = setTimeout(restore, PATIENCE);
    const asked = askUntilAnswered(
        () => axios.get(`/api/agpa/ceremony/${year}`, { timeout: TIMEOUT }).then(response => {
            const data = parseAxiosResponse(response);
            return data ? { data } : null;
        }, err => {
            if (err?.response?.status === 401) {
                throw err;
            }
            return err?.response?.status === 404 ? { data: null } : null;
        }),
        ({ data }) => {
            if (data) {
                saveCopy(year, data);
            }
            finish(data);
        }
    );
    asked.first.then(() => {
        restore();
        if (!done) {
            onRetry();
        }
    });
    return {
        stop() {
            done = true;
            clearTimeout(timer);
            asked.stop();
        }
    };
}
