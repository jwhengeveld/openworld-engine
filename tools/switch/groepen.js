// Groepen (bomen, ramen, auto's) in één keer tekenen. Brewser hakt elke groep in losse stukken, omdat één emulator het anders fout tekent; dat maakt het spel vele malen trager.
// Brewser vraagt voor het hakken aan de videodriver welke gegevens per stuk verschillen. Is het antwoord "geen", dan tekent hij de groep heel. Dat antwoord geven we alleen als een proefje laat zien dat dit apparaat het goed doet.

const PUNT = `#version 300 es
in vec2 hoek; in float plek; in vec3 kleur; out vec3 k;
void main() { k = kleur; gl_Position = vec4((plek + hoek.x) / 4. - 1., hoek.y * 2. - 1., 0., 1.); }`,
  KLEUR = `#version 300 es
precision highp float; in vec3 k; out vec4 uit; void main() { uit = vec4(k, 1.); }`,
  N = 8;

/** tekent acht gekleurde vakjes als één groep in een beeldje van 8 bij 1 en kijkt of ze alle acht goed staan */
export function groepKlopt(gl) {
  const p = gl.createProgram(),
    delen = [
      [gl.VERTEX_SHADER, PUNT],
      [gl.FRAGMENT_SHADER, KLEUR],
    ].map(([soort, tekst]) => {
      const s = gl.createShader(soort);
      gl.shaderSource(s, tekst);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
  gl.linkProgram(p);
  const vao = gl.createVertexArray(),
    beeld = gl.createTexture(),
    doel = gl.createFramebuffer(),
    bufs = [],
    kleuren = Float32Array.from({ length: N * 3 }, (_, i) => ((i * 7) % 11) / 10);
  let goed = false;
  try {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
    gl.bindVertexArray(vao);
    const vul = (naam, data, maat, per) => {
      const b = gl.createBuffer(),
        i = gl.getAttribLocation(p, naam);
      bufs.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, maat, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(i, per);
    };
    vul('hoek', new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2, 0);
    vul('plek', Float32Array.from({ length: N }, (_, i) => i), 1, 1);
    vul('kleur', kleuren, 3, 1);
    const punten = gl.createBuffer();
    bufs.push(punten);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, punten);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 2, 1, 3]), gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, beeld);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, N, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, doel);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, beeld, 0);
    gl.viewport(0, 0, N, 1);
    gl.useProgram(p);
    const lees = teken => {
      const uit = new Uint8Array(N * 4);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      teken();
      gl.readPixels(0, 0, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, uit);
      return kleuren.every((k, i) => Math.abs(uit[((i / 3) | 0) * 4 + (i % 3)] - k * 255) < 3);
    };
    goed =
      lees(() => gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, N)) &&
      lees(() => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N));
  } finally {
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.useProgram(null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    for (const b of bufs) gl.deleteBuffer(b);
    gl.deleteVertexArray(vao);
    gl.deleteFramebuffer(doel);
    gl.deleteTexture(beeld);
    for (const s of delen) gl.deleteShader(s);
    gl.deleteProgram(p);
  }
  return goed;
}

/** laat Brewser groepen heel tekenen als dat hier klopt; geeft terug of het gelukt is */
export function heleGroepen(gl) {
  const vraag = gl.getVertexAttrib;
  let heel = true;
  gl.getVertexAttrib = function (i, wat) {
    return heel ? 0 : vraag.call(this, i, wat);
  };
  try {
    heel = groepKlopt(gl);
  } catch (e) {
    heel = false;
    console.error('[openworld] proef met groepen: ' + e.message);
  }
  if (!heel) delete gl.getVertexAttrib;
  if (!heel && gl.getVertexAttrib !== vraag) gl.getVertexAttrib = vraag;
  return heel;
}
