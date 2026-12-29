// Contactschaduw: het donkere vlekje vlak onder auto's, fietsen en voeten. Zonder dat lijkt alles in de schaduw en bij bewolking te zweven.
import * as T from 'three';
const CAP = 460;
let m = null,
  A,
  B,
  n = 0;
/** zet het net voor de donkere contactvlekjes klaar en voegt het aan de scène toe */
export function buildContact(scene) {
  const g = new T.InstancedBufferGeometry(),
    at = k => {
      const a = new T.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(k, a);
      return a;
    };
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  A = at('aC');
  B = at('aD');
  g.instanceCount = 0;
  m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6,
      vertexShader:
        'attribute vec4 aC,aD; varying vec2 q; varying vec3 k; void main(){ float r=min(.30,.9*aD.z),c=cos(aC.w),s=sin(aC.w); vec2 u=vec2(aD.y,aD.z)+r; q=position.xz*u; k=aD.yzw; vec3 p=aC.xyz+vec3(c,aD.x,-s)*q.x+vec3(s,0.,c)*q.y; gl_Position=projectionMatrix*viewMatrix*vec4(p+vec3(0.,.018,0.),1.); }',
      fragmentShader:
        'varying vec2 q; varying vec3 k; void main(){ float r=min(.30,.9*k.y),h=min(k.y,.42); vec2 d=abs(q)-k.xy+h; float e=length(max(d,vec2(0.)))+min(max(d.x,d.y),0.)-h; float a=1.-smoothstep(-r*1.1,r,e); gl_FragColor=vec4(0.,0.,0.,a*a*k.z); }',
    })
  );
  m.frustumCulled = false;
  m.renderOrder = 3;
  m.visible = false;
  scene.add(m);
}
/** begint een nieuw beeld door de teller van contactschaduwen op nul te zetten */
export const beginContact = () => {
  n = 0;
};
/** plek op de grond, richting, helling, halve lengte en breedte, sterkte */
export function contact(x, y, z, h, hel, L, W, k) {
  if (n >= CAP || !m) return;
  const o = n++ * 4,
    a = A.array,
    b = B.array;
  a[o] = x;
  a[o + 1] = y;
  a[o + 2] = z;
  a[o + 3] = h;
  b[o] = hel;
  b[o + 1] = L;
  b[o + 2] = W;
  b[o + 3] = k;
}
/** stuurt de verzamelde contactschaduwen naar de videokaart en toont ze als er zijn */
export function eindContact() {
  if (!m) return;
  m.visible = n > 0;
  m.geometry.instanceCount = n;
  for (const q of [A, B]) {
    q.clearUpdateRanges();
    q.addUpdateRange(0, n * 4);
    q.needsUpdate = true;
  }
}
