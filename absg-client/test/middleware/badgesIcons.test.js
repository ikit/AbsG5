import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { BADGES_METADATA } from '@/middleware/badgesMetadata';

// Le site n'utilise que Font Awesome Free : chaque icône de badge doit exister dans le style
// gratuit demandé par son préfixe (fas = solid, far = regular, fab = brands).
const require = createRequire(import.meta.url);
const families = require('@fortawesome/fontawesome-free/metadata/icon-families.json');
const STYLES = { fas: 'solid', far: 'regular', fab: 'brands' };

// Les anciens noms (v5) restent valides comme alias
const aliases = {};
for (const [name, icon] of Object.entries(families)) {
    for (const alias of icon.aliases?.names || []) aliases[alias] = name;
}

function freeStyles(name) {
    const icon = families[name] || families[aliases[name]];
    return (icon?.familyStylesByLicense?.free || []).filter(s => s.family === 'classic').map(s => s.style);
}

describe('icônes des badges', () => {
    it.each(BADGES_METADATA.map(b => [b.badge, b.icon]))('%s : %s existe dans Font Awesome Free', (_, icon) => {
        const [prefix, name] = icon.split(' ');
        expect(STYLES[prefix]).toBeDefined();
        expect(freeStyles(name.replace(/^fa-/, ''))).toContain(STYLES[prefix]);
    });
});
