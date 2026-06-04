import { Engine, Render, World, Bodies, Body, Events } from 'matter-js';

export class PhysicsManager {
    constructor(canvas, game) {
        this.game = game;
        this.canvas = canvas;

        // Create Matter.js engine
        this.engine = Engine.create();
        this.world = this.engine.world;

        // Configure physics world settings
        this.engine.world.gravity.y = 1.0;

        // Increase constraint iterations for more stable collisions
        this.engine.positionIterations = 6;
        this.engine.velocityIterations = 4;

        // Physics body collections for different game elements
        this.playerBody = null;
        this.levelBodies = [];
        this.collectibles = [];
        this.hazards = [];
        this.goals = [];

        // Player physics properties (tuned for 60fps)
        this.moveSpeed = 5;
        this.airMoveSpeed = 4;
        this.jumpVelocity = -12;
        this.doubleJumpVelocity = -11;
        this.wallJumpVelocityX = 8;
        this.wallJumpVelocityY = -12;
        this.wallSlideSpeed = 2;
        this.maxFallSpeed = 15;

        // Track player state for game logic
        this.playerOnGround = false;
        this.playerWallSliding = false;
        this.playerCanDoubleJump = false;
        this.wallDirection = 0;
        this.coyoteTime = 0;
        this.coyoteTimeMax = 6;
        this.wallJumpCooldown = 0;
        this.wallJumpCooldownMax = 8;

        this.setupCollisionEvents();
    }

    createPlayer(x, y, width, height) {
        if (this.playerBody) {
            World.remove(this.world, this.playerBody);
        }

        // Create player with platformer-friendly properties
        this.playerBody = Bodies.rectangle(x + width / 2, y + height / 2, width, height, {
            label: 'player',
            frictionAir: 0.02,
            friction: 0,
            restitution: 0,
            inertia: Infinity,
            density: 0.002,
            render: { fillStyle: 'blue' }
        });

        World.add(this.world, this.playerBody);
        return this.playerBody;
    }

    createLevel(levelMatrix, tileSize) {
        // Remove existing level bodies
        this.levelBodies.forEach(body => World.remove(this.world, body));
        this.collectibles.forEach(body => World.remove(this.world, body));
        this.hazards.forEach(body => World.remove(this.world, body));
        this.goals.forEach(body => World.remove(this.world, body));

        this.levelBodies = [];
        this.collectibles = [];
        this.hazards = [];
        this.goals = [];

        const levelWidth = levelMatrix[0].length * tileSize;
        const levelHeight = levelMatrix.length * tileSize;

        const wallThickness = tileSize;

        // Boundary walls
        const leftWall = Bodies.rectangle(-wallThickness / 2, levelHeight / 2, wallThickness, levelHeight + wallThickness * 2, {
            isStatic: true,
            label: 'boundary',
            friction: 0,
            render: { fillStyle: 'darkgray' }
        });
        this.levelBodies.push(leftWall);
        World.add(this.world, leftWall);

        const rightWall = Bodies.rectangle(levelWidth + wallThickness / 2, levelHeight / 2, wallThickness, levelHeight + wallThickness * 2, {
            isStatic: true,
            label: 'boundary',
            friction: 0,
            render: { fillStyle: 'darkgray' }
        });
        this.levelBodies.push(rightWall);
        World.add(this.world, rightWall);

        const topWall = Bodies.rectangle(levelWidth / 2, -wallThickness / 2, levelWidth + wallThickness * 2, wallThickness, {
            isStatic: true,
            label: 'boundary',
            friction: 0,
            render: { fillStyle: 'darkgray' }
        });
        this.levelBodies.push(topWall);
        World.add(this.world, topWall);

        const bottomWall = Bodies.rectangle(levelWidth / 2, levelHeight + wallThickness / 2, levelWidth + wallThickness * 2, wallThickness, {
            isStatic: true,
            label: 'boundary',
            friction: 0,
            render: { fillStyle: 'darkgray' }
        });
        this.levelBodies.push(bottomWall);
        World.add(this.world, bottomWall);

        // Create physics bodies for each tile
        for (let r = 0; r < levelMatrix.length; r++) {
            for (let c = 0; c < levelMatrix[0].length; c++) {
                const tile = levelMatrix[r][c];
                const x = c * tileSize;
                const y = r * tileSize;

                if (tile === 1) {
                    const body = Bodies.rectangle(x + tileSize / 2, y + tileSize / 2, tileSize, tileSize, {
                        isStatic: true,
                        label: 'wall',
                        friction: 0,
                        render: { fillStyle: 'gray' }
                    });
                    this.levelBodies.push(body);
                    World.add(this.world, body);
                } else if (tile === 2 || tile === 3) {
                    const body = Bodies.rectangle(x + tileSize / 2, y + tileSize / 2, tileSize, tileSize, {
                        isStatic: true,
                        isSensor: true,
                        label: 'hazard',
                        render: { fillStyle: 'red' }
                    });
                    this.hazards.push(body);
                    World.add(this.world, body);
                } else if (tile === 4) {
                    const body = Bodies.rectangle(x + tileSize / 2, y + tileSize / 2, tileSize, tileSize, {
                        isStatic: true,
                        isSensor: true,
                        label: 'goal',
                        render: { fillStyle: 'gold' }
                    });
                    this.goals.push(body);
                    World.add(this.world, body);
                } else if (tile === 5) {
                    const body = Bodies.rectangle(x + tileSize / 2, y + tileSize / 2, tileSize * 0.6, tileSize * 0.6, {
                        isStatic: true,
                        isSensor: true,
                        label: 'coin',
                        render: { fillStyle: 'yellow' },
                        gridPosition: { r, c }
                    });
                    this.collectibles.push(body);
                    World.add(this.world, body);
                }
            }
        }
    }

