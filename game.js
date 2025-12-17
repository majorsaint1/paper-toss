// Game state
const gameState = {
    ball: {
        x: 0,
        y: 0,
        startX: 0,
        startY: 0,
        velocityX: 0,
        velocityY: 0,
        isMoving: false,
        isDragging: false
    },
    trashBin: {
        x: 0,
        y: 0,
        width: 80,
        height: 100
    },
    drag: {
        startX: 0,
        startY: 0,
        currentX: 0,
        currentY: 0,
        isActive: false
    },
    wind: {
        force: 0,
        direction: 1 // 1 for right, -1 for left
    },
    score: 0,
    animationId: null
};

// Constants
const GRAVITY = 0.4;
const MAX_VELOCITY = 15;
const VELOCITY_MULTIPLIER = 0.3;
const WIND_MIN = -0.15;
const WIND_MAX = 0.15;

// DOM elements
let paperBall, trashBin, gameArea, trajectoryPreview, trajectoryPath, scoreDisplay, windArrow;

// Position trash bin on the side
function positionTrashBinOnSide() {
    const areaRect = gameArea.getBoundingClientRect();
    
    // Randomly choose left or right side
    const isLeftSide = Math.random() > 0.5;
    
    if (isLeftSide) {
        // Position on left side
        gameState.trashBin.x = 50 + gameState.trashBin.width / 2;
    } else {
        // Position on right side
        gameState.trashBin.x = areaRect.width - 50 - gameState.trashBin.width / 2;
    }
    
    // Position vertically in the middle-upper area (30-50% from top)
    gameState.trashBin.y = areaRect.height * (0.3 + Math.random() * 0.2);
}

// Initialize game
function initGame() {
    paperBall = document.getElementById('paperBall');
    trashBin = document.getElementById('trashBin');
    gameArea = document.getElementById('gameArea');
    trajectoryPreview = document.getElementById('trajectoryPreview');
    trajectoryPath = document.getElementById('trajectoryPath');
    scoreDisplay = document.getElementById('score');
    windArrow = document.getElementById('windArrow');
    
    // Set initial positions
    const areaRect = gameArea.getBoundingClientRect();
    
    // Ball starts at bottom center
    gameState.ball.startX = areaRect.width / 2;
    gameState.ball.startY = areaRect.height - 80;
    gameState.ball.x = gameState.ball.startX;
    gameState.ball.y = gameState.ball.startY;
    
    // Trash bin position (on the side, randomly left or right)
    positionTrashBinOnSide();
    
    updatePositions();
    generateWind();
    setupEvents();
}

// Setup event listeners
function setupEvents() {
    // Mouse events
    paperBall.addEventListener('mousedown', startDrag);
    document.addEventListener('mousemove', onDrag);
    document.addEventListener('mouseup', endDrag);
    
    // Touch events
    paperBall.addEventListener('touchstart', startDrag, { passive: false });
    document.addEventListener('touchmove', onDrag, { passive: false });
    document.addEventListener('touchend', endDrag);
    
    // Window resize handler
    window.addEventListener('resize', handleResize);
}

// Start dragging
function startDrag(e) {
    if (gameState.ball.isMoving) return;
    
    e.preventDefault();
    gameState.drag.isActive = true;
    gameState.ball.isDragging = true;
    paperBall.classList.add('dragging');
    
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    const rect = gameArea.getBoundingClientRect();
    gameState.drag.startX = clientX - rect.left;
    gameState.drag.startY = clientY - rect.top;
    gameState.drag.currentX = gameState.drag.startX;
    gameState.drag.currentY = gameState.drag.startY;
    
    trajectoryPreview.style.display = 'block';
    updateTrajectoryPreview();
}

// During drag
function onDrag(e) {
    if (!gameState.drag.isActive) return;
    
    e.preventDefault();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    const rect = gameArea.getBoundingClientRect();
    gameState.drag.currentX = clientX - rect.left;
    gameState.drag.currentY = clientY - rect.top;
    
    updateTrajectoryPreview();
}

// End drag and flick
function endDrag(e) {
    if (!gameState.drag.isActive) return;
    
    e.preventDefault();
    gameState.drag.isActive = false;
    gameState.ball.isDragging = false;
    paperBall.classList.remove('dragging');
    trajectoryPreview.style.display = 'none';
    
    // Calculate velocity from drag
    const dragX = gameState.drag.currentX - gameState.drag.startX;
    const dragY = gameState.drag.currentY - gameState.drag.startY;
    
    gameState.ball.velocityX = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, dragX * VELOCITY_MULTIPLIER));
    gameState.ball.velocityY = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, dragY * VELOCITY_MULTIPLIER));
    
    gameState.ball.isMoving = true;
    paperBall.classList.add('shadow');
    
    // Start animation
    if (!gameState.animationId) {
        animateBall();
    }
}

