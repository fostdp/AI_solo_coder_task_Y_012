const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const DATA_FILE = path.join(__dirname, 'data.json');

function readData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('读取数据失败:', e);
  }
  return { contractionRecords: [], forceCurves: [] };
}

function writeData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('写入数据失败:', e);
  }
}

function calculateCurvature(y, i) {
  if (i < 2 || i >= y.length - 2) return 0;
  
  const d1 = (y[i + 1] - y[i - 1]) / 2;
  const d2 = (y[i + 2] - 2 * y[i] + y[i - 2]) / 4;
  
  return Math.abs(d2) / Math.pow(1 + d1 * d1, 1.5) * 1000;
}

function calculateAngleChange(y, i) {
  if (i < 1 || i >= y.length - 1) return 0;
  
  const v1 = { x: 1, y: y[i] - y[i - 1] };
  const v2 = { x: 1, y: y[i + 1] - y[i] };
  
  const dot = v1.y * v2.y + 1;
  const mag1 = Math.sqrt(1 + v1.y * v1.y);
  const mag2 = Math.sqrt(1 + v2.y * v2.y);
  
  const cosAngle = dot / (mag1 * mag2);
  return Math.acos(Math.max(-1, Math.min(1, cosAngle))) * 180 / Math.PI;
}

function adaptiveResample(curve, targetPoints = 100, options = {}) {
  const {
    curvatureWeight = 0.6,
    angleWeight = 0.4,
    minDistance = 2,
    maxError = 0.5
  } = options;
  
  if (curve.length <= targetPoints) {
    return {
      sampled: curve,
      originalLength: curve.length,
      sampledLength: curve.length,
      compressionRatio: 1.0,
      qualityMetrics: null
    };
  }
  
  const n = curve.length;
  const importance = new Array(n).fill(0);
  const angles = new Array(n).fill(0);
  const curvatures = new Array(n).fill(0);
  
  for (let i = 0; i < n; i++) {
    curvatures[i] = calculateCurvature(curve, i);
    angles[i] = calculateAngleChange(curve, i);
  }
  
  const maxCurvature = Math.max(...curvatures);
  const maxAngle = Math.max(...angles);
  
  for (let i = 0; i < n; i++) {
    const normCurvature = maxCurvature > 0 ? curvatures[i] / maxCurvature : 0;
    const normAngle = maxAngle > 0 ? angles[i] / maxAngle : 0;
    importance[i] = curvatureWeight * normCurvature + angleWeight * normAngle;
  }
  
  const dp = Array(n).fill(null).map(() => 
    Array(targetPoints + 1).fill(null).map(() => ({ error: Infinity, prev: -1 }))
  );
  
  for (let i = 0; i < n; i++) {
    dp[i][1] = { error: 0, prev: -1 };
  }
  
  for (let k = 2; k <= targetPoints; k++) {
    for (let i = k - 1; i < n; i++) {
      for (let j = k - 2; j < i; j++) {
        let error = 0;
        for (let m = j + 1; m < i; m++) {
          const t = (m - j) / (i - j);
          const interpolated = curve[j] + t * (curve[i] - curve[j]);
          error += Math.abs(curve[m] - interpolated);
        }
        
        const importanceBonus = importance[i] * (n / targetPoints);
        const totalError = dp[j][k - 1].error + error - importanceBonus;
        
        if (totalError < dp[i][k].error) {
          dp[i][k] = { error: totalError, prev: j };
        }
      }
    }
  }
  
  let bestI = n - 1;
  let minError = dp[bestI][targetPoints].error;
  for (let i = targetPoints - 1; i < n; i++) {
    if (dp[i][targetPoints].error < minError) {
      minError = dp[i][targetPoints].error;
      bestI = i;
    }
  }
  
  const result = [];
  let current = bestI;
  let k = targetPoints;
  
  while (current !== -1 && k > 0) {
    result.push(current);
    current = dp[current][k].prev;
    k--;
  }
  
  result.reverse();
  
  if (result[0] !== 0) {
    result.unshift(0);
  }
  if (result[result.length - 1] !== n - 1) {
    result.push(n - 1);
  }
  
  let finalResult = [...result];
  
  let iterations = 0;
  while (finalResult.length < targetPoints && iterations < 10) {
    iterations++;
    let maxGapIdx = -1;
    let maxGapImportance = -1;
    
    for (let i = 0; i < finalResult.length - 1; i++) {
      const start = finalResult[i];
      const end = finalResult[i + 1];
      const gap = end - start;
      
      if (gap > minDistance) {
        let maxImp = 0;
        let bestMid = Math.floor((start + end) / 2);
        for (let j = start + 1; j < end; j++) {
          if (importance[j] > maxImp) {
            maxImp = importance[j];
            bestMid = j;
          }
        }
        
        const effectiveImportance = maxImp * gap;
        if (effectiveImportance > maxGapImportance) {
          maxGapImportance = effectiveImportance;
          maxGapIdx = i;
        }
      }
    }
    
    if (maxGapIdx >= 0) {
      const start = finalResult[maxGapIdx];
      const end = finalResult[maxGapIdx + 1];
      let bestMid = Math.floor((start + end) / 2);
      let maxImp = 0;
      
      for (let j = start + 1; j < end; j++) {
        if (importance[j] > maxImp) {
          maxImp = importance[j];
          bestMid = j;
        }
      }
      
      finalResult.splice(maxGapIdx + 1, 0, bestMid);
    } else {
      break;
    }
  }
  
  const sampled = finalResult.map(idx => curve[idx]);
  
  let rmse = 0;
  let mae = 0;
  for (let i = 0; i < finalResult.length - 1; i++) {
    const start = finalResult[i];
    const end = finalResult[i + 1];
    
    for (let j = start; j <= end; j++) {
      const t = (j - start) / (end - start);
      const interpolated = curve[start] + t * (curve[end] - curve[start]);
      const error = Math.abs(curve[j] - interpolated);
      rmse += error * error;
      mae += error;
    }
  }
  
  rmse = Math.sqrt(rmse / n);
  mae = mae / n;
  
  let cornerCaptureCount = 0;
  let cornerTotal = 0;
  
  for (let i = 2; i < n - 2; i++) {
    if (angles[i] > 15 || curvatures[i] > maxCurvature * 0.3) {
      cornerTotal++;
      if (finalResult.some(idx => Math.abs(idx - i) < 3)) {
        cornerCaptureCount++;
      }
    }
  }
  
  return {
    sampled,
    indices: finalResult,
    originalLength: curve.length,
    sampledLength: sampled.length,
    compressionRatio: curve.length / sampled.length,
    qualityMetrics: {
      rmse,
      mae,
      cornerCaptureRate: cornerTotal > 0 ? cornerCaptureCount / cornerTotal : 1.0,
      avgDensity: finalResult[finalResult.length - 1] / (finalResult.length - 1),
      maxGap: Math.max(...finalResult.slice(1).map((v, i) => v - finalResult[i]))
    }
  };
}

