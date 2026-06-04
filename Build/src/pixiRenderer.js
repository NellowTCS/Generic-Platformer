import { Graphics, Text, TextStyle } from 'pixi.js';

export class PixiRenderer {
    constructor(app) {
        this.app = app;

        this.gameGfx = new Graphics();
        this.creatorGfx = new Graphics();
        this.particleGfx = new Graphics();

        this.uiText = new Text({
            text: '',
            style: new TextStyle({
                fontFamily: 'Space Grotesk, monospace',
                fontSize: 14,
                fill: '#54e346'
            })
        });
        this.uiText.x = 8;
        this.uiText.y = 4;

        app.stage.addChild(this.particleGfx);
        app.stage.addChild(this.gameGfx);
        app.stage.addChild(this.creatorGfx);
        app.stage.addChild(this.uiText);

        this.creatorGfx.visible = false;

        this.particles = [];
        this.animTime = 0;
    }

    spawnParticles(x, y, color, count = 8) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
            const speed = 40 + Math.random() * 60;
            this.particles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 30,
                life: 0.6 + Math.random() * 0.3,
                maxLife: 0.6 + Math.random() * 0.3,
                color,
                size: 2 + Math.random() * 3,
            });
        }
    }

    updateParticles(dt) {
        const gfx = this.particleGfx;
        gfx.clear();
        this.animTime += dt;

        this.particles = this.particles.filter(p => {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 120 * dt;
            p.life -= dt;
            if (p.life <= 0) return false;

            const alpha = Math.max(0, p.life / p.maxLife);
            gfx.circle(p.x - this._camX, p.y - this._camY, p.size * alpha);
            gfx.fill({ color: p.color, alpha });
            return true;
        });
    }

    renderGame(level, player, camera, tileSize, score, lives, elapsed, invincible) {
        this.gameGfx.visible = true;
        this.creatorGfx.visible = false;
        this._camX = camera.x;
        this._camY = camera.y;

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

        // Player with invincibility flash
        if (!invincible || Math.floor(this.animTime * 10) % 2 === 0) {
            gfx.rect(player.x - camera.x, player.y - camera.y, player.width, player.height);
            gfx.fill(invincible ? '#ffffff' : '#ffcb77');
        }

        const mins = Math.floor(elapsed / 60);
        const secs = Math.floor(elapsed % 60);
        this.uiText.text = `${level.name}  |  ${mins}:${String(secs).padStart(2, '0')}  |  Score: ${score}  |  Lives: ${lives}`;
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
                gfx.stroke({ color: '#e94560', width: 0.5, alpha: 0.3 });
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
            case 3: {
                gfx.rect(x, y, size, size);
                const pulse = 0.7 + Math.sin(this.animTime * 4 + x * 0.1 + y * 0.1) * 0.3;
                gfx.fill({ color: '#ff6b6b', alpha: pulse });
                gfx.rect(x + 2, y + 2, size - 4, size - 4);
                gfx.fill({ color: '#ff4444', alpha: pulse * 0.5 });
                break;
            }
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
