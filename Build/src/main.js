import { Application } from 'pixi.js';
import { AudioManager } from './audioManager.js';
import { Player } from './player.js';
import { LevelManager } from './levelManager.js';
import { PixiRenderer } from './pixiRenderer.js';
import { UIManager } from './uiManager.js';
import { PhysicsManager } from './physicsManager.js';

// Game constants
export const FIXED_WINDOW_WIDTH = 640; // 800 * 0.8
export const FIXED_WINDOW_HEIGHT = 480; // 600 * 0.8

class Game {
    constructor() {
        this.state = "menu";
        this.app = null;
        this.canvas = null;
        this.audio = new AudioManager();
        this.tileSize = { game: 0, creator: 32 }; // 40 * 0.8
        this.level = { matrix: [], name: "Default Level" };
        this.history = { undo: [], redo: [] };
        this.player = new Player();
        this.physics = null; // Will be initialized after canvas is ready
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
            
            // Initialize PixiJS application
            this.app = new Application();
            await this.app.init({
                canvas: document.getElementById("gameCanvas"),
                width: this.FIXED_WINDOW_WIDTH,
                height: this.FIXED_WINDOW_HEIGHT,
                background: '#16213e'
            });
            this.canvas = this.app.canvas;

            // Initialize class instances after DB is ready
            this.levelManager = new LevelManager(this.db);
            this.renderer = new PixiRenderer(this.app);
            this.uiManager = new UIManager(this);
            this.physics = new PhysicsManager(this.canvas, this);
            
            await this.levelManager.loadDefaultLevel(this.builtInLevels, this.level);
            this.adjustCanvasSize();
            this.resetGameState();
            this.player.setStartPosition(this.level.matrix, this.tileSize.game);
            this.initializePhysics();
        } catch (error) {
            console.error("Database initialization failed:", error);
        }
    }

    adjustCanvasSize() {
        const cols = this.level.matrix[0]?.length || 25;
        const rows = this.level.matrix.length || 19;

        let width, height;
        if (this.state === "game" || this.state === "menu" || this.state === "levelSelector") {
            this.tileSize.game = Math.min(this.FIXED_WINDOW_WIDTH / 20, this.FIXED_WINDOW_HEIGHT / 15);
            width = this.FIXED_WINDOW_WIDTH;
            height = this.FIXED_WINDOW_HEIGHT;
        } else if (this.state === "creator") {
            width = this.tileSize.creator * cols;
            height = this.tileSize.creator * rows;
        }

        if (this.app) {
            this.app.renderer.resize(width, height);
        }

        this.player.width = this.tileSize.game * 0.9;
        this.player.height = this.tileSize.game * 0.9;
    }

    initializePhysics() {
        if (this.physics) {
            this.physics.createLevel(this.level.matrix, this.tileSize.game);
            this.physics.createPlayer(this.player.x, this.player.y, this.player.width, this.player.height);
        }
    }

    resetGameState() {
        this.player.resetState();
        this.keys.clear();
        if (this.physics) {
            this.physics.resetPlayer();
        }
    }

    updateGame(deltaTime) {
        if (this.physics) {
            // Handle input through physics manager
            this.physics.handlePlayerInput(this.keys);
            
            // Update physics simulation
            this.physics.update();
            
            // Update camera and check for level completion/collection
            this.updateCamera();
        }
    }

    // Callback methods for physics manager
    handlePlayerDeath() {
        this.player.lives--;
        this.audio.play("death");
        if (this.player.lives <= 0) {
            alert("Game Over! Final Score: " + this.score);
            this.setState("menu");
        } else {
            this.resetGameState();
            this.player.setStartPosition(this.level.matrix, this.tileSize.game);
            if (this.physics) {
                this.physics.setPlayerPosition(this.player.x, this.player.y);
            }
        }
    }

    handleLevelComplete() {
        this.audio.play("win");
        alert("Level Completed! Score: " + this.score);
        this.setState("menu");
    }

    handleCoinCollect(coinBody) {
        if (coinBody.gridPosition) {
            const { r, c } = coinBody.gridPosition;
            this.level.matrix[r][c] = 0;
        }
        this.score += 10;
        this.audio.play("coin");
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
        this.renderer.renderGame(this.level, this.player, this.camera, this.tileSize.game, this.score, this.player.lives);
    }

    renderCreator() {
        this.renderer.renderCreator(this.level, this.tileSize.creator);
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
        if (newState === "game" && this.physics) {
            this.initializePhysics();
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