    setupCollisionEvents() {
        Events.on(this.engine, 'beforeUpdate', () => {
            this.updatePlayerGroundState();
            this.updateWallSliding();
            this.updateCoyoteTime();
            this.limitFallSpeed();

            if (this.wallJumpCooldown > 0) {
                this.wallJumpCooldown--;
            }
        });

        Events.on(this.engine, 'collisionStart', (event) => {
            event.pairs.forEach(pair => {
                const { bodyA, bodyB } = pair;
                const player = bodyA.label === 'player' ? bodyA : bodyB.label === 'player' ? bodyB : null;
                const other = player === bodyA ? bodyB : bodyA;

                if (player) {
                    if (other.label === 'hazard') {
                        this.game.handlePlayerDeath();
                    } else if (other.label === 'goal') {
                        this.game.handleLevelComplete();
                    } else if (other.label === 'coin') {
                        this.game.handleCoinCollect(other);
                        World.remove(this.world, other);
                    }
                }
            });
        });
    }

    updatePlayerGroundState() {
        if (!this.playerBody) return;

        const contacts = this.engine.pairs.list;
        let wasOnGround = this.playerOnGround;
        this.playerOnGround = false;

        for (let contact of contacts) {
            if (contact.bodyA === this.playerBody || contact.bodyB === this.playerBody) {
                const other = contact.bodyA === this.playerBody ? contact.bodyB : contact.bodyA;
                if (other.label === 'wall' || other.label === 'boundary') {
                    const playerBottom = this.playerBody.bounds.max.y;
                    const playerTop = this.playerBody.bounds.min.y;
                    const otherTop = other.bounds.min.y;
                    const otherBottom = other.bounds.max.y;

                    // Ground detection — contact below player
                    if (playerBottom - otherTop > -2 && playerBottom - otherTop < 5) {
                        this.playerOnGround = true;
                        this.playerCanDoubleJump = true;
                        this.coyoteTime = this.coyoteTimeMax;
                        break;
                    }

                    // Ceiling collision — contact above player, kill upward velocity
                    if (otherBottom - playerTop > -2 && otherBottom - playerTop < 5 && this.playerBody.velocity.y < 0) {
                        Body.setVelocity(this.playerBody, {
                            x: this.playerBody.velocity.x,
                            y: 0
                        });
                    }
                }
            }
        }

        // Reset double jump when landing
        if (!wasOnGround && this.playerOnGround) {
            this.playerCanDoubleJump = true;
        }
    }

    updateWallSliding() {
        if (!this.playerBody) {
            this.playerWallSliding = false;
            return;
        }

        // Can't wall slide on ground or during wall jump cooldown
        if (this.playerOnGround || this.wallJumpCooldown > 0) {
            this.playerWallSliding = false;
            return;
        }

        // Only wall slide when falling
        if (this.playerBody.velocity.y < 1) {
            this.playerWallSliding = false;
            return;
        }

        const contacts = this.engine.pairs.list;

        for (let contact of contacts) {
            if (contact.bodyA === this.playerBody || contact.bodyB === this.playerBody) {
                const other = contact.bodyA === this.playerBody ? contact.bodyB : contact.bodyA;
                if (other.label === 'wall' || other.label === 'boundary') {
                    const playerLeft = this.playerBody.bounds.min.x;
                    const playerRight = this.playerBody.bounds.max.x;
                    const otherLeft = other.bounds.min.x;
                    const otherRight = other.bounds.max.x;

                    const touchingLeftSide = Math.abs(playerLeft - otherRight) < 3;
                    const touchingRightSide = Math.abs(playerRight - otherLeft) < 3;

                    if (touchingLeftSide || touchingRightSide) {
                        this.playerWallSliding = true;
                        this.wallDirection = touchingRightSide ? 1 : -1;
                        this.playerCanDoubleJump = true;
                        return;
                    }
                }
            }
        }

        this.playerWallSliding = false;
    }

