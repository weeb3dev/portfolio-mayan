import {
  type BufferGeometry,
  DepthTexture,
  DoubleSide,
  LessEqualCompare,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  RedFormat,
  Scene,
  UnsignedIntType,
  UnsignedShortType,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

const REACH = 11.5;
const DEPTH = 34;

/** Shadow of the temple alone, redrawn only when the sun has moved. */
export class SunShadow {
  readonly matrix = new Matrix4();
  readonly map: DepthTexture;
  readonly size: number;
  private readonly target: WebGLRenderTarget;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, DEPTH);
  private readonly material = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false });
  private drawn = -1;

  constructor(geometry: BufferGeometry, size: number) {
    this.size = size;
    this.map = new DepthTexture(size, size, size > 1024 ? UnsignedIntType : UnsignedShortType);
    this.map.compareFunction = LessEqualCompare;
    this.map.minFilter = this.map.magFilter = LinearFilter;
    this.target = new WebGLRenderTarget(size, size, {
      format: RedFormat,
      depthTexture: this.map,
    });
    this.scene.add(new Mesh(geometry, this.material));
  }

  update(renderer: WebGLRenderer, dusk: number) {
    if (Math.abs(dusk - this.drawn) < 0.002) return;
    this.drawn = dusk;
    const centre = new Vector3(0, 4.6, 1);
    const ray = new Vector3(-0.82, 0.78 - dusk * 0.6, 0.56).normalize();
    this.camera.position.copy(centre).addScaledVector(ray, DEPTH / 2);
    this.camera.lookAt(centre);
    this.camera.updateMatrixWorld();
    this.matrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(this.camera.projectionMatrix)
      .multiply(this.camera.matrixWorldInverse);
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(null);
  }

  dispose() {
    this.drawn = -1;
    this.target.dispose();
    this.map.dispose();
    this.material.dispose();
  }
}
