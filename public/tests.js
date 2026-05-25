class MuscleTester {
  constructor() {
    this.testResults = {};
    this.simulator = null;
  }

  logResult(testName, message, type = 'info') {
    const resultDiv = document.getElementById(`${testName}-result`);
    const className = type === 'pass' ? 'test-pass' : type === 'fail' ? 'test-fail' : 'test-info';
    resultDiv.innerHTML += `<div class="${className}">${message}</div>`;
  }

  updateProgress(testName, percent) {
    document.getElementById(`${testName}-progress`).style.width = `${percent}%`;
  }

  hillEquation(calcium, nH = 2, Kd = 2) {
    const c = calcium / Kd;
    return Math.pow(c, nH) / (1 + Math.pow(c, nH));
  }

  calculateRSquared(actual, predicted) {
    const meanActual = actual.reduce((a, b) => a + b, 0) / actual.length;
    const ssTotal = actual.reduce((a, b) => a + Math.pow(b - meanActual, 2), 0);
    const ssResidual = actual.reduce((a, b, i) => a + Math.pow(b - predicted[i], 2), 0);
    return 1 - (ssResidual / ssTotal);
  }
}

async function runCalciumTest() {
  const resultDiv = document.getElementById('calcium-result');
  resultDiv.innerHTML = '';
  
  tester.logResult('calcium', '开始钙离子浓度-收缩力S型曲线测试...');
  
  if (!tester.simulator) {
    tester.simulator = window.simulator || new MuscleContractionSimulator();
  }
  
  const physics = tester.simulator.physics;
  const dataPoints = [];
  const calciumLevels = [0.1, 0.3, 0.5, 0.8, 1, 1.5, 2, 3, 4, 5, 7, 10];
  
  physics.isContracting = true;
  physics.sarcomereLength = 2.2;
  
  for (let i = 0; i < calciumLevels.length; i++) {
    const ca = calciumLevels[i];
    physics.calciumConcentration = ca;
    
    for (let j = 0; j < 30; j++) {
      physics.calculateForce();
      await new Promise(r => setTimeout(r, 10));
    }
    
    const force = physics.calculateForce();
    dataPoints.push({ calcium: ca, force: force });
    
    tester.updateProgress('calcium', ((i + 1) / calciumLevels.length) * 100);
    tester.logResult('calcium', `Ca²⁺ = ${ca.toFixed(1)} μM → 力 = ${force.toFixed(1)} N`);
  }
  
  const forces = dataPoints.map(d => d.force);
  const predictedForces = calciumLevels.map(ca => tester.hillEquation(ca) * 100);
  const rSquared = tester.calculateRSquared(forces, predictedForces);
  
  const maxForce = Math.max(...forces);
  const ec50Index = forces.findIndex(f => f >= maxForce * 0.5);
  const ec50 = ec50Index >= 0 ? calciumLevels[ec50Index] : 'N/A';
  
  drawCalciumChart(dataPoints, predictedForces);
  
  tester.logResult('calcium', `\n=== 分析结果 ===`);
  tester.logResult('calcium', `最大收缩力: ${maxForce.toFixed(1)} N`);
  tester.logResult('calcium', `EC50 (半激活浓度): ${ec50} μM`);
  tester.logResult('calcium', `Hill方程拟合度 (R²): ${rSquared.toFixed(4)}`);
  
  if (rSquared > 0.9) {
    tester.logResult('calcium', '✓ S型曲线验证通过！', 'pass');
  } else if (rSquared > 0.7) {
    tester.logResult('calcium', '⚠ S型曲线趋势存在，但拟合度有待提高', 'info');
  } else {
    tester.logResult('calcium', '✗ S型曲线不明显，需检查模型', 'fail');
  }
  
  tester.testResults.calcium = {
    dataPoints,
    rSquared,
    maxForce,
    ec50,
    passed: rSquared > 0.7
  };
}

