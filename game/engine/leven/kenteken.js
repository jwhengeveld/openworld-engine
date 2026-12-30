// Een kenteken als GLSL, uit de gegevens van het land: { vlak, achter?, letter, rand?, patronen, strook?, strookRechts?, band?, maat? }. Kleuren zijn #rrggbb.
// Een patroon is een rij tekens: L letter, D cijfer, - streepje, o zegel, spatie leeg. `strook` is de blauwe strook met sterren en de landletters
// (alleen letters die op het lettervel van wagenlak.js staan). maat 'kort' is een plaat van 30 bij 15 cm, midden op de plek van de lange plaat.
const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  n = v => v.toFixed(4),
  kleur = h => `vec3(${[1, 3, 5].map(i => n(lin(parseInt(h.slice(i, i + 2), 16) / 255))).join(',')})`,
  SOORT = { L: 1, D: 2, '-': 3, o: 4 };
/** de tekens op het lettervel: 0-18 waaruit een kenteken kiest, 24-33 de cijfers, daarna de rest voor de landletters */
export const VEL = 'BDFGHJKLNPRSTVXZMWC     0123456789AEUIOY';
export const kleurGlsl = kleur;
/** een rij getallen als keten van keuzes op `s` */
const keten = L => L.reduceRight((rest, v, i) => (rest === null ? `${v}.` : `s<${i + 1}.?${v}.:${rest}`), null);

export function kentekenGlsl(k) {
  const kort = k.maat === 'kort',
    aantal = Math.max(...k.patronen.map(p => p.length)),
    // de letters staan midden in wat de strook links (en in sommige landen ook rechts) overlaat
    breed = 0.49 - (k.strook ? 0.042 : 0) - (k.strookRechts ? 0.032 : 0),
    vak = kort ? 0.2 / aantal : Math.min(0.0545, breed / aantal),
    x0 = (kort ? 0.11 : 0.26 + (k.strook ? 0.024 : 0) - (k.strookRechts ? 0.026 : 0)) - (vak * aantal) / 2,
    [y0, h] = kort ? [0.018, 0.062] : [0.016, 0.078],
    soort = k.patronen
      .map(p => keten([...p.padEnd(aantal)].map(c => SOORT[c] || 0)))
      .reduceRight((rest, p, i) => (rest === null ? p : `md<${i + 1}.?(${p}):(${rest})`), null),
    vel = (i, x, y) => `texture2D(tP,(vec2(mod(${i},8.),floor(${i}/8.))+vec2(${x},${y}))/vec2(8.,5.)).r`,
    letters = k.strook || '',
    strook = letters
      ? ` if(m.x<.046&&r<0.){ c=vec3(.004,.045,.33); vec2 q=m-vec2(.0255,.036); float a=atan(q.y,q.x),st=abs(fract(a/6.2831853*12.)-.5)*.0084; c=mix(c,vec3(.9,.65,.02),smoothstep(.0021,.0012,length(vec2(st,length(q)-.0125))));
  vec2 n=(m-vec2(${letters.length > 1 ? '.012' : '.019'},.066))/vec2(${n(0.0135 * letters.length)},.030); if(n.x>0.&&n.x<1.&&n.y>0.&&n.y<1.){ float s=n.x*${letters.length}.,i=${keten([...letters].map(c => VEL.indexOf(c)))}; c=mix(c,vec3(.85),${vel('i', 'fract(s)*.86+.07', 'n.y')}); } }\n`
      : '';
  return `vec3 kent(vec2 u,float id,float achter,out float g){ // kenteken met echte letters
 vec2 m=vec2(u.x*.52,u.y*.11); g=.32;${kort ? ' if(abs(m.x-.26)>.11){ g=.6; return vec3(.012); } m.x-=.15;' : ''}
 vec3 inkt=${kleur(k.letter)},c=${k.achter ? `mix(${kleur(k.vlak)},${kleur(k.achter)},achter)` : kleur(k.vlak)}; float r=vlak(m-vec2(${kort ? '.11' : '.26'},.055),vec2(${kort ? '.1035' : '.2535'},.0485),.006),w=max(.0005,.6*fwidth(m.y)); c=mix(c,${k.rand ? kleur(k.rand) : 'vec3(.012)'},smoothstep(-w,w,r)*(1.-smoothstep(.002-w,.002+w,r))*min(1.,.0016/w));
${k.strookRechts ? ` if(m.x>.474&&r<0.)c=vec3(.004,.045,.33);\n` : ''}${k.band ? ` if(m.y<.017&&r<0.)c=${kleur(k.band)};\n` : ''}${strook} float x=(m.x-${n(x0)})/${n(vak)},y=(m.y-${n(y0)})/${n(h)},s=floor(x); if(s>=0.&&s<${aantal}.&&y>0.&&y<1.){ float md=floor(h11(id*31.7)*${k.patronen.length}.),h=h11(floor(id*7919.)+s*17.3),so=${soort};
  if(so>3.5){ vec2 q=vec2(fract(x)-.5,(y-.5)*${n(h / vak)}); c=mix(c,vec3(.25,.32,.45),smoothstep(.36,.30,length(q))); }
  else if(so>2.5){ if(abs(y-.5)<.055&&fract(x)>.24&&fract(x)<.76)c=inkt; }
  else if(so>.5){ float i=so>1.5?floor(h*9.99)+24.:floor(h*18.99); c=mix(c,inkt,${vel('i', 'fract(x)*.96+.02', 'y')}); } }
 return c; }`;
}
