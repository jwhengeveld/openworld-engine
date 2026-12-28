// three.js zoals het spel het gebruikt: de WebGPU-versie, met eigen materialen (mat.js) op de plek van de standaardmaterialen.
export * from 'three/webgpu';
export { Std as MeshStandardMaterial, Phys as MeshPhysicalMaterial, Vrij as ShaderMaterial } from './mat.js';
