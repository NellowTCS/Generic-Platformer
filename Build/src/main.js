import { AudioManager } from './audioManager.js';
import { Player } from './player.js';
import { LevelManager } from './levelManager.js';
import { FIXED_WINDOW_WIDTH, FIXED_WINDOW_HEIGHT } from './utils.js';
import { Renderer } from './renderer.js';
import { UIManager } from './uiManager.js';

class Game {
    constructor() {
        this.state = "menu";
        this.canvas = document.getElementById("gameCanvas");
        this.ctx = this.canvas.getContext("2d");
        this.audio = new AudioManager();
        this.tileSize = { game: 0, creator: 32 }; // 40 * 0.8
        this.level = { matrix: [], name: "Default Level" };
        this.history = { undo: [], redo: [] };
        this.player = new Player();
        this.setupConstants();
        this.selectedTile = 1;
        this.isDragging = false;
        this.builtInLevels = [{
            name: "Level 1",
            matrix: Array(19).fill().map(() => Array(25).fill(0))
        }];
        this.initializeDB();
    }

    setupConstants() {
        this.FIXED_WINDOW_WIDTH = FIXED_WINDOW_WIDTH;
        this.FIXED_WINDOW_HEIGHT = FIXED_WINDOW_HEIGHT;
        this.keys = new Set();
        this.score = 0;
        this.camera = { x: 0, y: 0 };
    }

    async initializeDB() {
        try {
            this.db = await new Promise((resolve, reject) => {
                const request = indexedDB.open("PlatformerLevels", 2);
                request.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains("levels")) {
                        db.createObjectStore("levels", { keyPath: "name" });
                    }
                    if (!db.objectStoreNames.contains("progress")) {
                        db.createObjectStore("progress", { keyPath: "id" });
                    }
                };
                request.onsuccess = (e) => resolve(e.target.result);
                request.onerror = (e) => reject(e);
            });
            
            // Initialize class instances after DB is ready
            this.levelManager = new LevelManager(this.db);
            this.renderer = new Renderer(this.ctx);
            this.uiManager = new UIManager(this);
            
