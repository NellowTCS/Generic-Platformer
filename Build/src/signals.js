import { signal, derived, path, reactiveMap } from '@nisoku/sairin';

export const stateSig = signal(path("app", "state"), "menu");
export const scoreSig = signal(path("app", "score"), 0);
export const selectedTileSig = signal(path("editor", "tile"), 1);
export const isDraggingSig = signal(path("editor", "dragging"), false);

export const importExportHidden = signal(path("ui", "importExportHidden"), true);
export const levelSelected = signal(path("ui", "levelSelected"), false);
export const selectedIsBuiltIn = signal(path("ui", "selectedIsBuiltIn"), false);

export const actionsHidden = derived(path("ui", "actionsHidden"), () => !levelSelected.get());

export const activeKeys = reactiveMap();

export const levelData = signal(path("ui", "levelData"), []);
export const selectedIdx = signal(path("ui", "selectedIdx"), -1);

export const levelListHtml = derived(path("ui", "levelListHtml"), () => {
    const data = levelData.get();
    const sel = selectedIdx.get();
    return data.map((level, i) =>
        `<li data-index="${i}" style="cursor:pointer;padding:4px${i === sel ? ';background-color:#1a1a2e' : ''}">${level.name} (${level._builtin ? 'Built-in' : 'Custom'})</li>`
    ).join('');
});

export const importExportText = signal(path("editor", "importExportText"), "");
export const levelNameInput = signal(path("editor", "levelNameInput"), "");
export const creatorRowsInput = signal(path("editor", "creatorRowsInput"), "19");
export const creatorColsInput = signal(path("editor", "creatorColsInput"), "25");
