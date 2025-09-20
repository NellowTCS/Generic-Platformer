import { debounce } from './utils.js';

export class UIManager {
    constructor(game) {
        this.game = game;
        this.bindEvents();
        this.setupUI();
    }

    bindEvents() {
        document.addEventListener("keydown", (e) => this.game.keys.add(e.key));
        document.addEventListener("keyup", (e) => this.game.keys.delete(e.key));
        window.addEventListener("resize", debounce(() => this.game.adjustCanvasSize(), 100));

        this.game.canvas.addEventListener("mousedown", (e) => {
            this.game.isDragging = this.game.state === "creator";
            if (this.game.state === "creator") this.handleCanvasClick(e, true);
        });
        this.game.canvas.addEventListener("mousemove", (e) => {
            if (this.game.isDragging) this.handleCanvasClick(e, false);
        });
        this.game.canvas.addEventListener("mouseup", () => this.game.isDragging = false);
    }

    handleCanvasClick(e, pushUndo) {
        if (this.game.state !== "creator") return;
        const rect = this.game.canvas.getBoundingClientRect();
        const col = Math.floor((e.clientX - rect.left + window.scrollX) / this.game.tileSize.creator);
        const row = Math.floor((e.clientY - rect.top + window.scrollY) / this.game.tileSize.creator);
        if (row >= 0 && row < this.game.level.matrix.length && col >= 0 && col < this.game.level.matrix[0].length) {
            if (pushUndo) {
                this.game.history.undo.push(JSON.parse(JSON.stringify(this.game.level.matrix)));
                this.game.history.redo = [];
            }
            this.game.level.matrix[row][col] = this.game.selectedTile;
        }
    }

    setupUI() {
        document.getElementById("startGame").addEventListener("click", async () => {
            await this.game.levelManager.loadDefaultLevel(this.game.builtInLevels, this.game.level);
            this.game.adjustCanvasSize();
            this.game.resetGameState();
            this.game.player.setStartPosition(this.game.level.matrix, this.game.tileSize.game);
            this.game.setState("game");
            this.game.score = 0;
            this.game.player.lives = 3;
        });

        document.getElementById("loadGame").addEventListener("click", () => {
            this.game.loadProgress(async progress => {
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
        });

        document.getElementById("levelSelect").addEventListener("click", () => {
            this.game.setState("levelSelector");
        });

        document.getElementById("openCreator").addEventListener("click", () => {
            this.game.setState("creator");
            this.game.history.undo = [];
            this.game.history.redo = [];
        });

        document.getElementById("backToMenuFromSelector").addEventListener("click", () => {
            this.game.setState("menu");
        });

        document.getElementById("playSelectedLevel").addEventListener("click", () => {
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

        document.getElementById("editSelectedLevel").addEventListener("click", () => {
            if (this.game.selectedLevel) {
                this.game.level.matrix = JSON.parse(JSON.stringify(this.game.selectedLevel.matrix));
                this.game.level.name = this.game.selectedLevel.name;
                this.game.setState("creator");
                this.game.history.undo = [];
                this.game.history.redo = [];
            }
        });

        document.getElementById("deleteSelectedLevel").addEventListener("click", async () => {
            if (this.game.selectedLevel && !this.game.builtInLevels.includes(this.game.selectedLevel)) {
                if (confirm(`Delete ${this.game.selectedLevel.name}?`)) {
                    await this.game.levelManager.deleteLevel(this.game.selectedLevel.name);
                    this.game.populateLevelList();
                }
            }
        });

        document.getElementById("resizeLevel").addEventListener("click", () => {
            const rows = Math.min(50, Math.max(5, parseInt(document.getElementById("creatorRows").value)));
            const cols = Math.min(50, Math.max(5, parseInt(document.getElementById("creatorCols").value)));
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

        document.querySelectorAll("#tilePalette button").forEach(btn => {
            btn.addEventListener("click", () => {
                this.game.selectedTile = parseInt(btn.getAttribute("data-tile"));
                document.querySelectorAll("#tilePalette button").forEach(b => b.style.backgroundColor = "#533483");
                btn.style.backgroundColor = "#7851a9";
            });
        });

        document.getElementById("undoEdit").addEventListener("click", () => {
            if (this.game.history.undo.length > 0) {
                this.game.history.redo.push(JSON.parse(JSON.stringify(this.game.level.matrix)));
                this.game.level.matrix = this.game.history.undo.pop();
                this.game.adjustCanvasSize();
            }
        });

        document.getElementById("redoEdit").addEventListener("click", () => {
            if (this.game.history.redo.length > 0) {
                this.game.history.undo.push(JSON.parse(JSON.stringify(this.game.level.matrix)));
                this.game.level.matrix = this.game.history.redo.pop();
                this.game.adjustCanvasSize();
            }
        });

        document.getElementById("saveLevel").addEventListener("click", async () => {
            this.game.level.name = document.getElementById("levelName").value || "Unnamed Level";
            if (!this.game.levelManager.validateLevel(this.game.level.matrix)) {
                alert("Level must have a start (P) and finish (★) position!");
                return;
            }
            await this.game.levelManager.saveLevel(this.game.level.name, this.game.level.matrix);
            alert(`Level saved as: ${this.game.level.name}`);
        });

        document.getElementById("exportLevel").addEventListener("click", () => {
            const data = { name: this.game.level.name, matrix: this.game.level.matrix };
            document.getElementById("importExportArea").style.display = "block";
            document.getElementById("importExportArea").value = JSON.stringify(data);
        });

        document.getElementById("importLevel").addEventListener("click", () => {
            const area = document.getElementById("importExportArea");
            area.style.display = "block";
            if (area.value) {
                try {
                    const data = JSON.parse(area.value);
                    if (data.name && data.matrix) {
                        if (!this.game.levelManager.validateLevel(data.matrix)) {
                            alert("Imported level must have a start (P) and finish (★) position!");
                            return;
                        }
                        this.game.level.name = data.name;
                        this.game.level.matrix = data.matrix;
                        document.getElementById("levelName").value = this.game.level.name;
                        document.getElementById("creatorRows").value = this.game.level.matrix.length;
                        document.getElementById("creatorCols").value = this.game.level.matrix[0].length;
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

        document.getElementById("backToMenuFromCreator").addEventListener("click", () => {
            this.game.setState("menu");
        });
    }
}