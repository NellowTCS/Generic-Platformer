export class Player {
    constructor() {
        this.x = 0;
        this.y = 0;
        this.width = 0;
        this.height = 0;
        this.dx = 0;
        this.dy = 0;
        this.speed = 5;
        this.jumpForce = -15;
        this.wallJumpForceX = 8;
        this.wallJumpForceY = -12;
        this.gravity = 0.6;
        this.maxFallSpeed = 15;
        this.onGround = false;
        this.wallSliding = false;
        this.wallDir = 0;
        this.canDoubleJump = false;
        this.lives = 3;
        this.checkpoint = null;
    }

    setStartPosition(levelMatrix, tileSize) {
        for (let r = 0; r < levelMatrix.length; r++) {
            for (let c = 0; c < levelMatrix[0].length; c++) {
                if (levelMatrix[r][c] === 6) {
                    this.x = c * tileSize;
                    this.y = r * tileSize;
                    return;
                }
            }
        }
        this.x = tileSize * 2;
        this.y = tileSize * (levelMatrix.length - 2);
    }

    resetState() {
        this.dx = 0;
        this.dy = 0;
        this.onGround = false;
        this.wallSliding = false;
        this.canDoubleJump = false;
    }
}