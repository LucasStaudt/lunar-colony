/**
 * Size (0–1) of the crystal in one seat of the harvest blooms. Seats fill in
 * order across the flowers; the first empty seat shows the unit being made.
 */
export function crystalSize(seat:number,stock:number,progress:number){
  if(seat<stock)return 1;
  return seat===stock?Math.max(0,Math.min(1,progress))*.8:0;
}
