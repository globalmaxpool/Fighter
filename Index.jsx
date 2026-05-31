import { useState, useEffect, useRef, useCallback } from "react";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const W = 380, H = 580;
const PLAYER_W = 44, PLAYER_H = 52;
const BULLET_W = 4, BULLET_H = 14;
const ENEMY_W = 40, ENEMY_H = 40;
const COIN_SIZE = 22;
const BOSS_W = 72, BOSS_H = 72;

const REWARDS = [
  { id: 1, name: "KAVI NFT Badge",    cost: 300,  icon: "🏅", desc: "Exclusive KAVI OG Badge" },
  { id: 2, name: "Whitelist Spot",    cost: 600,  icon: "📋", desc: "GlobalMaxPool Whitelist" },
  { id: 3, name: "Airdrop Entry",     cost: 400,  icon: "🪂", desc: "KAVI Token Airdrop Ticket" },
  { id: 4, name: "VIP Access",        cost: 1200, icon: "👑", desc: "Diamond Tier VIP" },
  { id: 5, name: "Pool Boost 2X",     cost: 500,  icon: "🚀", desc: "Staking Reward Boost" },
  { id: 6, name: "Merch Pack",        cost: 900,  icon: "🎁", desc: "KAVI Branded Merch" },
];

let uid = 1;
const nid = () => uid++;

// ─── DRAW HELPERS (canvas) ───────────────────────────────────────────────────
function drawStars(ctx, stars) {
  stars.forEach(s => {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = "#fff";
    ctx.fillRect(s.x, s.y, s.r, s.r);
  });
  ctx.globalAlpha = 1;
}

