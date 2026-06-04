import { Graphics, Text, TextStyle } from 'pixi.js';

export class PixiRenderer {
    constructor(app) {
        this.app = app;

        this.gameGfx = new Graphics();
        this.creatorGfx = new Graphics();

        this.uiText = new Text({
            text: '',
            style: new TextStyle({
                fontFamily: 'monospace',
                fontSize: 16,
                fill: '#54e346'
            })
        });
        this.uiText.x = 8;
        this.uiText.y = 4;

        app.stage.addChild(this.gameGfx);
        app.stage.addChild(this.creatorGfx);
        app.stage.addChild(this.uiText);

        this.creatorGfx.visible = false;
    }

    renderGame(level, player, camera, tileSize, score, lives) {
        this.gameGfx.visible = true;
        this.creatorGfx.visible = false;

        const gfx = this.gameGfx;
        gfx.clear();

        const width = this.app.screen.width;
        const height = this.app.screen.height;

        const startCol = Math.floor(camera.x / tileSize);
        const endCol = Math.min(startCol + Math.ceil(width / tileSize) + 1, level.matrix[0].length);
        const startRow = Math.floor(camera.y / tileSize);
        const endRow = Math.min(startRow + Math.ceil(height / tileSize) + 1, level.matrix.length);

        for (let row = startRow; row < endRow; row++) {
            for (let col = startCol; col < endCol; col++) {
                this.drawTile(gfx, level.matrix[row][col],
                    col * tileSize - camera.x,
                    row * tileSize - camera.y,
                    tileSize);
            }
        }

        gfx.rect(player.x - camera.x, player.y - camera.y, player.width, player.height);
        gfx.fill('#ffcb77');

        this.uiText.text = `Score: ${score} | Lives: ${lives}`;
    }

    renderCreator(level, tileSize) {
        this.gameGfx.visible = false;
        this.creatorGfx.visible = true;

        const gfx = this.creatorGfx;
        gfx.clear();

        this.uiText.text = '';

        for (let row = 0; row < level.matrix.length; row++) {
            for (let col = 0; col < level.matrix[0].length; col++) {
                this.drawTile(gfx, level.matrix[row][col],
                    col * tileSize, row * tileSize, tileSize - 1);
                gfx.rect(col * tileSize, row * tileSize, tileSize, tileSize);
                gfx.stroke('#e94560');
            }
        }
    }

    drawTile(gfx, tile, x, y, size) {
        switch (tile) {
            case 1:
                gfx.rect(x, y, size, size);
                gfx.fill('#134f98');
                break;
            case 2:
                gfx.moveTo(x + size / 2, y);
                gfx.lineTo(x, y + size);
                gfx.lineTo(x + size, y + size);
                gfx.closePath();
                gfx.fill('#e94560');
                break;
            case 3:
                gfx.rect(x, y, size, size);
                gfx.fill('#ff6b6b');
                break;
            case 4:
                gfx.rect(x, y, size, size);
                gfx.fill('#54e346');
                break;
            case 5:
                gfx.circle(x + size / 2, y + size / 2, size / 4);
                gfx.fill('#ffcb77');
                break;
            case 6:
                gfx.rect(x, y, size, size);
                gfx.fill('#00d4ff');
                break;
        }
    }
}
