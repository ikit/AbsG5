// Rétrospective des 20 premières éditions (2006-2025). Les chiffres sont figés.
const TITLES = "Les titres";
const VOTES = "Les votes";
const FAVORITES = "Les 10 photos préférées des G";

const favorite = (number, photo, caption, userId, cup) => ({ template: "photo", heading: FAVORITES, number, photo, caption, userId, cup });

export default {
    intro: [
        { template: "title", title: "Rétrospective", subtitle: "de ces 20 dernières années" },
        { template: "title", title: "2006 - 2025", subtitle: "Retour sur 20 ans d’AGPA", url: "/img/agpa/cupesMaxi/c1.png" },
        {
            template: "stats",
            heading: "Statistiques générales",
            steps: true,
            items: [
                { value: "20", label: "Éditions" },
                { value: "35", label: "Participant∙e∙s" },
                { value: "4 396", label: "Photos" },
                { value: "609", label: "AGPA décernés" }
            ]
        },
        {
            template: "text",
            heading: TITLES,
            steps: true,
            paragraphs: [
                { lines: ["Les moins originaux"], note: "(donnés 5 fois)" },
                {
                    lines: ["« Et au milieu coule une rivière… »", "« Face à la mer »", "« Promenons-nous dans les bois »"],
                    scroll: true
                }
            ]
        },
        {
            template: "person",
            heading: TITLES,
            steps: true,
            question: "Le meilleur « titreur »",
            note: "(dont les titres reçoivent le plus de votes)",
            userId: 16,
            cup: -3
        },
        {
            template: "photo",
            heading: TITLES,
            question: "Le plus long",
            note: "(100 caractères)",
            photo: "2015/1450023473.jpg",
            caption: "Au bois, spectateur enthousiaste de marathon attendant au passage du peloton l'échappée en solitaire (2015)",
            userId: 17
        },
        {
            template: "photo",
            heading: TITLES,
            steps: true,
            question: "Le titre le plus apprécié",
            note: "(14 votes)",
            photo: "2024/1734992503569.jpg",
            caption: "La brune qui se prenait pour Lebrun (2024)",
            userId: 5,
            cup: -3
        },
        {
            template: "stats",
            heading: VOTES,
            steps: true,
            items: [
                { value: "20", label: "Éditions" },
                { value: "32", label: "Jurés" },
                { value: "29 031", label: "Votes" },
                { value: "35 662", label: "Points distribués" }
            ]
        },
        {
            template: "person",
            heading: VOTES,
            steps: true,
            question: "La plus généreuse",
            note: "(qui a distribué le plus de points)",
            userId: 12,
            cup: 1
        },
        {
            template: "text",
            heading: FAVORITES,
            steps: true,
            paragraphs: [
                { lines: ["En 20 ans, seules 10 photos ont eu la préférence de chacune des 3 familles G"] },
                { lines: ["Elles obtiennent un rang moyen de 1", "Soit le score rarissime de 100 %"] },
                {
                    lines: ["Ces photos sont…"],
                    note: "(départagées en fonction du nombre de votants et du nombre de photos concurrentes)"
                }
            ]
        },
        favorite(10, "2007/1197231354.jpg", "Ma Renaud 5 est toujours une sorcière (2007)", 2, 9),
        favorite(9, "2010/1292161886.jpg", "Je demande la parole ! (2010)", 17, 1),
        favorite(8, "2016/1482577560.jpg", "Rétrovisés (2016)", 8, 8),
        favorite(7, "2011/1323819038.jpg", "Cousin, cousine (2011)", 5, 2),
        favorite(6, "2022/1671666145736.jpg", "Début de polar (2022)", 7, 4),
        favorite(5, "2011/1323819219.jpg", "Vol 714 pour Istanbul (2011)", 5, 4),
        favorite(4, "2025/1766251034860.jpg", "Grain en approche sur Denneville-plage (2025)", 23, 3),
        favorite(3, "2024/1734972171015.jpg", "Le miracle du Belem (2024)", 16, 4),
        favorite(2, "2020/1608672074263.jpg", "Vers le bout du tunnel ? (2020)", 15, 9),
        favorite(1, "2023/1703617578305.jpg", "Clair-obscur (2023)", 23, 9)
    ]
};
