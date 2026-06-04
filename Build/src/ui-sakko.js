import { compileSakko, injectThemeCSS } from '@nisoku/sazami';
import menuSource from './sako/menu.sako?raw';
import selectorSource from './sako/selector.sako?raw';
import creatorSource from './sako/creator.sako?raw';

export function initSazami() {
  injectThemeCSS({
    "color.background": "#080816",
    "color.surface": "rgba(13,13,36,0.88)",
    "color.surface-hover": "#1a1a3e",
    "color.surface-active": "#252550",
    "color.border": "rgba(233,69,96,0.25)",
    "color.primary": "#e94560",
    "color.accent": "#00d4ff",
    "color.success": "#54e346",
    "color.danger": "#ef4444",
    "color.text": "#f0f0f4",
    "color.text-dim": "#7a7a9a",
    "color.text-dimmer": "#4a4a6a",
    "color.on-primary": "#ffffff",
    "color.on-accent": "#1f2937",
    "color.on-secondary": "#f0f0f4",
    "color.on-success": "#1f2937",
    "color.on-danger": "#ffffff",
    "font.family": "'Space Grotesk', sans-serif",
    "text.size.small": "12px",
    "text.size.medium": "14px",
    "text.size.large": "16px",
    "text.size.xlarge": "20px",
    "space.small": "8px",
    "space.medium": "12px",
    "space.large": "16px",
    "icon.size.small": "14px",
    "icon.size.medium": "20px",
    "icon.size.large": "24px",
    "icon.size.xlarge": "32px",
    "radius.medium": "8px",
    "radius.strong": "12px",
    "shadow.soft": "0 2px 8px rgba(0,0,0,0.3)",
    "shadow.medium": "0 4px 16px rgba(0,0,0,0.4)",
    "shadow.strong": "0 8px 32px rgba(0,0,0,0.4)",
  });
}

// ID arrays follow DFS walk order of Light DOM children under saz-card
const MENU_IDS = [
  null,               //  0: saz-card
  null,               //  1: saz-row (header)
  null,               //  2: saz-icon
  null,               //  3: saz-heading
  "startGame",        //  4: saz-button "New Game"
  "loadGame",         //  5: saz-button "Load Game"
  "levelSelect",      //  6: saz-button "Level Select"
  "openCreator",      //  7: saz-button "Open Creator"
];

const SELECTOR_IDS = [
  null,               //  0: saz-card
  null,               //  1: saz-row (header)
  null,               //  2: saz-icon
  null,               //  3: saz-heading
  "levelList",        //  4: div (level list)
  "levelSelectorActions", //  5: saz-row (actions)
  "playSelectedLevel",//  6: saz-button "Play"
  "editSelectedLevel",//  7: saz-button "Edit"
  "deleteSelectedLevel",//  8: saz-button "Delete"
  "backToMenuFromSelector", //  9: saz-button "Back"
];

const CREATOR_IDS = [
  null,               //  0: saz-card
  null,               //  1: saz-row (header)
  null,               //  2: saz-icon
  null,               //  3: saz-heading
  null,               //  4: saz-row (form row)
  "levelName",        //  5: saz-input "Level Name"
  "creatorRows",      //  6: saz-input "Rows"
  "creatorCols",      //  7: saz-input "Cols"
  "resizeLevel",      //  8: saz-button "Resize"
  "tilePalette",      //  9: div (tile palette container)
  null,               // 10: saz-row (action buttons)
  "undoEdit",         // 11: saz-button "Undo"
  "redoEdit",         // 12: saz-button "Redo"
  "saveLevel",        // 13: saz-button "Save"
  "exportLevel",      // 14: saz-button "Export"
  "importLevel",      // 15: saz-button "Import"
  "importExportWrap", // 16: div (import/export container)
  "backToMenuFromCreator", // 17: saz-button "Back"
];

function clearAndCompile(source, elementId) {
  const target = document.getElementById(elementId);
  if (!target) return;
  target.innerHTML = '';
  compileSakko(source, target);
}

function setElementIds(cardSelector, idArray) {
  const card = document.querySelector(cardSelector);
  if (!card) return;
  let idx = 0;
  function walk(node) {
    if (idx >= idArray.length) return;
    if (node.nodeType === 1) {
      const id = idArray[idx];
      if (id) node.id = id;
      idx++;
      let child = node.firstElementChild;
      while (child) {
        walk(child);
        child = child.nextElementSibling;
      }
    }
  }
  walk(card);
  // Hide actions row initially (prevents flash before bindVisibility effect runs)
  const actions = document.getElementById("levelSelectorActions");
  if (actions) actions.setAttribute("hidden", "");
}

export function compileAllPanels() {
  clearAndCompile(menuSource, 'menuUI');
  setElementIds('#menuUI saz-card', MENU_IDS);

  clearAndCompile(selectorSource, 'levelSelector');
  setElementIds('#levelSelector saz-card', SELECTOR_IDS);

  clearAndCompile(creatorSource, 'creatorControls');
  setElementIds('#creatorControls saz-card', CREATOR_IDS);

  initTilePalette();
  initImportExport();
}

function initTilePalette() {
  const container = document.getElementById('tilePalette');
  if (!container) return;
  const tiles = [
    { tile: 0, name: 'Empty', cls: '', label: 'E' },
    { tile: 1, name: 'Wall', cls: 'tile-wall', label: 'W' },
    { tile: 2, name: 'Spikes', cls: 'tile-hazard', label: 'S' },
    { tile: 3, name: 'Lava', cls: 'tile-lava', label: 'L' },
    { tile: 4, name: 'Finish', cls: 'tile-finish', label: 'F' },
    { tile: 5, name: 'Coin', cls: 'tile-coin', label: 'C' },
    { tile: 6, name: 'Start', cls: 'tile-start', label: 'P' },
  ];
  container.innerHTML = `
    <span class="palette-label">Tiles</span>
    <div class="palette-grid">
      ${tiles.map(t => `
        <div>
          <button data-tile="${t.tile}" title="${t.name}" class="tile-btn ${t.cls}">${t.label}</button>
          <label>${t.name}</label>
        </div>
      `).join('')}
    </div>
  `;
}

function initImportExport() {
  const wrap = document.getElementById('importExportWrap');
  if (!wrap) return;
  const textarea = document.createElement('textarea');
  textarea.id = 'importExportArea';
  textarea.placeholder = 'Paste exported level data here...';
  wrap.appendChild(textarea);
}
