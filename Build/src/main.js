import { Application } from 'pixi.js';
import { AudioManager } from './audioManager.js';
import { Player } from './player.js';
import { LevelManager } from './levelManager.js';
import { PixiRenderer } from './pixiRenderer.js';
import { UIManager } from './uiManager.js';
import { PhysicsManager } from './physicsManager.js';
import { stateSig, scoreSig, selectedTileSig, isDraggingSig, levelSelected, selectedIsBuiltIn, activeKeys, levelData, selectedIdx, levelNameInput, creatorRowsInput, creatorColsInput } from './signals.js';
import { els } from './dom.js';
import { initSazami, compileAllPanels } from './ui-sakko.js';
import { BUILT_IN_LEVELS } from './levels.js';

// Initialize Sazami UI (theme + compile panels)
initSazami();
compileAllPanels();

// Game constants
export const FIXED_WINDOW_WIDTH = 640; // 800 * 0.8
export const FIXED_WINDOW_HEIGHT = 480; // 600 * 0.8

class Game {
    get state() { return stateSig.get(); }
    set state(v) { stateSig.set(v); }
    get score() { return scoreSig.get(); }
    set score(v) { scoreSig.set(v); }
    get selectedTile() { return selectedTileSig.get(); }
    set selectedTile(v) { selectedTileSig.set(v); }
    get isDragging() { return isDraggingSig.get(); }
    set isDragging(v) { isDraggingSig.set(v); }

    constructor() {
        this.app = null;
        this.canvas = null;
        this.audio = new AudioManager();
        this.tileSize = { game: 0, creator: 32 }; // 40 * 0.8
        this.level = { matrix: [], name: "Default Level" };
        this.history = { undo: [], redo: [] };
        this.player = new Player();
        this.physics = null; // Will be initialized after canvas is ready
        this.currentLevelIndex = 0;
        this.levelCompleted = false;
        this.isDead = false;
        this.setupConstants();
        this.builtInLevels = BUILT_IN_LEVELS;
        this.initializeDB();
    }

    setupConstants() {
        this.FIXED_WINDOW_WIDTH = FIXED_WINDOW_WIDTH;
        this.FIXED_WINDOW_HEIGHT = FIXED_WINDOW_HEIGHT;
        this.score = 0;
        this.camera = { x: 0, y: 0 };
        this.elapsedTime = 0;
        this.invincibleTimer = 0;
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
                canvas: els.gameCanvas,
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
            
            const lvl = this.builtInLevels[0];
            this.level.matrix = JSON.parse(JSON.stringify(lvl.matrix));
            this.level.name = lvl.name;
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
        activeKeys.clear();
        if (this.physics) {
            this.physics.resetPlayer();
        }
    }

    updateGame(deltaTime) {
        if (this.physics) {
            this.elapsedTime += deltaTime;
            if (this.invincibleTimer > 0) this.invincibleTimer -= deltaTime;

            this.physics.handlePlayerInput(activeKeys);
            this.physics.update();
            this.updateCamera();
        }
    }

    handlePlayerDeath() {
        if (this.invincibleTimer > 0 || this.isDead) return;
        this.isDead = true;
        this.player.lives--;
        this.audio.play("death");
        this.renderer.spawnParticles(
            this.player.x + this.player.width / 2,
            this.player.y + this.player.height / 2,
            "#e94560", 16);
        if (this.player.lives <= 0) {
            alert("Game Over! Final Score: " + this.score);
            this.setState("menu");
        } else {
            this.resetGameState();
            this.player.setStartPosition(this.level.matrix, this.tileSize.game);
            if (this.physics) {
                this.physics.setPlayerPosition(this.player.x, this.player.y);
            }
            this.invincibleTimer = 1.5;
            this.isDead = false;
        }
    }

    handleLevelComplete() {
        if (this.levelCompleted) return;
        this.levelCompleted = true;
        this.audio.play("win");
        this.renderer.spawnParticles(this.player.x + this.player.width / 2, this.player.y + this.player.height / 2, "#54e346", 20);

        const nextIdx = this.currentLevelIndex + 1;
        if (nextIdx < this.builtInLevels.length) {
            setTimeout(() => {
                this.loadLevelByIndex(nextIdx);
            }, 500);
        } else {
            setTimeout(() => {
                alert("You beat all levels! Final Score: " + this.score);
                this.setState("menu");
            }, 500);
        }
    }

