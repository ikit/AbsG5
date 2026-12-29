import { padNumber } from "./CommonHelper";
import { CEREMONY_EXTRAS } from "../ceremonies";

/** Nombre d'étapes d'une diapo révélée pas à pas */
function countSteps({ template, steps, paragraphs, items }) {
    if (!steps) {
        return 1;
    }
    switch (template) {
        case "text": return paragraphs.length;
        case "stats": return items.length;
        case "person":
        case "photo": return 2; // la question, puis la réponse
        default: return 1;
    }
}

/**
 * Construit les diapos personnalisées d'une édition (cf. src/ceremonies/index.js).
 * Chaque étape devient une diapo à part entière : les appareils se synchronisent sur le numéro de la diapo.
 * @param year l'édition
 * @param position "intro" ou "outro"
 * @param extras les diapos personnalisées de toutes les éditions
 * @return les slides, vide si l'édition n'en a pas
 */
export function buildCustomSlides(year, position, extras = CEREMONY_EXTRAS) {
    return (extras[year]?.[position] ?? []).flatMap((definition, idx) => {
        const { photo, userId, cup, steps, ...content } = definition;
        const count = countSteps(definition);
        const slide = {
            ...content,
            type: "custom",
            steps: !!steps,
            ...(photo && { url: `/files/agpa/${photo.replace("/", "/mini/")}` }),
            ...(userId && { avatar: `/files/avatars/${padNumber(userId, 3)}.png` }),
            ...(cup && { award: `/img/agpa/cupesMaxi/c${cup}.png` })
        };
        return Array.from({ length: count }, (_, step) => ({
            ...slide,
            id: `${position}-${idx}-${step}`,
            step,
            // Pas de fondu entre deux étapes : seul le nouvel élément apparaît
            transition: step > 0 ? "none" : "fade"
        }));
    });
}
