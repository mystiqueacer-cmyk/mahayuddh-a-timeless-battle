export const GAME_CONFIG = {
  title: "Mahayuddh - A Timeless Battle",
  narrator: "Kakabhushundi",
  matchDurationTargetSec: 600,
  coreMultiTargetSec: 900,
  coreMultiTargetCount: 3,
  factions: {
    pandava: { name: "Pandava", minionStyle: "blue_humans", coreStyle: "pandava_castle" },
    kaurava: { name: "Kaurava", minionStyle: "red_narayani_sena", coreStyle: "kaurava_castle" }
  },
  bosses: {
    airavat: {
      name: "Airavat",
      buffDurationSec: 180,
      trueDamageBonus: true,
      trueShield: true
    },
    kaaliyaNaag: {
      name: "Kaaliya Naag",
      laneSelectTimeoutSec: 5,
      secondaryLaneSnakeCount: 3
    }
  }
};