    handleCoinCollect(coinBody) {
        if (coinBody.gridPosition) {
            const { r, c } = coinBody.gridPosition;
            const coinX = c * this.tileSize.game + this.tileSize.game / 2;
            const coinY = r * this.tileSize.game + this.tileSize.game / 2;
            this.renderer.spawnParticles(coinX, coinY, "#ffcb77", 8);
            this.level.matrix[r][c] = 0;
        }
        this.score += 10;
        this.audio.play("coin");
    }

    loadLevelByIndex(idx) {
        this.currentLevelIndex = idx;
        this.levelCompleted = false;
        this.isDead = false;
        const lvl = this.builtInLevels[idx];
        this.level.matrix = JSON.parse(JSON.stringify(lvl.matrix));
        this.level.name = lvl.name;
        this.player.setStartPosition(this.level.matrix, this.tileSize.game);
        this.score = 0;
        this.player.lives = 3;
        this.elapsedTime = 0;
        this.invincibleTimer = 0;
        this.setState("game");
    }

    updateCamera() {
        this.camera.x = Math.max(0, Math.min(this.player.x - this.canvas.width / 2,
            this.level.matrix[0].length * this.tileSize.game - this.canvas.width));
        this.camera.y = Math.max(0, Math.min(this.player.y - this.canvas.height / 2,
            this.level.matrix.length * this.tileSize.game - this.canvas.height));
    }

    renderGame() {
        this.renderer.renderGame(this.level, this.player, this.camera, this.tileSize.game, this.score, this.player.lives, this.elapsedTime, this.invincibleTimer > 0);
    }

    renderCreator() {
        this.renderer.renderCreator(this.level, this.tileSize.creator);
    }

    gameLoop(timestamp) {
        requestAnimationFrame((ts) => this.gameLoop(ts));

        if (!this.lastFrame) this.lastFrame = timestamp;
        const deltaTime = (timestamp - this.lastFrame) / 1000;
        this.lastFrame = timestamp;

        if (!this.renderer) return;

        this.renderer.updateParticles(deltaTime);

        switch (this.state) {
            case "game":
                this.updateGame(deltaTime);
                this.renderGame();
                break;
            case "creator":
                this.renderCreator();
                break;
        }
    }

    setState(newState) {
        this.state = newState;
        this.levelCompleted = false;
        this.isDead = false;
        this.resetGameState();
        this.adjustCanvasSize();
        if (newState !== "game" && newState !== "creator" && this.renderer) {
            this.renderer.uiText.text = '';
        }
        if (newState === "levelSelector") this.populateLevelList();
        if (newState === "creator") {
            creatorRowsInput.set(String(this.level.matrix.length));
            creatorColsInput.set(String(this.level.matrix[0].length));
            levelNameInput.set(this.level.name);
        }
        if (newState === "game" && this.physics) {
            this.initializePhysics();
        }
    }

    async saveProgress() {
        const tx = this.db.transaction("progress", "readwrite");
        const store = tx.objectStore("progress");
        await new Promise((resolve, reject) => {
            const req = store.put({
                id: "gameProgress",
                score: this.score,
                lives: this.player.lives,
                levelName: this.level.name
            });
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    }

    async loadProgress() {
        const tx = this.db.transaction("progress", "readonly");
        const store = tx.objectStore("progress");
        return await new Promise((resolve, reject) => {
            const req = store.get("gameProgress");
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    populateLevelList() {
        this.selectedLevel = null;
        selectedIdx.set(-1);
        levelSelected.set(false);
        selectedIsBuiltIn.set(false);

        const builtIn = this.builtInLevels.map(l => ({ ...l, _builtin: true }));

        const tx = this.db.transaction("levels", "readonly");
        const store = tx.objectStore("levels");
        const req = store.getAll();
        req.onsuccess = () => {
            const custom = req.result.map(l => ({ ...l, _builtin: false }));
            levelData.set([...builtIn, ...custom]);
        };
    }
}

const game = new Game();
game.gameLoop(performance.now());