function drawPlayerPlane(ctx, x, y, shield) {
  const cx = x + PLAYER_W / 2, cy = y + PLAYER_H / 2;
  // Engine glow
  ctx.save();
  const eg = ctx.createRadialGradient(cx, y + PLAYER_H - 4, 2, cx, y + PLAYER_H + 8, 22);
  eg.addColorStop(0, "#00F5FFCC");
  eg.addColorStop(1, "transparent");
  ctx.fillStyle = eg;
  ctx.beginPath(); ctx.ellipse(cx, y + PLAYER_H + 2, 14, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Body
  ctx.save();
  const bg = ctx.createLinearGradient(x, y, x + PLAYER_W, y + PLAYER_H);
  bg.addColorStop(0, "#00F5FF");
  bg.addColorStop(0.5, "#0099CC");
  bg.addColorStop(1, "#003366");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(cx, y + 2);
  ctx.lineTo(x + PLAYER_W - 4, y + PLAYER_H - 12);
  ctx.lineTo(cx + 8, y + PLAYER_H);
  ctx.lineTo(cx - 8, y + PLAYER_H);
  ctx.lineTo(x + 4, y + PLAYER_H - 12);
  ctx.closePath(); ctx.fill();

  // Wings
  ctx.fillStyle = "#0077AA";
  // Left
  ctx.beginPath();
  ctx.moveTo(x + 6, y + PLAYER_H - 18);
  ctx.lineTo(x, y + PLAYER_H - 2);
  ctx.lineTo(cx - 6, y + PLAYER_H - 10);
  ctx.closePath(); ctx.fill();
  // Right
  ctx.beginPath();
  ctx.moveTo(x + PLAYER_W - 6, y + PLAYER_H - 18);
  ctx.lineTo(x + PLAYER_W, y + PLAYER_H - 2);
  ctx.lineTo(cx + 6, y + PLAYER_H - 10);
  ctx.closePath(); ctx.fill();

  // Cockpit glow
  const cg = ctx.createRadialGradient(cx, y + 18, 2, cx, y + 20, 10);
  cg.addColorStop(0, "#FFD700AA");
  cg.addColorStop(1, "transparent");
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.ellipse(cx, y + 18, 8, 10, 0, 0, Math.PI * 2); ctx.fill();

  // Shield ring
  if (shield > 0) {
    ctx.strokeStyle = `rgba(0,245,255,${0.3 + 0.4 * Math.sin(Date.now() / 200)})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy, PLAYER_W / 2 + 8, PLAYER_H / 2 + 8, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(ctx, e) {
  const cx = e.x + ENEMY_W / 2, cy = e.y + ENEMY_H / 2;
  ctx.save();
  // Glow
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, ENEMY_W);
  glow.addColorStop(0, e.color + "55");
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.ellipse(cx, cy, ENEMY_W, ENEMY_H, 0, 0, Math.PI * 2); ctx.fill();

  // Body (inverted plane shape)
  const bg = ctx.createLinearGradient(e.x, e.y, e.x + ENEMY_W, e.y + ENEMY_H);
  bg.addColorStop(0, e.color);
  bg.addColorStop(1, e.darkColor);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(cx, e.y + ENEMY_H - 2);
  ctx.lineTo(e.x + ENEMY_W - 4, e.y + 12);
  ctx.lineTo(cx + 6, e.y);
  ctx.lineTo(cx - 6, e.y);
  ctx.lineTo(e.x + 4, e.y + 12);
  ctx.closePath(); ctx.fill();

  // Wings
  ctx.fillStyle = e.darkColor;
  ctx.beginPath();
  ctx.moveTo(e.x + 4, e.y + 18);
  ctx.lineTo(e.x, e.y + ENEMY_H - 4);
  ctx.lineTo(cx - 6, e.y + ENEMY_H - 12);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(e.x + ENEMY_W - 4, e.y + 18);
  ctx.lineTo(e.x + ENEMY_W, e.y + ENEMY_H - 4);
  ctx.lineTo(cx + 6, e.y + ENEMY_H - 12);
  ctx.closePath(); ctx.fill();

  // HP bar
  if (e.hp < e.maxHp) {
    ctx.fillStyle = "#333";
    ctx.fillRect(e.x, e.y - 8, ENEMY_W, 4);
    ctx.fillStyle = "#FF4444";
    ctx.fillRect(e.x, e.y - 8, ENEMY_W * (e.hp / e.maxHp), 4);
  }
  ctx.restore();
}

function drawBoss(ctx, b) {
  const cx = b.x + BOSS_W / 2, cy = b.y + BOSS_H / 2;
  ctx.save();
  // Aura
  const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, BOSS_W);
  aura.addColorStop(0, "#FF220055");
  aura.addColorStop(1, "transparent");
  ctx.fillStyle = aura;
  ctx.beginPath(); ctx.ellipse(cx, cy, BOSS_W, BOSS_H, 0, 0, Math.PI * 2); ctx.fill();

  // Body
  const bg = ctx.createLinearGradient(b.x, b.y, b.x + BOSS_W, b.y + BOSS_H);
  bg.addColorStop(0, "#FF6600"); bg.addColorStop(1, "#880000");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(cx, b.y + BOSS_H - 2);
  ctx.lineTo(b.x + BOSS_W - 2, b.y + 16);
  ctx.lineTo(cx + 12, b.y + 2);
  ctx.lineTo(cx - 12, b.y + 2);
  ctx.lineTo(b.x + 2, b.y + 16);
  ctx.closePath(); ctx.fill();

  // Shoulder cannons
  ctx.fillStyle = "#CC3300";
  ctx.fillRect(b.x - 14, b.y + 20, 18, 8);
  ctx.fillRect(b.x + BOSS_W - 4, b.y + 20, 18, 8);

  // Eyes
  ctx.fillStyle = "#FFD700";
  ctx.beginPath(); ctx.arc(cx - 8, b.y + 22, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 8, b.y + 22, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#FF0000";
  ctx.beginPath(); ctx.arc(cx - 8, b.y + 22, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 8, b.y + 22, 2, 0, Math.PI * 2); ctx.fill();

  // HP bar
  const bw = BOSS_W + 20;
  ctx.fillStyle = "#330000"; ctx.fillRect(b.x - 10, b.y - 12, bw, 7);
  const hpG = ctx.createLinearGradient(b.x - 10, 0, b.x - 10 + bw, 0);
  hpG.addColorStop(0, "#FF4444"); hpG.addColorStop(1, "#FF0000");
  ctx.fillStyle = hpG; ctx.fillRect(b.x - 10, b.y - 12, bw * (b.hp / b.maxHp), 7);
  ctx.strokeStyle = "#FF6600"; ctx.lineWidth = 1; ctx.strokeRect(b.x - 10, b.y - 12, bw, 7);
  ctx.restore();
}

function drawBullet(ctx, b, isPlayer) {
  ctx.save();
  const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + BULLET_H);
  if (isPlayer) {
    g.addColorStop(0, "#FFD700"); g.addColorStop(1, "#FF8C00AA");
  } else {
    g.addColorStop(0, "#FF4444"); g.addColorStop(1, "#FF000066");
  }
  ctx.fillStyle = g;
  ctx.shadowColor = isPlayer ? "#FFD700" : "#FF4444";
  ctx.shadowBlur = 8;
  ctx.fillRect(b.x - BULLET_W / 2, b.y, BULLET_W, BULLET_H);
  ctx.restore();
}

function drawCoin(ctx, c) {
  const cx = c.x + COIN_SIZE / 2, cy = c.y + COIN_SIZE / 2;
  ctx.save();
  const g = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, COIN_SIZE / 2);
  g.addColorStop(0, "#FFF176"); g.addColorStop(0.6, "#FFD700"); g.addColorStop(1, "#FF8C00");
  ctx.fillStyle = g;
  ctx.shadowColor = "#FFD700"; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(cx, cy, COIN_SIZE / 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#080B14"; ctx.font = "bold 11px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("K", cx, cy + 1);
  ctx.restore();
}

function drawExplosion(ctx, e) {
  const t = 1 - e.life;
  ctx.save();
  const g = ctx.createRadialGradient(e.x, e.y, 2, e.x, e.y, e.r * (1 + t));
  g.addColorStop(0, `rgba(255,220,100,${e.life})`);
  g.addColorStop(0.4, `rgba(255,100,20,${e.life * 0.8})`);
  g.addColorStop(1, "transparent");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (1.5 + t), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ─── MAIN COMPONENT ──────────────────────────────────────────────────────────
export default function KaviFighter() {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);
  const animRef = useRef(null);
  const keysRef = useRef({});
  const touchRef = useRef(null);

  const [screen, setScreen] = useState("home"); // home | game | gameover | redeem
  const [uiScore, setUiScore] = useState(0);
  const [uiLives, setUiLives] = useState(3);
  const [uiKavi, setUiKavi] = useState(0);
  const [uiLevel, setUiLevel] = useState(1);
  const [totalKavi, setTotalKavi] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [redeemed, setRedeemed] = useState([]);
  const [redeemMsg, setRedeemMsg] = useState("");
  const [showRedeem, setShowRedeem] = useState(false);

  const initState = useCallback(() => {
    const stars = Array.from({ length: 80 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() < 0.2 ? 2 : 1,
      a: 0.3 + Math.random() * 0.7,
      speed: 0.4 + Math.random() * 1.2,
    }));
    stateRef.current = {
      player: { x: W / 2 - PLAYER_W / 2, y: H - PLAYER_H - 20, vx: 0, shield: 0 },
      bullets: [], enemyBullets: [],
      enemies: [], boss: null,
      coins: [], explosions: [], floatTexts: [],
      stars,
      score: 0, lives: 3, kaviEarned: 0, level: 1,
      spawnTimer: 0, bossTimer: 0, shootTimer: 0,
      enemyShootTimer: 0, levelTimer: 0,
      gameOver: false, invincible: 0,
    };
  }, []);

  const spawnEnemy = useCallback((level) => {
    const types = [
      { color: "#FF4444", darkColor: "#880000", hp: 1, maxHp: 1, speed: 1.2 + level * 0.15, points: 10, shoots: false },
      { color: "#FF8C00", darkColor: "#884400", hp: 2, maxHp: 2, speed: 0.9 + level * 0.12, points: 20, shoots: true },
      { color: "#A020F0", darkColor: "#500090", hp: 3, maxHp: 3, speed: 0.7 + level * 0.1,  points: 30, shoots: true },
    ];
    const t = types[Math.min(Math.floor(Math.random() * Math.min(level, types.length)), types.length - 1)];
    return {
      id: nid(), x: Math.random() * (W - ENEMY_W - 10) + 5,
      y: -ENEMY_H, vy: t.speed, vx: (Math.random() - 0.5) * 0.8,
      shootTimer: Math.random() * 120,
      ...t,
    };
  }, []);

  const spawnBoss = useCallback((level) => ({
    id: nid(), x: W / 2 - BOSS_W / 2, y: -BOSS_H,
    vy: 0.6, vx: 1.2 + level * 0.1, dir: 1,
    hp: 30 + level * 15, maxHp: 30 + level * 15,
    shootTimer: 0, phase: 0,
  }), []);

  const endGame = useCallback((s) => {
    setFinalScore(s.score);
    setTotalKavi(t => t + s.kaviEarned);
    setHighScore(h => Math.max(h, s.score));
    cancelAnimationFrame(animRef.current);
    setScreen("gameover");
  }, []);

  const startGame = useCallback(() => {
    initState();
    setScreen("game");
  }, [initState]);

  // ─── GAME LOOP ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (screen !== "game") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const loop = () => {
      const s = stateRef.current;
      if (!s || s.gameOver) return;

      // ── Stars
      s.stars.forEach(st => { st.y += st.speed; if (st.y > H) st.y = -2; });

      // ── Player move
      const p = s.player;
      const spd = 4.5;
      if (keysRef.current["ArrowLeft"] || keysRef.current["a"]) p.x = Math.max(0, p.x - spd);
      if (keysRef.current["ArrowRight"] || keysRef.current["d"]) p.x = Math.min(W - PLAYER_W, p.x + spd);
      if (keysRef.current["ArrowUp"] || keysRef.current["w"]) p.y = Math.max(0, p.y - spd);
      if (keysRef.current["ArrowDown"] || keysRef.current["s"]) p.y = Math.min(H - PLAYER_H, p.y + spd);
      if (p.shield > 0) p.shield--;
      if (s.invincible > 0) s.invincible--;

      // ── Auto shoot
      s.shootTimer++;
      if (s.shootTimer >= 18) {
        s.shootTimer = 0;
        s.bullets.push({ id: nid(), x: p.x + PLAYER_W / 2, y: p.y, vy: -11 });
        // Double shot at higher levels
        if (s.level >= 3) s.bullets.push({ id: nid(), x: p.x + PLAYER_W / 2 + 14, y: p.y + 6, vy: -11 });
        if (s.level >= 5) s.bullets.push({ id: nid(), x: p.x + PLAYER_W / 2 - 14, y: p.y + 6, vy: -11 });
      }

      // ── Bullets move
      s.bullets = s.bullets.filter(b => { b.y += b.vy; return b.y > -20; });
      s.enemyBullets = s.enemyBullets.filter(b => { b.x += b.vx || 0; b.y += b.vy; return b.y < H + 10; });

      // ── Level up
      s.levelTimer++;
      if (s.levelTimer >= 900) { s.levelTimer = 0; s.level++; setUiLevel(s.level); }

      // ── Spawn enemies
      s.spawnTimer++;
      const spawnRate = Math.max(38, 80 - s.level * 6);
      if (s.spawnTimer >= spawnRate) {
        s.spawnTimer = 0;
        if (!s.boss) s.enemies.push(spawnEnemy(s.level));
      }

      // ── Boss spawn
      s.bossTimer++;
      if (s.bossTimer >= 600 && !s.boss) { s.bossTimer = 0; s.boss = spawnBoss(s.level); }

      // ── Move enemies
      s.enemies = s.enemies.filter(e => {
        e.y += e.vy; e.x += e.vx;
        if (e.x < 0 || e.x > W - ENEMY_W) e.vx *= -1;
        // Enemy shoot
        if (e.shoots) {
          e.shootTimer++;
          if (e.shootTimer >= 90 - s.level * 4) {
            e.shootTimer = 0;
            const dx = (p.x + PLAYER_W / 2) - (e.x + ENEMY_W / 2);
            const dy = (p.y + PLAYER_H / 2) - (e.y + ENEMY_H / 2);
            const dist = Math.hypot(dx, dy);
            s.enemyBullets.push({ id: nid(), x: e.x + ENEMY_W / 2, y: e.y + ENEMY_H, vx: dx / dist * 4, vy: dy / dist * 4 });
          }
        }
        return e.y < H + ENEMY_H;
      });

      // ── Boss move
      if (s.boss) {
        const b = s.boss;
        b.y = Math.min(b.y + b.vy, 60); b.vy *= 0.98;
        b.x += b.vx * b.dir;
        if (b.x < 10 || b.x > W - BOSS_W - 10) b.dir *= -1;
        b.shootTimer++;
        if (b.shootTimer >= 30) {
          b.shootTimer = 0;
          const cx = b.x + BOSS_W / 2, cy = b.y + BOSS_H;
          if (b.phase === 0) {
            s.enemyBullets.push({ id: nid(), x: cx, y: cy, vx: 0, vy: 5 });
          } else {
            [-1, 0, 1].forEach(d => s.enemyBullets.push({ id: nid(), x: cx, y: cy, vx: d * 2.5, vy: 4.5 }));
          }
          if (b.hp < b.maxHp / 2) b.phase = 1;
        }
      }

      // ── Bullet vs Enemy
      const hitSet = new Set();
      s.bullets.forEach(bl => {
        s.enemies.forEach(e => {
          if (!hitSet.has(bl.id) && bl.x > e.x && bl.x < e.x + ENEMY_W && bl.y > e.y && bl.y < e.y + ENEMY_H) {
            hitSet.add(bl.id);
            e.hp--;
            if (e.hp <= 0) {
              s.score += e.points; s.kaviEarned += Math.ceil(e.points / 5);
              s.explosions.push({ id: nid(), x: e.x + ENEMY_W / 2, y: e.y + ENEMY_H / 2, r: 24, life: 1 });
              s.floatTexts.push({ id: nid(), x: e.x + ENEMY_W / 2, y: e.y, text: `+${e.points}`, life: 1, color: "#FFD700" });
              if (Math.random() < 0.35) s.coins.push({ id: nid(), x: e.x + ENEMY_W / 2 - COIN_SIZE / 2, y: e.y, vy: 2 });
              e.hp = 0;
            }
          }
        });
        // Boss hit
        if (s.boss && !hitSet.has(bl.id)) {
          const b = s.boss;
          if (bl.x > b.x - 10 && bl.x < b.x + BOSS_W + 10 && bl.y > b.y && bl.y < b.y + BOSS_H) {
            hitSet.add(bl.id);
            b.hp--;
            if (b.hp <= 0) {
              s.score += 200; s.kaviEarned += 40;
              for (let i = 0; i < 5; i++) s.coins.push({ id: nid(), x: b.x + Math.random() * BOSS_W, y: b.y + Math.random() * BOSS_H, vy: 2 });
              s.explosions.push({ id: nid(), x: b.x + BOSS_W / 2, y: b.y + BOSS_H / 2, r: 50, life: 1 });
              s.floatTexts.push({ id: nid(), x: b.x + BOSS_W / 2, y: b.y - 10, text: "BOSS! +200", life: 1, color: "#FF6600" });
              s.boss = null;
            }
          }
        }
      });
      s.bullets = s.bullets.filter(b => !hitSet.has(b.id));
      s.enemies = s.enemies.filter(e => e.hp > 0);

      // ── Coin collect
      s.coins = s.coins.filter(c => {
        c.y += c.vy;
        const px = p.x + PLAYER_W / 2, py = p.y + PLAYER_H / 2;
        const cx2 = c.x + COIN_SIZE / 2, cy2 = c.y + COIN_SIZE / 2;
        if (Math.hypot(px - cx2, py - cy2) < 28) {
          s.score += 5; s.kaviEarned += 2;
          s.floatTexts.push({ id: nid(), x: c.x, y: c.y, text: "+KAVI", life: 1, color: "#FFD700" });
          return false;
        }
        return c.y < H + COIN_SIZE;
      });

      // ── Enemy bullet hit player
      if (s.invincible <= 0) {
        const px = p.x + PLAYER_W / 2, py = p.y + PLAYER_H / 2;
        s.enemyBullets = s.enemyBullets.filter(b => {
          const hit = Math.hypot(b.x - px, b.y - py) < 20;
          if (hit) {
            if (p.shield > 0) { p.shield = 0; return false; }
            s.lives--;
            s.invincible = 90;
            s.explosions.push({ id: nid(), x: px, y: py, r: 18, life: 1 });
            if (s.lives <= 0) { s.gameOver = true; }
          }
          return !hit;
        });
        // Enemy collision
        s.enemies.forEach(e => {
          if (s.invincible > 0) return;
          if (px > e.x && px < e.x + ENEMY_W && py > e.y && py < e.y + ENEMY_H) {
            s.lives--; s.invincible = 90;
            e.hp = 0;
            if (s.lives <= 0) s.gameOver = true;
          }
        });
      }

      // ── Explosions / floats decay
      s.explosions = s.explosions.filter(e => { e.life -= 0.045; return e.life > 0; });
      s.floatTexts = s.floatTexts.filter(f => { f.y -= 0.8; f.life -= 0.025; return f.life > 0; });

      // ── UI update (throttled)
      setUiScore(s.score); setUiLives(s.lives); setUiKavi(s.kaviEarned);

      // ─── DRAW ─────────────────────────────────────────────────────────────
      ctx.fillStyle = "#080B14";
      ctx.fillRect(0, 0, W, H);

      // Nebula bg
      const nb = ctx.createRadialGradient(W * 0.3, H * 0.2, 20, W * 0.3, H * 0.2, 200);
      nb.addColorStop(0, "rgba(0,30,80,0.4)"); nb.addColorStop(1, "transparent");
      ctx.fillStyle = nb; ctx.fillRect(0, 0, W, H);
      const nb2 = ctx.createRadialGradient(W * 0.8, H * 0.7, 20, W * 0.8, H * 0.7, 180);
      nb2.addColorStop(0, "rgba(60,0,80,0.3)"); nb2.addColorStop(1, "transparent");
      ctx.fillStyle = nb2; ctx.fillRect(0, 0, W, H);

      drawStars(ctx, s.stars);

      // Explosions (behind)
      s.explosions.forEach(e => drawExplosion(ctx, e));

      // Coins
      s.coins.forEach(c => drawCoin(ctx, c));

      // Enemies
      s.enemies.forEach(e => drawEnemy(ctx, e));
      if (s.boss) drawBoss(ctx, s.boss);

      // Enemy bullets
      s.enemyBullets.forEach(b => drawBullet(ctx, b, false));

      // Player (flicker when invincible)
      if (s.invincible <= 0 || Math.floor(Date.now() / 80) % 2 === 0) {
        drawPlayerPlane(ctx, p.x, p.y, p.shield);
      }

      // Player bullets
      s.bullets.forEach(b => drawBullet(ctx, b, true));

      // Float texts
      s.floatTexts.forEach(f => {
        ctx.save();
        ctx.globalAlpha = f.life;
        ctx.fillStyle = f.color;
        ctx.font = "bold 13px 'Trebuchet MS'";
        ctx.textAlign = "center";
        ctx.shadowColor = f.color; ctx.shadowBlur = 8;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      });

      // Border glow
      ctx.save();
      ctx.strokeStyle = "rgba(0,245,255,0.15)"; ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, W - 2, H - 2);
      ctx.restore();

      if (s.gameOver) { endGame(s); return; }
      animRef.current = requestAnimationFrame(loop);
    };

    animRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animRef.current);
  }, [screen, spawnEnemy, spawnBoss, endGame]);

  // ─── KEYS ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const down = e => { keysRef.current[e.key] = true; };
    const up = e => { keysRef.current[e.key] = false; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  // ─── TOUCH CONTROLS ────────────────────────────────────────────────────────
  const handleTouchMove = useCallback((e) => {
    if (screen !== "game") return;
    const touch = e.touches[0];
    const canvas = canvasRef.current;
    if (!canvas || !stateRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width, scaleY = H / rect.height;
    const tx = (touch.clientX - rect.left) * scaleX;
    const ty = (touch.clientY - rect.top) * scaleY;
    stateRef.current.player.x = Math.max(0, Math.min(W - PLAYER_W, tx - PLAYER_W / 2));
    stateRef.current.player.y = Math.max(0, Math.min(H - PLAYER_H, ty - PLAYER_H / 2));
  }, [screen]);

  const redeemReward = (reward) => {
    if (totalKavi < reward.cost) {
      setRedeemMsg(`❌ Need ${reward.cost - totalKavi} more KAVI`);
      setTimeout(() => setRedeemMsg(""), 2000);
      return;
    }
    setTotalKavi(t => t - reward.cost);
    setRedeemed(r => [...r, reward.id]);
    setRedeemMsg(`✅ ${reward.name} Redeemed!`);
    setTimeout(() => setRedeemMsg(""), 2500);
  };

  // ─── SCREENS ───────────────────────────────────────────────────────────────
  const rootStyle = {
    minHeight: "100vh", background: "#080B14",
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    fontFamily: "'Trebuchet MS', sans-serif",
    position: "relative", overflow: "hidden",
  };

  // HOME
  if (screen === "home") return (
    <div style={rootStyle}>
      <StarBg />
      <div style={card}>
        <div style={{ fontSize: 72, textAlign: "center", marginBottom: 4, filter: "drop-shadow(0 0 20px #00F5FF)" }}>✈️</div>
        <h1 style={bigTitle}>KAVI FIGHTER</h1>
        <p style={sub}>Destroy enemies · Collect KAVI coins · Become the Ace</p>

        <div style={infoBox}>
          <InfoRow icon="✈️" text="Arrow keys / WASD to move" />
          <InfoRow icon="⚡" text="Auto-fire — shoot all enemies!" />
          <InfoRow icon="🪙" text="Collect KAVI coins (+2 each)" />
          <InfoRow icon="👾" text="Boss appears every 600 ticks!" />
          <InfoRow icon="💥" text="3 lives — don't get hit!" />
          <InfoRow icon="📱" text="Touch/drag on mobile to move" />
        </div>

        {highScore > 0 && <div style={{ color: "#FFD700", fontWeight: 800, fontSize: 13, marginBottom: 8 }}>🏆 High Score: {highScore}</div>}
        <div style={{ color: "#aaa", fontSize: 14, marginBottom: 20 }}>💰 Total KAVI: <b style={{ color: "#FFD700" }}>{totalKavi}</b></div>

        <button style={playBtn} onClick={startGame}>🚀 LAUNCH FIGHTER</button>
        {totalKavi > 0 && <button style={secBtn} onClick={() => setScreen("redeem")}>🎁 Redeem Rewards</button>}
      </div>
    </div>
  );

  // GAME
  if (screen === "game") return (
    <div style={{ ...rootStyle, padding: 0 }}>
      {/* HUD */}
      <div style={hud}>
        <HudItem label="SCORE" val={uiScore} color="#FFD700" />
        <HudItem label="LV" val={uiLevel} color="#00F5FF" />
        <div style={{ display: "flex", gap: 4 }}>
          {Array.from({ length: 3 }).map((_, i) => (
            <span key={i} style={{ fontSize: 18, opacity: i < uiLives ? 1 : 0.2 }}>❤️</span>
          ))}
        </div>
        <HudItem label="KAVI" val={uiKavi} color="#FFD700" />
      </div>

      <canvas
        ref={canvasRef} width={W} height={H}
        style={{ display: "block", touchAction: "none", maxWidth: "100%", cursor: "none",
          borderLeft: "1px solid rgba(0,245,255,0.1)", borderRight: "1px solid rgba(0,245,255,0.1)" }}
        onTouchMove={handleTouchMove}
        onTouchStart={handleTouchMove}
      />

      <div style={{ color: "#666", fontSize: 11, padding: "6px 0", letterSpacing: 0.5 }}>
        ← → ↑ ↓ / WASD to move  •  Touch to fly on mobile
      </div>
    </div>
  );

  // GAME OVER
  if (screen === "gameover") return (
    <div style={rootStyle}>
      <StarBg />
      <div style={card}>
        <div style={{ fontSize: 56, marginBottom: 4 }}>💥</div>
        <h2 style={{ ...bigTitle, fontSize: 28 }}>MISSION OVER</h2>
        <div style={{ fontSize: 56, fontWeight: 900,
          background: "linear-gradient(135deg,#FFD700,#FF8C00)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", lineHeight: 1 }}>
          {finalScore}
        </div>
        <div style={{ color: "#666", fontSize: 12, marginBottom: 16 }}>points scored</div>
        {finalScore >= highScore && finalScore > 0 && (
          <div style={{ color: "#FFD700", fontWeight: 800, fontSize: 14, marginBottom: 12 }}>🌟 NEW HIGH SCORE!</div>
        )}
        <div style={row}><span>💰 KAVI Earned</span><b style={{ color: "#FFD700" }}>+{uiKavi}</b></div>
        <div style={row}><span>🏦 Total KAVI</span><b style={{ color: "#00F5FF" }}>{totalKavi}</b></div>
        <div style={row}><span>🏆 High Score</span><b style={{ color: "#A78BFA" }}>{highScore}</b></div>

        <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap", justifyContent: "center" }}>
          <button style={playBtn} onClick={startGame}>🔁 Retry</button>
          <button style={secBtn} onClick={() => setScreen("redeem")}>🎁 Redeem</button>
          <button style={{ ...secBtn, background: "transparent", border: "1px solid #ffffff22", color: "#888" }} onClick={() => setScreen("home")}>🏠 Home</button>
        </div>
      </div>
    </div>
  );

  // REDEEM
  if (screen === "redeem") return (
    <div style={{ ...rootStyle, padding: "20px 12px" }}>
      <StarBg />
      <div style={{ ...card, maxWidth: 400, padding: "20px 16px", overflowY: "auto", maxHeight: "95vh" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <h2 style={{ ...bigTitle, fontSize: 20, margin: 0 }}>🎁 REWARDS</h2>
          <div style={{ background: "#FFD70018", border: "1px solid #FFD70044", borderRadius: 20, padding: "4px 14px", fontSize: 13, color: "#FFD700", fontWeight: 800 }}>
            💰 {totalKavi} KAVI
          </div>
        </div>
        {redeemMsg && (
          <div style={{ background: redeemMsg.startsWith("✅") ? "#00F5FF18" : "#FF444418",
            border: `1px solid ${redeemMsg.startsWith("✅") ? "#00F5FF44" : "#FF444444"}`,
            borderRadius: 10, padding: "8px 14px", fontSize: 13,
            color: redeemMsg.startsWith("✅") ? "#00F5FF" : "#FF6B6B",
            marginBottom: 12, textAlign: "center", fontWeight: 700 }}>
            {redeemMsg}
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {REWARDS.map(r => {
            const owned = redeemed.includes(r.id);
            const can = totalKavi >= r.cost;
            return (
              <div key={r.id} style={{ background: owned ? "#A78BFA18" : "#ffffff08",
                border: `1px solid ${owned ? "#A78BFA44" : can ? "#FFD70028" : "#ffffff12"}`,
                borderRadius: 14, padding: "14px 10px",
                display: "flex", flexDirection: "column", alignItems: "center", gap: 5,
                opacity: !can && !owned ? 0.55 : 1 }}>
                <span style={{ fontSize: 28 }}>{r.icon}</span>
                <span style={{ fontSize: 11, fontWeight: 800, color: "#fff", textAlign: "center", lineHeight: 1.3 }}>{r.name}</span>
                <span style={{ fontSize: 9, color: "#777", textAlign: "center" }}>{r.desc}</span>
                <div style={{ color: "#FFD700", fontSize: 11, fontWeight: 800 }}>💰 {r.cost}</div>
                <button onClick={() => !owned && redeemReward(r)} style={{
                  marginTop: 4, padding: "5px 14px", borderRadius: 20, border: "none",
                  background: owned ? "#A78BFA33" : can ? "linear-gradient(135deg,#FFD700,#FF8C00)" : "#ffffff12",
                  color: owned ? "#A78BFA" : can ? "#080B14" : "#555",
                  fontWeight: 900, fontSize: 10, cursor: owned ? "default" : can ? "pointer" : "not-allowed",
                  letterSpacing: 0.5 }}>
                  {owned ? "✓ OWNED" : "REDEEM"}
                </button>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 16, justifyContent: "center", flexWrap: "wrap" }}>
          <button style={playBtn} onClick={startGame}>🚀 Play More</button>
          <button style={{ ...secBtn, background: "transparent", border: "1px solid #ffffff22", color: "#888" }} onClick={() => setScreen("home")}>🏠 Home</button>
        </div>
      </div>
    </div>
  );
}

// ─── SUB COMPONENTS ───────────────────────────────────────────────────────────
function StarBg() {
  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      {Array.from({ length: 60 }, (_, i) => (
        <div key={i} style={{
          position: "absolute",
          left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%`,
          width: Math.random() < 0.2 ? 3 : 1.5,
          height: Math.random() < 0.2 ? 3 : 1.5,
          background: "#fff",
          borderRadius: "50%",
          opacity: 0.2 + Math.random() * 0.6,
        }} />
      ))}
      <div style={{ position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 25% 25%, rgba(0,80,180,0.18) 0%, transparent 60%), radial-gradient(ellipse at 75% 75%, rgba(100,0,150,0.15) 0%, transparent 60%)" }} />
    </div>
  );
}

