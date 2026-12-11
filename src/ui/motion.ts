// The "reduced motion" option: screen shakes and hit-stops are off for
// players who ask for less motion, in their system or in the game.

/** Follow the system, always reduce, or never reduce. In the order the button cycles through them. */
export const MOTION_CHOICES = ['system', 'reduced', 'full'] as const;

export type MotionChoice = (typeof MOTION_CHOICES)[number];

/** Reads the saved choice. Following the system for a first visit or anything unknown. */
export function parseMotion(saved: string | null): MotionChoice {
  return MOTION_CHOICES.find((choice) => choice === saved) ?? 'system';
}

/** Whether to leave the shakes out, given the player's choice and what their system asks for. */
export function motionReduced(choice: MotionChoice, systemReduces: boolean): boolean {
  if (choice === 'system') return systemReduces;
  return choice === 'reduced';
}

/** The choice after `choice`, wrapping back to the system. */
export function nextMotion(choice: MotionChoice): MotionChoice {
  return MOTION_CHOICES[(MOTION_CHOICES.indexOf(choice) + 1) % MOTION_CHOICES.length];
}

const ANSWER: Record<MotionChoice, string> = { system: 'Sistema', reduced: 'Sí', full: 'No' };

/** Text for the button that changes it. */
export function motionLabel(choice: MotionChoice): string {
  return `Movimiento reducido: ${ANSWER[choice]}`;
}
