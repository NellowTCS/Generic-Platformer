import { bindEvent, bindVisibility, bindClass, bindStyle, bindHtml, bindInputValue, derived, path, effect } from '@nisoku/sairin';
import { stateSig, selectedTileSig, isDraggingSig, importExportHidden, levelSelected, selectedIsBuiltIn, activeKeys, levelData, selectedIdx, levelListHtml, importExportText, levelNameInput, creatorRowsInput, creatorColsInput } from './signals.js';
import { els } from './dom.js';
import { debounce } from 'lodash';
import { gsap } from 'gsap';

export class UIManager {
    constructor(game) {
        this.game = game;
        this.setupUI();
    }

    setupUI() {
        bindVisibility(els.menuUI,
            derived(path("ui", "isMenu"), () => stateSig.get() === "menu"));
        bindVisibility(els.levelSelector,
            derived(path("ui", "isLevelSelector"), () => stateSig.get() === "levelSelector"));
        bindVisibility(els.creatorControls,
            derived(path("ui", "isCreator"), () => stateSig.get() === "creator"));
        bindClass(els.body,
            derived(path("ui", "bodyClass"), () => stateSig.get() === "creator" ? "creator-mode" : "game-mode"));

        els.tilePaletteBtns.forEach(btn => {
            const tile = parseInt(btn.getAttribute("data-tile"));
            const palettePath = path("ui", "palette", String(tile));
            bindStyle(btn, "backgroundColor",
                derived(palettePath, () => selectedTileSig.get() === tile ? "#7851a9" : "#533483"));
        });

        bindVisibility(els.importExportArea, derived(path("ui", "importExportVisible"), () => !importExportHidden.get()));
        bindVisibility(els.levelSelectorActions, derived(path("ui", "actionsVisible"), () => levelSelected.get()));
        bindStyle(els.deleteSelectedLevel, "display",
            derived(path("ui", "deleteDisplay"), () => {
                if (!levelSelected.get()) return "none";
                return selectedIsBuiltIn.get() ? "none" : "inline";
            }));

        bindHtml(els.levelList, levelListHtml);

        // Sairin v0.1.2 bindInputValue is one-way only (signal→input); add listener for input→signal
        bindInputValue(els.levelName, levelNameInput);
        bindEvent(els.levelName, "input", (e) => levelNameInput.set(e.target.value));
        bindInputValue(els.creatorRows, creatorRowsInput);
        bindEvent(els.creatorRows, "input", (e) => creatorRowsInput.set(e.target.value));
        bindInputValue(els.creatorCols, creatorColsInput);
        bindEvent(els.creatorCols, "input", (e) => creatorColsInput.set(e.target.value));
        bindInputValue(els.importExportArea, importExportText);
        bindEvent(els.importExportArea, "input", (e) => importExportText.set(e.target.value));

        bindEvent(els.doc, "keydown", (e) => {
            activeKeys.set(e.key.toLowerCase(), true);
            const state = stateSig.get();

            // Creator mode shortcuts
            if (state === "creator") {
                if (e.ctrlKey && (e.key === 'z' || e.key === 'Z')) {
                    e.preventDefault();
                    if (this.game.history.undo.length > 0) {
                        this.game.history.redo.push(JSON.parse(JSON.stringify(this.game.level.matrix)));
                        this.game.level.matrix = this.game.history.undo.pop();
                        this.game.adjustCanvasSize();
                    }
                    return;
                }
                if (e.ctrlKey && (e.key === 's' || e.key === 'S')) {
                    e.preventDefault();
                    this.game.level.name = levelNameInput.get() || "Unnamed Level";
                    if (this.game.levelManager.validateLevel(this.game.level.matrix)) {
                        this.game.levelManager.saveLevel(this.game.level.name, this.game.level.matrix);
                    } else {
                        alert("Level must have a start (P) and finish position!");
                    }
                    return;
                }
                if (e.key === '0' || e.key === '`') {
                    selectedTileSig.set(0);
                    return;
                }
                const tileNum = parseInt(e.key);
                if (tileNum >= 1 && tileNum <= 6) {
                    selectedTileSig.set(tileNum);
                    return;
                }
            }

            // Escape: go back from creator or selector to menu
            if (e.key === 'Escape') {
                if (state === "creator" || state === "levelSelector") {
                    this.game.setState("menu");
                }
            }
        });
        bindEvent(els.doc, "keyup", (e) => { activeKeys.delete(e.key.toLowerCase()); });
        bindEvent(els.win, "resize", debounce(() => this.game.adjustCanvasSize(), 100));

        bindEvent(els.tilePalette, "click", (e) => {
            const btn = e.target.closest("[data-tile]");
            if (btn) {
                selectedTileSig.set(parseInt(btn.getAttribute("data-tile")));
            }
        });

        bindEvent(this.game.canvas, "mousedown", (e) => {
            if (e.button !== 0) return;
            isDraggingSig.set(stateSig.get() === "creator");
            if (stateSig.get() === "creator") this.handleCanvasClick(e, true);
        });
        bindEvent(this.game.canvas, "mousemove", (e) => {
            if (isDraggingSig.get()) this.handleCanvasClick(e, false);
        });
        bindEvent(this.game.canvas, "mouseup", () => isDraggingSig.set(false));
        bindEvent(this.game.canvas, "contextmenu", (e) => {
            e.preventDefault();
            if (stateSig.get() === "creator") this.handleCanvasClick(e, true, 0);
        });

        bindEvent(els.startGame, "click", () => {
            this.game.currentLevelIndex = 0;
            this.game.loadLevelByIndex(0);
        });

        bindEvent(els.loadGame, "click", async () => {
            const progress = await this.game.loadProgress();
            if (progress) {
                this.game.score = progress.score;
                this.game.player.lives = progress.lives;
                this.game.level.name = progress.levelName;
                await this.game.levelManager.loadLevel(progress.levelName, this.game.level);
                this.game.adjustCanvasSize();
                this.game.player.setStartPosition(this.game.level.matrix, this.game.tileSize.game);
                this.game.setState("game");
            } else {
                alert("No saved progress found!");
            }
        });

        bindEvent(els.levelSelect, "click", () => this.game.setState("levelSelector"));
        bindEvent(els.openCreator, "click", () => {
            this.game.setState("creator");
            this.game.history.undo = [];
            this.game.history.redo = [];
        });
        bindEvent(els.backToMenuFromSelector, "click", () => this.game.setState("menu"));
        bindEvent(els.backToMenuFromCreator, "click", () => this.game.setState("menu"));

        bindEvent(els.playSelectedLevel, "click", () => {
            if (this.game.selectedLevel) {
                this.game.level.matrix = JSON.parse(JSON.stringify(this.game.selectedLevel.matrix));
                this.game.level.name = this.game.selectedLevel.name;
                this.game.adjustCanvasSize();
                this.game.resetGameState();
                this.game.player.setStartPosition(this.game.level.matrix, this.game.tileSize.game);
                this.game.setState("game");
                this.game.score = 0;
                this.game.player.lives = 3;
            }
        });

        bindEvent(els.editSelectedLevel, "click", () => {
            if (this.game.selectedLevel) {
                this.game.level.matrix = JSON.parse(JSON.stringify(this.game.selectedLevel.matrix));
                this.game.level.name = this.game.selectedLevel.name;
                this.game.setState("creator");
                this.game.history.undo = [];
                this.game.history.redo = [];
            }
        });

        bindEvent(els.deleteSelectedLevel, "click", async () => {
            if (this.game.selectedLevel && !this.game.selectedLevel._builtin) {
                if (confirm(`Delete ${this.game.selectedLevel.name}?`)) {
                    await this.game.levelManager.deleteLevel(this.game.selectedLevel.name);
                    this.game.populateLevelList();
                }
            }
        });

        bindEvent(els.resizeLevel, "click", () => {
            const rows = Math.min(50, Math.max(5, parseInt(creatorRowsInput.get()) || 19));
            const cols = Math.min(50, Math.max(5, parseInt(creatorColsInput.get()) || 25));
            this.game.history.undo.push(JSON.parse(JSON.stringify(this.game.level.matrix)));
            this.game.history.redo = [];
            const newMatrix = Array(rows).fill().map(() => Array(cols).fill(0));
            for (let r = 0; r < Math.min(rows, this.game.level.matrix.length); r++) {
                for (let c = 0; c < Math.min(cols, this.game.level.matrix[0].length); c++) {
                    newMatrix[r][c] = this.game.level.matrix[r][c] || 0;
                }
            }
            this.game.level.matrix = newMatrix;
            this.game.adjustCanvasSize();
        });

        bindEvent(els.undoEdit, "click", () => {
            if (this.game.history.undo.length > 0) {
                this.game.history.redo.push(JSON.parse(JSON.stringify(this.game.level.matrix)));
                this.game.level.matrix = this.game.history.undo.pop();
                this.game.adjustCanvasSize();
            }
        });

        bindEvent(els.redoEdit, "click", () => {
            if (this.game.history.redo.length > 0) {
                this.game.history.undo.push(JSON.parse(JSON.stringify(this.game.level.matrix)));
                this.game.level.matrix = this.game.history.redo.pop();
                this.game.adjustCanvasSize();
            }
        });

        bindEvent(els.saveLevel, "click", async () => {
            this.game.level.name = levelNameInput.get() || "Unnamed Level";
            if (!this.game.levelManager.validateLevel(this.game.level.matrix)) {
                alert("Level must have a start (P) and finish position!");
                return;
            }
            await this.game.levelManager.saveLevel(this.game.level.name, this.game.level.matrix);
            alert(`Level saved as: ${this.game.level.name}`);
        });

        bindEvent(els.exportLevel, "click", () => {
            importExportText.set(JSON.stringify({ name: this.game.level.name, matrix: this.game.level.matrix }));
            importExportHidden.set(false);
        });

        bindEvent(els.importLevel, "click", () => {
            importExportHidden.set(false);
            if (importExportText.get()) {
                try {
                    const data = JSON.parse(importExportText.get());
                    if (data.name && data.matrix) {
                        if (!this.game.levelManager.validateLevel(data.matrix)) {
                            alert("Imported level must have a start (P) and finish position!");
                            return;
                        }
                        this.game.level.name = data.name;
                        this.game.level.matrix = data.matrix;
                        levelNameInput.set(this.game.level.name);
                        creatorRowsInput.set(String(this.game.level.matrix.length));
                        creatorColsInput.set(String(this.game.level.matrix[0].length));
                        this.game.adjustCanvasSize();
                        this.game.history.undo = [];
                        this.game.history.redo = [];
                        alert("Level imported successfully");
                    }
                } catch (e) {
                    alert("Invalid level data");
                }
            }
        });

        bindEvent(els.levelList, "click", (e) => {
            const li = e.target.closest("li");
            if (!li) return;
            const idx = parseInt(li.dataset.index);
            const data = levelData.get();
            if (idx >= 0 && idx < data.length) {
                this.game.selectedLevel = data[idx];
                selectedIdx.set(idx);
                levelSelected.set(true);
                selectedIsBuiltIn.set(data[idx]._builtin);
            }
        });

        effect(() => {
            stateSig.get();
            requestAnimationFrame(() => {
                const panels = [els.menuUI, els.levelSelector, els.creatorControls];
                const active = panels.find(el => !el.hasAttribute('hidden'));
                if (active) {
                    const card = active.querySelector('saz-card');
                    if (card) {
                        gsap.fromTo(card,
                            { opacity: 0, y: 12, scale: 0.97 },
                            { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: 'power3.out', clearProps: 'opacity,y,scale' }
                        );
                        const btns = card.querySelectorAll('saz-button');
                        gsap.fromTo(btns,
                            { opacity: 0, y: 8 },
                            { opacity: 1, y: 0, duration: 0.3, stagger: 0.04, ease: 'power2.out', clearProps: 'opacity,y' }
                        );
                    }
                }
            });
        });

        gsap.to('#canvasFrame', {
            boxShadow: '0 0 40px rgba(233,69,96,0.3), inset 0 0 60px rgba(0,0,0,0.3)',
            duration: 3,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut'
        });
    }

    handleCanvasClick(e, pushUndo, tileOverride) {
        if (stateSig.get() !== "creator") return;
        const rect = this.game.canvas.getBoundingClientRect();
        const col = Math.floor((e.clientX - rect.left + window.scrollX) / this.game.tileSize.creator);
        const row = Math.floor((e.clientY - rect.top + window.scrollY) / this.game.tileSize.creator);
        if (row >= 0 && row < this.game.level.matrix.length && col >= 0 && col < this.game.level.matrix[0].length) {
            if (pushUndo) {
                this.game.history.undo.push(JSON.parse(JSON.stringify(this.game.level.matrix)));
                this.game.history.redo = [];
            }
            this.game.level.matrix[row][col] = tileOverride !== undefined ? tileOverride : selectedTileSig.get();
        }
    }
}
