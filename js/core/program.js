// Programme full body A/B de Damien (relevé depuis Hevy le 13/12/2026).
// repos = secondes après la série ; 0 = enchaîner sur l'exercice suivant du superset.
// type : 'charge' (kg), 'pdc' (poids du corps), 'lest' (kg ajoutés), 'temps' (secondes).
export const PROGRAM = {
  A: [
    { id: 'squat', nom: 'Squat (barre)', series: 4, repsMin: 6, repsMax: 8, charge: 50, pas: 2.5, repos: 120, type: 'charge', zone: 'jambes' },
    { id: 'sdt-roumain', nom: 'Soulevé de terre roumain (barre)', series: 4, repsMin: 6, repsMax: 8, charge: 50, pas: 2.5, repos: 90, type: 'charge', zone: 'jambes' },
    { id: 'tractions', nom: 'Tractions', series: 3, repsMin: 6, repsMax: 10, charge: null, pas: 0, repos: 0, type: 'pdc', superset: 'A3', zone: 'haut' },
    { id: 'dips', nom: 'Dips triceps', series: 3, repsMin: 8, repsMax: 12, charge: null, pas: 0, repos: 90, type: 'pdc', superset: 'A3', zone: 'haut' },
    { id: 'mollet', nom: 'Mollet debout une jambe (haltère)', series: 3, repsMin: 8, repsMax: 10, charge: 10, pas: 2, repos: 0, type: 'charge', unilateral: true, superset: 'A4', note: 'Lents et lourds : 3 s montée, 3 s descente', zone: 'jambes' },
    { id: 'pallof', nom: 'Pallof press (poulie)', series: 3, repsMin: 10, repsMax: 12, charge: null, pas: 2.5, repos: 60, type: 'charge', superset: 'A4', zone: 'gainage' },
  ],
  B: [
    { id: 'dc', nom: 'Développé couché (barre)', series: 4, repsMin: 8, repsMax: 12, charge: null, pas: 2.5, repos: 0, type: 'charge', superset: 'B1', zone: 'haut' },
    { id: 'tractions-lest', nom: 'Tractions lestées', series: 4, repsMin: 6, repsMax: 8, charge: null, pas: 2.5, repos: 90, type: 'lest', superset: 'B1', zone: 'haut' },
    { id: 'rowing', nom: 'Rowing penché (barre)', series: 3, repsMin: 8, repsMax: 12, charge: null, pas: 2.5, repos: 0, type: 'charge', superset: 'B2', zone: 'haut' },
    { id: 'dev-epaules', nom: 'Développé épaules (haltères)', series: 3, repsMin: 8, repsMax: 12, charge: null, pas: 2, repos: 90, type: 'charge', superset: 'B2', zone: 'haut' },
    { id: 'split-squat', nom: 'Split squat bulgare (haltères)', series: 3, repsMin: 8, repsMax: 10, charge: null, pas: 2, repos: 90, type: 'charge', unilateral: true, zone: 'jambes' },
    { id: 'rot-ext', nom: 'Rotation externe d\'épaule (élastique)', series: 2, repsMin: 15, repsMax: 20, charge: null, pas: 0, repos: 0, type: 'pdc', superset: 'B4', zone: 'prevention' },
    { id: 'planche-lat', nom: 'Planche latérale', series: 3, repsMin: 30, repsMax: 60, charge: null, pas: 5, repos: 45, type: 'temps', unilateral: true, superset: 'B4', zone: 'gainage' },
  ],
};

// Suggestions pour remplacer ou ajouter un exercice.
export const LIBRARY = [
  'Tirage bûcheron (haltère)', 'Rowing penché (barre)', 'Tirage horizontal (poulie)', 'Tirage vertical (poulie)', 'Tractions', 'Tractions lestées',
  'Développé couché (barre)', 'Développé couché (haltères)', 'Développé incliné (haltères)', 'Pompes', 'Dips triceps', 'Développé épaules (haltères)',
  'Élévations latérales (haltères)', 'Face pull (poulie)', 'Curl biceps (haltères)', 'Extension triceps (poulie)',
  'Squat (barre)', 'Goblet squat (haltère)', 'Presse à cuisses', 'Fentes marchées (haltères)', 'Split squat bulgare (haltères)',
  'Soulevé de terre roumain (barre)', 'Hip thrust (barre)', 'Leg curl', 'Mollet debout une jambe (haltère)',
  'Chaise (contre un mur)', 'Planche', 'Planche latérale', 'Pallof press (poulie)', 'Rotation externe d\'épaule (élastique)', 'Gainage dynamique',
];