function InfoRow({ icon, text }) {
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 12, color: "#bbb" }}>
      <span style={{ fontSize: 16, width: 22, textAlign: "center" }}>{icon}</span>
      <span>{text}</span>
    </div>
  );
}

function HudItem({ label, val, color }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <span style={{ color: "#555", fontSize: 9, fontWeight: 700, letterSpacing: 1 }}>{label}</span>
      <span style={{ color, fontSize: 18, fontWeight: 900, lineHeight: 1 }}>{val}</span>
    </div>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const card = {
  position: "relative", background: "rgba(255,255,255,0.04)",
  backdropFilter: "blur(20px)", border: "1px solid rgba(0,245,255,0.18)",
  borderRadius: 24, padding: "28px 22px", width: "100%", maxWidth: 380,
  textAlign: "center", boxShadow: "0 0 60px rgba(0,245,255,0.06), 0 20px 60px rgba(0,0,0,0.5)",
};
const bigTitle = {
  fontSize: 32, fontWeight: 900, letterSpacing: 4, textTransform: "uppercase", margin: "0 0 6px",
  background: "linear-gradient(135deg,#00F5FF,#0088FF)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
};
const sub = { color: "#666", fontSize: 12, marginBottom: 18, letterSpacing: 0.5 };
const infoBox = {
  background: "rgba(0,245,255,0.04)", border: "1px solid rgba(0,245,255,0.1)",
  borderRadius: 14, padding: "12px 14px", marginBottom: 16,
  display: "flex", flexDirection: "column", gap: 7, textAlign: "left",
};
const playBtn = {
  background: "linear-gradient(135deg,#00F5FF,#0066CC)", color: "#080B14",
  border: "none", borderRadius: 30, padding: "14px 32px",
  fontSize: 15, fontWeight: 900, cursor: "pointer", letterSpacing: 1,
  boxShadow: "0 0 24px rgba(0,245,255,0.5)",
};
const secBtn = {
  background: "rgba(0,245,255,0.1)", color: "#00F5FF",
  border: "1px solid rgba(0,245,255,0.3)", borderRadius: 30,
  padding: "12px 24px", fontSize: 13, fontWeight: 700,
  cursor: "pointer", marginTop: 10,
};
const hud = {
  width: 380, maxWidth: "100%", display: "flex", justifyContent: "space-between",
  alignItems: "center", padding: "8px 16px",
  background: "rgba(0,245,255,0.06)", border: "1px solid rgba(0,245,255,0.15)",
  borderRadius: "16px 16px 0 0",
};
const row = {
  display: "flex", justifyContent: "space-between", padding: "7px 12px",
  background: "rgba(255,255,255,0.04)", borderRadius: 10, marginBottom: 6,
  fontSize: 13, color: "#ccc",
};
