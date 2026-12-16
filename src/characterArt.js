// Bespoke 2.5D Stylized Character Art for all 12 Heroes of Aether Vanguard
// Renders animated legs/boots, capes/wings/packs, layered chest armor, unique heads/helmets/faces, and arms/weapons.

export function drawHeroCharacterArt(ctx, cx, cy, hero, angle, r, actor, time) {
  ctx.save();
  ctx.translate(cx, cy);

  const isMoving = actor ? actor.isMoving : false;
  const isAirborne = actor ? actor.z > 6 : false;
  const facingLeft = Math.cos(angle) < -0.15;
  const stride = isMoving && !isAirborne ? Math.sin(time * 14) : 0;
  const idleBreath = Math.sin(time * 3.5 + r) * 1.1;

  // Height & proportions per silhouette
  const torsoH = hero.visual === 'mech' ? 28 : hero.visual === 'heavy' ? 25 : 22;
  const torsoW = hero.visual === 'mech' ? r * 1.95 : hero.visual === 'heavy' ? r * 1.8 : r * 1.55;
  const hipY = -7;
  const shoulderY = hipY - torsoH + idleBreath;
  const headY = shoulderY - 9;

  // Ult Active Golden Aura
  if (actor && actor.ultActiveTimer > 0) {
    const auraR = r + 16 + Math.sin(time * 12) * 3;
    const grad = ctx.createRadialGradient(0, shoulderY + 8, 4, 0, shoulderY + 8, auraR);
    grad.addColorStop(0, 'rgba(253, 224, 71, 0.35)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, shoulderY + 8, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 1. BACK LAYER ACCESSORIES (Capes, Wings, Backpacks, Scarves)
  drawBackAccessory(ctx, hero, r, shoulderY, hipY, time, isAirborne, facingLeft);

  // 2. ANIMATED LEGS & ARMORED BOOTS
  const legSpread = r * 0.42;
  const leftFootY = stride * 4.5;
  const rightFootY = -stride * 4.5;

  // Left Leg
  ctx.fillStyle = hero.secondary;
  ctx.beginPath();
  ctx.roundRect(-legSpread - 4.5, hipY - 2, 9, 10 + leftFootY * 0.4, 4);
  ctx.fill();
  ctx.fillStyle = hero.color;
  ctx.beginPath();
  ctx.ellipse(-legSpread, 2 + leftFootY * 0.5, 5.5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Right Leg
  ctx.fillStyle = hero.secondary;
  ctx.beginPath();
  ctx.roundRect(legSpread - 4.5, hipY - 2, 9, 10 + rightFootY * 0.4, 4);
  ctx.fill();
  ctx.fillStyle = hero.color;
  ctx.beginPath();
  ctx.ellipse(legSpread, 2 + rightFootY * 0.5, 5.5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. LAYERED TORSO / CHEST ARMOR / ROBES
  const torsoGrad = ctx.createLinearGradient(-torsoW / 2, shoulderY, torsoW / 2, hipY);
  torsoGrad.addColorStop(0, hero.color);
  torsoGrad.addColorStop(0.55, hero.color);
  torsoGrad.addColorStop(1, hero.secondary);

  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.roundRect(-torsoW / 2, shoulderY, torsoW, torsoH + 2, 8);
  ctx.fill();

  // Dark inner breastplate / belt detail
  ctx.fillStyle = hero.secondary;
  ctx.fillRect(-torsoW * 0.42, hipY - 5, torsoW * 0.84, 5);
  ctx.fillStyle = hero.accent;
  ctx.fillRect(-4, hipY - 5, 8, 5); // glowing belt buckle

  // Chest core / emblem
  ctx.fillStyle = hero.accent;
  ctx.beginPath();
  if (hero.role === 'VANGUARD') {
    // Shield crest
    ctx.moveTo(0, shoulderY + 4);
    ctx.lineTo(6, shoulderY + 8);
    ctx.lineTo(0, shoulderY + 15);
    ctx.lineTo(-6, shoulderY + 8);
    ctx.closePath();
  } else if (hero.role === 'SUPPORT') {
    // Radiant diamond
    ctx.arc(0, shoulderY + 9, 4.2, 0, Math.PI * 2);
  } else {
    // Tactical chevron
    ctx.moveTo(-6, shoulderY + 7);
    ctx.lineTo(0, shoulderY + 12);
    ctx.lineTo(6, shoulderY + 7);
    ctx.lineTo(6, shoulderY + 10);
    ctx.lineTo(0, shoulderY + 15);
    ctx.lineTo(-6, shoulderY + 10);
    ctx.closePath();
  }
  ctx.fill();

  // Crisp armor rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-torsoW / 2, shoulderY, torsoW, torsoH + 2, 8);
  ctx.stroke();

  // Shoulder Pauldrons
  const padR = hero.visual === 'mech' ? 8.5 : hero.visual === 'heavy' ? 7 : 4.8;
  ctx.fillStyle = hero.visual === 'heavy' || hero.visual === 'mech' ? hero.accent : hero.secondary;
  ctx.beginPath();
  ctx.arc(-torsoW / 2 + 1, shoulderY + 5, padR, 0, Math.PI * 2);
  ctx.arc(torsoW / 2 - 1, shoulderY + 5, padR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 4. UNIQUE HERO HEAD / HELMET / FACE / HAIR
  drawHeroHead(ctx, hero, headY, r, angle, time);

  // 5. FRONT ARM & BESPOKE 2.5D WEAPON
  drawHeldWeapon(ctx, hero, shoulderY + 8, r, angle, actor);

  ctx.restore();
}

function drawBackAccessory(ctx, hero, r, shoulderY, hipY, time, isAirborne, facingLeft) {
  const sway = Math.sin(time * 5.5) * 3.5;

  switch (hero.id) {
    case 'valkyrie': {
      // Twin feathered jet-wings
      const flap = isAirborne ? Math.sin(time * 18) * 6 : Math.sin(time * 3) * 2;
      for (const dir of [-1, 1]) {
        ctx.fillStyle = hero.accent;
        ctx.beginPath();
        ctx.moveTo(dir * (r * 0.4), shoulderY + 4);
        ctx.lineTo(dir * (r * 2.1), shoulderY - 12 - flap);
        ctx.lineTo(dir * (r * 1.7), shoulderY + 2 - flap * 0.5);
        ctx.lineTo(dir * (r * 1.2), shoulderY + 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (isAirborne) {
        // Blue thruster flames
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(-6, hipY + 8, 4, 8 + Math.random() * 4, 0, 0, Math.PI * 2);
        ctx.ellipse(6, hipY + 8, 4, 8 + Math.random() * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'aegis':
    case 'spectre':
    case 'viper': {
      // Flowing tactical / paladin cape
      const capeCol = hero.id === 'aegis' ? '#1d4ed8' : hero.id === 'spectre' ? '#312e81' : '#ea580c';
      ctx.fillStyle = capeCol;
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, shoulderY + 3);
      ctx.lineTo(r * 0.7, shoulderY + 3);
      ctx.lineTo(r * 0.95 + sway, hipY + 8);
      ctx.lineTo(-r * 0.95 + sway, hipY + 8);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'kinetic': {
      // Twin glowing ninja scarf ribbons streaming behind
      const dir = facingLeft ? 1 : -1;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 2);
      ctx.quadraticCurveTo(dir * 16, shoulderY - 4 + sway, dir * 28, shoulderY + 6 - sway);
      ctx.stroke();
      break;
    }

    case 'solaris': {
      // Radiant golden sun-burst mandala behind back
      ctx.save();
      ctx.translate(0, shoulderY + 2);
      ctx.rotate(time * 0.7);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3));
        ctx.lineTo(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10));
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'forge':
    case 'nova': {
      // Glowing molten / pyro fuel tank on back
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.roundRect(-r * 0.85, shoulderY - 3, r * 1.7, 16, 5);
      ctx.fill();
      ctx.fillStyle = hero.accent;
      ctx.beginPath();
      ctx.arc(0, shoulderY + 4, 4.5 + Math.sin(time * 8) * 1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'titan': {
      // Twin shoulder missile pods
      ctx.fillStyle = '#44403c';
      ctx.fillRect(-r * 1.1, shoulderY - 12, 10, 14);
      ctx.fillRect(r * 1.1 - 10, shoulderY - 12, 10, 14);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-r * 1.1 + 2, shoulderY - 10, 6, 4);
      ctx.fillRect(r * 1.1 - 8, shoulderY - 10, 6, 4);
      break;
    }

    case 'phantom': {
      // Floating chrono-ring behind back
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, shoulderY + 8, r + 4, time * 3, time * 3 + Math.PI * 1.3);
      ctx.stroke();
      break;
    }
  }
}

function drawHeroHead(ctx, hero, headY, r, angle, time) {
  const headR = Math.max(9.5, r * 0.64);
  const lookX = Math.cos(angle) * (headR * 0.28);
  const lookY = Math.sin(angle) * (headR * 0.16);

  ctx.save();
  ctx.translate(0, headY);

  // Base head / helmet sphere
  const skinHeroes = ['solaris', 'lyra', 'forge', 'nova'];
  const baseFill = skinHeroes.includes(hero.id) ? '#f1c29b' : hero.secondary;

  ctx.fillStyle = baseFill;
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hero.color;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Character-specific helmets, hair, hoods, crowns & expressive eyes!
  switch (hero.id) {
    case 'aegis': {
      // Paladin knight helm with golden winged crest & T-visor
      ctx.fillStyle = hero.color;
      ctx.beginPath();
      ctx.arc(0, -1, headR + 1, Math.PI, Math.PI * 2);
      ctx.fill();
      // Golden crest horn
      ctx.fillStyle = hero.accent;
      ctx.beginPath();
      ctx.moveTo(-3, -headR);
      ctx.lineTo(0, -headR - 9);
      ctx.lineTo(3, -headR);
      ctx.closePath();
      ctx.fill();
      // Glowing T-visor
      ctx.fillStyle = '#fde047';
      ctx.fillRect(lookX - 6, lookY - 2, 12, 3.2);
      ctx.fillRect(lookX - 1.5, lookY, 3, 6);
      break;
    }

    case 'viper': {
      // Tactical commando helmet + glowing orange visor strip
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -2, headR + 0.8, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.roundRect(lookX - 6.5, lookY - 2.5, 13, 4.5, 2);
      ctx.fill();
      break;
    }

    case 'phantom': {
      // Sleek cyber-assassin cowl + spiky neon hair + twin glowing cyan eyes
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.moveTo(-headR, -2);
      ctx.lineTo(-4, -headR - 7);
      ctx.lineTo(2, -headR - 3);
      ctx.lineTo(7, -headR - 6);
      ctx.lineTo(headR, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(lookX - 3.2, lookY, 2.1, 0, Math.PI * 2);
      ctx.arc(lookX + 3.2, lookY, 2.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'valkyrie': {
      // Golden winged Valkyrie helm
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(0, -1, headR + 0.6, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fill();
      // Side helm wings
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-headR, -2); ctx.lineTo(-headR - 6, -9); ctx.lineTo(-headR + 2, -6); ctx.closePath();
      ctx.moveTo(headR, -2); ctx.lineTo(headR + 6, -9); ctx.lineTo(headR - 2, -6); ctx.closePath();
      ctx.fill();
      // Glowing cyan eyes
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(lookX - 5, lookY - 1.5, 10, 3);
      break;
    }

    case 'solaris': {
      // Golden sun-crown + warm glowing eyes + floating halo
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-headR * 0.8, -headR * 0.5);
      ctx.lineTo(-4, -headR - 6);
      ctx.lineTo(0, -headR - 2);
      ctx.lineTo(4, -headR - 6);
      ctx.lineTo(headR * 0.8, -headR * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#064e3b';
      ctx.beginPath();
      ctx.arc(lookX - 3, lookY, 1.8, 0, Math.PI * 2);
      ctx.arc(lookX + 3, lookY, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'frostbyte': {
      // Heavy cryo-dome helmet with crystal ice horns
      ctx.fillStyle = '#0891b2';
      ctx.beginPath();
      ctx.arc(0, 0, headR + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cffafe';
      ctx.beginPath();
      ctx.moveTo(-5, -headR); ctx.lineTo(-8, -headR - 7); ctx.lineTo(-1, -headR);
      ctx.moveTo(5, -headR); ctx.lineTo(8, -headR - 7); ctx.lineTo(1, -headR);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(lookX - 3.5, lookY, 2.4, 0, Math.PI * 2);
      ctx.arc(lookX + 3.5, lookY, 2.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'spectre': {
      // Pointed sniper hood + 3 glowing crimson recon lenses
      ctx.fillStyle = '#312e81';
      ctx.beginPath();
      ctx.moveTo(-headR - 1, 2);
      ctx.quadraticCurveTo(0, -headR - 9, headR + 1, 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(lookX - 4, lookY, 2.2, 0, Math.PI * 2);
      ctx.arc(lookX + 4, lookY, 2.2, 0, Math.PI * 2);
      ctx.arc(lookX, lookY - 3.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'forge': {
      // Blacksmith welding helmet + thick fiery orange beard!
      ctx.fillStyle = '#c2410c';
      ctx.beginPath();
      ctx.arc(0, -2, headR + 1, Math.PI, Math.PI * 2);
      ctx.fill();
      // Fiery beard
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-headR * 0.85, 2);
      ctx.lineTo(0, headR + 6);
      ctx.lineTo(headR * 0.85, 2);
      ctx.closePath();
      ctx.fill();
      // Welding goggles
      ctx.fillStyle = '#facc15';
      ctx.fillRect(lookX - 6, lookY - 3, 12, 4);
      break;
    }

    case 'kinetic': {
      // Cyber-ninja hood + glowing emerald headband & fierce slit eyes
      ctx.fillStyle = '#052e16';
      ctx.beginPath();
      ctx.arc(0, 0, headR + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-headR, -5, headR * 2, 3.5);
      // Fierce glowing ninja slit eyes
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.moveTo(lookX - 6, lookY - 1); ctx.lineTo(lookX - 1.5, lookY + 1); ctx.lineTo(lookX - 5, lookY + 2);
      ctx.moveTo(lookX + 6, lookY - 1); ctx.lineTo(lookX + 1.5, lookY + 1); ctx.lineTo(lookX + 5, lookY + 2);
      ctx.fill();
      break;
    }

    case 'lyra': {
      // Neon DJ hair + oversized glowing headphones + cyan shades
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(0, -3, headR + 1, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      // Headphones earcups
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(-headR - 3.5, -4, 4.5, 9, 2);
      ctx.roundRect(headR - 1, -4, 4.5, 9, 2);
      ctx.fill();
      // Glowing DJ shades
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.roundRect(lookX - 6.5, lookY - 2, 13, 4.2, 2);
      ctx.fill();
      break;
    }

    case 'titan': {
      // Heavy Mech head box + glowing red cyclops eye-bar + antenna
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.roundRect(-headR, -headR * 0.85, headR * 2, headR * 1.7, 5);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Antenna
      ctx.strokeStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(headR * 0.5, -headR * 0.85);
      ctx.lineTo(headR * 0.7, -headR - 7);
      ctx.stroke();
      // Cyclops scanner bar
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(lookX - 7, lookY - 2, 14, 4);
      break;
    }

    case 'nova': {
      // Blazing flame-hair crest + golden pyro goggles
      const flicker = Math.sin(time * 14) * 2;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-headR * 0.9, -2);
      ctx.lineTo(-5, -headR - 8 + flicker);
      ctx.lineTo(0, -headR - 11 - flicker);
      ctx.lineTo(5, -headR - 7 + flicker);
      ctx.lineTo(headR * 0.9, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(lookX - 3.5, lookY - 1, 2.8, 0, Math.PI * 2);
      ctx.arc(lookX + 3.5, lookY - 1, 2.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

function drawHeldWeapon(ctx, hero, armY, r, angle, actor) {
  // Dynamic swing recoil for melee heroes when firing!
  const swingKick = actor && actor.fireCooldown > 0 && hero.primary.type === 'melee'
    ? Math.sin((actor.fireCooldown / hero.primary.fireRate) * Math.PI) * 1.15
    : 0;
  const a = angle + swingKick;

  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const wm = hero.weaponModel || 'rifle';
  const handX = cos * (r * 0.65);
  const handY = armY + sin * (r * 0.45);
  const tipX = cos * (r + 16);
  const tipY = armY + sin * (r + 16) * 0.72;

  // Armored gauntlet hand
  ctx.fillStyle = hero.color;
  ctx.beginPath();
  ctx.arc(handX, handY, 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = 'round';
  if (wm === 'hammer') {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(a);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-6, -15, 13, 30, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (wm === 'katana') {
    const bx = cos * (r + 24);
    const by = armY + sin * (r + 24) * 0.72;
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (wm === 'staff') {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (wm === 'guitar') {
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (wm === 'mortar') {
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const len = wm === 'sniper' ? r + 22 : r + 14;
    const wx = cos * len;
    const wy = armY + sin * len * 0.72;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = (hero.visual === 'heavy' || hero.visual === 'mech' || wm === 'rocket') ? 6.5 : 4.5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.fillStyle = hero.accent;
    ctx.beginPath();
    ctx.arc(wx, wy, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
