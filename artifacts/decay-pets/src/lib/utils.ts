import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Compute pet intrinsic value per formula:
 *  IV = baseValue × (health/100) × (desirability/10) × (1 − age/lifespan)
 */
export function computeIntrinsicValue(pet: {
  baseValue: number;
  health: number;
  desirability: number;
  age: number;
  lifespan: number;
}): number {
  const ageRatio = pet.lifespan > 0 ? Math.min(1, pet.age / pet.lifespan) : 0;
  return Math.max(0, pet.baseValue * (pet.health / 100) * (pet.desirability / 10) * (1 - ageRatio));
}

/** Format age as "X.X yr" */
export function formatAge(age: number): string {
  return `${age.toFixed(1)} yr`;
}
