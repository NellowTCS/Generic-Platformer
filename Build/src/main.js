class AudioManager {
    constructor() {
        this.sounds = {
            jump: new Audio('/Sounds/Soundeffects/jump.mp3'),
            coin: new Audio('/Sounds/Soundeffects/coin.mp3'),
            death: new Audio('/Sounds/Soundeffects/death.mp3'),
            win: new Audio('/Sounds/Soundeffects/win.mp3')
        };
        Object.values(this.sounds).forEach(sound => {
            sound.volume = 0.5;
            sound.preload = 'auto';
        });
    }

    play(soundName) {
        const sound = this.sounds[soundName];
        if (sound) {
            sound.currentTime = 0;
            sound.play().catch(e => console.log('Audio play failed:', e));
        }
    }
}

class Game {
    constructor() {
        this.state = "menu";
        this.canvas = document.getElementById("gameCanvas");
        this.ctx = this.canvas.getContext("2d");
        this.audio = new AudioManager();
        this.tileSize = { game: 0, creator: 32 }; // 40 * 0.8
        this.level = { matrix: [], name: "Default Level" };
        this.history = { undo: [], redo: [] };
        this.player = this.initializePlayer();
        this.setupConstants();
        this.selectedTile = 1;
        this.isDragging = false;
        this.builtInLevels = [{
            name: "Level 1",
            matrix: Array(19).fill().map(() => Array(25).fill(0))
        }];
        this.initializeDB();
        this.bindEvents();
        this.setupUI();
    }

    initializePlayer() {
        return {
            x: 0, y: 0,
            width: 0, height: 0,
            dx: 0, dy: 0,
            speed: 5,
            jumpForce: -15,
            wallJumpForceX: 8,
            wallJumpForceY: -12,
            gravity: 0.6,
            maxFallSpeed: 15,
            onGround: false,
            wallSliding: false,
            wallDir: 0,
            canDoubleJump: false,
            lives: 3,
            checkpoint: null
        };
    }

