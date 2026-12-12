import { describe, expect, it } from 'vitest';
import {
  MOTION_CHOICES,
  MOTION_TITLE,
  motionAnswer,
  motionLabel,
  motionReduced,
  nextMotion,
  parseMotion,
  type MotionChoice,
} from './motion';

describe('parseMotion', () => {
  it('reads every saved choice back', () => {
    for (const choice of MOTION_CHOICES) expect(parseMotion(choice)).toBe(choice);
  });

  it('follows the system when nothing, or nothing it knows, was saved', () => {
    expect(parseMotion(null)).toBe('system');
    expect(parseMotion('sideways')).toBe('system');
  });
});

describe('motionReduced', () => {
  it('follows what the system asks for while the player has not chosen', () => {
    expect(motionReduced('system', true)).toBe(true);
    expect(motionReduced('system', false)).toBe(false);
  });

  it('lets the player turn the shakes off on a system that allows them', () => {
    expect(motionReduced('reduced', false)).toBe(true);
  });

  it('lets the player turn the shakes back on on a system that asks for less motion', () => {
    expect(motionReduced('full', true)).toBe(false);
  });
});

describe('nextMotion', () => {
  it('cycles through every choice and back to the system', () => {
    const seen: MotionChoice[] = [MOTION_CHOICES[0]];
    for (let i = 1; i < MOTION_CHOICES.length; i++) seen.push(nextMotion(seen[i - 1]));
    expect(new Set(seen)).toEqual(new Set(MOTION_CHOICES));
    expect(nextMotion(seen[seen.length - 1])).toBe(MOTION_CHOICES[0]);
  });
});

describe('motionLabel', () => {
  it('says in Spanish what each choice does, short enough for a button', () => {
    expect(motionLabel('system')).toBe('Movimiento reducido: Sistema');
    expect(motionLabel('reduced')).toBe('Movimiento reducido: Sí');
    expect(motionLabel('full')).toBe('Movimiento reducido: No');
    for (const choice of MOTION_CHOICES) expect(motionLabel(choice).length).toBeLessThanOrEqual(28);
  });
});

describe('motionAnswer', () => {
  it('names each choice on its own, for the menu where the title stands apart', () => {
    expect(MOTION_TITLE).toBe('Movimiento reducido');
    expect(MOTION_CHOICES.map(motionAnswer)).toEqual(['Sistema', 'Sí', 'No']);
    for (const choice of MOTION_CHOICES) expect(motionLabel(choice)).toBe(`${MOTION_TITLE}: ${motionAnswer(choice)}`);
  });
});
