import { smoothstep } from '../utils/math.ts';

// The solid lip prevents walking straight up the steep, western face.
export const leonov = { id:'leonov-rings', x:156, z:-76, radius:6.5, top:2.95 };
export const leonovTank = { x:153.9, z:-63 };

export function leonovHeight(x:number,z:number,ground:number):number {
  const u=x-leonov.x, v=z-leonov.z;
  const d=Math.hypot(u,v);
  const fracture = .6*Math.sin(u*1.4+v) + .4*Math.cos(v*2);
  const crown = 1-smoothstep(6.35+.15*fracture,7.1,d);
  const scree = (1-smoothstep(6,10,d))*(1.4+.65*fracture);
  const ridge = Math.max(0,1-Math.hypot((u+.45*v)/3,(v+5)/5));
  const crest = leonov.top + ridge*(2.4+fracture)*smoothstep(4,5.6,d);
  // A curved saddle joins the southern rim. Leave a level run-in at the lip.
  const axis = -.9*Math.sin((v-6)*.34);
  const path = smoothstep(1,5,v)*(1-smoothstep(13,19,v))*
    (1-smoothstep(2.45,6.3,Math.abs(u-axis)));
  const ramp = leonov.top-2.15*smoothstep(7,16,v);
  return ground + Math.max(0,scree,crown*(crest-ground),path*(ramp-ground));
}