            await this.levelManager.loadDefaultLevel(this.builtInLevels, this.level);
            this.adjustCanvasSize();
            this.resetGameState();
            this.player.setStartPosition(this.level.matrix, this.tileSize.game);
        } catch (error) {
            console.error("Database initialization failed:", error);
        }
    }

    adjustCanvasSize() {
        const cols = this.level.matrix[0]?.length || 25;
        const rows = this.level.matrix.length || 19;

        if (this.state === "game" || this.state === "menu" || this.state === "levelSelector") {
            this.tileSize.game = Math.min(this.FIXED_WINDOW_WIDTH / 20, this.FIXED_WINDOW_HEIGHT / 15);
            this.canvas.width = this.FIXED_WINDOW_WIDTH;
            this.canvas.height = this.FIXED_WINDOW_HEIGHT;
        } else if (this.state === "creator") {
            this.canvas.width = this.tileSize.creator * cols;
            this.canvas.height = this.tileSize.creator * rows;
        }

        this.player.width = this.tileSize.game * 0.9;
        this.player.height = this.tileSize.game * 0.9;
    }

    resetGameState() {
        this.player.resetState();
        this.keys.clear();
    }

    updateGame(deltaTime) {
        const speed = this.player.speed * deltaTime * 60;

        this.player.dx = (this.keys.has("ArrowRight") || this.keys.has("d")) ? speed :
            (this.keys.has("ArrowLeft") || this.keys.has("a")) ? -speed : 0;

        this.player.wallSliding = !this.player.onGround && this.player.dy > 0 && (
            this.checkWallCollision(this.player.x - 1, this.player.y) ||
            this.checkWallCollision(this.player.x + this.player.width + 1, this.player.y)
        );

        if (this.player.wallSliding) {
            this.player.wallDir = this.checkWallCollision(this.player.x - 1, this.player.y) ? -1 : 1;
            this.player.dy = Math.min(this.player.dy, 2);
            this.player.canDoubleJump = true;
        }

        const jumpKeys = this.keys.has("ArrowUp") || this.keys.has("w") || this.keys.has(" ");
        if (jumpKeys && !this.keys.jumpPressed) {
            if (this.player.onGround) {
                this.player.dy = this.player.jumpForce;
                this.player.onGround = false;
                this.player.canDoubleJump = true;
                this.audio.play("jump");
            } else if (this.player.wallSliding) {
                this.player.dy = this.player.wallJumpForceY;
                this.player.dx = this.player.wallJumpForceX * -this.player.wallDir;
                this.player.wallSliding = false;
                this.player.canDoubleJump = true;
                this.audio.play("jump");
            } else if (this.player.canDoubleJump) {
                this.player.dy = this.player.jumpForce * 0.8;
                this.player.canDoubleJump = false;
                this.audio.play("jump");
            }
            this.keys.jumpPressed = true;
        }
        if (!jumpKeys) this.keys.jumpPressed = false;

        this.player.dy += this.player.gravity * deltaTime * 60;
        this.player.dy = Math.min(this.player.dy, this.player.maxFallSpeed);

        const steps = Math.ceil(Math.max(Math.abs(this.player.dx), Math.abs(this.player.dy)));
        for (let i = 0; i < steps; i++) {
            const stepX = this.player.dx / steps;
            const stepY = this.player.dy / steps;

            if (!this.checkCollision(this.player.x + stepX, this.player.y)) {
                this.player.x += stepX;
            } else {
                this.player.dx = 0;
                this.player.wallSliding = false;
            }

            if (!this.checkCollision(this.player.x, this.player.y + stepY)) {
                this.player.y += stepY;
                this.player.onGround = false;
            } else {
                this.player.dy = 0;
                if (stepY > 0) {
                    this.player.onGround = true;
                    this.player.canDoubleJump = true;
                }
                this.player.wallSliding = false;
            }
        }

        this.updateCamera();
        this.checkTileInteractions();
    }

    checkCollision(x, y) {
        const corners = [
            [x, y],
            [x + this.player.width, y],
            [x, y + this.player.height],
            [x + this.player.width, y + this.player.height]
        ];

        return corners.some(([px, py]) => {
            const col = Math.floor(px / this.tileSize.game);
            const row = Math.floor(py / this.tileSize.game);
            return this.isSolidTile(row, col);
        });
    }

    checkWallCollision(x, y) {
        const col = Math.floor(x / this.tileSize.game);
        const row = Math.floor(y / this.tileSize.game);
        return this.isSolidTile(row, col);
    }

    isSolidTile(row, col) {
        if (row < 0 || row >= this.level.matrix.length ||
            col < 0 || col >= this.level.matrix[0].length) {
            return true;
        }
        return this.level.matrix[row][col] === 1;
    }

    checkTileInteractions() {
        const playerTiles = [
            [Math.floor(this.player.x / this.tileSize.game), Math.floor(this.player.y / this.tileSize.game)],
            [Math.floor((this.player.x + this.player.width) / this.tileSize.game), Math.floor((this.player.y + this.player.height) / this.tileSize.game)]
        ];

        for (let [c, r] of playerTiles) {
            if (r < 0 || r >= this.level.matrix.length || c < 0 || c >= this.level.matrix[0].length) continue;
            const tile = this.level.matrix[r][c];
            if (tile === 2 || tile === 3) {
                this.player.lives--;
                this.audio.play("death");
                if (this.player.lives <= 0) {
                    alert("Game Over! Final Score: " + this.score);
                    this.setState("menu");
                } else {
                    this.resetGameState();
                    this.player.setStartPosition(this.level.matrix, this.tileSize.game);
                }
            } else if (tile === 5) {
                this.level.matrix[r][c] = 0;
                this.score += 10;
                this.audio.play("coin");
            } else if (tile === 4) {
                this.audio.play("win");
                alert("Level Completed! Score: " + this.score);
                this.setState("menu");
            }
        }
    }

    updateCamera() {
        this.camera.x = Math.max(0, Math.min(this.player.x - this.canvas.width / 2,
            this.level.matrix[0].length * this.tileSize.game - this.canvas.width));
        this.camera.y = Math.max(0, Math.min(this.player.y - this.canvas.height / 2,
            this.level.matrix.length * this.tileSize.game - this.canvas.height));
    }

    renderGame() {
        this.renderer.renderGame(this.canvas, this.level, this.player, this.camera, this.tileSize.game, this.score, this.player.lives);
    }

    renderCreator() {
        this.renderer.renderCreator(this.canvas, this.level, this.tileSize.creator);
    }

    renderTile(tile, x, y, size) {
        this.renderer.renderTile(tile, x, y, size);
    }

    gameLoop(timestamp) {
        if (!this.lastFrame) this.lastFrame = timestamp;
        const deltaTime = (timestamp - this.lastFrame) / 1000;
        this.lastFrame = timestamp;

        switch (this.state) {
            case "game":
                this.updateGame(deltaTime);
                this.renderGame();
                break;
            case "creator":
                this.renderCreator();
                break;
        }

        requestAnimationFrame((ts) => this.gameLoop(ts));
    }

    setState(newState) {
        this.state = newState;
        this.resetGameState();
        document.getElementById("menuUI").style.display = newState === "menu" ? "block" : "none";
        document.getElementById("levelSelector").style.display = newState === "levelSelector" ? "block" : "none";
        document.getElementById("creatorControls").style.display = newState === "creator" ? "block" : "none";
        document.body.className = newState === "creator" ? "creator-mode" : "game-mode";
        this.adjustCanvasSize();
        if (newState === "levelSelector") this.populateLevelList();
        if (newState === "creator") {
            document.getElementById("creatorRows").value = this.level.matrix.length;
            document.getElementById("creatorCols").value = this.level.matrix[0].length;
            document.getElementById("levelName").value = this.level.name;
        }
    }

    async saveProgress() {
        const tx = this.db.transaction("progress", "readwrite");
        const store = tx.objectStore("progress");
        await store.put({
            id: "gameProgress",
            score: this.score,
            lives: this.player.lives,
            levelName: this.level.name
        });
    }

    async loadProgress(callback) {
        const tx = this.db.transaction("progress", "readonly");
        const store = tx.objectStore("progress");
        const req = store.get("gameProgress");
        req.onsuccess = () => callback(req.result);
        req.onerror = () => callback(null);
    }

    async populateLevelList() {
        const levelList = document.getElementById("levelList");
        const actions = document.getElementById("levelSelectorActions");
        levelList.innerHTML = "";
        this.selectedLevel = null;
        actions.style.display = "none";

        this.builtInLevels.forEach(level => this.addLevelToList(level, true));

        const tx = this.db.transaction("levels", "readonly");
        const store = tx.objectStore("levels");
        const req = store.getAll();
        req.onsuccess = () => {
            req.result.forEach(level => this.addLevelToList(level, false));
        };
    }

    addLevelToList(level, isBuiltIn) {
        const levelList = document.getElementById("levelList");
        const li = document.createElement("li");
        li.textContent = `${level.name} (${isBuiltIn ? 'Built-in' : 'Custom'})`;
        li.style.cursor = "pointer";
        li.style.padding = "4px"; // 5 * 0.8
        li.addEventListener("click", () => {
            this.selectedLevel = level;
            levelList.querySelectorAll("li").forEach(l => l.style.backgroundColor = "");
            li.style.backgroundColor = "#1a1a2e";
            document.getElementById("levelSelectorActions").style.display = "block";
            document.getElementById("deleteSelectedLevel").style.display = isBuiltIn ? "none" : "inline";
        });
        levelList.appendChild(li);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const game = new Game();
    game.gameLoop(performance.now());
});