    setupConstants() {
        this.FIXED_WINDOW_WIDTH = 640; // 800 * 0.8
        this.FIXED_WINDOW_HEIGHT = 480; // 600 * 0.8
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
            await this.loadDefaultLevel();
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

    setPlayerStartPosition() {
        for (let r = 0; r < this.level.matrix.length; r++) {
            for (let c = 0; c < this.level.matrix[0].length; c++) {
                if (this.level.matrix[r][c] === 6) {
                    this.player.x = c * this.tileSize.game;
                    this.player.y = r * this.tileSize.game;
                    return;
                }
            }
        }
        this.player.x = this.tileSize.game * 2;
        this.player.y = this.tileSize.game * (this.level.matrix.length - 2);
    }

    async loadDefaultLevel() {
        this.builtInLevels[0].matrix = this.builtInLevels[0].matrix.map((row, r) =>
            r === 0 || r === 18 ? row.map(() => 1) :
                r === 5 ? row.map((_, c) => c >= 9 && c <= 11 ? 2 : 0) :
                    r === 14 ? row.map((_, c) => c >= 9 && c <= 15 ? 3 : 0) :
                        row.map((_, c) =>
                            c === 0 || c === 24 ? 1 :
                                c === 2 && r === 17 ? 6 :
                                    c === 8 && r === 17 ? 4 :
                                        c === 5 && r === 2 ? 5 : 0
                        )
        );

        this.level.matrix = JSON.parse(JSON.stringify(this.builtInLevels[0].matrix));
        this.level.name = this.builtInLevels[0].name;
        this.adjustCanvasSize();
        this.resetGameState();
        this.setPlayerStartPosition();
    }

    resetGameState() {
        this.player.dx = 0;
        this.player.dy = 0;
        this.player.onGround = false;
        this.player.wallSliding = false;
        this.player.canDoubleJump = false;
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
                    this.setPlayerStartPosition();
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
        this.ctx.fillStyle = "#16213e";
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        const startCol = Math.floor(this.camera.x / this.tileSize.game);
        const endCol = Math.min(startCol + Math.ceil(this.canvas.width / this.tileSize.game) + 1, this.level.matrix[0].length);
        const startRow = Math.floor(this.camera.y / this.tileSize.game);
        const endRow = Math.min(startRow + Math.ceil(this.canvas.height / this.tileSize.game) + 1, this.level.matrix.length);

        for (let row = startRow; row < endRow; row++) {
            for (let col = startCol; col < endCol; col++) {
                this.renderTile(this.level.matrix[row][col],
                    col * this.tileSize.game - this.camera.x,
                    row * this.tileSize.game - this.camera.y,
                    this.tileSize.game);
            }
        }

        this.ctx.fillStyle = "#ffcb77";
        this.ctx.fillRect(this.player.x - this.camera.x, this.player.y - this.camera.y,
            this.player.width, this.player.height);

        this.ctx.fillStyle = "#54e346";
        this.ctx.font = "16px sans-serif"; // 20 * 0.8
        this.ctx.fillText(`Score: ${this.score} | Lives: ${this.player.lives}`, 8, 24); // 10 * 0.8, 30 * 0.8
    }

    renderCreator() {
        this.ctx.fillStyle = "#16213e";
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        for (let row = 0; row < this.level.matrix.length; row++) {
            for (let col = 0; col < this.level.matrix[0].length; col++) {
                this.renderTile(this.level.matrix[row][col],
                    col * this.tileSize.creator,
                    row * this.tileSize.creator,
                    this.tileSize.creator - 1);
                this.ctx.strokeStyle = "#e94560";
                this.ctx.strokeRect(col * this.tileSize.creator, row * this.tileSize.creator,
                    this.tileSize.creator, this.tileSize.creator);
            }
        }
    }

    renderTile(tile, x, y, size) {
        switch (tile) {
            case 1: this.ctx.fillStyle = "#533483"; this.ctx.fillRect(x, y, size, size); break;
            case 2: this.ctx.fillStyle = "#e94560";
                this.ctx.beginPath();
                this.ctx.moveTo(x + size / 2, y);
                this.ctx.lineTo(x, y + size);
                this.ctx.lineTo(x + size, y + size);
                this.ctx.fill(); break;
            case 3: this.ctx.fillStyle = "#ff6b6b"; this.ctx.fillRect(x, y, size, size); break;
            case 4: this.ctx.fillStyle = "#54e346"; this.ctx.fillRect(x, y, size, size); break;
            case 5: this.ctx.fillStyle = "#ffcb77";
                this.ctx.beginPath();
                this.ctx.arc(x + size / 2, y + size / 2, size / 4, 0, Math.PI * 2);
                this.ctx.fill(); break;
            case 6: this.ctx.fillStyle = "#00d4ff"; this.ctx.fillRect(x, y, size, size); break;
        }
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

    bindEvents() {
        document.addEventListener("keydown", (e) => this.keys.add(e.key));
        document.addEventListener("keyup", (e) => this.keys.delete(e.key));
        window.addEventListener("resize", debounce(() => this.adjustCanvasSize(), 100));

        this.canvas.addEventListener("mousedown", (e) => {
            this.isDragging = this.state === "creator";
            if (this.state === "creator") this.handleCanvasClick(e, true);
        });
        this.canvas.addEventListener("mousemove", (e) => {
            if (this.isDragging) this.handleCanvasClick(e, false);
        });
        this.canvas.addEventListener("mouseup", () => this.isDragging = false);
    }

    handleCanvasClick(e, pushUndo) {
        if (this.state !== "creator") return;
        const rect = this.canvas.getBoundingClientRect();
        const col = Math.floor((e.clientX - rect.left + window.scrollX) / this.tileSize.creator);
        const row = Math.floor((e.clientY - rect.top + window.scrollY) / this.tileSize.creator);
        if (row >= 0 && row < this.level.matrix.length && col >= 0 && col < this.level.matrix[0].length) {
            if (pushUndo) {
                this.history.undo.push(JSON.parse(JSON.stringify(this.level.matrix)));
                this.history.redo = [];
            }
            this.level.matrix[row][col] = this.selectedTile;
        }
    }

    validateLevel(matrix) {
        let hasStart = false;
        let hasFinish = false;
        for (let r = 0; r < matrix.length; r++) {
            for (let c = 0; c < matrix[r].length; c++) {
                if (matrix[r][c] === 6) hasStart = true;
                if (matrix[r][c] === 4) hasFinish = true;
            }
        }
        return hasStart && hasFinish;
    }

    setupUI() {
        document.getElementById("startGame").addEventListener("click", () => {
            this.loadDefaultLevel();
            this.setState("game");
            this.score = 0;
            this.player.lives = 3;
        });

        document.getElementById("loadGame").addEventListener("click", () => {
            this.loadProgress(progress => {
                if (progress) {
                    this.score = progress.score;
                    this.player.lives = progress.lives;
                    this.level.name = progress.levelName;
                    this.loadLevel(progress.levelName);
                    this.setState("game");
                } else {
                    alert("No saved progress found!");
                }
            });
        });

        document.getElementById("levelSelect").addEventListener("click", () => {
            this.setState("levelSelector");
        });

        document.getElementById("openCreator").addEventListener("click", () => {
            this.setState("creator");
            this.history.undo = [];
            this.history.redo = [];
        });

        document.getElementById("backToMenuFromSelector").addEventListener("click", () => {
            this.setState("menu");
        });

        document.getElementById("playSelectedLevel").addEventListener("click", () => {
            if (this.selectedLevel) {
                this.level.matrix = JSON.parse(JSON.stringify(this.selectedLevel.matrix));
                this.level.name = this.selectedLevel.name;
                this.adjustCanvasSize();
                this.resetGameState();
                this.setPlayerStartPosition();
                this.setState("game");
                this.score = 0;
                this.player.lives = 3;
            }
        });

        document.getElementById("editSelectedLevel").addEventListener("click", () => {
            if (this.selectedLevel) {
                this.level.matrix = JSON.parse(JSON.stringify(this.selectedLevel.matrix));
                this.level.name = this.selectedLevel.name;
                this.setState("creator");
                this.history.undo = [];
                this.history.redo = [];
            }
        });

        document.getElementById("deleteSelectedLevel").addEventListener("click", () => {
            if (this.selectedLevel && !this.builtInLevels.includes(this.selectedLevel)) {
                if (confirm(`Delete ${this.selectedLevel.name}?`)) {
                    this.deleteLevel(this.selectedLevel.name);
                    this.populateLevelList();
                }
            }
        });

        document.getElementById("resizeLevel").addEventListener("click", () => {
            const rows = Math.min(50, Math.max(5, parseInt(document.getElementById("creatorRows").value)));
            const cols = Math.min(50, Math.max(5, parseInt(document.getElementById("creatorCols").value)));
            this.history.undo.push(JSON.parse(JSON.stringify(this.level.matrix)));
            this.history.redo = [];
            const newMatrix = Array(rows).fill().map(() => Array(cols).fill(0));

            for (let r = 0; r < Math.min(rows, this.level.matrix.length); r++) {
                for (let c = 0; c < Math.min(cols, this.level.matrix[0].length); c++) {
                    newMatrix[r][c] = this.level.matrix[r][c] || 0;
                }
            }
            this.level.matrix = newMatrix;
            this.adjustCanvasSize();
        });

        document.querySelectorAll("#tilePalette button").forEach(btn => {
            btn.addEventListener("click", () => {
                this.selectedTile = parseInt(btn.getAttribute("data-tile"));
                document.querySelectorAll("#tilePalette button").forEach(b => b.style.backgroundColor = "#533483");
                btn.style.backgroundColor = "#7851a9";
            });
        });

        document.getElementById("undoEdit").addEventListener("click", () => {
            if (this.history.undo.length > 0) {
                this.history.redo.push(JSON.parse(JSON.stringify(this.level.matrix)));
                this.level.matrix = this.history.undo.pop();
                this.adjustCanvasSize();
            }
        });

        document.getElementById("redoEdit").addEventListener("click", () => {
            if (this.history.redo.length > 0) {
                this.history.undo.push(JSON.parse(JSON.stringify(this.level.matrix)));
                this.level.matrix = this.history.redo.pop();
                this.adjustCanvasSize();
            }
        });

        document.getElementById("saveLevel").addEventListener("click", () => {
            this.level.name = document.getElementById("levelName").value || "Unnamed Level";
            if (!this.validateLevel(this.level.matrix)) {
                alert("Level must have a start (P) and finish (★) position!");
                return;
            }
            this.saveLevel(this.level.name, this.level.matrix);
            alert(`Level saved as: ${this.level.name}`);
        });

        document.getElementById("exportLevel").addEventListener("click", () => {
            const data = { name: this.level.name, matrix: this.level.matrix };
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
                        if (!this.validateLevel(data.matrix)) {
                            alert("Imported level must have a start (P) and finish (★) position!");
                            return;
                        }
                        this.level.name = data.name;
                        this.level.matrix = data.matrix;
                        document.getElementById("levelName").value = this.level.name;
                        document.getElementById("creatorRows").value = this.level.matrix.length;
                        document.getElementById("creatorCols").value = this.level.matrix[0].length;
                        this.adjustCanvasSize();
                        this.history.undo = [];
                        this.history.redo = [];
                        alert("Level imported successfully");
                    }
                } catch (e) {
                    alert("Invalid level data");
                }
            }
        });

        document.getElementById("backToMenuFromCreator").addEventListener("click", () => {
            this.setState("menu");
        });
    }

    async saveLevel(name, matrix) {
        const tx = this.db.transaction("levels", "readwrite");
        const store = tx.objectStore("levels");
        await store.put({ name, matrix });
    }

    async loadLevel(name) {
        const tx = this.db.transaction("levels", "readonly");
        const store = tx.objectStore("levels");
        const req = store.get(name);
        req.onsuccess = () => {
            if (req.result) {
                this.level.matrix = JSON.parse(JSON.stringify(req.result.matrix));
                this.adjustCanvasSize();
                this.setPlayerStartPosition();
            }
        };
    }

    async deleteLevel(name) {
        const tx = this.db.transaction("levels", "readwrite");
        const store = tx.objectStore("levels");
        await store.delete(name);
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

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

document.addEventListener("DOMContentLoaded", () => {
    const game = new Game();
    game.gameLoop(performance.now());
});