    updateCoyoteTime() {
        if (this.coyoteTime > 0) {
            this.coyoteTime--;
        }
    }

    limitFallSpeed() {
        if (!this.playerBody) return;

        // Limit wall slide speed
        if (this.playerWallSliding && this.playerBody.velocity.y > this.wallSlideSpeed) {
            Body.setVelocity(this.playerBody, {
                x: this.playerBody.velocity.x,
                y: this.wallSlideSpeed
            });
        }

        // Limit max fall speed
        if (this.playerBody.velocity.y > this.maxFallSpeed) {
            Body.setVelocity(this.playerBody, {
                x: this.playerBody.velocity.x,
                y: this.maxFallSpeed
            });
        }
    }

    handlePlayerInput(keys) {
        if (!this.playerBody) return;

        // Jump input handling
        const jumpKeys = keys.has("arrowup") || keys.has("w") || keys.has(" ");

        if (jumpKeys && !keys.get("jumpPressed")) {
            keys.set("jumpPressed", true);

            if (this.playerOnGround || this.coyoteTime > 0) {
                // Ground jump
                Body.setVelocity(this.playerBody, {
                    x: this.playerBody.velocity.x,
                    y: this.jumpVelocity
                });
                this.coyoteTime = 0;
                this.playerCanDoubleJump = true;
                this.game.audio.play("jump");
            } else if (this.playerWallSliding) {
                // Wall jump - always push away from wall
                Body.setVelocity(this.playerBody, {
                    x: -this.wallDirection * this.wallJumpVelocityX,
                    y: this.wallJumpVelocityY
                });
                this.playerWallSliding = false;
                this.wallJumpCooldown = this.wallJumpCooldownMax;
                this.game.audio.play("jump");
            } else if (this.playerCanDoubleJump) {
                // Double jump
                Body.setVelocity(this.playerBody, {
                    x: this.playerBody.velocity.x,
                    y: this.doubleJumpVelocity
                });
                this.playerCanDoubleJump = false;
                this.game.audio.play("jump");
            }
        }

        // Variable jump height: cut upward velocity when key is released
        if (!jumpKeys && keys.get("jumpPressed")) {
            keys.set("jumpPressed", false);
            if (this.playerBody.velocity.y < -2) {
                Body.setVelocity(this.playerBody, {
                    x: this.playerBody.velocity.x,
                    y: this.playerBody.velocity.y * 0.4
                });
            }
        }

        // Horizontal movement
        const moveLeft = keys.has("arrowleft") || keys.has("a");
        const moveRight = keys.has("arrowright") || keys.has("d");

        let targetVelocityX = 0;

        if (moveRight) targetVelocityX = this.moveSpeed;
        if (moveLeft) targetVelocityX = -this.moveSpeed;

        // Use different acceleration for air vs ground
        const currentSpeed = this.playerBody.velocity.x;
        const acceleration = this.playerOnGround ? 0.3 : 0.2;

        // Smooth acceleration toward target velocity
        const newVelocityX = currentSpeed + (targetVelocityX - currentSpeed) * acceleration;

        Body.setVelocity(this.playerBody, {
            x: newVelocityX,
            y: this.playerBody.velocity.y
        });
    }

    update() {
        Engine.update(this.engine, 16.67);

        // Synchronize game player object with physics body position
        if (this.playerBody && this.game.player) {
            this.game.player.x = this.playerBody.position.x - this.game.player.width / 2;
            this.game.player.y = this.playerBody.position.y - this.game.player.height / 2;
            this.game.player.onGround = this.playerOnGround;
            this.game.player.wallSliding = this.playerWallSliding;
            this.game.player.canDoubleJump = this.playerCanDoubleJump;
        }
    }

    getPlayerPosition() {
        if (!this.playerBody) return { x: 0, y: 0 };
        return {
            x: this.playerBody.position.x - this.game.player.width / 2,
            y: this.playerBody.position.y - this.game.player.height / 2
        };
    }

    setPlayerPosition(x, y) {
        if (this.playerBody) {
            Body.setPosition(this.playerBody, {
                x: x + this.game.player.width / 2,
                y: y + this.game.player.height / 2
            });
            Body.setVelocity(this.playerBody, { x: 0, y: 0 });
        }
    }

    resetPlayer() {
        if (this.playerBody) {
            Body.setVelocity(this.playerBody, { x: 0, y: 0 });
            this.playerOnGround = false;
            this.playerWallSliding = false;
            this.playerCanDoubleJump = false;
            this.wallJumpCooldown = 0;
            this.coyoteTime = 0;
        }
    }
}