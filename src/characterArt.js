// Bespoke 2.5D Realistic-Cartoony Character Art for all 12 Heroes of Aether Vanguard
// Every hero's silhouette, headgear, armor, accessories, and weapon unmistakably embody their name,
// rendered in a clean, simple realistic-cartoony style with 3-tone cel shading and rim lighting.

const INK = '#070b14';

function shadeHex(hex, factor) {
  if (!hex || hex[0] !== '#') return hex || '#ffffff';
  const c = hex.slice(1);
  const full = c.length === 3 ? c.split('').map(ch => ch + ch).join('') : c;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

export function drawHeroCharacterArt(ctx, cx, cy, hero, angle, r, actor, time) {
  ctx.save();
  ctx.translate(cx, cy);

  const isMoving = actor ? actor.isMoving : false;
  const isAirborne = actor ? actor.z > 6 : false;
  const facingLeft = Math.cos(angle) < -0.15;
  const stride = isMoving && !isAirborne ? Math.sin(time * 15.5) : 0;
  const strideCos = isMoving && !isAirborne ? Math.cos(time * 15.5) : 0;
  const idleBreath = Math.sin(time * 3.6 + r) * 1.05;

  // Dynamic realistic-cartoony squash & stretch
  let scaleX = 1;
  let scaleY = 1;
  if (actor) {
    if (actor.landSquashTimer > 0) {
      const sq = Math.sin((actor.landSquashTimer / 0.16) * Math.PI) * 0.14;
      scaleX += sq;
      scaleY -= sq * 0.9;
    } else if (isAirborne) {
      const stretch = Math.max(-0.08, Math.min(0.11, (actor.vz || 0) * 0.00024));
      scaleX -= stretch * 0.65;
      scaleY += stretch;
    } else if (actor.dashTimer > 0) {
      scaleX += 0.08;
      scaleY -= 0.06;
    }
  }
  ctx.scale(scaleX, scaleY);

  // Subtle lean in movement / dash direction
  if (actor && (actor.dashTimer > 0 || actor.isMoving)) {
    const lean = Math.max(-0.12, Math.min(0.12, (actor.vx || 0) * 0.00026 + (actor.dashTimer > 0 ? Math.cos(angle) * 0.08 : 0)));
    ctx.rotate(lean);
  }

  // Heroic stylized proportions (slightly taller, sleeker realistic-cartoon silhouette)
  const torsoH = hero.visual === 'mech' ? 30 : hero.visual === 'heavy' ? 27 : 24;
  const chestW = hero.visual === 'mech' ? r * 2.12 : hero.visual === 'heavy' ? r * 1.94 : r * 1.64;
  const waistW = hero.id === 'titan' ? chestW * 0.86 : chestW * 0.74;
  const hipY = -7.5;
  const shoulderY = hipY - torsoH + idleBreath;
  const headY = shoulderY - 9.6;

  // 0. STATUS & ULT BACKDROP AURAS
  if (actor && actor.ultActiveTimer > 0) {
    ctx.save();
    const auraR = r + 22 + Math.sin(time * 12) * 3.5;
    const grad = ctx.createRadialGradient(0, shoulderY + 10, 4, 0, shoulderY + 10, auraR);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    grad.addColorStop(0.55, 'rgba(250, 204, 21, 0.24)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, shoulderY + 10, auraR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, hipY + 4, r * 1.48, r * 0.62, 0, time * 5.2, time * 5.2 + Math.PI * 1.25);
    ctx.stroke();
    ctx.restore();
  }

  if (actor && (actor.speedBoostTimer > 0 || actor.dashTimer > 0)) {
    ctx.save();
    const dir = facingLeft ? 1 : -1;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.62)';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ly = shoulderY + 3 + i * 8.5;
      const offset = ((time * 95 + i * 11) % 18);
      ctx.beginPath();
      ctx.moveTo(dir * (r * 0.85 + offset * 0.4), ly);
      ctx.lineTo(dir * (r * 1.85 + offset), ly);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 1. BACK LAYER ACCESSORIES (Signature name-defining silhouettes!)
  drawBackAccessory(ctx, hero, r, shoulderY, hipY, time, isAirborne, facingLeft, isMoving);

  // 2. ANIMATED LEGS & SCULPTED ARMORED BOOTS (Phantom gets ghostly hover mist!)
  if (hero.id === 'phantom') {
    // Spectral floating wraith-tail & translucent hover wisps beneath Phantom
    ctx.save();
    const floatSway = Math.sin(time * 5.5) * 3;
    const ghostGrad = ctx.createLinearGradient(0, hipY - 2, 0, 8);
    ghostGrad.addColorStop(0, 'rgba(192, 132, 252, 0.85)');
    ghostGrad.addColorStop(0.6, 'rgba(34, 211, 238, 0.45)');
    ghostGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = ghostGrad;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, hipY);
    ctx.lineTo(r * 0.62, hipY);
    ctx.lineTo(r * 0.72 + floatSway, 5);
    ctx.lineTo(r * 0.25 + floatSway * 0.5, 0);
    ctx.lineTo(floatSway * 0.8, 7.5);
    ctx.lineTo(-r * 0.3 + floatSway * 0.4, 0.5);
    ctx.lineTo(-r * 0.72 + floatSway, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    const legSpread = r * 0.43;
    const leftFootY = stride * 4.8;
    const rightFootY = -stride * 4.8;
    const leftLift = Math.max(0, strideCos) * 2.5;
    const rightLift = Math.max(0, -strideCos) * 2.5;

    drawLeg(ctx, -legSpread, hipY, leftFootY, leftLift, hero, -1);
    drawLeg(ctx, legSpread, hipY, rightFootY, rightLift, hero, 1);
  }

  // 2b. OFF-HAND / REAR ARM
  const offSide = facingLeft ? 1 : -1;
  const offSwing = -stride * 2.4;
  const offX = offSide * (chestW * 0.52);
  const offY = shoulderY + 11.5 + offSwing;
  ctx.save();
  ctx.fillStyle = shadeHex(hero.secondary, 0.95);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(offX - 3.6, shoulderY + 4, 7.2, 10 + offSwing * 0.35, 3.2);
  ctx.fill();
  ctx.stroke();
  const gGrad = ctx.createRadialGradient(offX - 1.2, offY - 1.2, 0.8, offX, offY, 4.4);
  gGrad.addColorStop(0, shadeHex(hero.color, 1.25));
  gGrad.addColorStop(1, shadeHex(hero.color, 0.65));
  ctx.fillStyle = gGrad;
  ctx.beginPath();
  ctx.arc(offX, offY, 4.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 3. SCULPTED TAPERED TORSO / CHEST ARMOR (with hero-specific armor detailing)
  const halfC = chestW / 2;
  const halfW = waistW / 2;
  const drawTorsoPath = () => {
    ctx.beginPath();
    ctx.moveTo(-halfC + 4, shoulderY);
    ctx.lineTo(halfC - 4, shoulderY);
    ctx.quadraticCurveTo(halfC + 1, shoulderY, halfC, shoulderY + 6);
    ctx.lineTo(halfW, hipY + 1);
    ctx.quadraticCurveTo(halfW - 1, hipY + 4, halfW - 5, hipY + 4);
    ctx.lineTo(-halfW + 5, hipY + 4);
    ctx.quadraticCurveTo(-halfW + 1, hipY + 4, -halfW, hipY + 1);
    ctx.lineTo(-halfC, shoulderY + 6);
    ctx.quadraticCurveTo(-halfC - 1, shoulderY, -halfC + 4, shoulderY);
    ctx.closePath();
  };

  const torsoGrad = ctx.createLinearGradient(-halfC, shoulderY, halfC, hipY + 4);
  torsoGrad.addColorStop(0, shadeHex(hero.color, 1.32));
  torsoGrad.addColorStop(0.42, hero.color);
  torsoGrad.addColorStop(0.82, shadeHex(hero.color, 0.66));
  torsoGrad.addColorStop(1, shadeHex(hero.color, 0.52));

  drawTorsoPath();
  ctx.fillStyle = torsoGrad;
  ctx.fill();

  // Clipped interior cel-shading + hero-specific chest texture
  ctx.save();
  drawTorsoPath();
  ctx.clip();

  // Right-side core shadow band
  ctx.fillStyle = 'rgba(5, 9, 20, 0.34)';
  ctx.beginPath();
  ctx.ellipse(halfC * 0.58, shoulderY + torsoH * 0.55, halfC * 0.55, torsoH * 0.72, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Upper pectoral armor highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-halfC * 0.28, shoulderY + 5.5, halfC * 0.54, torsoH * 0.26, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Hero-specific chest identity details
  if (hero.id === 'viper') {
    // Reptilian diamond snake-scale chevrons across torso!
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.4;
    for (let row = 0; row < 3; row++) {
      const sy = shoulderY + 4 + row * 5.2;
      ctx.beginPath();
      ctx.moveTo(-halfC * 0.65, sy);
      ctx.lineTo(0, sy + 3.8);
      ctx.lineTo(halfC * 0.65, sy);
      ctx.stroke();
    }
  } else if (hero.id === 'titan') {
    // Industrial yellow-black hazard stripes along lower mech chassis
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-halfC, hipY - 9, chestW, 5);
    ctx.fillStyle = '#facc15';
    for (let sx = -halfC - 6; sx < halfC + 6; sx += 8) {
      ctx.beginPath();
      ctx.moveTo(sx, hipY - 4);
      ctx.lineTo(sx + 4, hipY - 9);
      ctx.lineTo(sx + 7, hipY - 9);
      ctx.lineTo(sx + 3, hipY - 4);
      ctx.closePath();
      ctx.fill();
    }
  } else if (hero.id === 'forge') {
    // Blacksmith dark iron apron framing a glowing furnace grate!
    ctx.fillStyle = '#292524';
    ctx.fillRect(-halfW * 0.7, shoulderY + 4, waistW * 0.7, torsoH);
  }

  // Cool sky rim light on right silhouette edge
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(halfC - 1.5, shoulderY + 4);
  ctx.lineTo(halfW - 1.5, hipY + 1);
  ctx.stroke();

  // Tactical belt
  ctx.fillStyle = hero.secondary;
  ctx.fillRect(-halfC, hipY - 4.5, chestW, 6.2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-halfC, hipY - 4.5);
  ctx.lineTo(halfC, hipY - 4.5);
  ctx.stroke();
  ctx.restore();

  // Center belt buckle
  ctx.fillStyle = hero.accent;
  ctx.beginPath();
  ctx.roundRect(-4.6, hipY - 5.2, 9.2, 6.4, 1.8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(-3.2, hipY - 4.2, 4, 1.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Bespoke Name-Defining Chest Emblem!
  drawChestEmblem(ctx, hero, shoulderY, time);

  // Crisp comic outline around torso
  drawTorsoPath();
  ctx.strokeStyle = actor && actor.fortifyTimer > 0 ? '#fbbf24' : INK;
  ctx.lineWidth = actor && actor.fortifyTimer > 0 ? 2.6 : 2.1;
  ctx.stroke();

  // Top collar highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-halfC * 0.52, shoulderY + 1.4);
  ctx.lineTo(halfC * 0.36, shoulderY + 1.4);
  ctx.stroke();

  // 4. BESPOKE HERO SHOULDER PAULDRONS (Shields for Aegis, Ice Spikes for Frostbyte, Anvils for Forge, etc.)
  drawHeroPauldrons(ctx, hero, halfC, shoulderY, r, time);

  // Neck cast shadow
  ctx.fillStyle = 'rgba(5, 9, 18, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, shoulderY + 1.6, r * 0.5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5. BESPOKE NAME-DEFINING HEAD / HELMET / MASK / FACE
  drawHeroHead(ctx, hero, headY, r, angle, time);

  // 6. FRONT ARM & CHUNKY BESPOKE 2.5D WEAPON + MUZZLE FLASH
  drawHeldWeapon(ctx, hero, shoulderY + 9, r, angle, actor, time);

  // 7. COMBAT STATUS VISUALS
  if (actor && actor.burnTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const fx = Math.sin(time * 12 + i * 1.9) * (r * 0.7);
      const fy = shoulderY + 8 - ((time * 32 + i * 8) % 22);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(249, 115, 22, 0.85)' : 'rgba(253, 224, 71, 0.82)';
      ctx.beginPath();
      ctx.arc(fx, fy, 3.6 - i * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (actor && actor.slowTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)';
    ctx.fillStyle = 'rgba(165, 243, 252, 0.42)';
    ctx.lineWidth = 1.4;
    for (const dx of [-r * 0.65, r * 0.65]) {
      ctx.beginPath();
      ctx.moveTo(dx, 3.5);
      ctx.lineTo(dx - 3.5, -6);
      ctx.lineTo(dx + 3.5, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (actor && actor.stunTimer > 0) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const a = time * 6.5 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * (r * 0.85);
      const sy = headY - 12 + Math.sin(a) * 4.5;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (actor && actor.hitFlashTimer > 0) {
    ctx.save();
    const alpha = Math.min(0.82, actor.hitFlashTimer * 7.2);
    ctx.globalCompositeOperation = 'lighter';
    const flashGrad = ctx.createRadialGradient(0, shoulderY + 6, 2, 0, shoulderY + 6, r * 1.5);
    flashGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    flashGrad.addColorStop(0.55, `rgba(254, 240, 138, ${alpha * 0.48})`);
    flashGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = flashGrad;
    ctx.beginPath();
    ctx.arc(0, shoulderY + 6, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawLeg(ctx, x, hipY, footY, lift, hero, side) {
  const legH = 10.5 + footY * 0.36 - lift * 0.42;
  const legGrad = ctx.createLinearGradient(x - 4.5, hipY, x + 4.5, hipY + legH);
  legGrad.addColorStop(0, shadeHex(hero.secondary, 1.3));
  legGrad.addColorStop(1, shadeHex(hero.secondary, 0.72));
  ctx.fillStyle = legGrad;
  ctx.beginPath();
  ctx.roundRect(x - 4.6, hipY - 2, 9.2, Math.max(5, legH), 4);
  ctx.fill();

  ctx.fillStyle = shadeHex(hero.color, 1.15);
  ctx.beginPath();
  ctx.roundRect(x - 3.2, hipY + 2.2 - lift * 0.25, 6.4, 3.4, 1.5);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.roundRect(x - 4.6, hipY - 2, 9.2, Math.max(5, legH), 4);
  ctx.stroke();

  const bootY = 2.4 + footY * 0.46 - lift;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(x + side * 0.6, bootY + 1.3, 6.2, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  const bootGrad = ctx.createLinearGradient(x - 5, bootY - 3.5, x + 5, bootY + 3.5);
  bootGrad.addColorStop(0, shadeHex(hero.color, 1.32));
  bootGrad.addColorStop(0.6, hero.color);
  bootGrad.addColorStop(1, shadeHex(hero.color, 0.58));
  ctx.fillStyle = bootGrad;
  ctx.beginPath();
  ctx.ellipse(x + side * 0.4, bootY - 0.3, 5.9, 3.9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x - 1.4, bootY - 1.7, 2.3, 1.15, -0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.ellipse(x + side * 0.4, bootY, 6.0, 4.1, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHeroPauldrons(ctx, hero, halfC, shoulderY, r, time) {
  for (const dir of [-1, 1]) {
    const px = dir * (halfC - 0.5);
    const py = shoulderY + 5;

    if (hero.id === 'aegis') {
      // AEGIS: Sculpted miniature Kite-Shield Pauldrons!
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(dir * 0.2);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(6, -6);
      ctx.lineTo(5.5, 2);
      ctx.lineTo(0, 7.5);
      ctx.lineTo(-5.5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.moveTo(-3.6, -4);
      ctx.lineTo(3.6, -4);
      ctx.lineTo(3.2, 1.2);
      ctx.lineTo(0, 4.8);
      ctx.lineTo(-3.2, 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (hero.id === 'frostbyte') {
      // FROSTBYTE: Jagged translucent Glacial Ice-Crystal Shoulder Spikes!
      ctx.save();
      ctx.translate(px, py);
      const iceGrad = ctx.createLinearGradient(-6, -12, 6, 6);
      iceGrad.addColorStop(0, '#ecfeff');
      iceGrad.addColorStop(0.5, '#67e8f9');
      iceGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = iceGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-dir * 4, 5);
      ctx.lineTo(dir * 2, -11);
      ctx.lineTo(dir * 5.5, -2);
      ctx.lineTo(dir * 9.5, -7);
      ctx.lineTo(dir * 7, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (hero.id === 'titan') {
      // TITAN: Heavy angular Juggernaut Mech Shoulder Blocks!
      ctx.save();
      ctx.translate(px, py - 1);
      const mGrad = ctx.createLinearGradient(-8, -8, 8, 8);
      mGrad.addColorStop(0, '#fbbf24');
      mGrad.addColorStop(0.55, '#d97706');
      mGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = mGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-8.5, -7.5, 17, 14.5, 3);
      ctx.fill();
      ctx.stroke();
      // Rivets
      ctx.fillStyle = '#292524';
      ctx.fillRect(-5.5, -4.5, 2.2, 2.2);
      ctx.fillRect(3.3, -4.5, 2.2, 2.2);
      ctx.restore();
      continue;
    }

    if (hero.id === 'forge') {
      // FORGE: Heavy Anvil-shaped Blacksmith Pauldrons with glowing magma seam!
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = '#44403c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -5);
      ctx.lineTo(6, -5);
      ctx.lineTo(dir * 8, 1);
      ctx.lineTo(5, 6);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-3.5, -1, 7, 2.2);
      ctx.restore();
      continue;
    }

    if (hero.id === 'kinetic') {
      // KINETIC: Aerodynamic Swept-Back Speed-Fin Pauldrons!
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = '#14532d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-dir * 3, -4);
      ctx.lineTo(dir * 8.5, -7.5);
      ctx.lineTo(dir * 5, 4);
      ctx.lineTo(-dir * 3, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -2.5);
      ctx.lineTo(dir * 6.5, -5.5);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (hero.id === 'nova') {
      // NOVA: Flickering Solar-Flare Shoulder Vents!
      ctx.save();
      ctx.translate(px, py);
      const fl = Math.sin(time * 16 + dir) * 2;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-3, -2);
      ctx.lineTo(dir * 6, -10 + fl);
      ctx.lineTo(dir * 4, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Standard sculpted volumetric pauldron
    const padR = hero.visual === 'heavy' ? 7.8 : 5.4;
    const padColor = hero.id === 'viper' ? '#0f172a' : (hero.visual === 'heavy' ? hero.accent : hero.secondary);
    const pGrad = ctx.createRadialGradient(px - 2.2, py - 2.8, 1, px, py, padR);
    pGrad.addColorStop(0, shadeHex(padColor, 1.45));
    pGrad.addColorStop(0.55, padColor);
    pGrad.addColorStop(1, shadeHex(padColor, 0.52));

    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(px, py, padR * 1.04, padR * 0.94, dir * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.beginPath();
    ctx.ellipse(px - padR * 0.3, py - padR * 0.34, padR * 0.3, padR * 0.16, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.85;
    ctx.beginPath();
    ctx.ellipse(px, py, padR * 1.04, padR * 0.94, dir * 0.22, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawChestEmblem(ctx, hero, shoulderY, time) {
  ctx.save();
  const ey = shoulderY + 9.4;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;

  switch (hero.id) {
    case 'viper': {
      // Twin crisp Viper Fangs emblem on chest!
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-6, shoulderY + 5);
      ctx.lineTo(-2.2, shoulderY + 5);
      ctx.lineTo(-3.4, shoulderY + 13.5);
      ctx.closePath();
      ctx.moveTo(6, shoulderY + 5);
      ctx.lineTo(2.2, shoulderY + 5);
      ctx.lineTo(3.4, shoulderY + 13.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'aegis': {
      // Golden Kite Shield crest
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(-6.5, shoulderY + 4.5);
      ctx.lineTo(6.5, shoulderY + 4.5);
      ctx.lineTo(5.8, shoulderY + 11.5);
      ctx.lineTo(0, shoulderY + 16.5);
      ctx.lineTo(-5.8, shoulderY + 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(-1.4, shoulderY + 6.5, 2.8, 7.5);
      break;
    }
    case 'phantom': {
      // Glowing spectral ribcage / wraith core
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-5.5, shoulderY + 5.5, 11, 2);
      ctx.fillRect(-4.5, shoulderY + 8.8, 9, 2);
      ctx.fillRect(-3.2, shoulderY + 12.1, 6.4, 2);
      break;
    }
    case 'valkyrie': {
      // Golden Norse Wing-Emblem
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, ey + 3);
      ctx.lineTo(-8.5, ey - 3.5);
      ctx.lineTo(-4.5, ey + 2.5);
      ctx.lineTo(0, ey + 5);
      ctx.lineTo(4.5, ey + 2.5);
      ctx.lineTo(8.5, ey - 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'solaris': {
      // Radiant Sun-Disc medallion
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, ey, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1, ey - 1, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'frostbyte': {
      // Crystalline Snowflake / Hex Core
      ctx.strokeStyle = '#ecfeff';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -5.5, ey + Math.sin(a) * -5.5);
        ctx.lineTo(Math.cos(a) * 5.5, ey + Math.sin(a) * 5.5);
        ctx.stroke();
      }
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(0, ey, 2.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'forge': {
      // Live Glowing Furnace Grate on Blacksmith Chest!
      ctx.fillStyle = '#0c0a09';
      ctx.beginPath();
      ctx.roundRect(-6.5, shoulderY + 5, 13, 10, 2);
      ctx.fill();
      const glow = 0.75 + 0.25 * Math.sin(time * 7);
      ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
      ctx.fillRect(-4.8, shoulderY + 6.5, 9.6, 2);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-4.8, shoulderY + 9.5, 9.6, 2);
      ctx.fillRect(-4.8, shoulderY + 12.2, 9.6, 1.6);
      break;
    }
    case 'kinetic': {
      // Double Speed Chevron (`>>`)
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-5, ey - 3.5); ctx.lineTo(-1, ey); ctx.lineTo(-5, ey + 3.5);
      ctx.moveTo(0.5, ey - 3.5); ctx.lineTo(4.5, ey); ctx.lineTo(0.5, ey + 3.5);
      ctx.stroke();
      break;
    }
    case 'lyra': {
      // Pulsing Subwoofer Speaker Cone!
      const beat = 4.6 + Math.abs(Math.sin(time * 9)) * 1.4;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, ey, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, ey, beat * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(0, ey, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'titan': {
      // Glowing Mech Reactor Core
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(0, ey, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, ey, 4.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-1, ey - 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'nova': {
      // Blazing 4-point Supernova Star!
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 7.2 : 2.5;
        const sx = Math.cos(a) * rad;
        const sy = ey + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    default: {
      // Spectre: Crimson Recon Target Crosshair
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, ey, 4.5, 0, Math.PI * 2);
      ctx.moveTo(-6.5, ey); ctx.lineTo(6.5, ey);
      ctx.moveTo(0, ey - 6.5); ctx.lineTo(0, ey + 6.5);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawBackAccessory(ctx, hero, r, shoulderY, hipY, time, isAirborne, facingLeft, isMoving) {
  const sway = Math.sin(time * (isMoving ? 9.5 : 4.5)) * (isMoving ? 5.2 : 2.8);

  switch (hero.id) {
    case 'viper': {
      // VIPER: Iconic Flared Cobra/Viper Hood behind neck/shoulders + Forked Serpent-Tail Cape!
      // 1. Forked viper-tail cape
      const capeGrad = ctx.createLinearGradient(0, shoulderY, sway, hipY + 12);
      capeGrad.addColorStop(0, '#0f172a');
      capeGrad.addColorStop(0.55, '#1e293b');
      capeGrad.addColorStop(1, '#c2410c');
      ctx.fillStyle = capeGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, shoulderY + 4);
      ctx.lineTo(r * 0.72, shoulderY + 4);
      ctx.lineTo(r * 1.05 + sway, hipY + 11.5);
      ctx.lineTo(r * 0.15 + sway * 0.6, hipY + 5.5); // Forked tongue split!
      ctx.lineTo(-r * 0.15 + sway * 0.6, hipY + 5.5);
      ctx.lineTo(-r * 1.05 + sway, hipY + 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // 2. Flared Cobra/Viper Hood fanning wide behind head & shoulders!
      const hoodGrad = ctx.createLinearGradient(0, shoulderY - 14, 0, shoulderY + 8);
      hoodGrad.addColorStop(0, '#22c55e');
      hoodGrad.addColorStop(0.55, '#15803d');
      hoodGrad.addColorStop(1, '#052e16');
      ctx.fillStyle = hoodGrad;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY - 15);
      ctx.quadraticCurveTo(r * 1.48, shoulderY - 12, r * 1.38, shoulderY + 3);
      ctx.quadraticCurveTo(r * 1.1, shoulderY + 10, 0, shoulderY + 8);
      ctx.quadraticCurveTo(-r * 1.1, shoulderY + 10, -r * 1.38, shoulderY + 3);
      ctx.quadraticCurveTo(-r * 1.48, shoulderY - 12, 0, shoulderY - 15);
      ctx.closePath();
      ctx.fill();

      // Vibrant amber/orange cobra hood rib-stripes!
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * (r * 0.42), shoulderY - 8);
        ctx.quadraticCurveTo(dir * (r * 1.08), shoulderY - 6, dir * (r * 1.05), shoulderY + 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(dir * (r * 0.45), shoulderY - 2);
        ctx.quadraticCurveTo(dir * (r * 0.96), shoulderY, dir * (r * 0.92), shoulderY + 5.5);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY - 15);
      ctx.quadraticCurveTo(r * 1.48, shoulderY - 12, r * 1.38, shoulderY + 3);
      ctx.quadraticCurveTo(r * 1.1, shoulderY + 10, 0, shoulderY + 8);
      ctx.quadraticCurveTo(-r * 1.1, shoulderY + 10, -r * 1.38, shoulderY + 3);
      ctx.quadraticCurveTo(-r * 1.48, shoulderY - 12, 0, shoulderY - 15);
      ctx.closePath();
      ctx.stroke();
      break;
    }

    case 'valkyrie': {
      // VALKYRIE: Sweeping multi-layered golden feathered Norse wings!
      const flap = isAirborne ? Math.sin(time * 22) * 7.5 : Math.sin(time * 3.2) * 2.4;
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#0369a1';
        ctx.beginPath();
        ctx.moveTo(dir * (r * 0.4), shoulderY + 7);
        ctx.lineTo(dir * (r * 1.9), shoulderY + 5 - flap * 0.35);
        ctx.lineTo(dir * (r * 1.15), shoulderY + 15);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        const wGrad = ctx.createLinearGradient(0, shoulderY, dir * r * 2.4, shoulderY - 16);
        wGrad.addColorStop(0, '#0284c7');
        wGrad.addColorStop(0.45, '#facc15');
        wGrad.addColorStop(1, '#fef9c3');
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.moveTo(dir * (r * 0.35), shoulderY + 3);
        ctx.lineTo(dir * (r * 2.45), shoulderY - 16 - flap);
        ctx.lineTo(dir * (r * 2.02), shoulderY - 3 - flap * 0.65);
        ctx.lineTo(dir * (r * 2.12), shoulderY + 4 - flap * 0.4);
        ctx.lineTo(dir * (r * 1.15), shoulderY + 11.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.65;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(dir * (r * 0.55), shoulderY + 2);
        ctx.lineTo(dir * (r * 1.98), shoulderY - 10.5 - flap * 0.8);
        ctx.stroke();
      }
      if (isAirborne) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const tx of [-6.5, 6.5]) {
          const fl = 12 + Math.sin(time * 42 + tx) * 4;
          ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
          ctx.beginPath();
          ctx.ellipse(tx, hipY + 10, 5, fl, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.ellipse(tx, hipY + 6.5, 2.5, fl * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      break;
    }

    case 'aegis':
    case 'spectre': {
      // Flowing royal paladin cape (Aegis) or tattered covert shadow-cloak (Spectre)
      const capeCol = hero.id === 'aegis' ? '#1d4ed8' : '#1e1b4b';
      const capeGrad = ctx.createLinearGradient(-r, shoulderY, r + sway, hipY + 11);
      capeGrad.addColorStop(0, shadeHex(capeCol, 1.25));
      capeGrad.addColorStop(1, shadeHex(capeCol, 0.55));
      ctx.fillStyle = capeGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.76, shoulderY + 3);
      ctx.lineTo(r * 0.76, shoulderY + 3);
      if (hero.id === 'spectre') {
        // Tattered shadow-cloak hem for Spectre
        ctx.lineTo(r * 1.08 + sway, hipY + 11);
        ctx.lineTo(r * 0.45 + sway * 0.7, hipY + 7);
        ctx.lineTo(sway * 0.6, hipY + 12.5);
        ctx.lineTo(-r * 0.45 + sway * 0.7, hipY + 7);
        ctx.lineTo(-r * 1.08 + sway, hipY + 11);
      } else {
        ctx.quadraticCurveTo(r * 0.96 + sway * 0.6, hipY + 1, r * 1.04 + sway, hipY + 10);
        ctx.quadraticCurveTo(sway * 0.5, hipY + 13, -r * 1.04 + sway, hipY + 10);
        ctx.quadraticCurveTo(-r * 0.96 + sway * 0.6, hipY + 1, -r * 0.76, shoulderY + 3);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.65;
      ctx.stroke();

      if (hero.id === 'aegis') {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.94 + sway, hipY + 8.5);
        ctx.quadraticCurveTo(sway * 0.5, hipY + 11.2, r * 0.94 + sway, hipY + 8.5);
        ctx.stroke();
      }
      break;
    }

    case 'phantom': {
      // PHANTOM: Floating spectral ghost-wisps & tattered wraith cloak!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const a = time * 2.8 + (i * Math.PI * 2) / 3;
        const wx = Math.cos(a) * (r + 8);
        const wy = shoulderY + 4 + Math.sin(a) * 10;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 211, 238, 0.75)' : 'rgba(192, 132, 252, 0.75)';
        ctx.beginPath();
        ctx.arc(wx, wy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Tattered translucent violet wraith mantle
      ctx.fillStyle = 'rgba(88, 28, 135, 0.85)';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, shoulderY + 1);
      ctx.lineTo(r * 0.8, shoulderY + 1);
      ctx.lineTo(r * 1.15 + sway, hipY + 8);
      ctx.lineTo(r * 0.4 + sway * 0.6, hipY + 4);
      ctx.lineTo(sway * 0.5, hipY + 10);
      ctx.lineTo(-r * 0.4 + sway * 0.6, hipY + 4);
      ctx.lineTo(-r * 1.15 + sway, hipY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'kinetic': {
      // KINETIC: Twin high-velocity neon cyber-ninja scarf ribbons!
      const dir = facingLeft ? 1 : -1;
      ctx.lineCap = 'round';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6.8;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 4);
      ctx.quadraticCurveTo(dir * 15, shoulderY + 2 - sway * 0.6, dir * 28, shoulderY + 11.5 + sway * 0.8);
      ctx.stroke();
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 4.4;
      ctx.stroke();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 6.8;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 2);
      ctx.quadraticCurveTo(dir * 18, shoulderY - 5.5 + sway, dir * 35, shoulderY + 5 - sway);
      ctx.stroke();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = '#ecfccb';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      break;
    }

    case 'solaris': {
      // SOLARIS: Blazing Rotating Sun-Ray Corona Halo!
      ctx.save();
      ctx.translate(0, shoulderY - 4);
      const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, r + 18);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.5)');
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r + 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(time * 0.7);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 6.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const tipR = i % 2 === 0 ? r + 15.5 : r + 11.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.14) * (r + 6), Math.sin(a - 0.14) * (r + 6));
        ctx.lineTo(Math.cos(a) * tipR, Math.sin(a) * tipR);
        ctx.lineTo(Math.cos(a + 0.14) * (r + 6), Math.sin(a + 0.14) * (r + 6));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'forge':
    case 'nova': {
      // Molten Crucible Pack (Forge) / Supernova Pyro Core Tank (Nova)
      const tankGrad = ctx.createLinearGradient(-r, shoulderY - 5, r, shoulderY + 14);
      tankGrad.addColorStop(0, '#9a3412');
      tankGrad.addColorStop(1, '#431407');
      ctx.fillStyle = tankGrad;
      ctx.beginPath();
      ctx.roundRect(-r * 0.96, shoulderY - 5, r * 1.92, 18, 5.5);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      const pulseR = 5 + Math.sin(time * 8) * 0.9;
      ctx.fillStyle = hero.accent;
      ctx.beginPath();
      ctx.arc(0, shoulderY + 4.5, pulseR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(-1.3, shoulderY + 3.2, pulseR * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'frostbyte': {
      // Cryo Condenser Pack with jagged dorsal ice crystals!
      ctx.fillStyle = '#164e63';
      ctx.beginPath();
      ctx.roundRect(-r * 0.94, shoulderY - 3, r * 1.88, 16.5, 5);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.stroke();
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(-r * 0.7, shoulderY, r * 1.4, 4.2);
      break;
    }

    case 'lyra': {
      // LYRA: Sound-Amp Backpack + Floating Glowing Musical Notes (`♪`)!
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-r * 0.94, shoulderY - 2, r * 1.88, 15.5, 4.5);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.stroke();
      const eq = 3.5 + Math.abs(Math.sin(time * 10.5)) * 5.2;
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-r * 0.74, shoulderY + 9.5 - eq, 3.8, eq);
      ctx.fillRect(r * 0.74 - 3.8, shoulderY + 9.5 - eq, 3.8, eq);

      // Orbiting floating musical note icon (`♪`)
      ctx.save();
      const ny = shoulderY - 12 - Math.sin(time * 4.5) * 4;
      const nx = r + 7 + Math.cos(time * 3) * 2.5;
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.font = '900 13px Inter, sans-serif';
      ctx.strokeText('♪', nx, ny);
      ctx.fillText('♪', nx, ny);
      ctx.restore();
      break;
    }

    case 'titan': {
      // TITAN: Colossal Twin Dorsal Missile Pods!
      for (const dir of [-1, 1]) {
        const px = dir < 0 ? -r * 1.2 : r * 1.2 - 12.5;
        const podGrad = ctx.createLinearGradient(px, shoulderY - 15, px + 12.5, shoulderY + 2);
        podGrad.addColorStop(0, '#78716c');
        podGrad.addColorStop(1, '#292524');
        ctx.fillStyle = podGrad;
        ctx.beginPath();
        ctx.roundRect(px, shoulderY - 15, 12.5, 17, 2.8);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.75;
        ctx.stroke();

        ctx.fillStyle = '#ef4444';
        ctx.fillRect(px + 2, shoulderY - 13, 3.4, 4.4);
        ctx.fillRect(px + 7.1, shoulderY - 13, 3.4, 4.4);
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(px + 2.5, shoulderY - 12.4, 1.5, 1.6);
        ctx.fillRect(px + 7.6, shoulderY - 12.4, 1.5, 1.6);
      }
      break;
    }
  }
}

function drawCartoonFace(ctx, lx, ly, opts = {}) {
  const {
    eyeColor = '#0f172a',
    browColor = '#1e293b',
    browTilt = 0.25, // positive = fierce/determined, negative = friendly
    mouth = 'smirk', // 'smirk' | 'smile' | 'grin' | 'stern' | 'none'
    slitPupil = false,
    eyeScale = 1,
  } = opts;

  const spacing = 3.9;
  const ey = ly - 0.5;
  const erX = 2.4 * eyeScale;
  const erY = 2.7 * eyeScale;

  // Expressive cartoon eyes (white sclera + colored iris + crisp glint)
  for (const side of [-1, 1]) {
    const ex = lx + side * spacing;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.ellipse(ex, ey, erX, erY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Iris + dark pupil core (gives realistic stylized cartoon depth!)
    ctx.fillStyle = eyeColor;
    if (slitPupil) {
      ctx.beginPath();
      ctx.ellipse(ex + lx * 0.08, ey, 1.0, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(ex + lx * 0.1, ey + 0.15, 1.55 * eyeScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#070b14';
      ctx.beginPath();
      ctx.arc(ex + lx * 0.12, ey + 0.15, 0.85 * eyeScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle upper eyelid shadow line
    ctx.strokeStyle = 'rgba(7, 11, 20, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(ex, ey, erX, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    // Bright cartoon eye sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 0.65, ey - 0.85, 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Expressive eyebrows
    ctx.strokeStyle = browColor;
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - side * 2.4, ey - 3.6 - browTilt * 1.4);
    ctx.lineTo(ex + side * 2.1, ey - 3.6 + browTilt * 1.4);
    ctx.stroke();
  }

  // Subtle sculpted nose-bridge shadow for 3D facial form
  ctx.fillStyle = 'rgba(120, 55, 35, 0.28)';
  ctx.beginPath();
  ctx.ellipse(lx + 0.4, ly + 1.8, 1.15, 0.75, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive mouth (smirk / grin / smile / stern)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.35;
  ctx.lineCap = 'round';
  const my = ly + 4.3;
  if (mouth === 'grin') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lx, my - 0.6, 3.2, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mouth === 'smile') {
    ctx.beginPath();
    ctx.arc(lx, my - 1.2, 2.8, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  } else if (mouth === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(lx - 2.2, my + 0.3);
    ctx.quadraticCurveTo(lx + 0.5, my + 0.8, lx + 2.8, my - 1.0);
    ctx.stroke();
  } else if (mouth === 'stern') {
    ctx.beginPath();
    ctx.moveTo(lx - 2.4, my + 0.4);
    ctx.lineTo(lx + 2.4, my + 0.4);
    ctx.stroke();
  }
}

function drawHeroHead(ctx, hero, headY, r, angle, time) {
  const headR = Math.max(10.6, r * 0.69);
  const lookX = Math.cos(angle) * (headR * 0.24);
  const lookY = Math.sin(angle) * (headR * 0.14);

  ctx.save();
  ctx.translate(0, headY);

  // Varied warm human skin tones (8 human heroes!) vs non-human (Titan mech, Frostbyte ice golem, Phantom ghost, Spectre shadow)
  const skinMap = {
    viper: '#16a34a', // Reptilian emerald viper scales!
    aegis: '#f0c29e',
    valkyrie: '#fbd3b6',
    solaris: '#d9986c',
    forge: '#f2b895',
    kinetic: '#f3c6a5',
    lyra: '#a96c49',
    nova: '#f6c5a3',
  };
  const isHuman = !!skinMap[hero.id] && hero.id !== 'viper';
  const baseCol = skinMap[hero.id] || (hero.id === 'frostbyte' ? '#bae6fd' : hero.secondary);

  const headGrad = ctx.createRadialGradient(-headR * 0.34, -headR * 0.38, 1.2, 0, 0, headR * 1.05);
  headGrad.addColorStop(0, shadeHex(baseCol, 1.2));
  headGrad.addColorStop(0.6, baseCol);
  headGrad.addColorStop(1, shadeHex(baseCol, 0.72));

  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.fill();

  if (isHuman) {
    // Subtle warm cheek blush for lively cartoon charm
    ctx.fillStyle = 'rgba(220, 95, 80, 0.22)';
    ctx.beginPath();
    ctx.ellipse(lookX - 5.2, lookY + 2.4, 2.1, 1.3, 0, 0, Math.PI * 2);
    ctx.ellipse(lookX + 5.2, lookY + 2.4, 2.1, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.stroke();

  switch (hero.id) {
    case 'viper': {
      // VIPER: True Stylized Reptilian Cobra/Viper Creature! (Emerald scales, amber slit eyes, twin fangs & flickering forked tongue!)
      // Subtle darker emerald scale ridge across brow
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(0, -2.5, headR * 0.94, Math.PI * 1.05, Math.PI * 1.95);
      ctx.closePath();
      ctx.fill();

      // Golden-yellow reptilian Viper Eyes with sharp vertical slit pupils!
      for (const side of [-1, 1]) {
        const ex = lookX + side * 4.2;
        const ey = lookY - 1.2;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 2.7, 2.3, side * -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Sharp vertical snake slit pupil
        ctx.fillStyle = '#070b14';
        ctx.beginPath();
        ctx.ellipse(ex + lookX * 0.08, ey, 0.75, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Fierce scaly brow ridge
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - side * 2.8, ey - 3.2);
        ctx.lineTo(ex + side * 2.2, ey - 1.8);
        ctx.stroke();
      }

      // Reptilian nostrils
      ctx.fillStyle = '#052e16';
      ctx.beginPath();
      ctx.arc(lookX - 1.5, lookY + 1.8, 0.85, 0, Math.PI * 2);
      ctx.arc(lookX + 1.5, lookY + 1.8, 0.85, 0, Math.PI * 2);
      ctx.fill();

      // Snarling viper mouth + twin sharp white venom fangs!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lookX - 4.8, lookY + 4.0);
      ctx.quadraticCurveTo(lookX, lookY + 5.2, lookX + 4.8, lookY + 4.0);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(lookX + side * 3.2 - 1.2, lookY + 4.1);
        ctx.lineTo(lookX + side * 3.2 + 1.2, lookY + 4.1);
        ctx.lineTo(lookX + side * 3.2, lookY + 8.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Animated flickering crimson forked snake tongue!
      if (Math.sin(time * 4.5) > 0.25) {
        const tLen = 4.5 + Math.sin(time * 22) * 1.2;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lookX, lookY + 4.8);
        ctx.lineTo(lookX, lookY + 4.8 + tLen);
        ctx.lineTo(lookX - 2.0, lookY + 6.8 + tLen);
        ctx.moveTo(lookX, lookY + 4.8 + tLen);
        ctx.lineTo(lookX + 2.0, lookY + 6.8 + tLen);
        ctx.stroke();
      }
      break;
    }

    case 'aegis': {
      // AEGIS: Noble Human Paladin with open-face golden knight crown-helm & determined bearded jaw!
      // Neat heroic beard along lower jaw
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(0, 1.5, headR * 0.92, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.quadraticCurveTo(0, headR * 0.55, -headR * 0.82, headR * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Expressive noble knight face
      drawCartoonFace(ctx, lookX, lookY, {
        eyeColor: '#1d4ed8',
        browColor: '#78350f',
        browTilt: 0.45,
        mouth: 'stern',
      });

      // Open-face Blue & Gold Paladin Helm Crown (shows his face!)
      const helmGrad = ctx.createLinearGradient(-headR, -headR, headR, -2);
      helmGrad.addColorStop(0, '#60a5fa');
      helmGrad.addColorStop(0.55, '#2563eb');
      helmGrad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = helmGrad;
      ctx.beginPath();
      ctx.arc(0, -2.5, headR + 1.2, Math.PI * 1.02, Math.PI * 1.98);
      ctx.lineTo(headR * 0.85, -3.5);
      ctx.lineTo(0, -6.2);
      ctx.lineTo(-headR * 0.85, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.75;
      ctx.stroke();

      // Golden crest plume
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(-3.8, -headR - 1);
      ctx.lineTo(0, -headR - 11);
      ctx.lineTo(3.8, -headR - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'phantom': {
      // PHANTOM: Spooky Ghostly Wraith in a purple hood with cute-spooky skull mask!
      const cowlGrad = ctx.createLinearGradient(0, -headR - 8, 0, headR);
      cowlGrad.addColorStop(0, '#7e22ce');
      cowlGrad.addColorStop(0.55, '#3b0764');
      cowlGrad.addColorStop(1, '#090514');
      ctx.fillStyle = cowlGrad;
      ctx.beginPath();
      ctx.moveTo(-headR - 2.2, 4.5);
      ctx.quadraticCurveTo(-headR - 3, -headR - 2, 0, -headR - 8);
      ctx.quadraticCurveTo(headR + 3, -headR - 2, headR + 2.2, 4.5);
      ctx.quadraticCurveTo(0, headR + 3, -headR - 2.2, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      ctx.fillStyle = '#f3e8ff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(lookX * 0.7, lookY + 0.5, headR * 0.72, headR * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#090514';
      ctx.beginPath();
      ctx.ellipse(lookX - 3.3, lookY - 0.5, 2.7, 3.0, 0, 0, Math.PI * 2);
      ctx.ellipse(lookX + 3.3, lookY - 0.5, 2.7, 3.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(lookX - 3.3, lookY - 0.5, 1.7, 0, Math.PI * 2);
      ctx.arc(lookX + 3.3, lookY - 0.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lookX - 3.7, lookY - 1.0, 0.7, 0, Math.PI * 2);
      ctx.arc(lookX + 2.9, lookY - 1.0, 0.7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'valkyrie': {
      // VALKYRIE: Norse Warrior Maiden with braided golden blonde hair, real fierce blue eyes & open-face winged helm!
      // Braided golden blonde side locks
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(dir * (headR - 2.5) - 2.2, -1, 4.4, 11, 2.2);
        ctx.fill();
        ctx.stroke();
      }

      // Expressive fierce Norse maiden face!
      drawCartoonFace(ctx, lookX, lookY + 0.8, {
        eyeColor: '#0284c7',
        browColor: '#b45309',
        browTilt: 0.45,
        mouth: 'smirk',
      });

      // Open-face Norse Valkyrie Tiara-Helm with sweeping golden wings!
      const hGrad = ctx.createLinearGradient(-headR, -headR, headR, -2);
      hGrad.addColorStop(0, '#38bdf8');
      hGrad.addColorStop(1, '#0369a1');
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.arc(0, -2.5, headR + 0.9, Math.PI * 1.02, Math.PI * 1.98);
      ctx.lineTo(headR * 0.85, -3.5);
      ctx.lineTo(0, -6);
      ctx.lineTo(-headR * 0.85, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Sweeping golden Norse helmet wings
      ctx.fillStyle = '#fde047';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * headR, -2);
        ctx.lineTo(dir * (headR + 9.5), -13);
        ctx.lineTo(dir * (headR + 5), -6);
        ctx.lineTo(dir * (headR + 8.5), -7);
        ctx.lineTo(dir * (headR - 1.5), -5.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      break;
    }

    case 'solaris': {
      // SOLARIS: Radiant Sun-Mage with flowing dark-amber hair, warm smile & golden Sun-Ray Crown!
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -2.5, headR + 0.8, Math.PI * 0.95, Math.PI * 2.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawCartoonFace(ctx, lookX, lookY + 0.8, {
        eyeColor: '#d97706',
        browColor: '#451a03',
        browTilt: -0.2,
        mouth: 'smile',
      });

      const crownGrad = ctx.createLinearGradient(0, -headR - 10, 0, -headR * 0.35);
      crownGrad.addColorStop(0, '#fef9c3');
      crownGrad.addColorStop(1, '#eab308');
      ctx.fillStyle = crownGrad;
      ctx.beginPath();
      ctx.moveTo(-headR * 0.92, -headR * 0.42);
      ctx.lineTo(-7.2, -headR - 7.5);
      ctx.lineTo(-3, -headR - 3);
      ctx.lineTo(0, -headR - 10);
      ctx.lineTo(3, -headR - 3);
      ctx.lineTo(7.2, -headR - 7.5);
      ctx.lineTo(headR * 0.92, -headR * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }

    case 'frostbyte': {
      // FROSTBYTE: Crystalline Ice Elemental / Yeti-Golem (NOT a robot — jagged ice horns, frosty icicle beard & fierce ice eyes!)
      const domeGrad = ctx.createRadialGradient(-3.2, -4.2, 1.2, 0, 0, headR + 1.2);
      domeGrad.addColorStop(0, '#ecfeff');
      domeGrad.addColorStop(0.55, '#67e8f9');
      domeGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(0, 0, headR + 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Jagged crystal ice crown horns
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(-6, -headR + 1); ctx.lineTo(-10.5, -headR - 9); ctx.lineTo(-1.5, -headR); ctx.closePath();
      ctx.moveTo(6, -headR + 1); ctx.lineTo(10.5, -headR - 9); ctx.lineTo(1.5, -headR); ctx.closePath();
      ctx.moveTo(-2.5, -headR); ctx.lineTo(0, -headR - 6.5); ctx.lineTo(2.5, -headR); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.35;
      ctx.stroke();

      // Jagged frosted icicle beard!
      ctx.fillStyle = '#f0f9ff';
      ctx.beginPath();
      ctx.moveTo(-headR * 0.85, 2.5);
      ctx.lineTo(-4.5, headR + 4.5);
      ctx.lineTo(0, headR + 7.5);
      ctx.lineTo(4.5, headR + 4.5);
      ctx.lineTo(headR * 0.85, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fierce ice-creature brows & glowing frosty eyes
      drawCartoonFace(ctx, lookX, lookY - 0.5, {
        eyeColor: '#0369a1',
        browColor: '#0c4a6e',
        browTilt: 0.6,
        mouth: 'none',
      });
      break;
    }

    case 'spectre': {
      // SPECTRE: Cloaked Shadow-Assassin in deep hood with glowing crimson recon eyes
      const hoodGrad = ctx.createLinearGradient(-headR, -headR - 9, headR, 3);
      hoodGrad.addColorStop(0, '#4f46e5');
      hoodGrad.addColorStop(0.5, '#312e81');
      hoodGrad.addColorStop(1, '#0f0d26');
      ctx.fillStyle = hoodGrad;
      ctx.beginPath();
      ctx.moveTo(-headR - 2, 3);
      ctx.quadraticCurveTo(0, -headR - 11.5, headR + 2, 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(lookX - 4.2, lookY, 2.4, 0, Math.PI * 2);
      ctx.arc(lookX + 4.2, lookY, 2.4, 0, Math.PI * 2);
      ctx.arc(lookX, lookY - 3.8, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe4e6';
      ctx.beginPath();
      ctx.arc(lookX - 4.6, lookY - 0.5, 0.9, 0, Math.PI * 2);
      ctx.arc(lookX + 3.8, lookY - 0.5, 0.9, 0, Math.PI * 2);
      ctx.arc(lookX - 0.3, lookY - 4.2, 0.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'forge': {
      // FORGE: Stout Dwarven Blacksmith with bushy blazing beard, real gruff eyes & welding goggles pushed UP on his brow!
      // Blazing braided orange/yellow forge beard
      const beardGrad = ctx.createLinearGradient(0, 1, 0, headR + 8.5);
      beardGrad.addColorStop(0, '#fde047');
      beardGrad.addColorStop(0.45, '#f97316');
      beardGrad.addColorStop(1, '#c2410c');
      ctx.fillStyle = beardGrad;
      ctx.beginPath();
      ctx.moveTo(-headR * 0.92, 2);
      ctx.lineTo(0, headR + 8.5);
      ctx.lineTo(headR * 0.92, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.55;
      ctx.stroke();

      // Real gruff blacksmith face!
      drawCartoonFace(ctx, lookX, lookY + 0.5, {
        eyeColor: '#7c2d12',
        browColor: '#ea580c',
        browTilt: 0.5,
        mouth: 'none',
      });

      // Welding cap + golden goggles pushed UP on forehead so his eyes show!
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.arc(0, -3.5, headR + 1.0, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.roundRect(lookX - 6.4, -headR * 0.85, 12.8, 4.0, 1.8);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }

    case 'kinetic': {
      // KINETIC: Human Shinobi Ninja with spiky dark hair, emerald headband, real fierce human eyes & half-face ninja mask!
      // Spiky dark shinobi hair
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-headR, -3);
      ctx.lineTo(-headR - 2, -headR - 3);
      ctx.lineTo(-3, -headR - 2);
      ctx.lineTo(2, -headR - 6.5);
      ctx.lineTo(6, -headR - 1.5);
      ctx.lineTo(headR + 2, -headR - 3);
      ctx.lineTo(headR, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Emerald ninja headband
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-headR, -6.2, headR * 2, 3.4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-headR, -6.2, headR * 2, 3.4);

      // Lower half-face ninja cloth mask
      ctx.fillStyle = '#052e16';
      ctx.beginPath();
      ctx.arc(0, 0.5, headR, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Fierce human ninja eyes above the mask!
      drawCartoonFace(ctx, lookX, lookY - 0.5, {
        eyeColor: '#15803d',
        browColor: '#0f172a',
        browTilt: 0.6,
        mouth: 'none',
      });
      break;
    }

    case 'lyra': {
      // LYRA: Stylish Human Pop-DJ with vibrant teal hair puffs, expressive joyful grin & oversized DJ headphones!
      // Teal hair + side hair puffs
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -3.5, headR + 1.1, Math.PI * 0.95, Math.PI * 2.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Expressive happy DJ face with big joyful grin!
      drawCartoonFace(ctx, lookX, lookY + 0.8, {
        eyeColor: '#0284c7',
        browColor: '#064e3b',
        browTilt: -0.25,
        mouth: 'grin',
      });

      // Headphone arch + oversized glowing DJ earcups
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -2, headR + 2.2, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(-headR - 4.5, -5, 5.5, 10.5, 2.5);
      ctx.roundRect(headR - 1, -5, 5.5, 10.5, 2.5);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.45;
      ctx.stroke();
      break;
    }

    case 'titan': {
      // TITAN: The ONE True Heavy Armored War-Mech!
      const mechGrad = ctx.createLinearGradient(-headR, -headR, headR, headR);
      mechGrad.addColorStop(0, '#78716c');
      mechGrad.addColorStop(0.5, '#44403c');
      mechGrad.addColorStop(1, '#1c1917');
      ctx.fillStyle = mechGrad;
      ctx.beginPath();
      ctx.roundRect(-headR, -headR * 0.9, headR * 2, headR * 1.8, 5);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.1;
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(headR * 0.5, -headR * 0.9);
      ctx.lineTo(headR * 0.74, -headR - 8.5);
      ctx.stroke();
      ctx.fillStyle = Math.sin(time * 8) > 0 ? '#ef4444' : '#fca5a5';
      ctx.beginPath();
      ctx.arc(headR * 0.74, -headR - 8.5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#070b14';
      ctx.beginPath();
      ctx.roundRect(lookX - 7.8, lookY - 2.8, 15.6, 5.6, 1.8);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.roundRect(lookX - 7.1, lookY - 2.1, 14.2, 4.2, 1.4);
      ctx.fill();
      const scanX = lookX + Math.sin(time * 5.5) * 3.8;
      ctx.fillStyle = '#fef2f2';
      ctx.fillRect(scanX - 2.2, lookY - 1.3, 4.4, 2.4);
      break;
    }

    case 'nova': {
      // NOVA: Fiery Human Pyro-Mage with blazing flame-hair, fierce grin & pyro goggles pushed up on forehead!
      const flicker = Math.sin(time * 16) * 2.5;
      const fireGrad = ctx.createLinearGradient(0, -headR - 14, 0, -2);
      fireGrad.addColorStop(0, '#fef9c3');
      fireGrad.addColorStop(0.42, '#f97316');
      fireGrad.addColorStop(1, '#dc2626');
      ctx.fillStyle = fireGrad;
      ctx.beginPath();
      ctx.moveTo(-headR * 0.96, -3);
      ctx.lineTo(-6.2, -headR - 9 + flicker);
      ctx.lineTo(0, -headR - 14.5 - flicker);
      ctx.lineTo(6.2, -headR - 8.5 + flicker);
      ctx.lineTo(headR * 0.96, -3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Expressive fierce pyro face!
      drawCartoonFace(ctx, lookX, lookY + 1.0, {
        eyeColor: '#dc2626',
        browColor: '#991b1b',
        browTilt: 0.45,
        mouth: 'grin',
      });

      // Pyro goggles resting up on forehead
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(lookX - 3.6, -headR * 0.62, 2.6, 0, Math.PI * 2);
      ctx.arc(lookX + 3.6, -headR * 0.62, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function drawHeldWeapon(ctx, hero, armY, r, angle, actor, time) {
  const isMelee = hero.primary.type === 'melee';
  const isWhirlwind = hero.id === 'valkyrie' && actor && (actor.fireCooldown > 0 || actor.barrageTimer > 0);
  const swingKick = isWhirlwind
    ? (actor.barrageTimer > 0 ? time * 24 : ((1 - actor.fireCooldown / hero.primary.fireRate) * Math.PI * 2))
    : (actor && actor.fireCooldown > 0 && isMelee
      ? Math.sin((actor.fireCooldown / hero.primary.fireRate) * Math.PI) * 1.32
      : 0);
  const recoil = actor && actor.muzzleFlashTimer > 0 && !isMelee
    ? (actor.muzzleFlashTimer / 0.085) * 4.8
    : 0;
  const reloadDip = actor && actor.reloadTimer > 0
    ? Math.sin(time * 12) * 0.18 + 0.32
    : 0;

  const a = angle + swingKick + reloadDip;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const wm = hero.weaponModel || 'rifle';
  const handX = cos * (r * 0.62 - recoil * 0.55);
  const handY = armY + sin * (r * 0.44 - recoil * 0.35);
  const tipDist = r + 16.5 - recoil;
  const tipX = cos * tipDist;
  const tipY = armY + sin * tipDist * 0.72;

  ctx.lineCap = 'round';
  let muzzleX = tipX;
  let muzzleY = tipY;

  if (wm === 'axe') {
    // VALKYRIE: Iconic Double-Bladed Norse Battle Axe!
    const backX = handX - cos * 9;
    const backY = handY - sin * 9 * 0.72;
    const tipDistA = r + 21;
    const ax = cos * tipDistA;
    const ay = armY + sin * tipDistA * 0.72;
    muzzleX = ax;
    muzzleY = ay;

    // Dark ironwood & gold-wrapped axe haft
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.8;
    ctx.beginPath();
    ctx.moveTo(backX, backY);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 3.8;
    ctx.stroke();

    // Sculpted Double-Bladed Crescent Norse Battle Axe Head!
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a);

    const bladeGrad = ctx.createLinearGradient(-8, -16, 10, 16);
    bladeGrad.addColorStop(0, '#f8fafc');
    bladeGrad.addColorStop(0.5, '#94a3b8');
    bladeGrad.addColorStop(1, '#334155');
    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;

    // Upper & lower curved crescent axe blades
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-4, dir * 2.5);
      ctx.quadraticCurveTo(-8, dir * 13, 0, dir * 16.5);
      ctx.quadraticCurveTo(9.5, dir * 12.5, 6.5, dir * 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gleaming honed outer blade edge highlight
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4.2, dir * 13.5);
      ctx.quadraticCurveTo(0.5, dir * 16, 5.8, dir * 11.5);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
    }

    // Golden Norse center hub + spike finial
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-4, -3.5);
    ctx.lineTo(5, -3.5);
    ctx.lineTo(10, 0);
    ctx.lineTo(5, 3.5);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (wm === 'spear') {
    // VALKYRIE: Tall Golden Winged Norse Spear (Gungnir)!
    const backX = handX - cos * 12;
    const backY = handY - sin * 12 * 0.72;
    const tipDistS = r + 26 - recoil;
    const sx = cos * tipDistS;
    const sy = armY + sin * tipDistS * 0.72;
    muzzleX = sx;
    muzzleY = sy;

    // Golden spear shaft
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(backX, backY);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.4;
    ctx.stroke();

    // Sculpted winged lightning spearhead!
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, -2); ctx.lineTo(-10, -8.5); ctx.lineTo(-1, -3); ctx.closePath();
    ctx.moveTo(-6, 2); ctx.lineTo(-10, 8.5); ctx.lineTo(-1, 3); ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const spGrad = ctx.createLinearGradient(-4, -5, 11, 5);
    spGrad.addColorStop(0, '#fef08a');
    spGrad.addColorStop(0.5, '#38bdf8');
    spGrad.addColorStop(1, '#e0f2fe');
    ctx.fillStyle = spGrad;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(2, -5.2);
    ctx.lineTo(12, 0);
    ctx.lineTo(2, 5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (wm === 'daggers') {
    // PHANTOM: Glowing Spectral Wraith Soul-Blade!
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(a);
    const bGrad = ctx.createLinearGradient(0, -5, 18, 5);
    bGrad.addColorStop(0, '#c084fc');
    bGrad.addColorStop(0.6, '#22d3ee');
    bGrad.addColorStop(1, '#ecfeff');
    ctx.fillStyle = bGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-3, -2.5);
    ctx.quadraticCurveTo(10, -7, 19, 0);
    ctx.quadraticCurveTo(10, 4.5, -3, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    muzzleX = handX + cos * 19;
    muzzleY = handY + sin * 19 * 0.78;
  } else if (wm === 'hammer') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7.4;
    ctx.beginPath();
    ctx.moveTo(handX - cos * 4, handY - sin * 3);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4.2;
    ctx.stroke();

    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(a);
    const hGrad = ctx.createLinearGradient(-8, -17, 8, 17);
    hGrad.addColorStop(0, '#bae6fd');
    hGrad.addColorStop(0.45, '#0284c7');
    hGrad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.roundRect(-8, -17, 16, 34, 4);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-7.5, -16.5, 15, 4);
    ctx.fillRect(-7.5, 12.5, 15, 4);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-2.2, -12, 4.4, 24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-8, -17, 16, 34, 4);
    ctx.stroke();
    ctx.restore();
  } else if (wm === 'katana') {
    const bx = cos * (r + 28);
    const by = armY + sin * (r + 28) * 0.72;
    muzzleX = bx;
    muzzleY = by;

    const midX = (handX + bx) * 0.5 - sin * 2.5;
    const midY = (handY + by) * 0.5 + cos * 1.8;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.8;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.quadraticCurveTo(midX, midY, bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.strokeStyle = '#ecfccb';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const gx = handX + cos * 4.5;
    const gy = handY + sin * 3.2;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx - sin * 5, gy + cos * 3.8);
    ctx.lineTo(gx + sin * 5, gy - cos * 3.8);
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.8;
    ctx.stroke();
  } else if (wm === 'staff') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.4;
    ctx.beginPath();
    ctx.moveTo(handX - cos * 5, handY - sin * 3.5);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3.6;
    ctx.stroke();

    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(a);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, -Math.PI * 0.65, Math.PI * 0.65);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const orbGlow = ctx.createRadialGradient(tipX, tipY, 2, tipX, tipY, 14);
    orbGlow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    orbGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = orbGlow;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 5.8 + Math.sin(time * 8) * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (wm === 'guitar') {
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(a);
    // Lyre-winged Sonic Guitar!
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -8.5);
    ctx.lineTo(9, -5.5);
    ctx.lineTo(9, 5.5);
    ctx.lineTo(-6, 8.5);
    ctx.lineTo(-2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.roundRect(7, -3.4, 14, 6.8, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(21, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(21, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    muzzleX = handX + cos * 23;
    muzzleY = handY + sin * 23 * 0.78;
  } else {
    const lenMap = { sniper: 28, rocket: 22, mech: 21, mortar: 19, sprayer: 20, smg: 16, rifle: 22 };
    const wLen = (lenMap[wm] || 20) - recoil * 0.6;
    const isFlipped = Math.cos(a) < 0;

    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(a);
    if (isFlipped) ctx.scale(1, -1);

    if (wm === 'sniper') {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-6, -3.5, 16, 7, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(8, -3.4, wLen - 8, 2.3);
      ctx.fillRect(8, 1.1, wLen - 8, 2.3);
      ctx.strokeRect(8, -3.4, wLen - 8, 2.3);
      ctx.strokeRect(8, 1.1, wLen - 8, 2.3);

      ctx.fillStyle = hero.accent;
      ctx.fillRect(8, -1.1, wLen - 10, 2.2);

      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.roundRect(0, -7, 9.5, 3.6, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(7.5, -6.3, 1.8, 2.2);
    } else if (wm === 'rocket') {
      const rGrad = ctx.createLinearGradient(0, -6, 0, 6);
      rGrad.addColorStop(0, '#94a3b8');
      rGrad.addColorStop(0.5, '#475569');
      rGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = rGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.roundRect(-7, -5.2, wLen + 5, 10.4, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hero.accent;
      ctx.fillRect(wLen - 8, -4.8, 4.5, 9.6);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(wLen - 1, 0, 3.8, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.stroke();
    } else if (wm === 'mech') {
      ctx.fillStyle = '#44403c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.roundRect(-5, -6.5, 13, 13, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(7, -5, wLen - 6, 3.6);
      ctx.fillRect(7, 1.4, wLen - 6, 3.6);
      ctx.strokeRect(7, -5, wLen - 6, 3.6);
      ctx.strokeRect(7, 1.4, wLen - 6, 3.6);

      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(wLen - 2, -4.6, 3.2, 2.8);
      ctx.fillRect(wLen - 2, 1.8, 3.2, 2.8);
    } else if (wm === 'mortar') {
      const mGrad = ctx.createLinearGradient(0, -6, 0, 6);
      mGrad.addColorStop(0, '#fb923c');
      mGrad.addColorStop(0.5, '#ea580c');
      mGrad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = mGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-5, -5.8, wLen + 3, 11.6, 3.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#292524';
      ctx.fillRect(wLen - 4, -6.8, 4.5, 13.6);
      ctx.strokeRect(wLen - 4, -6.8, 4.5, 13.6);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(wLen + 0.5, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (wm === 'sprayer') {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-4, -4.5, wLen, 9, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hero.color;
      ctx.beginPath();
      ctx.roundRect(2, 3.5, 9, 4.5, 2);
      ctx.fill();
      ctx.stroke();

      if (hero.id === 'frostbyte') {
        // Jagged ice-crystal barrel shroud!
        ctx.fillStyle = '#a5f3fc';
        ctx.beginPath();
        ctx.moveTo(wLen - 7, -4.5);
        ctx.lineTo(wLen + 2, -6.5);
        ctx.lineTo(wLen + 1, 0);
        ctx.lineTo(wLen + 2, 6.5);
        ctx.lineTo(wLen - 7, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Nova live flickering pilot-flame tip!
        ctx.fillStyle = hero.accent;
        ctx.beginPath();
        ctx.roundRect(wLen - 5, -3.5, 5.5, 7, 1.5);
        ctx.fill();
        ctx.stroke();
        const pf = 3.5 + Math.sin(time * 22) * 1.4;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.ellipse(wLen + 3, 0, pf, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (wm === 'smg') {
      ctx.fillStyle = '#312e81';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(-4, -3.8, wLen + 2, 7.2, 2.2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hero.accent;
      ctx.fillRect(1, -1.6, wLen - 3, 2.6);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(4, 3, 3.5, 4.5);
      ctx.strokeRect(4, 3, 3.5, 4.5);
    } else {
      // VIPER: Fanged Serpent Pulse Rifle!
      const gGrad = ctx.createLinearGradient(0, -4.5, 0, 4.5);
      gGrad.addColorStop(0, '#38bdf8');
      gGrad.addColorStop(0.5, '#1e293b');
      gGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = gGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-6, -4.2, wLen + 2, 8.2, 2.5);
      ctx.fill();
      ctx.stroke();

      // Twin Viper-Fang muzzle shroud blades!
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(wLen - 4, -4.2); ctx.lineTo(wLen + 4.5, -2.5); ctx.lineTo(wLen - 4, -1.2); ctx.closePath();
      ctx.moveTo(wLen - 4, 4.2); ctx.lineTo(wLen + 4.5, 2.5); ctx.lineTo(wLen - 4, 1.2); ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(4, 3.5, 4.2, 4.6);
      ctx.strokeRect(4, 3.5, 4.2, 4.6);

      ctx.fillStyle = hero.accent;
      ctx.fillRect(1, -1.5, wLen - 4, 2.8);
    }

    ctx.restore();
    muzzleX = handX + cos * (wLen + 4);
    muzzleY = handY + sin * (wLen + 4);
  }

  // Armored gauntlet hand
  const hGrad = ctx.createRadialGradient(handX - 1.3, handY - 1.3, 0.8, handX, handY, 4.8);
  hGrad.addColorStop(0, shadeHex(hero.color, 1.35));
  hGrad.addColorStop(1, shadeHex(hero.color, 0.65));
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.arc(handX, handY, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.65;
  ctx.stroke();

  // Directional comic-realistic muzzle flash starburst
  if (actor && actor.muzzleFlashTimer > 0 && !isMelee) {
    ctx.save();
    ctx.translate(muzzleX, muzzleY);
    ctx.rotate(a);
    ctx.globalCompositeOperation = 'lighter';
    const fScale = Math.min(1, actor.muzzleFlashTimer / 0.085);
    const flashLen = (16 + (hero.primary.projSize || 5) * 2.2) * fScale;
    const flashW = (7 + (hero.primary.projSize || 5) * 0.9) * fScale;

    const mGrad = ctx.createRadialGradient(flashLen * 0.25, 0, 1, flashLen * 0.25, 0, flashLen * 0.95);
    mGrad.addColorStop(0, '#ffffff');
    mGrad.addColorStop(0.45, hero.primary.projColor || hero.accent);
    mGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.arc(flashLen * 0.25, 0, flashLen * 0.95, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hero.primary.projColor || hero.accent;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(flashLen * 0.55, -flashW);
    ctx.lineTo(flashLen * 0.42, -flashW * 0.35);
    ctx.lineTo(flashLen * 1.15, 0);
    ctx.lineTo(flashLen * 0.42, flashW * 0.35);
    ctx.lineTo(flashLen * 0.55, flashW);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(flashLen * 0.65, -flashW * 0.32);
    ctx.lineTo(flashLen * 0.78, 0);
    ctx.lineTo(flashLen * 0.65, flashW * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
