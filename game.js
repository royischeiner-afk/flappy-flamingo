// --- Auth System ---
let currentUser = null;

function hashPassword(password) {
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
        const char = password.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash |= 0;
    }
    return hash.toString(36);
}

function getUsers() {
    return JSON.parse(localStorage.getItem('flappyUsers') || '{}');
}

function saveUsers(users) {
    localStorage.setItem('flappyUsers', JSON.stringify(users));
}

function switchTab(tab) {
    document.getElementById('login-form').style.display = tab === 'login' ? 'flex' : 'none';
    document.getElementById('register-form').style.display = tab === 'register' ? 'flex' : 'none';
    document.getElementById('login-error').textContent = '';
    const tabs = document.querySelectorAll('.tab');
    tabs[0].classList.toggle('active', tab === 'login');
    tabs[1].classList.toggle('active', tab === 'register');
}

function handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value;
    const password2 = document.getElementById('reg-password2').value;
    const errorEl = document.getElementById('login-error');

    if (username.length < 2) {
        errorEl.textContent = 'Username must be at least 2 characters';
        return;
    }
    if (password.length < 4) {
        errorEl.textContent = 'Password must be at least 4 characters';
        return;
    }
    if (password !== password2) {
        errorEl.textContent = 'Passwords do not match';
        return;
    }

    const users = getUsers();
    if (users[username]) {
        errorEl.textContent = 'Username already exists';
        return;
    }

    users[username] = { password: hashPassword(password), highScore: 0 };
    saveUsers(users);
    currentUser = username;
    enterGame();
}

function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error');

    const users = getUsers();
    if (!users[username] || users[username].password !== hashPassword(password)) {
        errorEl.textContent = 'Invalid username or password';
        return;
    }

    currentUser = username;
    enterGame();
}

function enterGame() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'flex';
    document.getElementById('player-name').textContent = '👤 ' + currentUser;
    updateHighScoreDisplay();
    resizeCanvas();
    resetGame();
}

function logout() {
    currentUser = null;
    gameState = 'idle';
    document.getElementById('game-screen').style.display = 'none';
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('login-form').reset();
    document.getElementById('register-form').reset();
    document.getElementById('login-error').textContent = '';
    switchTab('login');
}

function getHighScore() {
    const users = getUsers();
    return users[currentUser] ? users[currentUser].highScore : 0;
}

function setHighScore(score) {
    const users = getUsers();
    if (users[currentUser]) {
        users[currentUser].highScore = score;
        saveUsers(users);
    }
}

function updateHighScoreDisplay() {
    document.getElementById('high-score-display').textContent = '🏆 High: ' + getHighScore();
}

// --- Game ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    const container = document.getElementById('game-container');
    if (container) {
        const h = Math.min(600, window.innerHeight - 70);
        canvas.height = h;
        container.style.height = h + 'px';
    }
}
window.addEventListener('resize', resizeCanvas);

const GRAVITY = 0.45;
const JUMP_FORCE = -7.5;
const PIPE_WIDTH = 60;
const PIPE_GAP = 155;
const PIPE_SPEED = 2.5;
const PIPE_INTERVAL = 1600;
const BIRD_SIZE = 30;

let bird, pipes, score, gameState, lastPipeTime, animationId;

function resetGame() {
    bird = {
        x: 80,
        y: 250,
        velocity: 0,
        rotation: 0
    };
    pipes = [];
    score = 0;
    lastPipeTime = 0;
    gameState = 'waiting';
    document.getElementById('start-overlay').style.display = 'flex';
    document.getElementById('gameover-overlay').style.display = 'none';
    if (animationId) cancelAnimationFrame(animationId);
    draw();
}

function startGame() {
    gameState = 'playing';
    document.getElementById('start-overlay').style.display = 'none';
    lastPipeTime = Date.now();
    gameLoop();
}

function jump() {
    if (gameState === 'waiting') {
        startGame();
    }
    if (gameState === 'playing') {
        bird.velocity = JUMP_FORCE;
    }
}

function addPipe() {
    const minTop = 60;
    const maxTop = canvas.height - PIPE_GAP - 60;
    const topHeight = minTop + Math.random() * (maxTop - minTop);
    pipes.push({
        x: canvas.width,
        topHeight: topHeight,
        scored: false
    });
}

function update() {
    bird.velocity += GRAVITY;
    bird.y += bird.velocity;
    bird.rotation = Math.min(Math.max(bird.velocity * 3, -30), 90);

    if (Date.now() - lastPipeTime > PIPE_INTERVAL) {
        addPipe();
        lastPipeTime = Date.now();
    }

    for (let i = pipes.length - 1; i >= 0; i--) {
        pipes[i].x -= PIPE_SPEED;

        if (!pipes[i].scored && pipes[i].x + PIPE_WIDTH < bird.x) {
            pipes[i].scored = true;
            score++;
        }

        if (pipes[i].x + PIPE_WIDTH < 0) {
            pipes.splice(i, 1);
        }
    }

    if (checkCollision()) {
        gameOver();
    }
}

function checkCollision() {
    if (bird.y - BIRD_SIZE / 2 < 0 || bird.y + BIRD_SIZE / 2 > canvas.height) {
        return true;
    }

    for (const pipe of pipes) {
        if (bird.x + BIRD_SIZE / 2 > pipe.x && bird.x - BIRD_SIZE / 2 < pipe.x + PIPE_WIDTH) {
            if (bird.y - BIRD_SIZE / 2 < pipe.topHeight || bird.y + BIRD_SIZE / 2 > pipe.topHeight + PIPE_GAP) {
                return true;
            }
        }
    }
    return false;
}

