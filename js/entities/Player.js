/**
 * Placeholder climber entity.
 * Renders a stylized 2D climber silhouette and reach indicator ring
 * driven by the active GameState and requestAnimationFrame loop.
 */
export class Player {
  constructor() {
    this.animTime = 0;
  }

  update(dt) {
    this.animTime += dt;
  }

  render(ctx, wallBounds, startHoldPos, snapshot) {
    const breath = Math.sin(this.animTime * 2.2) * 2.2;
    const sway = Math.cos(this.animTime * 1.4) * 1.5;

    const scale = Math.max(0.78, Math.min(1.15, wallBounds.width / 460));
    const centerX = startHoldPos.x + sway;
    const centerY = Math.min(wallBounds.baseY - 18 * scale, startHoldPos.y + 18 * scale) + breath;

    const baseReachPx = Math.min(wallBounds.width, wallBounds.height) * 0.2;
    const reachRadius = baseReachPx * snapshot.reach;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(wallBounds.x, wallBounds.y, wallBounds.width, wallBounds.height, 14);
    ctx.clip();

    // Reach radius ring placeholder
    if (snapshot.settings?.showReachRing !== false) {
      ctx.strokeStyle = 'rgba(46, 196, 182, 0.34)';
      ctx.fillStyle = 'rgba(46, 196, 182, 0.05)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(centerX, centerY - 12 * scale, reachRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Climber limbs (placeholder rig)
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.5 * scale;

    // Arms reaching toward start hold
    ctx.beginPath();
    ctx.moveTo(centerX - 8 * scale, centerY - 14 * scale);
    ctx.lineTo(centerX - 18 * scale, centerY - 26 * scale);
    ctx.lineTo(startHoldPos.x - 6 * scale, startHoldPos.y);

    ctx.moveTo(centerX + 8 * scale, centerY - 14 * scale);
    ctx.lineTo(centerX + 18 * scale, centerY - 25 * scale);
    ctx.lineTo(startHoldPos.x + 6 * scale, startHoldPos.y);
    ctx.stroke();

    // Legs braced above mat
    ctx.beginPath();
    ctx.moveTo(centerX - 6 * scale, centerY + 6 * scale);
    ctx.lineTo(centerX - 14 * scale, centerY + 20 * scale);
    ctx.lineTo(centerX - 9 * scale, centerY + 32 * scale);

    ctx.moveTo(centerX + 6 * scale, centerY + 6 * scale);
    ctx.lineTo(centerX + 14 * scale, centerY + 20 * scale);
    ctx.lineTo(centerX + 10 * scale, centerY + 32 * scale);
    ctx.stroke();

    // Torso & climbing harness accent
    ctx.fillStyle = '#e86f52';
    ctx.beginPath();
    ctx.roundRect(centerX - 9 * scale, centerY - 18 * scale, 18 * scale, 26 * scale, 7 * scale);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(centerX - 9 * scale, centerY + 2 * scale, 18 * scale, 5 * scale);

    // Chalk bag
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(centerX + 10 * scale, centerY + 5 * scale, 4 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.arc(centerX, centerY - 26 * scale, 7.5 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
