import { MeshBasicMaterial, MeshStandardMaterial } from "three";

// Shared across every figurine so a full army does not allocate materials per mesh.
export const ivory = new MeshStandardMaterial({ color: "#efe6d2", roughness: 0.46, metalness: 0.08 });
export const brass = new MeshStandardMaterial({ color: "#c9a345", roughness: 0.3, metalness: 0.72 });
export const dark = new MeshStandardMaterial({ color: "#1a1d24", roughness: 0.6, metalness: 0.13 });
export const steel = new MeshStandardMaterial({ color: "#7aa2ff", roughness: 0.32, metalness: 0.6 });
export const wax = new MeshStandardMaterial({ color: "#9d3432", roughness: 0.44 });
export const eye = new MeshStandardMaterial({ color: "#ffd208", emissive: "#aa7300", emissiveIntensity: 0.7 });
export const contact = new MeshBasicMaterial({ color: "#050506", transparent: true, opacity: 0.35, depthWrite: false });
