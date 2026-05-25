class MusclePhysics {
  constructor() {
    this.sarcomereLength = 2.2;
    this.minSarcomereLength = 1.6;
    this.maxSarcomereLength = 2.6;

    this.calciumConcentration = 0.1;
    this.maxCalcium = 10.0;

    this.crossBridges = [];
    this.cycleRate = 1.0;
    this.shorteningVelocity = 1.0;

    this.isContracting = false;
    this.force = 0;
    this.maxForce = 100;

    this.forceHistory = [];
    this.physicsTime = 0;
    this.physicsStep = 0.016;

    this.initCrossBridges();
  }

  initCrossBridges() {
    this.crossBridges = [];
    for (let i = 0; i < 12; i++) {
      this.crossBridges.push({
        x: 150 + i * 50,
        y: 200,
        angle: Math.PI,
        state: 'detached',
        phase: Math.random() * Math.PI * 2,
        targetAngle: Math.PI
      });
    }
  }

  calculateForce() {
    const normalizedCalcium = this.calciumConcentration / this.maxCalcium;
    const hillCoefficient = 2;
    const ec50 = 0.3;
    const calciumEffect = Math.pow(normalizedCalcium, hillCoefficient) / 
                          (Math.pow(ec50, hillCoefficient) + Math.pow(normalizedCalcium, hillCoefficient));
    const saturatedCalciumEffect = Math.min(1.0, calciumEffect * 1.5);
    const lengthEffect = Math.max(0, 1 - Math.abs(this.sarcomereLength - 2.2) / 0.6);
    const rawForce = this.maxForce * saturatedCalciumEffect * lengthEffect * (this.isContracting ? 1 : 0);
    this.force = Math.min(this.maxForce, Math.max(0, rawForce));
    return this.force;
  }

  stepPhysics(dt) {
    const steps = Math.ceil(dt / this.physicsStep);
    const actualDt = dt / steps;

    for (let s = 0; s < steps; s++) {
      this.physicsTime += actualDt;

      this.calculateForce();

      const maxStep = 0.005;
      if (this.isContracting && this.calciumConcentration > 0.5) {
        const shortening = (this.shorteningVelocity * 0.002 * this.force / this.maxForce) * (actualDt / 0.016);
        const clampedShortening = Math.min(maxStep * (actualDt / 0.016), shortening);
        this.sarcomereLength = Math.max(this.minSarcomereLength, this.sarcomereLength - clampedShortening);
      } else {
        const lengthening = this.shorteningVelocity * 0.003 * (actualDt / 0.016);
        const clampedLengthening = Math.min(maxStep * (actualDt / 0.016), lengthening);
        this.sarcomereLength = Math.min(this.maxSarcomereLength, this.sarcomereLength + clampedLengthening);
      }

      this.updateCrossBridgePhysics(actualDt);
    }

    this.forceHistory.push(this.force);
    if (this.forceHistory.length > 500) {
      this.forceHistory.shift();
    }
  }

  updateCrossBridgePhysics(dt) {
    const active = this.calciumConcentration > 0.5 && this.isContracting;
    const maxPhaseStep = 0.15;

    this.crossBridges.forEach((bridge) => {
      if (active) {
        const phaseStep = 0.05 * this.cycleRate * (dt / 0.016);
        const clampedPhaseStep = Math.min(maxPhaseStep, phaseStep);
        bridge.phase += clampedPhaseStep;
        
        const cycle = (Math.sin(bridge.phase) + 1) / 2;
        
        if (cycle < 0.25) {
          bridge.state = 'attaching';
          bridge.targetAngle = Math.PI - cycle * 2;
        } else if (cycle < 0.5) {
          bridge.state = 'power_stroke';
          bridge.targetAngle = Math.PI * 0.5 - (cycle - 0.25) * 3;
        } else if (cycle < 0.75) {
          bridge.state = 'detaching';
          bridge.targetAngle = Math.PI * 0.25 + (cycle - 0.5) * 2;
        } else {
          bridge.state = 'cocking';
          bridge.targetAngle = Math.PI * 0.75 + (cycle - 0.75);
        }
      } else {
        bridge.state = 'detached';
        bridge.targetAngle = Math.PI;
      }
    });
  }

  getCrossBridgeState(index) {
    return this.crossBridges[index];
  }

  getState() {
    return {
      sarcomereLength: this.sarcomereLength,
      calciumConcentration: this.calciumConcentration,
      force: this.force,
      isContracting: this.isContracting,
      crossBridges: this.crossBridges.map(b => ({
        x: b.x,
        y: b.y,
        angle: b.angle,
        targetAngle: b.targetAngle,
        state: b.state,
        phase: b.phase
      })),
      physicsTime: this.physicsTime,
      forceHistory: [...this.forceHistory]
    };
  }
}

