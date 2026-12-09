import { CircleGeometry, LatheGeometry, Vector2 } from "three";

type Profile = [number, number][];
const turn = (profile: Profile) => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 20);

export const baseGeometry = turn([
  [0.29, 0], [0.34, 0.025], [0.35, 0.07], [0.32, 0.1],
  [0.27, 0.12], [0.265, 0.15], [0.23, 0.17], [0.19, 0.19],
]);
export const rimGeometry = turn([[0.32, 0.075], [0.35, 0.078], [0.35, 0.097], [0.315, 0.1]]);
export const contactGeometry = new CircleGeometry(0.42, 24);
export const pawnGeometry = turn([
  [0.19, 0.17], [0.16, 0.22], [0.11, 0.34], [0.115, 0.46],
  [0.17, 0.49], [0.18, 0.54], [0.13, 0.57], [0.08, 0.59],
]);
export const officerGeometry = turn([
  [0.21, 0.17], [0.17, 0.23], [0.125, 0.35], [0.15, 0.49],
  [0.19, 0.58], [0.16, 0.62], [0.105, 0.67], [0.09, 0.72],
]);
export const fieldGeometry = turn([
  [0.22, 0.17], [0.19, 0.26], [0.14, 0.41], [0.17, 0.55],
  [0.205, 0.65], [0.17, 0.72], [0.1, 0.77],
]);
export const generalGeometry = turn([
  [0.24, 0.17], [0.21, 0.26], [0.16, 0.39], [0.205, 0.6],
  [0.22, 0.71], [0.17, 0.76], [0.14, 0.81],
]);
export const cloakGeometry = turn([
  [0.27, 0.17], [0.285, 0.21], [0.25, 0.33], [0.2, 0.49],
  [0.18, 0.64], [0.12, 0.73], [0.055, 0.76],
]);
