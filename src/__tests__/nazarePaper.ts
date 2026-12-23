/** What `vi.mock('three')` puts in place of the WebGL renderer: it draws nothing and remembers what it was shown. */
import type * as THREE from 'three';

export class PaperRenderer {
  static latest: PaperRenderer | null = null;
  readonly shadowMap = { enabled: false, type: 0 };
  readonly capabilities = { getMaxAnisotropy: () => 1 };
  readonly domElement = { width: 1, height: 1, className: '', setAttribute() {}, addEventListener() {}, removeEventListener() {}, remove() {} };
  toneMapping = 0;
  toneMappingExposure = 1;
  loop: ((now: number) => void) | null = null;
  scene: THREE.Scene | null = null;
  camera: THREE.PerspectiveCamera | null = null;

  constructor() {
    PaperRenderer.latest = this;
  }

  setAnimationLoop(loop: ((now: number) => void) | null): void {
    this.loop = loop;
  }

  setPixelRatio(): void {}

  setSize(width: number, height: number): void {
    Object.assign(this.domElement, { width, height });
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.scene = scene;
    this.camera = camera;
  }

  getContext(): { isContextLost(): boolean } {
    return { isContextLost: () => false };
  }

  dispose(): void {}
  forceContextLoss(): void {}
}
