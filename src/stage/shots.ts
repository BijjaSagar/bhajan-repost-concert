/** The camera plan: eight shots, cut to the song's beat. The camera truly travels through the 3D set. */
export const BEAT = 0.35298;
type V3 = [number, number, number];
export type Slide = 'logo' | 'main' | 'pow' | 'p1' | 'py' | 'ps';
export interface Shot {
  beats: number; from: V3; to: V3; look: V3; lookTo: V3;
  /** Horizontal width of the picture in metres at the look point: [start, end], for wide and for tall screens. */
  wide: [number, number]; tall: [number, number];
  pat: 0 | 1 | 2; beam: number; led?: [number, Slide][]; ledTall?: [number, Slide][]; plain?: boolean;
  /** Tall screens aim this much higher, in metres. */
  tallZ?: number;
  sparks?: [number, number, number, number][]; // from beat, to beat, which fountain, height
  shells?: [number, number, number, number, number, number][]; // beat, x, y, z, radius, colour
}
export const SHOTS: Shot[] = [
  { beats: 12, from: [0, -18.6, 3.1], to: [0, -14.6, 3.0], look: [0, 6, 4.9], lookTo: [0, 6, 4.9], wide: [32.5, 31.5], tall: [21.6, 20.6], pat: 0, beam: 1,
    sparks: [[0, 4, 0, 5.2], [0, 4, 3, 5.2], [4, 7, 1, 2.3], [4, 7, 2, 2.3], [8, 11, 0, 5.6], [8, 11, 3, 5.6]] },
  { beats: 12, from: [-5.0, -1.4, 2.95], to: [-1.6, -1.9, 2.75], look: [.1, 3.4, 2.4], lookTo: [.5, 3.6, 2.5], wide: [7.2, 6.8], tall: [3.6, 3.4], pat: 1, beam: .7 },
  { beats: 8, from: [-4.4, -4.4, 2.0], to: [1.6, -4.4, 2.2], look: [.6, 5, 7.6], lookTo: [0, 5, 7.9], wide: [18, 18], tall: [11, 11], pat: 2, beam: 1.3 },
  { beats: 12, from: [-1.6, -4.6, 2.9], to: [-4.0, -2.4, 2.9], look: [-6.9, 10, 5.4], lookTo: [-7.4, 10, 5.5], wide: [13.5, 10.6], tall: [5.4, 4.7], pat: 1, beam: .55 },
  { beats: 12, from: [1.6, -4.6, 2.9], to: [4.0, -2.4, 2.9], look: [6.9, 10, 5.4], lookTo: [7.4, 10, 5.5], wide: [13.5, 10.6], tall: [5.4, 4.7], pat: 1, beam: .55 },
  { beats: 16, from: [0, -7.2, 3.4], to: [0, -4.6, 3.6], look: [0, 10.5, 5.7], lookTo: [0, 10.5, 5.7], wide: [18.6, 16.4], tall: [12.6, 12.2], pat: 0, beam: .4, plain: true,
    led: [[0, 'main'], [8, 'pow']], ledTall: [[0, 'py'], [4, 'ps'], [8, 'p1']] },
  { beats: 12, from: [-5.6, -4.9, 1.5], to: [5.6, -4.9, 1.5], look: [-5.2, .1, 2.0], lookTo: [5.2, .1, 2.0], tallZ: 1.25, wide: [8.6, 8.6], tall: [4.6, 4.6], pat: 0, beam: .5 },
  { beats: 16, from: [-6.5, -23, 5.4], to: [5.5, -20, 4.2], look: [.3, 6, 7.6], lookTo: [0, 6, 7.1], wide: [36, 32], tall: [22.5, 21.5], pat: 1, beam: 1.05,
    sparks: [[0, 3, 0, 5.4], [0, 3, 3, 5.4], [4, 9, 0, 5.6], [4, 9, 1, 3], [4, 9, 2, 3], [4, 9, 3, 5.6], [12, 16, 0, 5.8], [12, 16, 3, 5.8]],
    shells: [[.4, -4, 24, 21, 6.4, 0], [.9, 9, 24, 20, 6.2, 1], [2, -9, 23, 20.5, 6.8, 2], [4, 6, 23, 22, 7.3, 3], [6, -2, 25, 22.5, 8.2, 1], [7, -12, 24, 19.5, 6.2, 0], [8, 11, 24, 20.5, 7, 2], [9.5, 2, 24, 21.5, 6.8, 3], [11, -7, 24, 22, 8, 1], [12, 0, 26, 22.5, 9, 2], [12.6, -11, 24, 20, 6.8, 3], [13.2, 10, 24, 21, 6.8, 1], [14.2, -4, 24, 21, 7.4, 2]] },
];
export const LENGTH = SHOTS.reduce((a, s) => a + s.beats, 0) * BEAT;
