import { Engine, Render, World, Bodies, Body, Events } from 'matter-js';

export class PhysicsManager {
    constructor(canvas, game) {
        this.game = game;
        this.canvas = canvas;
        
        // Create Matter.js engine
        this.engine = Engine.create();
        this.world = this.engine.world;
        
        // Configure physics world settings
        this.engine.world.gravity.y = 0.8;     // Gravity strength (higher = falls faster)
        this.engine.world.gravity.scale = 0.001; // Gravity scale factor (affects how gravity applies to objects)
        
        // Physics body collections for different game elements
        this.playerBody = null;         // The player's physics body
        this.levelBodies = [];          // Static walls and platforms
        this.collectibles = [];         // Coins and power-ups (sensor bodies)
        this.hazards = [];              // Spikes and dangerous areas (sensor bodies)
        
        // Player physics properties
        this.playerSpeed = 6;           // Maximum horizontal movement speed
        this.jumpForce = -0.15;         // Vertical force for ground jumps (negative = upward)
        this.wallJumpForceX = 0.4;      // Horizontal force when jumping off walls - increased for better push-off
        this.wallJumpForceY = -0.15;    // Vertical force for wall jumps (should match jumpForce for consistency)
        
        // Track player state for game logic (these mirror the physics state for game code)
        this.playerOnGround = false;        // True when player is touching ground/platform
        this.playerWallSliding = false;     // True when player is sliding down a wall
        this.playerCanDoubleJump = false;   // True when player has double jump available
        this.wallDirection = 0;             // Direction of wall contact (-1 = left wall, 1 = right wall)
        
        this.setupCollisionEvents();
    }
    
    createPlayer(x, y, width, height) {
        // Remove existing player body if it exists
        if (this.playerBody) {
            World.remove(this.world, this.playerBody);
        }
        
        // Create player physics body at center position
        this.playerBody = Bodies.rectangle(x + width/2, y + height/2, width, height, {
            label: 'player',                // Identifier for collision detection
            frictionAir: 0.01,             // Air resistance (lower = slides more in air)
            friction: 0.05,               // Surface friction (very low for responsive movement)
            frictionStatic: 0.01,             // Static friction (prevents sticking to surfaces)
            inertia: Infinity,             // Prevent rotation (keeps player upright)
            render: { fillStyle: 'blue' }  // Visual appearance for debug rendering
        });
        
        World.add(this.world, this.playerBody);
        return this.playerBody;
    }
    
