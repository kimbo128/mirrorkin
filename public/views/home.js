import { realmCoords } from '../app.js';
import tileView from './tile.js';

export default function home(view) {
  return tileView(view, realmCoords[0], true);
}