function gameOver() {
    gameState = 'dead';
    cancelAnimationFrame(animationId);

    const high = getHighScore();
    if (score > high) {
        setHighScore(score);
        updateHighScoreDisplay();
    }

    document.getElementById('final-score').textContent = score;
    document.getElementById('final-high').textContent = Math.max(score, high);
    document.getElementById('gameover-overlay').style.display = 'flex';
}

function restartGame() {
    resetGame();
}

function draw() {
    // Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    skyGrad.addColorStop(0, '#4dc9f6');
    skyGrad.addColorStop(0.7, '#87ceeb');
    skyGrad.addColorStop(1, '#5a8f3c');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ground
    ctx.fillStyle = '#5a8f3c';
    ctx.fillRect(0, canvas.height - 20, canvas.width, 20);
    ctx.fillStyle = '#4a7a2e';
    ctx.fillRect(0, canvas.height - 20, canvas.width, 3);

    // Clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    drawCloud(50, 80, 40);
    drawCloud(200, 50, 30);
    drawCloud(320, 100, 35);

    // Pipes
    for (const pipe of pipes) {
        drawPipe(pipe);
    }

    // Bird
    drawBird();

    // Score
    if (gameState === 'playing') {
        ctx.fillStyle = 'white';
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 3;
        ctx.font = 'bold 48px Arial';
        ctx.textAlign = 'center';
        ctx.strokeText(score, canvas.width / 2, 60);
        ctx.fillText(score, canvas.width / 2, 60);
    }
}

function drawCloud(x, y, size) {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.arc(x + size * 0.8, y - size * 0.3, size * 0.7, 0, Math.PI * 2);
    ctx.arc(x + size * 1.4, y, size * 0.8, 0, Math.PI * 2);
    ctx.fill();
}

function drawPipe(pipe) {
    // Top pipe
    const topGrad = ctx.createLinearGradient(pipe.x, 0, pipe.x + PIPE_WIDTH, 0);
    topGrad.addColorStop(0, '#2ecc71');
    topGrad.addColorStop(0.5, '#27ae60');
    topGrad.addColorStop(1, '#1e8449');
    ctx.fillStyle = topGrad;
    ctx.fillRect(pipe.x, 0, PIPE_WIDTH, pipe.topHeight);

    // Top pipe cap
    ctx.fillStyle = '#27ae60';
    ctx.fillRect(pipe.x - 5, pipe.topHeight - 25, PIPE_WIDTH + 10, 25);
    ctx.strokeStyle = '#1a6b33';
    ctx.lineWidth = 2;
    ctx.strokeRect(pipe.x - 5, pipe.topHeight - 25, PIPE_WIDTH + 10, 25);

    // Bottom pipe
    const bottomY = pipe.topHeight + PIPE_GAP;
    ctx.fillStyle = topGrad;
    ctx.fillRect(pipe.x, bottomY, PIPE_WIDTH, canvas.height - bottomY);

    // Bottom pipe cap
    ctx.fillStyle = '#27ae60';
    ctx.fillRect(pipe.x - 5, bottomY, PIPE_WIDTH + 10, 25);
    ctx.strokeStyle = '#1a6b33';
    ctx.strokeRect(pipe.x - 5, bottomY, PIPE_WIDTH + 10, 25);
}

function drawBird() {
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate((bird.rotation * Math.PI) / 180);

    // Legs (behind body)
    ctx.strokeStyle = '#FF8C69';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3, 10);
    ctx.lineTo(-5, 22);
    ctx.moveTo(3, 10);
    ctx.lineTo(5, 22);
    ctx.stroke();

    // Body — pink oval
    ctx.fillStyle = '#FF69B4';
    ctx.beginPath();
    ctx.ellipse(0, 0, BIRD_SIZE / 2, BIRD_SIZE / 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#E0559D';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Wing — darker pink
    ctx.fillStyle = '#FF1493';
    ctx.beginPath();
    ctx.ellipse(-4, 2, 10, 6, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Neck — curved pink line going up
    ctx.strokeStyle = '#FF69B4';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -5);
    ctx.quadraticCurveTo(16, -18, 12, -28);
    ctx.stroke();

    // Neck outline
    ctx.strokeStyle = '#E0559D';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(5.5, -5);
    ctx.quadraticCurveTo(13.5, -18, 9.5, -28);
    ctx.moveTo(10.5, -5);
    ctx.quadraticCurveTo(18.5, -18, 14.5, -28);
    ctx.stroke();

    // Head — small pink circle
    ctx.fillStyle = '#FF69B4';
    ctx.beginPath();
    ctx.arc(12, -30, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#E0559D';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Eye
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(14, -32, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'black';
    ctx.beginPath();
    ctx.arc(15, -32, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Beak — curved flamingo beak pointing down
    ctx.fillStyle = '#FF6347';
    ctx.beginPath();
    ctx.moveTo(17, -30);
    ctx.quadraticCurveTo(24, -29, 22, -25);
    ctx.lineTo(17, -27);
    ctx.closePath();
    ctx.fill();
    // Black beak tip
    ctx.fillStyle = '#333';
    ctx.beginPath();
    ctx.moveTo(22, -25);
    ctx.lineTo(20, -25);
    ctx.lineTo(22, -27);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function gameLoop() {
    if (gameState !== 'playing') return;
    update();
    draw();
    animationId = requestAnimationFrame(gameLoop);
}

// --- Event Listeners ---
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && gameState !== 'dead') {
        e.preventDefault();
        jump();
    }
});

canvas.addEventListener('click', () => {
    if (gameState !== 'dead') {
        jump();
    }
});

document.getElementById('start-overlay').addEventListener('click', () => {
    jump();
});

document.getElementById('game-container').addEventListener('click', (e) => {
    if (e.target === e.currentTarget && gameState !== 'dead') {
        jump();
    }
});
