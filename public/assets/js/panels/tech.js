/** Tech Stack panel (the selector itself lives in technology-selector.js). */
import { panelHead } from '../components.js';
import { renderTechSelector } from '../technology-selector.js';

export async function render(root, app) {
  root.append(panelHead('Tech Stack', 'Search the catalog and click to add. Drag the selected chips to reorder.'));
  await renderTechSelector(root, app);
}