class MuscleRenderer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.width = this.canvas.width;
    this.height = this.canvas.height;

    this.renderState = {
      sarcomereLength: 2.2,
      crossBridges: [],
      animationTime: 0
    };

    this.animationSmoothing = 0.15;
  }

  interpolateState(targetState, dt) {
    const smoothing = Math.min(1.0, this.animationSmoothing * (dt / 0.016));

    const lengthDiff = targetState.sarcomereLength - this.renderState.sarcomereLength;
    this.renderState.sarcomereLength += lengthDiff * smoothing;

    while (this.renderState.crossBridges.length < targetState.crossBridges.length) {
      this.renderState.crossBridges.push({
        angle: Math.PI,
        x: 0,
        y: 0
      });
    }

    targetState.crossBridges.forEach((targetBridge, i) => {
      if (this.renderState.crossBridges[i]) {
        let angleDiff = targetBridge.targetAngle - this.renderState.crossBridges[i].angle;
        
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        
        const maxAngleStep = 0.3 * (dt / 0.016);
        if (Math.abs(angleDiff) > maxAngleStep) {
          this.renderState.crossBridges[i].angle += Math.sign(angleDiff) * maxAngleStep;
        } else {
          this.renderState.crossBridges[i].angle += angleDiff * smoothing;
        }
        
        this.renderState.crossBridges[i].state = targetBridge.state;
      }
    });

    this.renderState.animationTime += dt;
  }

  render() {
    const ctx = this.ctx;
    const width = this.width;
    const height = this.height;

    ctx.clearRect(0, 0, width, height);

    const centerY = height / 2;
    const sarcomerePixelLength = (this.renderState.sarcomereLength / 2.6) * (width - 100);
    const startX = (width - sarcomerePixelLength) / 2;
    const endX = startX + sarcomerePixelLength;

    this.drawZDisc(startX, centerY);
    this.drawZDisc(endX, centerY);

    this.drawMLine((startX + endX) / 2, centerY);

    const thickFilamentLength = sarcomerePixelLength * 0.6;
    const thickStartX = (startX + endX) / 2 - thickFilamentLength / 2;
    const thickEndX = thickStartX + thickFilamentLength;
    this.drawThickFilament(thickStartX, thickEndX, centerY);

    const thinFilamentLength = sarcomerePixelLength * 0.4;
    
    this.drawThinFilament(startX, startX + thinFilamentLength, centerY - 20);
    this.drawThinFilament(startX, startX + thinFilamentLength, centerY + 20);
    
    this.drawThinFilament(endX - thinFilamentLength, endX, centerY - 20);
    this.drawThinFilament(endX - thinFilamentLength, endX, centerY + 20);

    this.drawCrossBridges(thickStartX, thickEndX, centerY);
  }

  drawZDisc(x, y) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#26de81';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x, y - 80);
    ctx.lineTo(x, y + 80);
    ctx.stroke();

    ctx.fillStyle = '#26de81';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Z盘', x, y + 100);
  }

  drawMLine(x, y) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#45aaf2';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, y - 60);
    ctx.lineTo(x, y + 60);
    ctx.stroke();

    ctx.fillStyle = '#45aaf2';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('M线', x, y - 75);
  }

  drawThickFilament(startX, endX, y) {
    const ctx = this.ctx;
    const gradient = ctx.createLinearGradient(startX, y, endX, y);
    gradient.addColorStop(0, '#a55eea');
    gradient.addColorStop(0.5, '#8854d0');
    gradient.addColorStop(1, '#a55eea');

    ctx.strokeStyle = gradient;
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const x = startX + 15 + i * ((endX - startX - 30) / 7);
      ctx.fillStyle = '#d6a2e8';
      ctx.beginPath();
      ctx.arc(x, y - 8, 4, 0, Math.PI * 2);
      ctx.arc(x, y + 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawThinFilament(startX, endX, y) {
    const ctx = this.ctx;
    const gradient = ctx.createLinearGradient(startX, y, endX, y);
    gradient.addColorStop(0, '#fd9644');
    gradient.addColorStop(1, '#feca57');

    ctx.strokeStyle = gradient;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
    ctx.stroke();

    for (let x = startX + 10; x < endX - 5; x += 20) {
      ctx.fillStyle = '#fed330';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawCrossBridges(thickStartX, thickEndX, centerY) {
    const ctx = this.ctx;
    
    this.renderState.crossBridges.forEach((bridge, i) => {
      const bridgeX = thickStartX + 20 + i * ((thickEndX - thickStartX - 40) / 11);
      
      const armLength = 25;
      const headX = bridgeX + Math.cos(bridge.angle) * armLength;
      const headYTop = centerY - 25 + Math.sin(bridge.angle) * armLength;

      let color;
      switch (bridge.state) {
        case 'attaching':
          color = '#26de81';
          break;
        case 'power_stroke':
          color = '#fd9644';
          break;
        case 'detaching':
          color = '#fc5c65';
          break;
        default:
          color = '#a55eea';
      }

      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bridgeX, centerY - 15);
      ctx.lineTo(headX, headYTop);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(headX, headYTop, 7, 0, Math.PI * 2);
      ctx.fill();

      const headYBottom = centerY + 25 - Math.sin(bridge.angle) * armLength;

      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(bridgeX, centerY + 15);
      ctx.lineTo(headX, headYBottom);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(headX, headYBottom, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

class ChartRenderer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.width = this.canvas.width;
    this.height = this.canvas.height;
  }

  render(forceHistory) {
    const ctx = this.ctx;
    const width = this.width;
    const height = this.height;

    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = '#16213e';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const y = 20 + i * (height - 40) / 10;
      ctx.beginPath();
      ctx.moveTo(60, y);
      ctx.lineTo(width - 20, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#a0a0a0';
    ctx.font = '12px Arial';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 5; i++) {
      const y = height - 20 - i * (height - 40) / 5;
      ctx.fillText((i * 20) + ' N', 55, y + 4);
    }

    if (forceHistory.length > 1) {
      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, 'rgba(255, 107, 107, 0.8)');
      gradient.addColorStop(1, 'rgba(254, 202, 87, 0.8)');

      ctx.strokeStyle = gradient;
      ctx.lineWidth = 3;
      ctx.beginPath();

      const maxPoints = 200;
      const startIndex = Math.max(0, forceHistory.length - maxPoints);
      const pointsToDraw = forceHistory.slice(startIndex);

      pointsToDraw.forEach((force, i) => {
        const x = 60 + (i / (maxPoints - 1)) * (width - 80);
        const y = height - 20 - (force / 100) * (height - 40);
        
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    }

    ctx.fillStyle = '#48dbfb';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('时间 →', width / 2, height - 5);
  }
}

class FrameRateController {
    constructor(options = {}) {
      this.targetFPS = options.targetFPS || 60;
      this.maxFrameTime = options.maxFrameTime || 0.0333;
      this.alpha = options.alpha || 0.1;
      
      this.frameTimes = [];
      this.maxHistory = 60;
      this.currentFPS = 60;
      this.averageFrameTime = 0.0167;
      
      this.physicsStepMultiplier = 1.0;
      this.maxPhysicsStepsPerFrame = 10;
      
      this.baseTimestep = 0.010;
      this.minPhysicsTimestep = 0.005;
      this.maxPhysicsTimestep = 0.020;
    }
  
    beginFrame(currentTime) {
      this.frameStartTime = currentTime;
    }
  
    endFrame(currentTime) {
      const frameTime = (currentTime - this.frameStartTime) / 1000.0;
      
      this.frameTimes.push(frameTime);
      if (this.frameTimes.length > this.maxHistory) {
        this.frameTimes.shift();
      }
      
      const avgFrameTime = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
      this.averageFrameTime = this.averageFrameTime * (1 - this.alpha) + avgFrameTime * this.alpha;
      
      this.currentFPS = 1.0 / Math.max(0.001, this.averageFrameTime);
      
      this.physicsStepMultiplier = Math.max(0.5, Math.min(2.0, 60.0 / Math.max(30, this.currentFPS)));
    }
  
    getRecommendedTimestep() {
      return this.baseTimestep;
    }
  
    getMaxSteps(frameTime) {
      const clampedFrameTime = Math.min(frameTime, this.maxFrameTime);
      const steps = Math.ceil(clampedFrameTime / this.baseTimestep);
      return Math.min(steps, this.maxPhysicsStepsPerFrame);
    }
  
    getInterpolationAlpha(accumulator) {
      return accumulator / this.baseTimestep;
    }
  
    getStats() {
      return {
        currentFPS: this.currentFPS.toFixed(1),
        averageFrameTime: (this.averageFrameTime * 1000).toFixed(2),
        recommendedTimestep: (this.baseTimestep * 1000).toFixed(2),
        physicsStepMultiplier: this.physicsStepMultiplier.toFixed(2)
      };
    }
  }
  
  class MuscleContractionSimulator {
    constructor() {
      this.physics = new MusclePhysics();
      this.muscleRenderer = new MuscleRenderer('muscleCanvas');
      this.chartRenderer = new ChartRenderer('chartCanvas');
  
      this.frameRateController = new FrameRateController({
        targetFPS: 60,
        maxFrameTime: 1.0 / 30.0,
        minTimestep: 0.001
      });
  
      this.lastFrameTime = performance.now();
      this.physicsAccumulator = 0;
      this.fixedTimestep = 0.010;
  
      this.playbackSpeed = 1.0;
      this.useAdaptiveTimestep = true;
      this.showFPS = true;
  
      this.previousPhysicsState = null;
      this.currentPhysicsState = null;
  
      this.initCrossBridges();
      this.bindEvents();
      this.animate();
    }

  initCrossBridges() {
    const state = this.physics.getState();
    this.muscleRenderer.renderState.crossBridges = state.crossBridges.map(b => ({
      angle: b.angle,
      state: b.state,
      x: b.x,
      y: b.y
    }));
  }

  bindEvents() {
    document.getElementById('stimulateBtn').addEventListener('click', () => {
      this.triggerActionPotential();
    });

    document.getElementById('releaseBtn').addEventListener('click', () => {
      this.releaseMuscle();
    });

    document.getElementById('calciumSlider').addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      this.physics.calciumConcentration = (value / 100) * this.physics.maxCalcium;
      document.getElementById('calciumValue').textContent = 
        this.physics.calciumConcentration.toFixed(1) + ' μM';
    });

    document.getElementById('cycleSpeed').addEventListener('input', (e) => {
      this.physics.cycleRate = parseInt(e.target.value);
      document.getElementById('cycleSpeedValue').textContent = this.physics.cycleRate + 'x';
    });

    document.getElementById('shorteningSpeed').addEventListener('input', (e) => {
      this.physics.shorteningVelocity = parseInt(e.target.value);
      document.getElementById('shorteningSpeedValue').textContent = this.physics.shorteningVelocity + 'x';
    });

    document.getElementById('saveCurveBtn').addEventListener('click', () => {
      this.saveForceCurve();
    });

    document.getElementById('viewRecordsBtn').addEventListener('click', () => {
      this.viewRecords();
    });

    document.querySelector('.close').addEventListener('click', () => {
      document.getElementById('recordsModal').style.display = 'none';
    });

    window.addEventListener('click', (e) => {
      const modal = document.getElementById('recordsModal');
      if (e.target === modal) {
        modal.style.display = 'none';
      }
    });
  }

  triggerActionPotential() {
    this.physics.isContracting = true;
    if (this.physics.calciumConcentration < 1) {
      this.physics.calciumConcentration = 5;
      document.getElementById('calciumSlider').value = 50;
      document.getElementById('calciumValue').textContent = '5.0 μM';
    }
  }

  releaseMuscle() {
    this.physics.isContracting = false;
    this.physics.calciumConcentration = 0.1;
    document.getElementById('calciumSlider').value = 10;
    document.getElementById('calciumValue').textContent = '0.1 μM';
  }

  adaptiveSampleCurve(curve, targetPoints = 100, curvatureThreshold = 5) {
    if (curve.length <= targetPoints) {
      return curve;
    }

    const sampled = [];
    sampled.push(curve[0]);
    
    const n = curve.length;
    const scores = new Array(n).fill(0);
    
    for (let i = 1; i < n - 1; i++) {
      const firstDeriv = Math.abs(curve[i] - curve[i - 1]);
      const secondDeriv = Math.abs(curve[i + 1] - 2 * curve[i] + curve[i - 1]);
      scores[i] = firstDeriv + secondDeriv * 2;
    }
    
    const step = (n - 1) / (targetPoints - 1);
    
    for (let i = 1; i < targetPoints - 1; i++) {
      const baseIdx = Math.floor(i * step);
      const searchRadius = Math.ceil(step / 2);
      let bestIdx = baseIdx;
      let bestScore = -1;
      
      for (let j = Math.max(1, baseIdx - searchRadius); j <= Math.min(n - 2, baseIdx + searchRadius); j++) {
        if (scores[j] > bestScore) {
          bestScore = scores[j];
          bestIdx = j;
        }
      }
      
      if (bestScore > curvatureThreshold || sampled.length < targetPoints * 0.5) {
        sampled.push(curve[bestIdx]);
      }
    }
    
    sampled.push(curve[n - 1]);
    
    if (sampled.length < targetPoints * 0.8) {
      const uniform = [];
      const uniformStep = n / targetPoints;
      for (let i = 0; i < targetPoints; i++) {
        const idx = Math.min(n - 1, Math.floor(i * uniformStep));
        uniform.push(curve[idx]);
      }
      return uniform;
    }
    
    return sampled;
  }

  async saveForceCurve() {
    const recentHistory = this.physics.forceHistory.slice(-300);
    const sampledCurve = this.adaptiveSampleCurve(recentHistory, 150, 3);
    
    const data = {
      calciumConcentration: this.physics.calciumConcentration,
      maxForce: Math.max(...recentHistory),
      finalSarcomereLength: this.physics.sarcomereLength,
      forceCurve: sampledCurve,
      originalLength: recentHistory.length,
      sampledLength: sampledCurve.length,
      samplingMethod: 'adaptive_curvature_based'
    };

    try {
      const response = await fetch('/api/force-curve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (response.ok) {
        alert('力学曲线保存成功！');
      }
    } catch (e) {
      console.error('保存失败:', e);
      alert('保存失败，请确保服务器运行');
    }
  }

  async viewRecords() {
    try {
      const response = await fetch('/api/force-curves');
      const records = await response.json();
      
      const recordsList = document.getElementById('recordsList');
      recordsList.innerHTML = '';

      if (records.length === 0) {
        recordsList.innerHTML = '<p style="color: #a0a0a0;">暂无记录</p>';
      } else {
        records.slice(-10).reverse().forEach(record => {
          const div = document.createElement('div');
          div.className = 'record-item';
          div.innerHTML = `
            <div class="record-time">${new Date(record.timestamp).toLocaleString()}</div>
            <div class="record-data">
              <span>Ca²⁺: ${record.calciumConcentration.toFixed(1)} μM</span>
              <span>最大力: ${Math.round(record.maxForce)} N</span>
              <span>肌节: ${record.finalSarcomereLength.toFixed(2)} μm</span>
            </div>
          `;
          recordsList.appendChild(div);
        });
      }

      document.getElementById('recordsModal').style.display = 'block';
    } catch (e) {
      console.error('获取记录失败:', e);
      alert('获取记录失败');
    }
  }

  updateUI() {
    const state = this.physics.getState();
    document.getElementById('sarcomereLength').textContent = 
      `肌节长度: ${state.sarcomereLength.toFixed(2)} μm`;
    document.getElementById('calciumLevel').textContent = 
      `钙离子浓度: ${state.calciumConcentration.toFixed(1)} μM`;
    document.getElementById('forceOutput').textContent = 
      `收缩力: ${Math.round(state.force)} N`;
  }

  animate() {
    const currentTime = performance.now();
    const frameTime = (currentTime - this.lastFrameTime) / 1000;
    this.lastFrameTime = currentTime;

    this.frameRateController.beginFrame(currentTime);

    const effectiveTimestep = this.useAdaptiveTimestep 
      ? this.frameRateController.getRecommendedTimestep() 
      : this.fixedTimestep;

    const maxDt = this.frameRateController.maxFrameTime;
    const dt = Math.min(frameTime, maxDt) * this.playbackSpeed;

    this.physicsAccumulator += dt;
    
    const maxSteps = this.frameRateController.getMaxSteps(dt);
    let stepsTaken = 0;
    
    while (this.physicsAccumulator >= effectiveTimestep && stepsTaken < maxSteps) {
      this.previousPhysicsState = this.physics.getState();
      this.physics.stepPhysics(effectiveTimestep);
      this.physicsAccumulator -= effectiveTimestep;
      stepsTaken++;
    }

    this.currentPhysicsState = this.physics.getState();
    
    const alpha = this.frameRateController.getInterpolationAlpha(this.physicsAccumulator);
    this.muscleRenderer.interpolateState(this.currentPhysicsState, dt);

    this.muscleRenderer.render();
    this.chartRenderer.render(this.currentPhysicsState.forceHistory);
    this.updateUI();

    if (this.showFPS) {
      this.updateFPSDisplay();
    }

    this.frameRateController.endFrame(performance.now());

    requestAnimationFrame(() => this.animate());
  }

  updateFPSDisplay() {
    let fpsElement = document.getElementById('fpsDisplay');
    if (!fpsElement) {
      fpsElement = document.createElement('div');
      fpsElement.id = 'fpsDisplay';
      fpsElement.style.cssText = `
        position: fixed;
        top: 10px;
        right: 10px;
        background: rgba(0, 0, 0, 0.7);
        color: #48dbfb;
        padding: 8px 12px;
        border-radius: 6px;
        font-family: monospace;
        font-size: 12px;
        z-index: 1000;
      `;
      document.body.appendChild(fpsElement);
    }
    
    const stats = this.frameRateController.getStats();
    fpsElement.innerHTML = `
      FPS: ${stats.currentFPS}<br>
      步长: ${stats.recommendedTimestep}ms
    `;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.simulator = new MuscleContractionSimulator();
});
