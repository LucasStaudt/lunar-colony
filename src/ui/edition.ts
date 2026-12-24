/** Where this build is published. `npm run build:itch` makes the itch.io one, where players can comment under the game. */
export const onItch = (import.meta as { env?: { MODE?: string } }).env?.MODE === 'itch';
