import { PLAN } from '../../shared/event.js';

/** Seating in metres, read off the S. M. Patil & Company drawing. Stage front is z = 0, audience runs towards +z. */
export const AISLE = 1.75;
export const SOFA_W = 1.5;
export const SOFA_PITCH = 1.38;
export const CHAIR_W = 0.5;
export const CHAIR_PITCH = 1.13;
export const SIDE = AISLE + PLAN.sofasPerSide * SOFA_W;

export interface Seat { x: number; z: number }

export const FIRST_SOFA_Z = 5.4;
export const sofas: Seat[] = [];
for (let r = 0; r < PLAN.sofaRows; r++)
  for (let i = 0; i < PLAN.sofasPerSide; i++)
    for (const s of [-1, 1]) sofas.push({ x: s * (AISLE + (i + 0.5) * SOFA_W), z: FIRST_SOFA_Z + r * SOFA_PITCH });

export const GOLD_END = FIRST_SOFA_Z + (PLAN.sofaRows - 1) * SOFA_PITCH + 0.8;
export const chairs: Seat[] = [];
export const chairRowZ: number[] = [];
{
  let z = GOLD_END + 1.1;
  PLAN.chairRowGroups.forEach((rows) => {
    for (let r = 0; r < rows; r++, z += CHAIR_PITCH) {
      chairRowZ.push(z);
      for (let i = 0; i < PLAN.chairsPerSide; i++)
        for (const s of [-1, 1]) chairs.push({ x: s * (AISLE + (i + 0.5) * CHAIR_W), z });
    }
    z += CHAIR_PITCH;
  });
}
export const SILVER_START = chairRowZ[0] - 0.6;
export const SILVER_END = chairRowZ[chairRowZ.length - 1] + 0.7;
