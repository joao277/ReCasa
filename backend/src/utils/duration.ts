const multipliers = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
} as const;

type DurationUnit = keyof typeof multipliers;

export function durationToMilliseconds(duration: string): number {
  const match = duration.match(/^(\d+)(s|m|h|d)$/);

  if (!match) {
    throw new Error("Duração inválida.");
  }

  const value = Number(match[1]);
  const unit = match[2] as DurationUnit;

  return value * multipliers[unit];
}