app.post('/api/record-contraction', (req, res) => {
  const data = readData();
  const record = {
    id: Date.now(),
    timestamp: new Date().toISOString(),
    ...req.body
  };
  data.contractionRecords.push(record);
  writeData(data);
  res.json({ success: true, record });
});

app.get('/api/contraction-records', (req, res) => {
  const data = readData();
  res.json(data.contractionRecords);
});

app.post('/api/force-curve', (req, res) => {
  const data = readData();
  
  const rawCurve = req.body.forceCurve || [];
  const targetPoints = parseInt(req.body.targetPoints) || 150;
  const options = req.body.options || {};
  
  const resampleResult = adaptiveResample(rawCurve, targetPoints, options);
  
  const curve = {
    id: Date.now(),
    timestamp: new Date().toISOString(),
    calciumConcentration: req.body.calciumConcentration,
    maxForce: req.body.maxForce,
    finalSarcomereLength: req.body.finalSarcomereLength,
    forceCurve: resampleResult.sampled,
    originalLength: resampleResult.originalLength,
    sampledLength: resampleResult.sampledLength,
    compressionRatio: resampleResult.compressionRatio,
    qualityMetrics: resampleResult.qualityMetrics,
    sampleIndices: resampleResult.indices,
    samplingMethod: 'adaptive_curvature_angle'
  };
  
  data.forceCurves.push(curve);
  writeData(data);
  
  res.json({ 
    success: true, 
    curve,
    samplingInfo: {
      originalPoints: resampleResult.originalLength,
      sampledPoints: resampleResult.sampledLength,
      compressionRatio: resampleResult.compressionRatio.toFixed(2),
      cornerCaptureRate: resampleResult.qualityMetrics?.cornerCaptureRate?.toFixed(3)
    }
  });
});

app.post('/api/resample', (req, res) => {
  const { curve, targetPoints = 100, options = {} } = req.body;
  
  if (!curve || !Array.isArray(curve)) {
    return res.status(400).json({ success: false, error: 'Invalid curve data' });
  }
  
  const result = adaptiveResample(curve, targetPoints, options);
  res.json({ success: true, ...result });
});

app.get('/api/force-curves', (req, res) => {
  const data = readData();
  res.json(data.forceCurves);
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
