// Canvas painting: grass with mowing stripes, the asphalt ribbon with kerbs and a
// checkered finish line, boost pads, skid marks, the four cars, and the HUD — lap, position,
// speed and race time — plus the title, countdown and results screens. Everything is drawn
// from the world state, so a screenshot is exactly what a player sees.

import { BOOST_PADS, FIELD, FONT, LAPS, PALETTE, TRACK_HALF } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_COUNTDOWN = 1;
export const SCREEN_PLAY = 2;
export const SCREEN_PAUSED = 3;
export const SCREEN_OVER = 4;

function fmtTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

export function formatTime(ms) {
  return fmtTime(ms);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return scale;
  }

  function drawGrass() {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mowing stripes across the infield and outfield.
    ctx.fillStyle = PALETTE.grassLight;
    for (let x = 0; x < FIELD.width; x += 160) ctx.fillRect(x, 0, 80, FIELD.height);
    ctx.fillStyle = PALETTE.grassDark;
    for (let y = 0; y < FIELD.height; y += 160) ctx.fillRect(0, y, FIELD.width, 80);
  }

  function drawTrack(state) {
    const line = state.line;
    const n = line.length;
    // Asphalt ribbon.
    ctx.beginPath();
    for (let i = 0; i <= n; i += 1) {
      const p = line[i % n];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = TRACK_HALF * 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    // Outer edge.
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = TRACK_HALF * 2 + 6;
    ctx.globalCompositeOperation = 'destination-over';
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    // Kerbs on the outside of corners: red/white dashes along the outer edge.
    for (let i = 0; i < n; i += 24) {
      const p = line[i];
      const q = line[(i + 1) % n];
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      const segLen = Math.hypot(q.x - p.x, q.y - p.y);
      if (segLen < 0.5) continue;
      ctx.fillStyle = Math.floor(i / 24) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      ctx.fillRect(p.x + nx * (TRACK_HALF + 1) - 3, p.y + ny * (TRACK_HALF + 1) - 3, 7, 7);
    }
    // Centre dashed line.
    ctx.beginPath();
    for (let i = 0; i < n; i += 2) {
      const p = line[i];
      const q = line[(i + 1) % n];
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
    ctx.strokeStyle = 'rgba(232, 228, 216, 0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 26]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Boost pads: cyan chevrons across the asphalt.
    ctx.fillStyle = PALETTE.boost;
    for (const pad of BOOST_PADS) {
      const from = Math.floor(pad.from * n);
      const to = Math.floor(pad.to * n);
      for (let i = from; i <= to; i += 6) {
        const p = line[i % n];
        const nx = -Math.sin(p.angle);
        const ny = Math.cos(p.angle);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.beginPath();
        ctx.moveTo(-8, -TRACK_HALF + 8);
        ctx.lineTo(8, -TRACK_HALF + 8);
        ctx.lineTo(2, 0);
        ctx.lineTo(8, TRACK_HALF - 8);
        ctx.lineTo(-8, TRACK_HALF - 8);
        ctx.lineTo(-2, 0);
        ctx.closePath();
        ctx.globalAlpha = 0.85;
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    drawFinishLine(line);
  }

  function drawFinishLine(line) {
    // Checkered strip across the asphalt at sample 0, the start/finish line.
    const p = line[0];
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    const dx = Math.cos(p.angle);
    const dy = Math.sin(p.angle);
    const rows = 2;
    const cols = 8;
    const cellW = (TRACK_HALF * 2) / cols;
    const cellH = 7;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f2ede2' : '#14161a';
        const lx = -TRACK_HALF + c * cellW;
        const ly = -cellH + r * cellH;
        ctx.fillRect(p.x + dx * ly + nx * lx, p.y + dy * ly + ny * lx, cellW + 1, cellH + 1);
      }
    }
  }

  function drawSkids(state) {
    for (const skid of state.skids) {
      ctx.save();
      ctx.translate(skid.x, skid.y);
      ctx.rotate(skid.angle);
      ctx.fillStyle = `rgba(20, 22, 26, ${0.45 * skid.life})`;
      ctx.fillRect(-14, -8, 28, 4);
      ctx.fillRect(-14, 4, 28, 4);
      ctx.restore();
    }
    for (const spark of state.sparks) {
      ctx.fillStyle = `rgba(57, 213, 255, ${spark.life * 1.6})`;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle + car.drift);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(-17, -8, 36, 20);
    // Body: nose, cockpit, rear wing — a silhouette distinct from the rivals'.
    ctx.fillStyle = car.dark;
    ctx.fillRect(-17, -9, 34, 18);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(10, -8);
    ctx.lineTo(-14, -8);
    ctx.lineTo(-17, -5);
    ctx.lineTo(-17, 5);
    ctx.lineTo(-14, 8);
    ctx.lineTo(10, 8);
    ctx.closePath();
    ctx.fill();
    // Cockpit and stripe.
    ctx.fillStyle = '#10131a';
    ctx.fillRect(-2, -5, 10, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fillRect(8, -2, 8, 4);
    // Rear wing.
    ctx.fillStyle = car.dark;
    ctx.fillRect(-19, -11, 4, 22);
    // Boost flame.
    if (car.boost > 0) {
      ctx.fillStyle = PALETTE.boost;
      ctx.beginPath();
      ctx.moveTo(-19, -6);
      ctx.lineTo(-30 - Math.random() * 8, 0);
      ctx.lineTo(-19, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Name tag above the car.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    const label = car.isPlayer ? 'YOU' : car.name.toUpperCase();
    const w = ctx.measureText(label).width + 12;
    ctx.fillRect(car.x - w / 2, car.y - 40, w, 18);
    ctx.fillStyle = car.isPlayer ? PALETTE.gold : PALETTE.text;
    ctx.fillText(label, car.x, car.y - 27);
  }

  function drawHud(state, screen, bestLapMs, countdown) {
    const player = state.cars[0];
    // Top bar.
    ctx.fillStyle = 'rgba(23, 27, 34, 0.88)';
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 24, 42);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`P${state.position}`, 190, 42);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(`TIME ${fmtTime(state.raceMs)}`, 300, 40);
    const best = player.bestLapMs || bestLapMs;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(best ? `BEST LAP ${fmtTime(best)}` : 'BEST LAP --:--.-', 520, 40);
    // Speed, bottom right: big number, unit, and a bar.
    const kmh = Math.round(Math.abs(player.speed) * 0.36);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText(String(kmh), FIELD.width - 90, FIELD.height - 28);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('km/h', FIELD.width - 24, FIELD.height - 28);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(FIELD.width - 260, FIELD.height - 14, 200, 8);
    ctx.fillStyle = player.boost > 0 ? PALETTE.boost : PALETTE.player;
    ctx.fillRect(FIELD.width - 260, FIELD.height - 14, 200 * Math.min(1, Math.abs(player.speed) / 540), 8);
    if (player.offTrack && screen === SCREEN_PLAY) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — SLOWING', FIELD.width / 2, 96);
    }
    if (screen === SCREEN_COUNTDOWN) {
      const n = Math.ceil(countdown);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = n <= 0 ? '#7ee787' : PALETTE.text;
      ctx.font = `bold 140px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(n <= 0 ? 'GO!' : String(n), FIELD.width / 2, FIELD.height / 2 + 50);
      ctx.font = `24px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Hold UP / W to launch — steer with ← → or the mouse', FIELD.width / 2, FIELD.height / 2 + 110);
    }
  }

  function drawPanel(title, lines, footnote) {
    ctx.fillStyle = 'rgba(23, 27, 34, 0.92)';
    const w = 620;
    const h = 120 + lines.length * 36 + (footnote ? 44 : 0);
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.player;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, y + 62);
    ctx.font = `22px ${FONT}`;
    lines.forEach((lineText, i) => {
      ctx.fillStyle = i === 0 ? PALETTE.gold : PALETTE.text;
      ctx.fillText(lineText, FIELD.width / 2, y + 112 + i * 36);
    });
    if (footnote) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `18px ${FONT}`;
      ctx.fillText(footnote, FIELD.width / 2, y + h - 18);
    }
  }

  return {
    draw(state, screen, bestLapMs, countdown) {
      fit();
      drawGrass();
      drawTrack(state);
      drawSkids(state);
      for (const car of state.cars) drawCar(car);
      drawHud(state, screen, bestLapMs, countdown);
      if (screen === SCREEN_TITLE) {
        drawPanel(
          'EMBER RIDGE GP',
          [
            '3 laps · 4 cars · one checkered line',
            'UP / W accelerate · DOWN / S brake · ← → steer',
            'Mouse: hold to throttle, steer toward the pointer',
            'Cyan chevrons are boost pads · grass slows you down',
          ],
          'Press Space or click to start',
        );
      } else if (screen === SCREEN_PAUSED) {
        drawPanel('PAUSED', ['Press P or Space to keep racing'], null);
      } else if (screen === SCREEN_OVER) {
        const player = state.cars[0];
        const place = ['1st', '2nd', '3rd', '4th'][state.position - 1];
        drawPanel(
          `FINISH — ${place.toUpperCase()}`,
          [
            `Total time ${fmtTime(player.finishMs)}`,
            `Best lap ${player.bestLapMs ? fmtTime(player.bestLapMs) : '--:--.-'}`,
            `Final lap ${Math.min(player.lap, LAPS)}/${LAPS} · ${state.cars.length} cars`,
          ],
          'Press Space or click to race again',
        );
      }
    },
  };
}
