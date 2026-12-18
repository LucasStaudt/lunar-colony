/** The same furrows appear at both scales. Leave untouched regolith transparent. */
export function drawGlyph(c: CanvasRenderingContext2D, i: number, ground = false): void {
  const tau = Math.PI * 2;
  c.save();
  const ring = (x: number, y: number, r: number, width: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.lineWidth = width;
    c.stroke();
  };
  function field() {
    ring(0,0,109,2);
    ring(0,0,101,7);
    ring(0,0,93,1.5);
    if (i === 0) {
      ring(0,0,64,4);
      ring(0,0,39,6);
      ring(0,0,15,29);
      for(let k=0;k<8;k++){
        ring(0,65,19,4);
        ring(0,65,7,13);
        c.rotate(tau/8);
      }
    } else if (i === 1) {
      ring(0,0,83,4);
      for(let k=0;k<6;k++){
        ring(0,40,40,6);
        c.rotate(tau/12);
        ring(0,60,5,9);
        c.rotate(tau/12);
      }
      ring(0,0,6,11);
    } else {
      ring(0,0,12,23);
      ring(0,0,29,3);
      for(let k=0;k<3;k++){
        for(let j=0;j<7;j++){
          const a = j*.48 - j*j*.025;
          const r = 47+j*6;
          const size = 10*Math.pow(.8,j);
          ring(r*Math.cos(a),r*Math.sin(a),size,size*1.96);
        }
        c.rotate(tau/3);
      }
    }
  }
  // The low sun catches the far lip of each cut.
  c.translate(1.5,2);
  c.strokeStyle = '#ffedc5';
  field();
  c.translate(-1.5,-2);
  c.strokeStyle = ground ? '#584637' : '#c8fff4';
  if(!ground){ c.shadowBlur=7; c.shadowColor='#3adfcf'; }
  field();
  c.shadowBlur = 0;
  c.globalCompositeOperation='source-atop';
  c.strokeStyle=ground?'rgba(240,198,122,.35)':'rgba(37,105,112,.28)';
  for(let r=1;r<112;r+=2.4) ring(0,0,r,.9);
  c.restore();
}
