// Minimal shims so Next/TS can build without @types/three inside Docker.
// If you later add @types/three, this file can remain—it won't hurt.
declare module 'three' {
  const ThreeNamespace: any;
  export = ThreeNamespace;
}

declare module 'three/examples/jsm/controls/OrbitControls.js' {
  export const OrbitControls: any;
  export default OrbitControls;
}

declare module 'three/examples/jsm/loaders/PLYLoader.js' {
  export class PLYLoader {
    constructor(manager?: any);
    load(url: string, onLoad: (geometry: any) => void, onProgress?: any, onError?: any): void;
  }
  export default PLYLoader;
}