    createLevel(levelMatrix, tileSize) {
        // Remove existing level bodies
        this.levelBodies.forEach(body => World.remove(this.world, body));
        this.collectibles.forEach(body => World.remove(this.world, body));
        this.hazards.forEach(body => World.remove(this.world, body));
        
        this.levelBodies = [];
        this.collectibles = [];
        this.hazards = [];
        
        const levelWidth = levelMatrix[0].length * tileSize;
        const levelHeight = levelMatrix.length * tileSize;
        
        // Add boundary walls around the entire level to prevent falling off edges
        const wallThickness = tileSize;
        
        // Left boundary wall (prevents going off left edge)
        const leftWall = Bodies.rectangle(-wallThickness/2, levelHeight/2, wallThickness, levelHeight + wallThickness * 2, {
            isStatic: true,                   // Doesn't move or fall
            label: 'boundary',                // Identifier for collision detection
            render: { fillStyle: 'darkgray' } // Visual appearance for debug rendering
        });
        this.levelBodies.push(leftWall);
        World.add(this.world, leftWall);
        
        // Right boundary wall (prevents going off right edge)
        const rightWall = Bodies.rectangle(levelWidth + wallThickness/2, levelHeight/2, wallThickness, levelHeight + wallThickness * 2, {
            isStatic: true,
            label: 'boundary',
            render: { fillStyle: 'darkgray' }
        });
        this.levelBodies.push(rightWall);
        World.add(this.world, rightWall);
        
        // Top boundary wall (prevents going above level)
        const topWall = Bodies.rectangle(levelWidth/2, -wallThickness/2, levelWidth + wallThickness * 2, wallThickness, {
            isStatic: true,
            label: 'boundary',
            render: { fillStyle: 'darkgray' }
        });
        this.levelBodies.push(topWall);
        World.add(this.world, topWall);
        
        // Bottom boundary wall (prevents falling below level)
        const bottomWall = Bodies.rectangle(levelWidth/2, levelHeight + wallThickness/2, levelWidth + wallThickness * 2, wallThickness, {
            isStatic: true,
            label: 'boundary',
            render: { fillStyle: 'darkgray' }
        });
        this.levelBodies.push(bottomWall);
        World.add(this.world, bottomWall);
        
        // Create physics bodies for each tile in the level matrix
        for (let r = 0; r < levelMatrix.length; r++) {
            for (let c = 0; c < levelMatrix[0].length; c++) {
                const tile = levelMatrix[r][c];
                const x = c * tileSize;
                const y = r * tileSize;
                
                if (tile === 1) { // Solid block - platforms and walls
                    const body = Bodies.rectangle(x + tileSize/2, y + tileSize/2, tileSize, tileSize, {
                        isStatic: true,               // Doesn't move
                        label: 'wall',                // Solid collision surface
                        render: { fillStyle: 'gray' }
                    });
                    this.levelBodies.push(body);
                    World.add(this.world, body);
                } else if (tile === 2 || tile === 3) { // Hazards - spikes, lava, etc.
                    const body = Bodies.rectangle(x + tileSize/2, y + tileSize/2, tileSize, tileSize, {
                        isStatic: true,
                        isSensor: true,               // Passes through but triggers events
                        label: 'hazard',              // Causes player death
                        render: { fillStyle: 'red' }
                    });
                    this.hazards.push(body);
                    World.add(this.world, body);
                } else if (tile === 4) { // Goal - level completion
                    const body = Bodies.rectangle(x + tileSize/2, y + tileSize/2, tileSize, tileSize, {
                        isStatic: true,
                        isSensor: true,               // Player can pass through
                        label: 'goal',                // Completes the level
                        render: { fillStyle: 'gold' }
                    });
                    World.add(this.world, body);
                } else if (tile === 5) { // Collectible - coins, power-ups
                    const body = Bodies.rectangle(x + tileSize/2, y + tileSize/2, tileSize * 0.6, tileSize * 0.6, {
                        isStatic: true,
                        isSensor: true,               // Player can pass through
                        label: 'coin',                // Gives points when collected
                        render: { fillStyle: 'yellow' },
                        gridPosition: { r, c }        // Remember position for removal from grid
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
        
        // Check if player is on ground by checking contacts below
        const contacts = this.engine.pairs.list;
        this.playerOnGround = false;
        
        for (let contact of contacts) {
            if (contact.bodyA === this.playerBody || contact.bodyB === this.playerBody) {
                const other = contact.bodyA === this.playerBody ? contact.bodyB : contact.bodyA;
                if (other.label === 'wall' || other.label === 'boundary') {
                    // Check if contact is below player
                    const playerBottom = this.playerBody.position.y + this.playerBody.bounds.max.y - this.playerBody.position.y;
                    const otherTop = other.position.y + other.bounds.min.y - other.position.y;
                    
                    if (Math.abs(playerBottom - otherTop) < 5 && this.playerBody.velocity.y >= -0.5) {
                        this.playerOnGround = true;
                        this.playerCanDoubleJump = true;
                        break;
                    }
                }
            }
        }
    }
    
    updateWallSliding() {
        if (!this.playerBody || this.playerOnGround) {
            this.playerWallSliding = false;
            return;
        }
        
        // Check for wall contact while falling (made more responsive)
        if (this.playerBody.velocity.y > -2) { // Allow wall sliding even when moving slightly upward
            const contacts = this.engine.pairs.list;
            
            for (let contact of contacts) {
                if (contact.bodyA === this.playerBody || contact.bodyB === this.playerBody) {
                    const other = contact.bodyA === this.playerBody ? contact.bodyB : contact.bodyA;
                    if (other.label === 'wall' || other.label === 'boundary') {
                        const playerX = this.playerBody.position.x;
                        const otherX = other.position.x;
                        
                        if (Math.abs(playerX - otherX) > 5) { // Reduced threshold for more responsive wall detection
                            this.playerWallSliding = true;
                            this.wallDirection = playerX > otherX ? 1 : -1;
                            this.playerCanDoubleJump = true;
                            
                            // Limit fall speed while wall sliding (more generous)
                            if (this.playerBody.velocity.y > 4) {
                                Body.setVelocity(this.playerBody, {
                                    x: this.playerBody.velocity.x,
                                    y: 4
                                });
                            }
                            return;
                        }
                    }
                }
            }
        }
        
        this.playerWallSliding = false;
    }
    
    handlePlayerInput(keys) {
        if (!this.playerBody) return;
        
        let moveForce = 0;
        
        // Horizontal movement input
        if (keys.has("ArrowRight") || keys.has("d")) {
            moveForce = this.playerSpeed;
        }
        if (keys.has("ArrowLeft") || keys.has("a")) {
            moveForce = -this.playerSpeed;
        }
        
        // Apply horizontal force (multiplied by 0.001 to convert to appropriate physics scale)
        Body.applyForce(this.playerBody, this.playerBody.position, { x: moveForce * 0.001, y: 0 });
        
        // Limit horizontal velocity to prevent infinite acceleration
        if (Math.abs(this.playerBody.velocity.x) > this.playerSpeed) {
            Body.setVelocity(this.playerBody, {
                x: Math.sign(this.playerBody.velocity.x) * this.playerSpeed,
                y: this.playerBody.velocity.y
            });
        }
        
        // Jump input handling
        const jumpKeys = keys.has("ArrowUp") || keys.has("w") || keys.has(" ");
        if (jumpKeys && !keys.jumpPressed) {
            if (this.playerOnGround) {
                // Ground jump - standard jump from platform or ground
                Body.setVelocity(this.playerBody, {
                    x: this.playerBody.velocity.x,
                    y: this.jumpForce * 60 // Multiply by 60 to convert to proper velocity scale
                });
                this.playerCanDoubleJump = true;
                this.game.audio.play("jump");
            } else if (this.playerWallSliding) {
                // Wall jump - push away from wall with horizontal and vertical force
                Body.setVelocity(this.playerBody, {
                    x: this.wallJumpForceX * -this.wallDirection * 60, // Push away from wall
                    y: this.wallJumpForceY * 60 // Same height as ground jump
                });
                this.playerWallSliding = false;
                this.playerCanDoubleJump = true;
                this.game.audio.play("jump");
            } else if (this.playerCanDoubleJump) {
                // Double jump - second jump while in air (slightly weaker)
                Body.setVelocity(this.playerBody, {
                    x: this.playerBody.velocity.x,
                    y: this.jumpForce * 0.8 * 60 // 80% of normal jump height
                });
                this.playerCanDoubleJump = false;
                this.game.audio.play("jump");
            }
            keys.jumpPressed = true; // Prevent holding jump key for multiple jumps
        }
        if (!jumpKeys) keys.jumpPressed = false; // Reset when key is released
    }
    
    update() {
        Engine.update(this.engine, 16.67); // Update physics at ~60 FPS (16.67ms per frame)
        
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
        }
    }
}