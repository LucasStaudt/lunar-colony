/**
 * Where to draw an on-screen waypoint (pure math, tested in tests/waypoint.test.ts).
 * On screen: right over the target. Off screen or behind the camera: pinned
 * to the screen edge in the target's direction, with an arrow pointing there.
 */
export interface WaypointPlacement {
  /** Pixels from the top-left of the view. */
  x: number;
  y: number;
  onScreen: boolean;
  onProp?: boolean;
  /** Arrow direction in screen space (radians, 0 = right, π/2 = down). Only meaningful off screen. */
  angle: number;
}

/**
 * @param ndcX, ndcY  target projected to normalised device coordinates (-1..1, y up)
 * @param behind      true if the target is behind the camera (projection is mirrored)
 * @param margin      pixels kept free at the edges
 */
export function placeWaypoint(ndcX: number, ndcY: number, behind: boolean, width: number, height: number, margin: number): WaypointPlacement {
  let sx = ndcX;
  let sy = ndcY;
  // Behind the camera the projection flips: mirror it, and never show it "on screen".
  if (behind) {
    sx = -sx;
    sy = -sy;
  }
  const px = ((sx + 1) / 2) * width;
  const py = ((1 - sy) / 2) * height;
  const inside = !behind && px >= margin && px <= width - margin && py >= margin && py <= height - margin;
  if (inside) return { x: px, y: py, onScreen: true, angle: 0 };

  // Direction from the screen centre; behind targets always point down/sideways (turn around).
  const cx = width / 2;
  const cy = height / 2;
  let dx = px - cx;
  let dy = py - cy;
  if (behind && dy < 0) dy = Math.abs(dy) + 1;
  if (dx === 0 && dy === 0) dy = 1;
  // Scale the direction until it touches the margin rectangle.
  const halfW = cx - margin;
  const halfH = cy - margin;
  const k = Math.min(halfW / Math.abs(dx || 1e-6), halfH / Math.abs(dy || 1e-6));
  return { x: cx + dx * k, y: cy + dy * k, onScreen: false, angle: Math.atan2(dy, dx) };
}

/** "8 m", "120 m", "1.2 km" (rounded so the number does not flicker). */
export function distanceLabel(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${meters >= 100 ? Math.round(meters / 10) * 10 : Math.round(meters)} m`;
}
