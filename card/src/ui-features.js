// What the overlays added with the people, the search and the flow of energy do on every frame of the view: each
// label follows what it names. Plain functions of the card instance, called by the engine after each picture.
import { placeFindPulse } from './ui-find.js';
import { placePeopleLabels } from './ui-people.js';

export function placeFeatures(card) {
  placePeopleLabels(card);
  placeFindPulse(card);
}
