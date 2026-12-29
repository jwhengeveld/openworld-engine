// Een telefoonchip bewaart eerst alle driehoeken van een tekenronde en kleurt daarna pas in. Dat geheugen is klein: past een ronde er niet in,
// dan valt op Mali-chips (veel Samsung- en Pixel-toestellen) met WebGPU zonder melding een deel van het beeld weg. Het ene beeld is de lucht zwart, het volgende
// de straat of je eigen speler: het flikkert. Daarom knippen we een grote ronde in stukken; de volgende gaat verder op wat er al staat.
import { G } from '../kern/staat.js';
/** hoekpunten per ronde */ const VOL = 9e5;
/** knipt bij WebGPU te grote tekenrondes van renderer r in stukken tegen flikkeren */
export function knipRonden(r) {
  const b = r.backend;
  if (!b.isWebGPUBackend) return;
  const { beginRender, draw } = b;
  b.beginRender = function (c) {
    this.get(c).vol = 0;
    return beginRender.call(this, c);
  };
  b.draw = function (o, info) {
    const c = o.context,
      d = this.get(c),
      p = d.currentPass;
    if (p?.end && !d.renderBundles?.length && !c.occlusionQueryCount && !o.camera.isArrayCamera) {
      const q = o.getDrawParameters(),
        n = q ? q.vertexCount * Math.max(1, q.instanceCount) : 0;
      if (d.vol && d.vol + n > VOL) {
        verder(this, c, d);
        G.ronden = (G.ronden || 0) + 1;
      }
      d.vol = (d.vol || 0) + n;
    }
    return draw.call(this, o, info);
  };
}
/** de ronde afsluiten en op hetzelfde beeld doorgaan */
function verder(b, c, d) {
  d.vol = 0;
  d.currentPass.end();
  const s = d.descriptor,
    z = s.depthStencilAttachment;
  for (const k of s.colorAttachments) k.loadOp = 'load';
  if (c.depth && z) z.depthLoadOp = 'load';
  if (c.stencil && z) z.stencilLoadOp = 'load';
  b._continueTimestampQuery(s);
  d.currentPass = d.encoder.beginRenderPass(s);
  b._resetRenderContextData(d);
  if (c.viewport) b.updateViewport(c);
  if (c.scissor) b.updateScissor(c);
}
