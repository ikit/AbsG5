// Écriture des petits nombres en toutes lettres (orthographe traditionnelle, avec traits d'union).
// Au-delà de 99, on garde les chiffres : « 120 éditions » se lit mieux que « cent vingt éditions ».

const UNITS = [
    "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf",
    "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"
];
const TENS = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante", 8: "quatre-vingt" };

function upTo99(n) {
    if (n <= 16) {
        return UNITS[n];
    }
    if (n < 20) {
        return `dix-${UNITS[n - 10]}`;
    }
    let tens = Math.floor(n / 10);
    let unit = n % 10;
    // 70-79 et 90-99 : soixante-dix…, quatre-vingt-dix…
    if (tens === 7 || tens === 9) {
        tens -= 1;
        unit += 10;
    }
    const prefix = TENS[tens];
    if (unit === 0) {
        return tens === 8 ? "quatre-vingts" : prefix;
    }
    if ((unit === 1 || unit === 11) && tens !== 8) {
        return `${prefix} et ${upTo99(unit)}`;
    }
    return `${prefix}-${upTo99(unit)}`;
}

/**
 * Écrit un nombre en toutes lettres s'il est simple (0 à 99), sinon en chiffres.
 * @param {number} n le nombre
 * @param {object} options { feminine: accorde « un » en « une » (« vingt et une éditions »), capitalize }
 * @returns {string}
 */
export function numberToFrenchWords(n, { feminine = false, capitalize = false } = {}) {
    if (!Number.isInteger(n) || n < 0 || n > 99) {
        return String(n);
    }
    let words = upTo99(n);
    if (feminine) {
        words = words.replace(/(^|[ -])un$/, "$1une");
    }
    return capitalize ? words.charAt(0).toUpperCase() + words.slice(1) : words;
}
