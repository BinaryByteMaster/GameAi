// Labeled sample fixtures for screens whose engines arrive in later phases
// (optimizer and simulator: P5). Pages that use these always show a
// "Sample data" banner; none of these numbers are real results.

export const SAMPLE_OPTIMIZER_RESULT = {
  engine_version: 'sample-0',
  result_type: 'estimated' as const,
  assumptions: { enemy_armor: 80, gold_budget: 9500, level: 13 },
  ranked: [
    { rank: 1, items: ['Kraken Slayer', 'Infinity Edge', "Lord Dominik's Regards"], cost: 9500, score: 100, tradeoff: 'Highest sustained damage in the sample; no defensive stats.' },
    { rank: 2, items: ['Kraken Slayer', 'The Collector', "Lord Dominik's Regards"], cost: 9300, score: 94, tradeoff: 'Earlier power spike; slightly lower late damage.' },
    { rank: 3, items: ['Kraken Slayer', 'Infinity Edge', "Death's Dance"], cost: 9800, score: 88, tradeoff: 'Over budget by 300 gold; adds survivability.' },
  ],
};

export const SAMPLE_SIMULATION = {
  engine_version: 'sample-0',
  result_type: 'estimated' as const,
  conditions: { target_armor: 80, duration_s: 6 },
  series: Array.from({ length: 7 }, (_, t) => ({ t, a: Math.round(t * 410), b: Math.round(t * 372) })),
  metrics: [
    { name: 'Damage over 6s', a: 2460, b: 2232 },
    { name: 'Gold cost', a: 9500, b: 9300 },
  ],
};
