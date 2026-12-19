/*
 * ─────────────────────────────────────────────────────────────
 *  INDHOLD — det er kun denne fil, der skal rettes.
 *  Indsæt links til programmerne under "positions" → url.
 *  Tom url ("") viser "Linket kommer snart".
 * ─────────────────────────────────────────────────────────────
 */
window.RH = {
  club: "Mors-Thy",

  coach: {
    name: "Rasmus Henriksen",
    // Fx "mailto:rasmus@eksempel.dk" eller et Messenger-link. Tom = skjult knap.
    contact: "",
  },

  program: {
    title: "Juletræning",
    season: "Jul 2026",
    start: "2026-12-19",
    end: "2027-01-03",
  },

  // Rasmus' plan: fridage 19.–24. december (kan flyttes af den enkelte spiller)
  rest: { start: "2026-12-19", len: 6, min: 4, max: 6 },

  holidays: {
    "2026-12-24": "Juleaften",
    "2026-12-25": "Juledag",
    "2026-12-26": "2. juledag",
    "2026-12-31": "Nytårsaften",
    "2027-01-01": "Nytårsdag",
  },

  positions: [
    { id: "keeper", name: "Keepere", single: "keeper", url: "https://docs.google.com/spreadsheets/d/1NpplKW0yD9q0MdpVTyLNoLlUeQa13O6m/edit?usp=sharing", spots: ["gk"] },
    { id: "back", name: "Bagspillere", single: "bagspiller", url: "https://docs.google.com/spreadsheets/d/1CohNb19OwF0dvykhoyFwDzHwqXoP_PJU/edit?usp=sharing", spots: ["lb", "cb", "rb"] },
    { id: "wing", name: "Fløje", single: "fløj", url: "https://docs.google.com/spreadsheets/d/1Om-630l6nQu6Ftf977AbfZX6D4I_8gUv/edit?usp=sharing", spots: ["lw", "rw"] },
    { id: "pivot", name: "Strege", single: "streg", url: "https://docs.google.com/spreadsheets/d/1eQZ8eSCJAWTwl5XZLn5RvrFXLpZ0qKcG/edit?usp=sharing", spots: ["pv"] },
  ],

  sessions: [
    {
      id: "sa", code: "Styrke A", name: "Excentrisk træning og hypertrofi",
      kind: "styrke", color: "#ff5468",
      tags: ["Excentrisk", "Hypertrofi"],
      about: "Excentrisk arbejde er bremsefasen — når musklen forlænges under belastning, fx på vej ned i et squat. Et langsomt, kontrolleret tempo giver lang tid under spænding, hvilket driver muskelopbygningen og gør muskler og sener mere robuste til landinger, nedbremsninger og retningsskift.",
      tips: [
        "Tæl bremsefasen — den er hele pointen.",
        "Vælg en vægt, hvor du kan holde tempoet i alle sæt.",
        "Bevar kontrollen hele vejen ned — ingen 'drop' i bunden.",
      ],
    },
    {
      id: "sb", code: "Styrke B", name: "Hypertrofi og isometrisk træning",
      kind: "styrke", color: "#ff9a3d",
      tags: ["Hypertrofi", "Isometrisk"],
      about: "Isometrisk træning er arbejde uden bevægelse: du holder en position under spænding. Det bygger styrke i netop den vinkel, styrker senerne og er skånsomt for leddene — en god partner til hypertrofiarbejdet.",
      tips: [
        "Pres aktivt i holdet — du skal ikke bare 'hænge'.",
        "Træk vejret roligt; hold ikke vejret gennem hele holdet.",
        "Find en stabil position, før uret starter.",
      ],
    },
    {
      id: "sc", code: "Styrke C", name: "Hypertrofi og eksplosivitet",
      kind: "styrke", color: "#ffd25a",
      tags: ["Hypertrofi", "Eksplosivitet"],
      about: "Eksplosivitet er evnen til at udvikle kraft hurtigt — skud, afsæt og første skridt. Hver gentagelse udføres med maksimal intention i løftet, mens hypertrofiøvelserne bygger den muskelmasse, der skal levere kraften.",
      tips: [
        "Maksimal fart i hver eksplosiv gentagelse.",
        "Falder farten, er kvaliteten væk — stop sættet dér.",
        "Tag hele pausen mellem de eksplosive sæt.",
      ],
    },
    {
      id: "ka", code: "Kondition A", name: "VO2max — assault-bike-intervaller",
      kind: "kondition", color: "#4cc9f0",
      tags: ["VO2max", "Assault bike"],
      about: "VO2max er din maksimale iltoptagelse — størrelsen på motoren. Intervaller med høj puls på assault-biken presser hjerte og kredsløb og giver dig mere overskud sent i kampene.",
      tips: [
        "Gå ikke all-in i første interval — hold et jævnt højt niveau.",
        "Det sidste interval skal være lige så godt som det første.",
        "Brug intervaltimeren herunder til arbejde og pause.",
      ],
    },
    {
      id: "kb", code: "Kondition B", name: "RHC — Repeated High-intensity Capacity",
      kind: "kondition", color: "#8b7dff",
      tags: ["RHC", "Gentagne sprint"],
      about: "RHC er evnen til at gentage højintense aktioner med kort restitution — sprint, duel, retningsskift og så igen. Præcis det, en håndboldkamp kræver af dig.",
      tips: [
        "Hver aktion med fuld intensitet.",
        "Overhold pauserne præcist — de er en del af træningen.",
        "Kvaliteten i bevægelsen før antallet.",
      ],
    },
    {
      id: "ar", code: "Restitution", name: "Aktiv restitution og skadesforebyggende træning",
      kind: "restitution", color: "#4ee6a6",
      tags: ["Restitution", "Forebyggelse"],
      about: "Let bevægelse øger blodgennemstrømningen og hjælper kroppen med at komme sig, mens de skadesforebyggende øvelser holder knæ, ankler, skuldre og baglår klar til belastningen. Det er en del af programmet — ikke en dag, man springer over.",
      tips: [
        "Lav intensitet — du skal gå friskere derfra.",
        "Fokus på teknik, kontrol og bevægelighed.",
        "Mærk efter: hvad er stramt, og hvad trænger til lidt ekstra?",
      ],
    },
  ],
};
