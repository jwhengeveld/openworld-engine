// De vertaling van uniform-blokken voor drivers die ze niet goed kunnen (de Switch): game/engine/beeld/platgl.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { platBlok, platHaal } from '../../../game/engine/beeld/platgl.js';

test('leden van een blok krijgen de plek van std140', () => {
  const { tekst, blokken } = platBlok(
    'layout( std140 ) uniform object {\n\tuint a;\n\tvec3 b;\n\tfloat c;\n\tmat3 d;\n\tvec2 e;\n\tvec4 f[2];\n\tmat4 g;\n};\nvoid main(){}'
  );
  assert.equal(blokken.object.rijen, 12);
  assert.deepEqual(blokken.object.heel, [[0, false]]);
  assert.match(tekst, /uniform highp vec4 object_p\[12\];/);
  assert.match(tekst, /#define a uint\(object_p\[0\]\.x\)/);
  assert.match(tekst, /#define b object_p\[1\]\.xyz/);
  assert.match(tekst, /#define c object_p\[1\]\.w/);
  assert.match(tekst, /#define d mat3\(object_p\[2\+0\]\.xyz,object_p\[2\+1\]\.xyz,object_p\[2\+2\]\.xyz\)/);
  assert.match(tekst, /#define e object_p\[5\]\.xy/);
  assert.match(tekst, /#define g mat4\(object_p\[8\+0\]/);
});
test('ook een blok zonder std140 gaat om, met een teller tussen haken', () => {
  const { tekst } = platBlok('uniform NodeBuffer_render_1 {\n\tvec4 n[ 2 ];\n};\nvec4 k=n[ i ]+n[ int( w[ 1 ] ) ];');
  assert.doesNotMatch(tekst, /uniform\s+\w+\s*\{/);
  assert.match(tekst, /k=n_r\( i \)\+n_r\( int\( w\[ 1 \] \) \);/);
});
test('gewone uniforms en andere shaders blijven zoals ze zijn', () => {
  const t = 'uniform sampler2D kaart;\nstruct S { vec3 a; };\nvoid main(){}';
  assert.equal(platBlok(t).tekst, t);
  assert.equal(platHaal(t), t);
});
test('texelFetch wordt een opvraging midden in het beeldpunt, na de precisieregels', () => {
  const t = platHaal('#version 300 es\nprecision highp float;\nvoid main(){ x=texelFetch( m, p, int( 0.0 ) ); }');
  assert.ok(t.indexOf('vec4 haalPunt_') > t.indexOf('precision highp float'));
  assert.match(t, /x=haalPunt_\( m, p, int\( 0\.0 \) \)/);
});
