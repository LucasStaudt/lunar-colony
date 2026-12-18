import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry } from 'three';
import { palette as p } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';

export type SuitRole = 'explorer' | 'engineer' | 'radio' | 'medic' | 'botanist';

/** Attached before the suit's static merge. Live indicators have their own joint. */
export function equipSuit(role: SuitRole, torso: Group, helmet: Group, shin: Group): Group {
  const box = (parent: Group, color: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = new Mesh(new BoxGeometry(w, h, d), toon(color));
    m.position.set(x,y,z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const oval = (parent: Group, color: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = new Mesh(new SphereGeometry(1, 10, 8), toon(color));
    m.position.set(x,y,z);
    m.scale.set(w,h,d);
    parent.add(m);
    return m;
  };
  const marks = new Group();
  marks.userData.noMerge = true;
  torso.add(marks);
  switch (role) {
    case 'engineer': {
      box(torso,p.petrol,-0.34,0.31,-0.32,0.24,0.49,0.26);
      for (const y of [0.18,0.45]) box(torso,p.mustard,-0.34,y,-0.32,0.25,0.044,0.27);
      const hammer = new Group();
      torso.add(hammer);
      hammer.position.set(-0.36,0.45,-0.33);
      hammer.rotation.z = 0.37;
      box(hammer,p.ink,0,0.26,0,0.064,0.53,0.07);
      box(hammer,p.mustard,0,0.55,0,0.35,0.14,0.14);
      box(hammer,p.inkSoft,-0.15,0.55,0,0.07,0.15,0.15);
      box(torso,p.petrol,0,0.06,0.2,0.46,0.12,0.07);
      break;
    }
    case 'radio':
      for (const s of [-1,1]) {
        const mast = new Group();
        mast.position.set(s*0.19,0.45,-0.37);
        mast.rotation.z = -s*0.29;
        torso.add(mast);
        const h = s===1 ? 0.76 : 0.55;
        box(mast,p.ink,0,h/2,0,0.032,h,0.032);
        oval(mast,p.mustard,0,h,0,0.043,0.059,0.043);
        oval(helmet,p.ink,s*0.29,0.02,0,0.077,0.14,0.14);
        oval(helmet,p.mustard,s*0.33,0.02,0,0.055,0.1,0.1);
      }
      break;
    case 'medic':
      for (const s of [-1,1]) {
        box(shin,p.ink,s*0.127,-0.135,0,0.055,0.35,0.055);
        oval(shin,p.mustard,s*0.129,0,0,0.04,0.07,0.06);
      }
      for (const y of [-0.05,-0.24]) {
        const band = new Mesh(new TorusGeometry(0.125,0.03,6,14),toon(p.orange));
        band.position.y = y;
        band.rotation.x = Math.PI/2;
        shin.add(band);
      }
      box(torso,p.inkSoft,0.33,0.23,-0.32,0.25,0.44,0.27);
      box(torso,p.cream,0.33,0.23,-0.46,0.17,0.052,0.02);
      box(torso,p.cream,0.33,0.23,-0.46,0.052,0.17,0.02);
      break;
    case 'botanist': {
      const pod = new Group();
      torso.add(pod);
      pod.position.set(0.5,0.53,-0.31);
      box(torso,p.petrol,0.34,0.47,-0.31,0.47,0.13,0.23);
      const dome = new Mesh(new CapsuleGeometry(0.15,0.23,4,14),toon(p.moonGlass,{transparent:true,opacity:0.21,depthWrite:false}));
      dome.position.y = 0.28;
      pod.add(dome);
      box(pod,p.petrol,0,0.18,0,0.026,0.34,0.025);
      for (const s of [-1,1]) oval(pod,p.sprout,s*0.057,0.26+s*0.055,0,0.061,0.103,0.04).rotation.z=-s*0.51;
      for (const y of [0.085,0.445]) {
        const rim = new Mesh(new CylinderGeometry(0.15,0.15,0.035,12),toon(p.orange));
        rim.position.y=y;
        pod.add(rim);
      }
      box(torso,p.petrol,0,0.232,0.255,0.35,0.045,0.044);
      break;
    }
    case 'explorer':
      box(torso,p.petrol,0,0.32,-0.447,0.195,0.39,0.032);
      for (const s of [-1,1]) {
        box(torso,p.orange,s*0.04,0.38,-0.473,0.051,0.155,0.021).rotation.z=s*0.54;
        for (const y of [0.165,0.45]) {
          const strap=new Mesh(new CylinderGeometry(0.081,0.081,0.045,10),toon(p.orange));
          strap.position.set(s*0.15,y,-0.43);
          torso.add(strap);
        }
      }
      for (let i=0;i<3;i++) box(marks,p.mustard,(i-1)*0.052,0.22,-0.475,0.035,0.07,0.018).visible=false;
      break;
  }
  return marks;
}
