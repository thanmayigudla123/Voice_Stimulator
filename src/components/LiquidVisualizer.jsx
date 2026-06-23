import React, { useEffect, useRef } from 'react';

/**
 * LiquidVisualizer matches the user's design reference image.
 * It renders:
 * 1. Background equalizer bars (left: blue, right: magenta/purple).
 * 2. Concentric glowing rings radiating out from the center.
 * 3. 3 horizontal waves moving left-to-right, colored in a cyan-purple-magenta gradient.
 * 4. A gorgeous central glassmorphic orb with specular glares.
 * 5. Floating glossy bubbles that shift colors dynamically based on their X coordinates.
 */
const LiquidVisualizer = ({ pitch, volume, isActive }) => {
  const canvasRef = useRef(null);

  // Smoothing filters (low-pass) for physics calculations
  const smoothedPitch = useRef(0);
  const smoothedVolume = useRef(0);
  const currentOrbRadius = useRef(110);

  // Time / Phase parameters to drive moving elements
  const phase1 = useRef(0);
  const phase2 = useRef(0);
  const phase3 = useRef(0);
  const time = useRef(0);

  // Floating bubbles list
  const bubbles = useRef([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationFrameId;

    // Handle canvas resizing
    const handleResize = () => {
      const rect = canvas.parentElement.getBoundingClientRect();
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = rect.height * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    // Initialize horizontal floating bubbles
    const bubbleCount = 28;
    const width = canvas.width / window.devicePixelRatio;
    bubbles.current = Array.from({ length: bubbleCount }, () => ({
      x: Math.random() * (width || 800),
      offsetY: Math.random() * 80 - 40, // Vertical offset relative to the wave
      size: Math.random() * 8 + 3,
      speed: Math.random() * 0.6 + 0.3,
      wobbleSpeed: Math.random() * 0.03 + 0.01,
      wobbleRange: Math.random() * 10 + 2,
      angle: Math.random() * Math.PI * 2
    }));

    const render = () => {
      const w = canvas.width / window.devicePixelRatio;
      const h = canvas.height / window.devicePixelRatio;
      const centerX = w / 2;
      const centerY = h / 2;

      // 1. Calculate and smooth raw audio data
      let targetPitch = 0;
      let targetVolume = 0;

      if (isActive) {
        if (pitch > 0) {
          // Normalize pitch between 0 and 1
          targetPitch = Math.min(Math.max((pitch - 80) / 720, 0), 1);
          targetVolume = Math.min(volume * 6, 1.0);
        } else {
          // Speech detected but pitch unresolvable
          targetPitch = 0;
          targetVolume = Math.min(volume * 2.5, 0.35);
        }
      }

      smoothedPitch.current += (targetPitch - smoothedPitch.current) * 0.08;
      smoothedVolume.current += (targetVolume - smoothedVolume.current) * 0.1;

      // Orb radius slightly expands with voice volume
      const baseOrbRadius = w < 480 ? 75 : 105;
      const targetOrbRadius = baseOrbRadius + smoothedVolume.current * 18;
      currentOrbRadius.current += (targetOrbRadius - currentOrbRadius.current) * 0.12;

      // Speed multipliers drive wave motion and equalizer flickering
      const speedMultiplier = 1 + (smoothedPitch.current * 1.8) + (smoothedVolume.current * 1.2);
      phase1.current += 0.015 * speedMultiplier;
      phase2.current += 0.022 * speedMultiplier;
      phase3.current += 0.032 * speedMultiplier;
      time.current += 0.02 * speedMultiplier;

      // Clear the canvas viewport
      ctx.clearRect(0, 0, w, h);

      // =========================================================================
      // DRAW STEP 1: Ambient background radial glow centered at orb
      // =========================================================================
      ctx.save();
      const radialGlowRadius = currentOrbRadius.current * (2.0 + smoothedVolume.current * 0.8);
      const bgRadial = ctx.createRadialGradient(
        centerX, centerY, currentOrbRadius.current * 0.5,
        centerX, centerY, radialGlowRadius
      );
      bgRadial.addColorStop(0, 'rgba(168, 85, 247, 0.14)'); // Soft purple center
      bgRadial.addColorStop(0.5, 'rgba(0, 114, 255, 0.04)'); // Soft blue mid
      bgRadial.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bgRadial;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radialGlowRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // =========================================================================
      // DRAW STEP 2: Background Equalizer Bars (Left: Blue, Right: Magenta)
      // =========================================================================
      ctx.save();
      const numBars = w < 600 ? 10 : 15;
      const barWidth = w < 600 ? 6 : 8;
      
      // Calculate dynamic bar scaling values
      const barAmplitude = 15 + (smoothedVolume.current * 95) + (smoothedPitch.current * 20);

      // Draw Left Side Equalizer (Blue gradient)
      const leftStart = w * 0.04;
      const leftEnd = w * 0.36;
      const leftStep = (leftEnd - leftStart) / numBars;

      for (let i = 0; i < numBars; i++) {
        const x = leftStart + i * leftStep;
        
        // Form a bell envelope curve so bars peak towards the center of their range
        const env = Math.sin((i / numBars) * Math.PI);
        const noise = Math.sin(time.current * 2 + i) * 8 + Math.cos(time.current * 1.2 - i * 1.5) * 4;
        const finalBarH = Math.max(4, env * barAmplitude + noise * env);

        const leftGrad = ctx.createLinearGradient(x, centerY - finalBarH, x, centerY + finalBarH);
        leftGrad.addColorStop(0, 'rgba(0, 242, 254, 0.02)');
        leftGrad.addColorStop(0.5, 'rgba(0, 114, 255, 0.38)');
        leftGrad.addColorStop(1, 'rgba(0, 242, 254, 0.02)');

        ctx.strokeStyle = leftGrad;
        ctx.lineWidth = barWidth;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, centerY - finalBarH);
        ctx.lineTo(x, centerY + finalBarH);
        ctx.stroke();
      }

      // Draw Right Side Equalizer (Magenta/Red gradient)
      const rightStart = w * 0.64;
      const rightEnd = w * 0.96;
      const rightStep = (rightEnd - rightStart) / numBars;

      for (let i = 0; i < numBars; i++) {
        const x = rightStart + i * rightStep;
        
        // Envelope curve
        const env = Math.sin((i / numBars) * Math.PI);
        const noise = Math.cos(time.current * 2 - i) * 8 + Math.sin(time.current * 1.1 + i * 1.5) * 4;
        const finalBarH = Math.max(4, env * barAmplitude + noise * env);

        const rightGrad = ctx.createLinearGradient(x, centerY - finalBarH, x, centerY + finalBarH);
        rightGrad.addColorStop(0, 'rgba(244, 63, 94, 0.02)');
        rightGrad.addColorStop(0.5, 'rgba(168, 85, 247, 0.38)');
        rightGrad.addColorStop(1, 'rgba(244, 63, 94, 0.02)');

        ctx.strokeStyle = rightGrad;
        ctx.lineWidth = barWidth;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, centerY - finalBarH);
        ctx.lineTo(x, centerY + finalBarH);
        ctx.stroke();
      }
      ctx.restore();

      // =========================================================================
      // DRAW STEP 3: Concentric Ripple Rings radiating from Orb
      // =========================================================================
      ctx.save();
      const ringCount = 3;
      for (let k = 0; k < ringCount; k++) {
        // Shift radii continuously outwards
        const progress = ((time.current * 30 + k * 50) % 150) / 150;
        const ringRadius = currentOrbRadius.current + progress * 100;
        const ringAlpha = (1 - progress) * (0.12 + smoothedVolume.current * 0.15);

        ctx.beginPath();
        ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(168, 85, 247, ${ringAlpha})`;
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }
      ctx.restore();

      // =========================================================================
      // DRAW STEP 4: Horizontal Wave Lines flowing across center
      // =========================================================================
      ctx.save();
      
      // Global wave gradient representing Cyan (left) -> Purple (center) -> Magenta (right)
      const waveGrad = ctx.createLinearGradient(0, centerY, w, centerY);
      waveGrad.addColorStop(0, 'rgba(0, 242, 254, 0.05)');
      waveGrad.addColorStop(0.25, 'rgba(0, 150, 255, 0.65)');
      waveGrad.addColorStop(0.5, 'rgba(168, 85, 247, 0.85)'); // Purpled inside orb area
      waveGrad.addColorStop(0.75, 'rgba(244, 63, 94, 0.65)');
      waveGrad.addColorStop(1, 'rgba(244, 63, 94, 0.05)');

      // Shadow glow for waves
      ctx.shadowColor = 'rgba(0, 242, 254, 0.5)';
      ctx.shadowBlur = 10;

      // Wave physics settings
      const waveAmplitude1 = 15 + (smoothedVolume.current * 75) + (smoothedPitch.current * 25);
      const waveAmplitude2 = waveAmplitude1 * 0.65;
      const waveAmplitude3 = waveAmplitude1 * 0.35;

      const wavelength1 = 0.005 + (smoothedPitch.current * 0.002);
      const wavelength2 = 0.008;
      const wavelength3 = 0.014;

      // --- Wave 1: Foreground primary wave ---
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = centerY + Math.sin(x * wavelength1 - phase1.current) * waveAmplitude1;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = waveGrad;
      ctx.lineWidth = 3.0;
      ctx.stroke();

      // --- Wave 2: Out of phase middle wave ---
      ctx.shadowColor = 'rgba(168, 85, 247, 0.4)';
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = centerY + Math.cos(x * wavelength2 + phase2.current) * waveAmplitude2;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = waveGrad;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // --- Wave 3: Background jitter ripple ---
      ctx.shadowColor = 'rgba(244, 63, 94, 0.3)';
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = centerY + Math.sin(x * wavelength3 - phase3.current) * waveAmplitude3;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = waveGrad;
      ctx.lineWidth = 1.0;
      ctx.stroke();
      
      ctx.restore(); // Restores shadowBlur to off

      // =========================================================================
      // DRAW STEP 5: Central Specular Glass Orb Overlay
      // =========================================================================
      ctx.save();
      
      // Glass sphere radial fill creating depth
      const orbRadial = ctx.createRadialGradient(
        centerX - currentOrbRadius.current * 0.3, centerY - currentOrbRadius.current * 0.3, currentOrbRadius.current * 0.05,
        centerX, centerY, currentOrbRadius.current
      );
      orbRadial.addColorStop(0, 'rgba(255, 255, 255, 0.45)');        // Top-left shiny core
      orbRadial.addColorStop(0.2, 'rgba(168, 85, 247, 0.22)');      // Violet center tint
      orbRadial.addColorStop(0.68, 'rgba(0, 114, 255, 0.06)');      // Ocean translucent depth
      orbRadial.addColorStop(0.90, 'rgba(5, 8, 22, 0.55)');         // Rim shadow
      orbRadial.addColorStop(1, 'rgba(168, 85, 247, 0.7)');          // Glowing violet outer rim

      // Draw glass shadow
      ctx.shadowColor = 'rgba(168, 85, 247, 0.65)';
      ctx.shadowBlur = 22 + (smoothedVolume.current * 20);

      ctx.fillStyle = orbRadial;
      ctx.beginPath();
      ctx.arc(centerX, centerY, currentOrbRadius.current, 0, Math.PI * 2);
      ctx.fill();

      // Draw metallic outline border (Spans Cyan -> Purple -> Magenta)
      const rimGradient = ctx.createLinearGradient(
        centerX - currentOrbRadius.current, centerY - currentOrbRadius.current,
        centerX + currentOrbRadius.current, centerY + currentOrbRadius.current
      );
      rimGradient.addColorStop(0, 'rgba(0, 242, 254, 0.85)'); // Cyan top-left
      rimGradient.addColorStop(0.5, 'rgba(168, 85, 247, 0.6)'); // Violet middle
      rimGradient.addColorStop(1, 'rgba(244, 63, 94, 0.85)');  // Pink bottom-right

      ctx.shadowBlur = 0; // Turn off shadow blur for border line precision
      ctx.strokeStyle = rimGradient;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Specular glare shine ovals
      ctx.beginPath();
      const shineX = centerX - currentOrbRadius.current * 0.38;
      const shineY = centerY - currentOrbRadius.current * 0.38;
      const shineW = currentOrbRadius.current * 0.24;
      const shineH = currentOrbRadius.current * 0.12;
      ctx.ellipse(shineX, shineY, shineW, shineH, -Math.PI / 4, 0, Math.PI * 2);
      const shineGrad = ctx.createLinearGradient(
        shineX - shineW * 0.5, shineY - shineH * 0.5,
        shineX + shineW * 0.5, shineY + shineH * 0.5
      );
      shineGrad.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
      shineGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = shineGrad;
      ctx.fill();

      ctx.restore();

      // =========================================================================
      // DRAW STEP 6: Floating color-shifting bubbles
      // =========================================================================
      ctx.save();
      bubbles.current.forEach(p => {
        // Shift bubble horizontally left-to-right along the screen
        // Wrap bubbles off-screen back to start
        p.x -= p.speed * (1.0 + smoothedVolume.current * 2.0);
        if (p.x < -30) {
          p.x = w + 30;
          p.offsetY = Math.random() * 80 - 40;
        }

        // Wobble the bubble up and down
        p.angle += p.wobbleSpeed;
        const wobbleY = Math.sin(p.angle) * p.wobbleRange;
        
        // Track the height of the primary wave at the bubble's X position
        const waveY = centerY + Math.sin(p.x * wavelength1 - phase1.current) * waveAmplitude1;
        p.y = waveY + p.offsetY + wobbleY;

        // Determine color based on X position
        let bubbleColor = 'rgba(0, 242, 254, 0.38)'; // Cyan/Blue
        let rimColor = 'rgba(0, 242, 254, 0.7)';
        if (p.x > w * 0.43 && p.x < w * 0.57) {
          bubbleColor = 'rgba(168, 85, 247, 0.38)'; // Violet/Purple
          rimColor = 'rgba(168, 85, 247, 0.7)';
        } else if (p.x >= w * 0.57) {
          bubbleColor = 'rgba(244, 63, 94, 0.38)';  // Magenta/Pink
          rimColor = 'rgba(244, 63, 94, 0.7)';
        }

        // Draw glossy bubble
        const pGrad = ctx.createRadialGradient(
          p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.1,
          p.x, p.y, p.size
        );
        pGrad.addColorStop(0, 'rgba(255, 255, 255, 0.65)'); // spec glare
        pGrad.addColorStop(0.35, bubbleColor);
        pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = pGrad;
        ctx.fill();

        ctx.strokeStyle = rimColor;
        ctx.lineWidth = 0.5;
        ctx.stroke();
      });
      ctx.restore();

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, [pitch, volume, isActive]);

  return (
    <div className="canvas-container" style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  );
};

export default LiquidVisualizer;