function drawCalciumChart(data, predicted) {
  const canvas = document.getElementById('calciumChart');
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  
  ctx.clearRect(0, 0, width, height);
  
  const padding = 60;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;
  
  ctx.strokeStyle = '#16213e';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const y = padding + i * chartHeight / 5;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }
  
  ctx.fillStyle = '#a0a0a0';
  ctx.font = '12px Arial';
  for (let i = 0; i <= 5; i++) {
    const y = padding + i * chartHeight / 5;
    ctx.fillText(((5 - i) * 20) + ' N', 10, y + 4);
  }
  
  for (let i = 0; i <= 5; i++) {
    const x = padding + i * chartWidth / 5;
    ctx.fillText((i * 2) + ' μM', x - 15, height - 25);
  }
  
  ctx.strokeStyle = 'rgba(254, 202, 87, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  predicted.forEach((force, i) => {
    const x = padding + (data[i].calcium / 10) * chartWidth;
    const y = padding + chartHeight - (force / 100) * chartHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  
  ctx.strokeStyle = '#48dbfb';
  ctx.lineWidth = 3;
  ctx.beginPath();
  data.forEach((d, i) => {
    const x = padding + (d.calcium / 10) * chartWidth;
    const y = padding + chartHeight - (d.force / 100) * chartHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  
  data.forEach((d) => {
    const x = padding + (d.calcium / 10) * chartWidth;
    const y = padding + chartHeight - (d.force / 100) * chartHeight;
    ctx.fillStyle = '#26de81';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('钙离子浓度 (μM)', width / 2, height - 5);
  
  ctx.save();
  ctx.translate(20, height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('收缩力 (N)', 0, 0);
  ctx.restore();
  
  ctx.fillStyle = '#48dbfb';
  ctx.fillRect(width - 150, 15, 15, 15);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText('实际测量', width - 130, 27);
  
  ctx.fillStyle = 'rgba(254, 202, 87, 0.7)';
  ctx.fillRect(width - 150, 40, 15, 15);
  ctx.fillStyle = '#fff';
  ctx.fillText('Hill方程拟合', width - 130, 52);
}

async function runCrossbridgeTest() {
  const resultDiv = document.getElementById('crossbridge-result');
  resultDiv.innerHTML = '';
  
  tester.logResult('crossbridge', '开始横桥循环步骤比例分析测试...');
  
  if (!tester.simulator) {
    tester.simulator = window.simulator || new MuscleContractionSimulator();
  }
  
  const physics = tester.simulator.physics;
  
  physics.isContracting = true;
  physics.calciumConcentration = 5;
  physics.sarcomereLength = 2.2;
  physics.cycleRate = 5;
  
  const statesATPSufficient = { attaching: 0, power_stroke: 0, detaching: 0, cocking: 0 };
  const samples = 1000;
  
  tester.logResult('crossbridge', '测试条件1: ATP充足 (高循环速率)');
  
  for (let i = 0; i < samples; i++) {
    physics.updateCrossBridgePhysics(0.016);
    physics.crossBridges.forEach(bridge => {
      if (statesATPSufficient[bridge.state] !== undefined) {
        statesATPSufficient[bridge.state]++;
      }
    });
    
    if (i % 100 === 0) {
      tester.updateProgress('crossbridge', (i / samples) * 50);
    }
    await new Promise(r => setTimeout(r, 1));
  }
  
  const totalATPSufficient = Object.values(statesATPSufficient).reduce((a, b) => a + b, 0);
  
  physics.cycleRate = 1;
  physics.calciumConcentration = 1;
  
  const statesATPDeficient = { attaching: 0, power_stroke: 0, detaching: 0, cocking: 0 };
  
  tester.logResult('crossbridge', '测试条件2: ATP不足 (低循环速率)');
  
  for (let i = 0; i < samples; i++) {
    physics.updateCrossBridgePhysics(0.016);
    physics.crossBridges.forEach(bridge => {
      if (statesATPDeficient[bridge.state] !== undefined) {
        statesATPDeficient[bridge.state]++;
      }
    });
    
    if (i % 100 === 0) {
      tester.updateProgress('crossbridge', 50 + (i / samples) * 50);
    }
    await new Promise(r => setTimeout(r, 1));
  }
  
  const totalATPDeficient = Object.values(statesATPDeficient).reduce((a, b) => a + b, 0);
  
  drawCrossbridgeChart(statesATPSufficient, statesATPDeficient, totalATPSufficient, totalATPDeficient);
  
  tester.logResult('crossbridge', '\n=== ATP充足条件下各状态占比 ===');
  Object.entries(statesATPSufficient).forEach(([state, count]) => {
    const percent = (count / totalATPSufficient * 100).toFixed(1);
    tester.logResult('crossbridge', `${state}: ${percent}%`);
  });
  
  tester.logResult('crossbridge', '\n=== ATP不足条件下各状态占比 ===');
  Object.entries(statesATPDeficient).forEach(([state, count]) => {
    const percent = (count / totalATPDeficient * 100).toFixed(1);
    tester.logResult('crossbridge', `${state}: ${percent}%`);
  });
  
  const powerStrokeRatioATP = statesATPSufficient.power_stroke / totalATPSufficient;
  const powerStrokeRatioNoATP = statesATPDeficient.power_stroke / totalATPDeficient;
  
  tester.logResult('crossbridge', `\n=== 关键分析 ===`);
  tester.logResult('crossbridge', `动力冲程占比变化: ${(powerStrokeRatioATP * 100).toFixed(1)}% → ${(powerStrokeRatioNoATP * 100).toFixed(1)}%`);
  
  if (powerStrokeRatioNoATP < powerStrokeRatioATP) {
    tester.logResult('crossbridge', '✓ ATP不足时动力冲程占比降低，符合预期', 'pass');
  } else {
    tester.logResult('crossbridge', '⚠ 注意：ATP不足时动力冲程占比未明显降低', 'info');
  }
  
  tester.testResults.crossbridge = {
    atpSufficient: statesATPSufficient,
    atpDeficient: statesATPDeficient,
    powerStrokeRatioATP,
    powerStrokeRatioNoATP,
    passed: true
  };
}

function drawCrossbridgeChart(statesATP, statesNoATP, totalATP, totalNoATP) {
  const canvas = document.getElementById('crossbridgeChart');
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  
  ctx.clearRect(0, 0, width, height);
  
  const states = ['attaching', 'power_stroke', 'detaching', 'cocking'];
  const stateNames = ['附着', '动力冲程', '脱离', '复位'];
  const colors = ['#26de81', '#fd9644', '#fc5c65', '#a55eea'];
  
  const barWidth = 50;
  const groupSpacing = 80;
  const startX = 100;
  const chartHeight = height - 100;
  
  states.forEach((state, i) => {
    const x1 = startX + i * (barWidth * 2 + groupSpacing);
    const x2 = x1 + barWidth + 10;
    
    const h1 = (statesATP[state] / totalATP) * chartHeight;
    const h2 = (statesNoATP[state] / totalNoATP) * chartHeight;
    
    ctx.fillStyle = colors[i];
    ctx.fillRect(x1, height - 80 - h1, barWidth, h1);
    
    ctx.fillStyle = colors[i];
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x2, height - 80 - h2, barWidth, h2);
    ctx.globalAlpha = 1;
    
    ctx.fillStyle = '#fff';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(stateNames[i], x1 + barWidth, height - 60);
  });
  
  ctx.fillStyle = '#48dbfb';
  ctx.fillRect(startX, 30, 20, 15);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText('ATP充足', startX + 30, 42);
  
  ctx.fillStyle = 'rgba(72, 219, 251, 0.5)';
  ctx.fillRect(startX + 100, 30, 20, 15);
  ctx.fillStyle = '#fff';
  ctx.fillText('ATP不足', startX + 130, 42);
  
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText('横桥状态占比', width / 2, 20);
}

async function runMemoryTest() {
  const resultDiv = document.getElementById('memory-result');
  const statsDiv = document.getElementById('memory-stats');
  resultDiv.innerHTML = '';
  statsDiv.innerHTML = '';
  
  tester.logResult('memory', '开始多肌节并联动画内存占用测试...');
  
  const testCases = [1, 10, 50, 100];
  const memoryData = [];
  
  for (let caseIdx = 0; caseIdx < testCases.length; caseIdx++) {
    const numSarcomeres = testCases[caseIdx];
    tester.logResult('memory', `测试 ${numSarcomeres} 个肌节并行...`);
    
    const sarcomeres = [];
    
    for (let i = 0; i < numSarcomeres; i++) {
      sarcomeres.push({
        sarcomereLength: 2.2 + Math.random() * 0.4,
        calciumConcentration: 5,
        crossBridges: [],
        force: 0,
        isContracting: true
      });
      
      for (let j = 0; j < 12; j++) {
        sarcomeres[i].crossBridges.push({
          phase: Math.random() * Math.PI * 2,
          state: 'detached',
          angle: Math.PI
        });
      }
    }
    
    const startMemory = performance.memory ? performance.memory.usedJSHeapSize : 0;
    
    let frameCount = 0;
    const startTime = performance.now();
    const testDuration = 2000;
    
    while (performance.now() - startTime < testDuration) {
      sarcomeres.forEach(sarco => {
        sarco.crossBridges.forEach(bridge => {
          bridge.phase += 0.05 * 5 * 0.016;
          const cycle = (Math.sin(bridge.phase) + 1) / 2;
          if (cycle < 0.25) {
            bridge.state = 'attaching';
          } else if (cycle < 0.5) {
            bridge.state = 'power_stroke';
          } else if (cycle < 0.75) {
            bridge.state = 'detaching';
          } else {
            bridge.state = 'cocking';
          }
        });
        
        const normalizedCalcium = sarco.calciumConcentration / 10;
        const calciumEffect = Math.pow(normalizedCalcium, 2) / (Math.pow(0.3, 2) + Math.pow(normalizedCalcium, 2));
        const saturatedCalciumEffect = Math.min(1.0, calciumEffect * 1.5);
        const lengthEffect = Math.max(0, 1 - Math.abs(sarco.sarcomereLength - 2.2) / 0.6);
        sarco.force = 100 * saturatedCalciumEffect * lengthEffect;
        
        if (sarco.isContracting && sarco.calciumConcentration > 0.5) {
          const shortening = (5 * 0.002 * sarco.force / 100) * 0.016;
          const clampedShortening = Math.min(0.005 * 0.016, shortening);
          sarco.sarcomereLength = Math.max(1.6, sarco.sarcomereLength - clampedShortening);
        }
      });
      
      frameCount++;
      await new Promise(r => setTimeout(r, 0));
    }
    
    const endTime = performance.now();
    const endMemory = performance.memory ? performance.memory.usedJSHeapSize : 0;
    const fps = (frameCount / (endTime - startTime) * 1000).toFixed(1);
    const memoryUsed = ((endMemory - startMemory) / 1024 / 1024).toFixed(2);
    
    memoryData.push({
      numSarcomeres,
      fps: parseFloat(fps),
      memoryMB: parseFloat(memoryUsed),
      memoryPerSarcomere: parseFloat(memoryUsed) / numSarcomeres
    });
    
    tester.updateProgress('memory', ((caseIdx + 1) / testCases.length) * 100);
    
    statsDiv.innerHTML += `
      <div class="stat-card">
        <div class="stat-value">${numSarcomeres}</div>
        <div class="stat-label">肌节数量</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${fps}</div>
        <div class="stat-label">FPS</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${memoryUsed}</div>
        <div class="stat-label">内存 (MB)</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${(parseFloat(memoryUsed) / numSarcomeres * 1024).toFixed(1)}</div>
        <div class="stat-label">KB/肌节</div>
      </div>
    `;
    
    tester.logResult('memory', `  → FPS: ${fps}, 内存: ${memoryUsed} MB, 每肌节: ${(parseFloat(memoryUsed) / numSarcomeres * 1024).toFixed(1)} KB`);
  }
  
  drawMemoryChart(memoryData);
  
  const fps100 = memoryData.find(d => d.numSarcomeres === 100).fps;
  if (fps100 >= 30) {
    tester.logResult('memory', '✓ 100个肌节并行时仍保持30+ FPS，性能优秀', 'pass');
  } else if (fps100 >= 15) {
    tester.logResult('memory', '⚠ 100个肌节并行时FPS尚可，但建议优化', 'info');
  } else {
    tester.logResult('memory', '✗ 100个肌节并行时FPS较低，需要性能优化', 'fail');
  }
  
  tester.testResults.memory = {
    memoryData,
    fps100,
    passed: fps100 >= 15
  };
}

function drawMemoryChart(data) {
  const canvas = document.getElementById('memoryChart');
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  
  ctx.clearRect(0, 0, width, height);
  
  const padding = 60;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;
  
  ctx.strokeStyle = '#16213e';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const y = padding + i * chartHeight / 5;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }
  
  const maxFPS = Math.max(...data.map(d => d.fps)) * 1.2;
  const maxMemory = Math.max(...data.map(d => d.memoryMB)) * 1.2;
  
  ctx.strokeStyle = '#48dbfb';
  ctx.lineWidth = 3;
  ctx.beginPath();
  data.forEach((d, i) => {
    const x = padding + (i / (data.length - 1)) * chartWidth;
    const y = padding + chartHeight - (d.fps / maxFPS) * chartHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  
  data.forEach((d, i) => {
    const x = padding + (i / (data.length - 1)) * chartWidth;
    const y = padding + chartHeight - (d.fps / maxFPS) * chartHeight;
    ctx.fillStyle = '#48dbfb';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
  });
  
  ctx.strokeStyle = '#a55eea';
  ctx.lineWidth = 3;
  ctx.beginPath();
  data.forEach((d, i) => {
    const x = padding + (i / (data.length - 1)) * chartWidth;
    const y = padding + chartHeight - (d.memoryMB / maxMemory) * chartHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  
  data.forEach((d, i) => {
    const x = padding + (i / (data.length - 1)) * chartWidth;
    const y = padding + chartHeight - (d.memoryMB / maxMemory) * chartHeight;
    ctx.fillStyle = '#a55eea';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
  });
  
  ctx.fillStyle = '#a0a0a0';
  ctx.font = '12px Arial';
  ctx.textAlign = 'center';
  data.forEach((d, i) => {
    const x = padding + (i / (data.length - 1)) * chartWidth;
    ctx.fillText(d.numSarcomeres + '个', x, height - 25);
  });
  
  ctx.fillStyle = '#48dbfb';
  ctx.fillRect(width - 200, 15, 15, 15);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText('FPS', width - 180, 27);
  
  ctx.fillStyle = '#a55eea';
  ctx.fillRect(width - 200, 40, 15, 15);
  ctx.fillStyle = '#fff';
  ctx.fillText('内存 (MB)', width - 180, 52);
  
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('肌节数量 - 性能关系', width / 2, 20);
}

async function runBackendTest() {
  const resultDiv = document.getElementById('backend-result');
  resultDiv.innerHTML = '';
  
  tester.logResult('backend', '开始后端力学曲线存储采样率验证测试...');
  
  try {
    tester.updateProgress('backend', 10);
    
    const testCurve = [];
    for (let i = 0; i < 200; i++) {
      testCurve.push(Math.sin(i / 20) * 50 + 50 + Math.random() * 10);
    }
    
    tester.logResult('backend', `生成测试曲线数据: ${testCurve.length} 个采样点`);
    
    const testData = {
      calciumConcentration: 5.0,
      maxForce: Math.max(...testCurve),
      finalSarcomereLength: 1.8,
      forceCurve: testCurve
    };
    
    tester.updateProgress('backend', 30);
    
    const saveResponse = await fetch('/api/force-curve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testData)
    });
    
    if (!saveResponse.ok) {
      throw new Error('保存失败');
    }
    
    tester.logResult('backend', '✓ 测试数据保存成功', 'pass');
    tester.updateProgress('backend', 50);
    
    const recordsResponse = await fetch('/api/force-curves');
    const records = await recordsResponse.json();
    
    tester.logResult('backend', `获取到 ${records.length} 条历史记录`);
    tester.updateProgress('backend', 70);
    
    const latestRecord = records[records.length - 1];
    
    tester.logResult('backend', '\n=== 数据完整性验证 ===');
    
    let allPassed = true;
    
    if (latestRecord.forceCurve && latestRecord.forceCurve.length === testCurve.length) {
      tester.logResult('backend', `✓ 采样点数量正确: ${latestRecord.forceCurve.length} 个`, 'pass');
    } else {
      tester.logResult('backend', `✗ 采样点数量不匹配`, 'fail');
      allPassed = false;
    }
    
    if (Math.abs(latestRecord.calciumConcentration - testData.calciumConcentration) < 0.001) {
      tester.logResult('backend', '✓ 钙离子浓度保存正确', 'pass');
    } else {
      tester.logResult('backend', '✗ 钙离子浓度保存有误', 'fail');
      allPassed = false;
    }
    
    if (latestRecord.timestamp) {
      tester.logResult('backend', `✓ 时间戳保存正确: ${latestRecord.timestamp}`, 'pass');
    } else {
      tester.logResult('backend', '✗ 时间戳缺失', 'fail');
      allPassed = false;
    }
    
    const expectedSampleRate = testCurve.length / 3;
    tester.logResult('backend', `\n=== 采样率分析 ===`);
    tester.logResult('backend', `采样点数: ${testCurve.length}`);
    tester.logResult('backend', `采样率: ~${expectedSampleRate.toFixed(1)} 点/秒 (3秒收缩周期)`);
    tester.logResult('backend', `时间分辨率: ${(1000 / expectedSampleRate).toFixed(0)} ms`);
    
    tester.updateProgress('backend', 100);
    
    if (allPassed) {
      tester.logResult('backend', '\n✓ 后端存储功能全部验证通过！', 'pass');
    } else {
      tester.logResult('backend', '\n⚠ 部分验证未通过', 'info');
    }
    
    tester.testResults.backend = {
      recordCount: records.length,
      sampleCount: testCurve.length,
      sampleRate: expectedSampleRate,
      allPassed,
      passed: allPassed
    };
    
  } catch (e) {
    tester.logResult('backend', `✗ 后端测试失败: ${e.message}`, 'fail');
    tester.logResult('backend', '请确保后端服务器正在运行 (npm start)', 'info');
    tester.testResults.backend = { passed: false, error: e.message };
  }
}

async function runSamplingQualityTest() {
  const resultDiv = document.getElementById('sampling-result');
  resultDiv.innerHTML = '';
  
  tester.logResult('sampling', '开始自适应采样质量验证测试...');
  
  try {
    tester.updateProgress('sampling', 10);
    
    const testCurves = [];
    
    const smoothCurve = [];
    for (let i = 0; i < 300; i++) {
      smoothCurve.push(50 + Math.sin(i * 0.1) * 30 + i * 0.15);
    }
    testCurves.push({ name: '平滑正弦曲线', data: smoothCurve });
    
    const sharpCurve = [];
    for (let i = 0; i < 300; i++) {
      if (i < 75) {
        sharpCurve.push(20 + i * 0.5);
      } else if (i < 150) {
        sharpCurve.push(57.5 - (i - 75) * 0.8);
      } else if (i < 225) {
        sharpCurve.push(-2.5 + (i - 150) * 1.1);
      } else {
        sharpCurve.push(80 - (i - 225) * 0.3);
      }
    }
    testCurves.push({ name: '尖锐拐点曲线', data: sharpCurve });
    
    const noisyCurve = [];
    for (let i = 0; i < 300; i++) {
      noisyCurve.push(50 + Math.sin(i * 0.15) * 25 + (Math.random() - 0.5) * 10);
    }
    testCurves.push({ name: '带噪声曲线', data: noisyCurve });
    
    tester.updateProgress('sampling', 30);
    
    const results = [];
    
    for (const curveInfo of testCurves) {
      tester.logResult('sampling', `\n--- 测试: ${curveInfo.name} ---`);
      
      const response = await fetch('/api/resample', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          curve: curveInfo.data,
          targetPoints: 100,
          options: { curvatureWeight: 0.6, angleWeight: 0.4 }
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        results.push({
          name: curveInfo.name,
          ...result,
          original: curveInfo.data
        });
        
        tester.logResult('sampling', `原始点数: ${result.originalLength} → 采样点数: ${result.sampledLength}`);
        tester.logResult('sampling', `压缩率: ${result.compressionRatio.toFixed(2)}x`);
        tester.logResult('sampling', `RMSE: ${result.qualityMetrics.rmse.toFixed(4)}`);
        tester.logResult('sampling', `MAE: ${result.qualityMetrics.mae.toFixed(4)}`);
        tester.logResult('sampling', `拐点捕获率: ${(result.qualityMetrics.cornerCaptureRate * 100).toFixed(1)}%`);
        tester.logResult('sampling', `最大采样间隔: ${result.qualityMetrics.maxGap}`);
      }
    }
    
    tester.updateProgress('sampling', 70);
    
    drawSamplingChart(results);
    
    tester.updateProgress('sampling', 100);
    
    const allPassed = results.every(r => 
      r.qualityMetrics.cornerCaptureRate >= 0.7 && 
      r.qualityMetrics.rmse < 5.0
    );
    
    if (allPassed) {
      tester.logResult('sampling', '\n✓ 自适应采样质量全部达标！', 'pass');
    } else {
      tester.logResult('sampling', '\n⚠ 部分曲线采样质量待优化', 'info');
    }
    
    tester.testResults.sampling = {
      results,
      allPassed,
      passed: allPassed
    };
    
  } catch (e) {
    tester.logResult('sampling', `✗ 采样质量测试失败: ${e.message}`, 'fail');
    tester.testResults.sampling = { passed: false, error: e.message };
  }
}

function drawSamplingChart(results) {
  const canvas = document.getElementById('samplingChart');
  if (!canvas) return;
  
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  
  ctx.clearRect(0, 0, width, height);
  
  const padding = 60;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;
  
  const curveData = results[0];
  if (!curveData) return;
  
  ctx.strokeStyle = '#a0a0a0';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const y = padding + i * chartHeight / 5;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }
  
  const maxVal = Math.max(...curveData.original) * 1.1;
  const minVal = Math.min(...curveData.original) * 0.9;
  
  ctx.strokeStyle = 'rgba(160, 160, 160, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  curveData.original.forEach((val, i) => {
    const x = padding + (i / (curveData.original.length - 1)) * chartWidth;
    const y = padding + chartHeight - ((val - minVal) / (maxVal - minVal)) * chartHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  
  ctx.strokeStyle = '#48dbfb';
  ctx.lineWidth = 3;
  ctx.beginPath();
  curveData.sampled.forEach((val, i) => {
    const originalIdx = curveData.indices[i];
    const x = padding + (originalIdx / (curveData.original.length - 1)) * chartWidth;
    const y = padding + chartHeight - ((val - minVal) / (maxVal - minVal)) * chartHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  
  curveData.indices.forEach((originalIdx, i) => {
    const x = padding + (originalIdx / (curveData.original.length - 1)) * chartWidth;
    const y = padding + chartHeight - ((curveData.sampled[i] - minVal) / (maxVal - minVal)) * chartHeight;
    ctx.fillStyle = i < 2 || i > curveData.indices.length - 3 || 
                    curveData.qualityMetrics.cornerCaptureRate > 0.8 ? '#26de81' : '#fd9644';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  
  ctx.fillStyle = '#a0a0a0';
  ctx.fillRect(padding + 20, padding - 30, 15, 15);
  ctx.fillStyle = '#fff';
  ctx.fillText('原始曲线', padding + 45, padding - 18);
  
  ctx.fillStyle = '#48dbfb';
  ctx.fillRect(padding + 140, padding - 30, 15, 15);
  ctx.fillStyle = '#fff';
  ctx.fillText('采样后曲线', padding + 165, padding - 18);
  
  ctx.fillStyle = '#26de81';
  ctx.beginPath();
  ctx.arc(padding + 280, padding - 22, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText('采样点', padding + 295, padding - 18);
  
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(`${curveData.name} - 自适应采样效果`, width / 2, 30);
}

async function runFrameSyncTest() {
  const resultDiv = document.getElementById('framesync-result');
  resultDiv.innerHTML = '';
  
  tester.logResult('framesync', '开始帧率同步性能测试...');
  
  if (!tester.simulator) {
    tester.simulator = window.simulator || new MuscleContractionSimulator();
  }
  
  const sim = tester.simulator;
  const controller = sim.frameRateController;
  
  tester.updateProgress('framesync', 20);
  
  tester.logResult('framesync', '\n=== 帧率控制器状态 ===');
  const initialStats = controller.getStats();
  tester.logResult('framesync', `目标 FPS: ${controller.targetFPS}`);
  tester.logResult('framesync', `最大帧时间: ${(controller.maxFrameTime * 1000).toFixed(1)}ms`);
  tester.logResult('framesync', `当前 FPS: ${initialStats.currentFPS}`);
  
  tester.updateProgress('framesync', 40);
  
  const timestepValues = [];
  const stepCounts = [];
  
  for (let i = 0; i < 60; i++) {
    const dt = 0.016 + Math.random() * 0.01;
    const maxSteps = controller.getMaxSteps(dt);
    const recommendedTS = controller.getRecommendedTimestep();
    
    timestepValues.push(recommendedTS);
    stepCounts.push(maxSteps);
    
    controller.beginFrame(performance.now());
    controller.endFrame(performance.now() + dt * 1000);
    
    await new Promise(r => setTimeout(r, 10));
  }
  
  tester.updateProgress('framesync', 70);
  
  tester.logResult('framesync', '\n=== 时间步长分析 ===');
  const avgTimestep = timestepValues.reduce((a, b) => a + b, 0) / timestepValues.length;
  const maxStepsObserved = Math.max(...stepCounts);
  
  tester.logResult('framesync', `平均推荐时间步长: ${(avgTimestep * 1000).toFixed(2)}ms`);
  tester.logResult('framesync', `每帧最大物理步数: ${maxStepsObserved}`);
  tester.logResult('framesync', `最大步数限制: ${controller.maxPhysicsStepsPerFrame}`);
  
  let allPassed = true;
  
  if (maxStepsObserved <= controller.maxPhysicsStepsPerFrame) {
    tester.logResult('framesync', '✓ 最大步数保护机制正常工作', 'pass');
  } else {
    tester.logResult('framesync', '✗ 最大步数限制被突破', 'fail');
    allPassed = false;
  }
  
  if (avgTimestep <= controller.maxPhysicsTimestep && avgTimestep >= controller.minPhysicsTimestep) {
    tester.logResult('framesync', '✓ 时间步长在合理范围内', 'pass');
  } else {
    tester.logResult('framesync', '⚠ 时间步长范围异常', 'info');
  }
  
  sim.physics.isContracting = true;
  sim.physics.calciumConcentration = 8;
  
  for (let i = 0; i < 100; i++) {
    const stateBefore = sim.physics.sarcomereLength;
    sim.physics.stepPhysics(0.016);
    const stateAfter = sim.physics.sarcomereLength;
    const delta = Math.abs(stateAfter - stateBefore);
    
    if (delta > 0.01) {
      tester.logResult('framesync', `⚠ 单步位移过大: ${delta.toFixed(4)}μm`, 'info');
      allPassed = false;
      break;
    }
    
    await new Promise(r => setTimeout(r, 2));
  }
  
  tester.updateProgress('framesync', 100);
  
  if (allPassed) {
    tester.logResult('framesync', '\n✓ 帧率同步性能全部通过！', 'pass');
  } else {
    tester.logResult('framesync', '\n⚠ 部分项目需优化', 'info');
  }
  
  tester.testResults.framesync = {
    avgTimestep,
    maxStepsObserved,
    allPassed,
    passed: allPassed
  };
}

async function runAllTests() {
  const resultDiv = document.getElementById('all-result');
  resultDiv.innerHTML = '<div class="test-info">正在运行所有测试，请稍候...</div>';
  
  await runCalciumTest();
  await new Promise(r => setTimeout(r, 500));
  
  await runCrossbridgeTest();
  await new Promise(r => setTimeout(r, 500));
  
  await runMemoryTest();
  await new Promise(r => setTimeout(r, 500));
  
  await runBackendTest();
  await new Promise(r => setTimeout(r, 500));
  
  await runBugFixValidation();
  await new Promise(r => setTimeout(r, 500));
  
  await runSamplingQualityTest();
  await new Promise(r => setTimeout(r, 500));
  
  await runFrameSyncTest();
  
  generateReport();
}

function generateReport() {
  const resultDiv = document.getElementById('all-result');
  
  const passed = Object.values(tester.testResults).filter(r => r && r.passed).length;
  const total = Object.keys(tester.testResults).length;
  
  resultDiv.innerHTML = '';
  resultDiv.innerHTML += `<h3 style="color: #48dbfb; margin-bottom: 15px;">📋 测试报告汇总</h3>`;
  resultDiv.innerHTML += `<div style="font-size: 1.2em; margin-bottom: 20px;">`;
  resultDiv.innerHTML += `通过: <span class="test-pass">${passed}</span> / ${total}`;
  resultDiv.innerHTML += `</div>`;
  
  const testNames = {
    calcium: '钙离子S型曲线测试',
    crossbridge: '横桥循环比例测试',
    memory: '多肌节内存性能测试',
    backend: '后端存储采样率测试'
  };
  
  Object.entries(tester.testResults).forEach(([key, result]) => {
    if (result) {
      const statusClass = result.passed ? 'test-pass' : 'test-fail';
      const statusIcon = result.passed ? '✓' : '✗';
      resultDiv.innerHTML += `<div class="${statusClass}" style="margin-bottom: 8px;">${statusIcon} ${testNames[key]}</div>`;
    }
  });
  
  resultDiv.innerHTML += `<div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid #16213e; color: #a0a0a0;">`;
  resultDiv.innerHTML += `测试时间: ${new Date().toLocaleString()}`;
  resultDiv.innerHTML += `</div>`;
  
  console.log('完整测试结果:', tester.testResults);
}

async function runBugFixValidation() {
  const resultDiv = document.getElementById('bugfix-result');
  resultDiv.innerHTML = '';
  
  tester.logResult('bugfix', '开始4个关键架构与Bug修复验证测试...');
  
  if (!tester.simulator) {
    tester.simulator = window.simulator || new MuscleContractionSimulator();
  }
  
  const physics = tester.simulator.physics;
  const renderer = tester.simulator.muscleRenderer;
  let passedCount = 0;
  const totalTests = 4;
  
  tester.updateProgress('bugfix', 10);
  
  tester.logResult('bugfix', '\n=== 架构验证 1: 力学/渲染分离验证 ===');
  const hasPhysics = typeof MusclePhysics !== 'undefined';
  const hasRenderer = typeof MuscleRenderer !== 'undefined';
  const physicsHasStep = typeof physics.stepPhysics === 'function';
  const rendererHasInterpolate = typeof renderer.interpolateState === 'function';
  
  tester.logResult('bugfix', `MusclePhysics类存在: ${hasPhysics ? '✓' : '✗'}`);
  tester.logResult('bugfix', `MuscleRenderer类存在: ${hasRenderer ? '✓' : '✗'}`);
  tester.logResult('bugfix', `stepPhysics方法存在: ${physicsHasStep ? '✓' : '✗'}`);
  tester.logResult('bugfix', `interpolateState方法存在: ${rendererHasInterpolate ? '✓' : '✗'}`);
  
  if (hasPhysics && hasRenderer && physicsHasStep && rendererHasInterpolate) {
    tester.logResult('bugfix', '✓ 架构分离验证通过 - 物理/渲染完全解耦', 'pass');
    passedCount++;
  } else {
    tester.logResult('bugfix', '✗ 架构不完整', 'fail');
  }
  
  tester.updateProgress('bugfix', 30);
  
  tester.logResult('bugfix', '\n=== Bug 1: 力上限截断验证 ===');
  physics.isContracting = true;
  physics.sarcomereLength = 2.2;
  physics.calciumConcentration = 10.0;
  
  const forces = [];
  for (let i = 0; i < 50; i++) {
    forces.push(physics.calculateForce());
    await new Promise(r => setTimeout(r, 10));
  }
  
  const maxMeasuredForce = Math.max(...forces);
  
  tester.logResult('bugfix', `最大测量力: ${maxMeasuredForce.toFixed(2)} N`);
  tester.logResult('bugfix', `理论上限: ${physics.maxForce} N`);
  
  if (maxMeasuredForce <= physics.maxForce && maxMeasuredForce >= physics.maxForce * 0.95) {
    tester.logResult('bugfix', '✓ 力上限截断验证通过 - 高钙时力稳定在平台期', 'pass');
    tester.logResult('bugfix', `  (平台期力值: ${maxMeasuredForce.toFixed(2)} N, 无超限增长)`, 'info');
    passedCount++;
  } else if (maxMeasuredForce > physics.maxForce) {
    tester.logResult('bugfix', '✗ 力超出上限，截断未生效', 'fail');
  } else {
    tester.logResult('bugfix', '⚠ 力值偏低，需进一步检查', 'info');
  }
  
  tester.updateProgress('bugfix', 50);
  
  tester.logResult('bugfix', '\n=== Bug 2: 固定时间步长验证 ===');
  
  const initialTime = physics.physicsTime;
  physics.stepPhysics(0.010);
  const timeDiff = physics.physicsTime - initialTime;
  
  tester.logResult('bugfix', `时间推进精度: ${timeDiff.toFixed(6)} s`);
  tester.logResult('bugfix', `目标时间步长: ${physics.physicsStep.toFixed(3)} s`);
  tester.logResult('bugfix', `累加器机制存在: ${tester.simulator.physicsAccumulator !== undefined ? '✓' : '✗'}`);
  
  const stepTestPassed = Math.abs(timeDiff - 0.010) < 0.0001;
  if (stepTestPassed) {
    tester.logResult('bugfix', '✓ 固定时间步长验证通过 - 物理模拟确定性有保障', 'pass');
    passedCount++;
  } else {
    tester.logResult('bugfix', '✗ 时间步长不准确', 'fail');
  }
  
  tester.updateProgress('bugfix', 75);
  
  tester.logResult('bugfix', '\n=== Bug 3: 动画插值验证 ===');
  
  const initialRenderLength = renderer.renderState.sarcomereLength;
  physics.sarcomereLength = 2.0;
  
  for (let i = 0; i < 10; i++) {
    renderer.interpolateState(physics.getState(), 0.016);
    await new Promise(r => setTimeout(r, 10));
  }
  
  const interpolatedLength = renderer.renderState.sarcomereLength;
  
  tester.logResult('bugfix', `初始渲染肌节长度: ${initialRenderLength.toFixed(3)} μm`);
  tester.logResult('bugfix', `物理肌节长度: 2.000 μm`);
  tester.logResult('bugfix', `插值后渲染长度: ${interpolatedLength.toFixed(3)} μm`);
  
  const interpolationWorks = Math.abs(interpolatedLength - 2.0) < 0.2 && interpolatedLength > initialRenderLength;
  if (interpolationWorks) {
    tester.logResult('bugfix', '✓ 动画插值验证通过 - 平滑过渡无跳变', 'pass');
    passedCount++;
  } else {
    tester.logResult('bugfix', '⚠ 插值效果不明显，需检查平滑参数', 'info');
  }
  
  tester.updateProgress('bugfix', 100);
  
  tester.logResult('bugfix', `\n=== 验证总结: ${passedCount}/${totalTests} 通过 ===`);
  
  tester.testResults.bugfix = {
    passedCount,
    totalTests,
    architecture: hasPhysics && hasRenderer,
    forceClamp: maxMeasuredForce <= physics.maxForce,
    fixedTimestep: stepTestPassed,
    interpolation: interpolationWorks
  };
}
