import { Float32BufferAttribute, type MeshToonMaterial, BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry } from 'three';
import { palette as p } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';

export type SuitRole = 'explorer' | 'engineer' | 'radio' | 'medic' | 'botanist' | 'geologist' | 'support';

/** Attached before the suit's static merge. Live indicators have their own joint. */
export function equipSuit(role: SuitRole, torso: Group, helmet: Group, shin: Group, cloth: MeshToonMaterial): Group {
  // Bake rigid accessories into the existing suit material at each joint.
  const gear: Mesh[] = [];
  const box = (parent: Group, color: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = new Mesh(new BoxGeometry(w, h, d), toon(color));
    m.position.set(x,y,z);
    m.castShadow = true;
    gear.push(m);
    parent.add(m);
    return m;
  };
  const oval = (parent: Group, color: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = new Mesh(new SphereGeometry(1, 10, 8), toon(color));
    m.position.set(x,y,z);
    m.scale.set(w,h,d);
    gear.push(m);
    parent.add(m);
    return m;
  };
  const marks = new Group();
  marks.userData.noMerge = true;
  torso.add(marks);
  switch (role) {
    case 'support':
      for (const side of [-1,1]){
        oval(torso,p.metal,side*.28,.28,-.4,.119,.32,.128);
        box(torso,0xf55686,side*.28,.31,-.4,.25,.095,.27);
      }
      break;
    case 'geologist':
      box(torso,0x257b86,0,.35,-.45,.61,.41,.18);
      for(const x of [-.17,0,.17]) box(torso,p.mustard,x,.38,-.56,.092,.23,.055);
      break;
    case 'engineer': {
      // Cado: amber welding hood, dark raised filter and a heavy tool roll.
      box(helmet,p.mustard,0,.226,.19,.68,.087,.39).rotation.x=.12;
      box(helmet,p.ink,0,.312,.087,.48,.17,.126).rotation.x=-.38;
      box(helmet,p.petrol,0,.32,.155,.38,.103,.025).rotation.x=-.38;
      for(const x of [-.27,0,.27]) box(torso,p.mustard,x,.16,-.49,.14,.15,.12);
      box(torso,p.ink,0,.13,-.423,.68,.21,.12);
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
      // Guga: one tall tracking aerial and a striped signal receiver.
      box(torso,0x15374c,0,.3,-.436,.48,.39,.13);
      for(let i=0;i<4;i++)box(torso,p.mustard,-.147+i*.1,.21+i*.025,-.51,.06,.08+i*.05,.014);
      for (const s of [-1,1]) {
        const mast = new Group();
        mast.position.set(s*0.19,0.45,-0.37);
        mast.rotation.z = -s*0.29;
        torso.add(mast);
        const h = s===1 ? 1.04 : 0.49;
        box(mast,p.ink,0,h/2,0,0.032,h,0.032);
        oval(mast,p.mustard,0,h,0,0.043,0.059,0.043);
        if(s===1){
          for(const y of [h-.27,h-.17])box(mast,p.mustard,0,y,0,.26,.034,.038);
        }
        oval(helmet,p.ink,s*0.29,0.02,0,0.077,0.14,0.14);
        oval(helmet,p.mustard,s*0.33,0.02,0,0.055,0.1,0.1);
      }
      break;
    case 'medic':
      // Lucia: rigid knee support and a transverse emergency pack.
      box(torso,0xbc3d49,0,.44,-.46,.62,.24,.19);
      for(const x of [-.21,.21])box(torso,p.cream,x,.44,-.46,.045,.25,.2);
      box(helmet,0xbc3d49,0,.17,-.249,.38,.094,.084);
      box(helmet,p.cream,0,.17,-.301,.067,.18,.027);
      box(helmet,p.cream,0,.17,-.301,.164,.063,.029);
      for (const s of [-1,1]) {
        box(shin,p.ink,s*0.127,-0.135,0,0.055,0.35,0.055);
        oval(shin,p.mustard,s*0.129,0,0,0.04,0.07,0.06);
      }
      for (const y of [-0.05,-0.24]) {
        const band = new Mesh(new TorusGeometry(0.125,0.03,6,14),toon(p.orange));
        band.position.y = y;
        band.rotation.x = Math.PI/2;
        gear.push(band);
        shin.add(band);
      }
      box(torso,p.inkSoft,0.33,0.23,-0.32,0.25,0.44,0.27);
      box(torso,p.cream,0.33,0.23,-0.46,0.17,0.052,0.02);
      box(torso,p.cream,0.33,0.23,-0.46,0.052,0.17,0.02);
      break;
    case 'botanist': {
      // Anne: green sunshade and a seed case opposite the living sample.
      box(helmet,0x327654,0,.197,.239,.66,.065,.38).rotation.x=.17;
      box(torso,0x27634d,-.26,.3,-.43,.24,.39,.19);
      for(const y of [.22,.39])box(torso,p.cream,-.26,y,-.532,.2,.04,.03);
      oval(helmet,p.sprout,-.265,.14,.135,.085,.152,.048).rotation.z=.59;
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
        gear.push(rim);
        pod.add(rim);
      }
      box(torso,p.petrol,0,0.232,0.255,0.35,0.045,0.044);
      break;
    }
    case 'explorer':
      for (let i=0;i<3;i++) box(marks,p.mustard,(i-1)*0.052,0.108,-0.487,0.035,0.07,0.018).visible=false;
      break;
  }
  if(role!=='explorer') for(const mesh of gear){
    const parent = mesh.parent!;
    const joint = parent===helmet || parent===shin ? parent : torso;
    if (joint !== parent) joint.attach(mesh);
    const g = mesh.geometry;
    const rgb = new Float32Array(g.getAttribute('position').count*3);
    const color = (mesh.material as MeshToonMaterial).color;
    for (let i=0; i<rgb.length; i+=3) color.toArray(rgb,i);
    g.deleteAttribute('uv');
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    mesh.material = cloth;
    mesh.castShadow = true;
  }
  return marks;
}
