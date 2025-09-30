export class Renderer {
    constructor(ctx) {
        this.ctx = ctx;
    }

    renderTile(tile, x, y, size) {
        switch (tile) {
            case 1: this.ctx.fillStyle = "#134f98ff"; this.ctx.fillRect(x, y, size, size); break;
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

    renderGame(canvas, level, player, camera, tileSize, score, lives) {
        this.ctx.fillStyle = "#16213e";
        this.ctx.fillRect(0, 0, canvas.width, canvas.height);

        const startCol = Math.floor(camera.x / tileSize);
        const endCol = Math.min(startCol + Math.ceil(canvas.width / tileSize) + 1, level.matrix[0].length);
        const startRow = Math.floor(camera.y / tileSize);
        const endRow = Math.min(startRow + Math.ceil(canvas.height / tileSize) + 1, level.matrix.length);

        for (let row = startRow; row < endRow; row++) {
            for (let col = startCol; col < endCol; col++) {
                this.renderTile(level.matrix[row][col],
                    col * tileSize - camera.x,
                    row * tileSize - camera.y,
                    tileSize);
            }
        }

        this.ctx.fillStyle = "#ffcb77";
        this.ctx.fillRect(player.x - camera.x, player.y - camera.y,
            player.width, player.height);

        this.ctx.fillStyle = "#54e346";
        this.ctx.font = "16px sans-serif"; // 20 * 0.8
        this.ctx.fillText(`Score: ${score} | Lives: ${lives}`, 8, 24); // 10 * 0.8, 30 * 0.8
    }

    renderCreator(canvas, level, tileSize) {
        this.ctx.fillStyle = "#16213e";
        this.ctx.fillRect(0, 0, canvas.width, canvas.height);

        for (let row = 0; row < level.matrix.length; row++) {
            for (let col = 0; col < level.matrix[0].length; col++) {
                this.renderTile(level.matrix[row][col],
                    col * tileSize,
                    row * tileSize,
                    tileSize - 1);
                this.ctx.strokeStyle = "#e94560";
                this.ctx.strokeRect(col * tileSize, row * tileSize,
                    tileSize, tileSize);
            }
        }
    }
}