// Animate ball movement
function animateBall() {
    if (!gameState.ball.isMoving) {
        gameState.animationId = null;
        return;
    }
    
    // Apply wind
    gameState.ball.velocityX += gameState.wind.force;
    
    // Apply gravity
    gameState.ball.velocityY += GRAVITY;
    
    // Update position
    gameState.ball.x += gameState.ball.velocityX;
    gameState.ball.y += gameState.ball.velocityY;
    
    // Boundary checks
    const areaRect = gameArea.getBoundingClientRect();
    if (gameState.ball.x < 0 || gameState.ball.x > areaRect.width) {
        gameState.ball.velocityX *= -0.5; // Bounce with damping
        gameState.ball.x = Math.max(0, Math.min(areaRect.width, gameState.ball.x));
    }
    
    if (gameState.ball.y > areaRect.height) {
        // Ball hit the ground
        resetBall();
        return;
    }
    
    // Check collision with trash bin
    if (checkCollision()) {
        gameState.score++;
        scoreDisplay.textContent = gameState.score;
        resetBall();
        generateWind(); // New wind for next round
        return;
    }
    
    // Update visual position
    updatePositions();
    
    // Continue animation
    gameState.animationId = requestAnimationFrame(animateBall);
}

// Check collision with trash bin
function checkCollision() {
    const ballRadius = 15;
    const ballLeft = gameState.ball.x - ballRadius;
    const ballRight = gameState.ball.x + ballRadius;
    const ballTop = gameState.ball.y - ballRadius;
    const ballBottom = gameState.ball.y + ballRadius;
    
    const binLeft = gameState.trashBin.x - gameState.trashBin.width / 2;
    const binRight = gameState.trashBin.x + gameState.trashBin.width / 2;
    const binTop = gameState.trashBin.y;
    const binBottom = gameState.trashBin.y + gameState.trashBin.height;
    
    return ballRight > binLeft && 
           ballLeft < binRight && 
           ballBottom > binTop && 
           ballTop < binBottom;
}

// Reset ball to starting position
function resetBall() {
    gameState.ball.isMoving = false;
    gameState.ball.velocityX = 0;
    gameState.ball.velocityY = 0;
    gameState.ball.x = gameState.ball.startX;
    gameState.ball.y = gameState.ball.startY;
    paperBall.classList.remove('shadow');
    
    // Reposition trash bin on side (may switch sides or adjust position)
    positionTrashBinOnSide();
    
    updatePositions();
    
    if (gameState.animationId) {
        cancelAnimationFrame(gameState.animationId);
        gameState.animationId = null;
    }
}

// Generate random wind
function generateWind() {
    gameState.wind.force = Math.random() * (WIND_MAX - WIND_MIN) + WIND_MIN;
    gameState.wind.direction = gameState.wind.force > 0 ? 1 : -1;
    updateWindIndicator();
}

// Update wind indicator
function updateWindIndicator() {
    const arrow = gameState.wind.direction > 0 ? '→' : '←';
    windArrow.textContent = arrow;
    const strength = Math.abs(gameState.wind.force);
    const scale = 1 + strength * 2;
    windArrow.style.transform = `scale(${scale})`;
}

// Update trajectory preview
function updateTrajectoryPreview() {
    if (!gameState.drag.isActive) return;
    
    const dragX = gameState.drag.currentX - gameState.drag.startX;
    const dragY = gameState.drag.currentY - gameState.drag.startY;
    
    // Calculate preview path
    let path = `M ${gameState.ball.startX} ${gameState.ball.startY} `;
    
    let x = gameState.ball.startX;
    let y = gameState.ball.startY;
    let vx = dragX * VELOCITY_MULTIPLIER;
    let vy = dragY * VELOCITY_MULTIPLIER;
    
    // Simulate trajectory for preview
    for (let i = 0; i < 30; i++) {
        vx += gameState.wind.force;
        vy += GRAVITY;
        x += vx;
        y += vy;
        
        if (y > gameArea.getBoundingClientRect().height) break;
        
        path += `L ${x} ${y} `;
    }
    
    trajectoryPath.setAttribute('d', path);
}

// Update visual positions
function updatePositions() {
    paperBall.style.left = `${gameState.ball.x - 15}px`;
    paperBall.style.top = `${gameState.ball.y - 15}px`;
    
    trashBin.style.left = `${gameState.trashBin.x - 40}px`;
    trashBin.style.top = `${gameState.trashBin.y}px`;
}

// Handle window resize
function handleResize() {
    const areaRect = gameArea.getBoundingClientRect();
    
    // Recalculate positions
    gameState.ball.startX = areaRect.width / 2;
    gameState.ball.startY = areaRect.height - 80;
    
    if (!gameState.ball.isMoving) {
        gameState.ball.x = gameState.ball.startX;
        gameState.ball.y = gameState.ball.startY;
    }
    
    // Keep bin on the same side, adjust position if needed
    const binCenterX = gameState.trashBin.x;
    const isOnLeft = binCenterX < areaRect.width / 2;
    
    if (isOnLeft) {
        gameState.trashBin.x = Math.min(50 + gameState.trashBin.width / 2, gameState.trashBin.x);
    } else {
        gameState.trashBin.x = Math.max(areaRect.width - 50 - gameState.trashBin.width / 2, gameState.trashBin.x);
    }
    
    updatePositions();
}

// Show instructions modal and handle start button
function showInstructions() {
    const modal = document.getElementById('instructionsModal');
    const startButton = document.getElementById('startButton');
    const gameContainer = document.getElementById('gameContainer');
    
    startButton.addEventListener('click', () => {
        modal.style.display = 'none';
        gameContainer.style.display = 'flex';
        initGame();
    });
}

// Start instructions when page loads
window.addEventListener('load', showInstructions);

