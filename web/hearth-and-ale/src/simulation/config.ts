export const RULES = {
  width: 12, height: 10, cellMeters: 1, initialCash: 500, tablePrice: 45,
  tableResale: 22, mealPrice: 12, mealCost: 3, openTicks: 120,
  maxDayTicks: 240, eatTicks: 5, maxWait: 42, baseArrivalTicks: 6,
  maxCooks: 3, maxWaiters: 6, maxCustomers: 80,
  unlockProfit: 250, unlockReputation: 65,
} as const;
export const TIERS = {
  cook: [
    { name: 'Aprendiz', wage: 15, quality: 40, speed: 1 },
    { name: 'Experiente', wage: 30, quality: 70, speed: 1 },
    { name: 'Mestre', wage: 60, quality: 95, speed: 1 },
  ],
  waiter: [
    { name: 'Aprendiz', wage: 10, quality: 0, speed: 1 },
    { name: 'Experiente', wage: 25, quality: 0, speed: 1.5 },
    { name: 'Especialista', wage: 45, quality: 0, speed: 2 },
  ],
} as const;
export type Role = keyof typeof TIERS;
export type Tier = 0 | 1 | 2;
