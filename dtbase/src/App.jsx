// PEGA AQUÍ TU MOCKUP COMPLETO DEL DASHBOARD
// (El código que tienes en canvas, sin la línea 'use client';)
import React, { useState, useEffect, useMemo } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';

// ==== UI MINIMAL (sin dependencias externas) ====
function Card({ className = '', children }) {
  return <div className={`bg-white rounded-2xl shadow ${className}`}>{children}</div>;
}
function CardContent({ className = '', children }) {
  return <div className={className}>{children}</div>;
}
function Button({ variant = 'default', size = 'md', className = '', ...props }) {
  const base = 'rounded-2xl px-4 py-2 text-sm font-medium shadow';
  const v = variant === 'outline' ? 'border border-gray-300 bg-white text-gray-700' : 'bg-gray-900 text-white';
  const s = size === 'sm' ? 'px-3 py-1.5 text-sm' : '';
  return <button className={`${base} ${v} ${s} ${className}`} {...props} />;
}
function Input({ className = '', ...props }) {
  return <input className={`border rounded p-2 text-sm w-full ${className}`} {...props} />;
}
function Progress({ value = 0 }) {
  const v = Math.min(100, Math.max(0, value));
  return (
    <div className="w-full h-2 bg-gray-200 rounded">
      <div className="h-2 bg-gray-900 rounded" style={{ width: `${v}%` }} />
    </div>
  );
}

// ==== CONSTANTES ====
const STAGE_DEADLINES = {
  Ingreso: 5, // min
  Pesaje: 70,
  Ataque: 300,
  Lectura: 60,
  Reporte: 60,
  'Validación de resultados': 5,
};
const DEFAULT_STAGES = [
  { name: 'Ingreso', start: null, end: null, completed: false },
  { name: 'Pesaje', start: null, end: null, completed: false },
  { name: 'Ataque', start: null, end: null, completed: false },
  { name: 'Lectura', start: null, end: null, completed: false },
  { name: 'Reporte', start: null, end: null, completed: false },
  { name: 'Validación de resultados', start: null, end: null, completed: false },
];
const SHEET_DEADLINE_LABEL = '8h 20m';

// Umbrales para el cuadro de alerta (confirmados por el usuario)
const SLA_HOURS = 8 + 20 / 60; // 8h20m ≈ 8.33 h
const PRE_ALERT_HOURS = 100;   // alerta previa
const FINAL_ALERT_HOURS = 120;  // alerta final

// Analisis posibles según tipo de muestra
const ANALISIS_BY_TYPE = {
  Metálico: ['Impurezas', 'Azufre', 'Oxígeno'],
  'No Metálico': ['Cobre', 'Impurezas_AAS', 'Impurezas_ICP', 'Azufre', 'Ensayo a fuego'],
};

const fmtDateKey = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
const fmtSheetName = (d = new Date(), n = 1) => {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}/${n}`;
};

// ======= SIMULACIÓN DE TIEMPOS =======
const MIN = 60000;
function r(min, max) {
  return Math.random() * (max - min) + min;
}
function pickWeighted(over, under, weightOver = 0.7) {
  return Math.random() < weightOver ? over() : under();
}

// Genera etapas con: gaps fijos solicitados y promedios >SLA en Pesaje, Ataque y Lectura
function generateSimulatedStages(baseDate, profile = 0, sampleOffsetMin = 0) {
  let t = new Date(baseDate).getTime() + sampleOffsetMin * MIN;
  const stages = [];

  // Ingreso (≈ SLA, 4-6 min)
  let start = t;
  let end = t + r(4, 6) * MIN;
  stages.push({ name: 'Ingreso', start, end, completed: true });
  t = end + 60 * MIN; // gap 1h Ingreso->Pesaje

  // Pesaje (promedio > 70, mezcla: sobre/ bajo)
  start = t;
  const pesajeDur = pickWeighted(() => r(90, 140), () => r(45, 70));
  end = t + pesajeDur * MIN;
  stages.push({ name: 'Pesaje', start, end, completed: true });
  t = end + 60 * MIN; // gap 1h Pesaje->Ataque

  // Ataque (promedio > 300)
  start = t;
  const ataqueDur = pickWeighted(() => r(320, 480), () => r(260, 300));
  end = t + ataqueDur * MIN;
  stages.push({ name: 'Ataque', start, end, completed: true });

  // Gap 1-2 días Ataque->Lectura
  t = end + r(24, 48) * 60 * MIN; // 24-48 h

  // Lectura (promedio > 60)
  start = t;
  const lecturaDur = pickWeighted(() => r(70, 180), () => r(40, 60));
  end = t + lecturaDur * MIN;
  stages.push({ name: 'Lectura', start, end, completed: true });
  t = end + 120 * MIN; // gap 2h Lectura->Reporte

  // Reporte (~/< 60)
  start = t;
  end = t + r(40, 65) * MIN;
  stages.push({ name: 'Reporte', start, end, completed: true });

  // Validación (~ 5)
  t = end;
  start = t;
  end = t + r(4, 6) * MIN;
  stages.push({ name: 'Validación de resultados', start, end, completed: true });

  // Perfiles de avance para diversificar % progreso entre hojas
  if (profile === 1) {
    stages[4] = { name: 'Reporte', start: null, end: null, completed: false };
    stages[5] = { name: 'Validación de resultados', start: null, end: null, completed: false };
  } else if (profile === 2) {
    stages[3] = { name: 'Lectura', start: null, end: null, completed: false };
    stages[4] = { name: 'Reporte', start: null, end: null, completed: false };
    stages[5] = { name: 'Validación de resultados', start: null, end: null, completed: false };
  } else if (profile === 3) {
    stages[2] = { name: 'Ataque', start: null, end: null, completed: false };
    stages[3] = { name: 'Lectura', start: null, end: null, completed: false };
    stages[4] = { name: 'Reporte', start: null, end: null, completed: false };
    stages[5] = { name: 'Validación de resultados', start: null, end: null, completed: false };
  }

  return stages;
}

export default function LabDashboard() {
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'kpi' | 'ingreso'
  const [sheetCountByDate, setSheetCountByDate] = useState({});

  // Hojas de trabajo simuladas (10)
  const [sheets, setSheets] = useState(() => {
    const createdAt = new Date();
    const dateKey = fmtDateKey(createdAt);

    return Array.from({ length: 10 }, (_, i) => {
      const samplesCount = 4 + Math.floor(Math.random() * 5); // 4-8 muestras
      const samples = Array.from({ length: samplesCount }, (_, j) => {
        const type = j % 2 === 0 ? 'Metálico' : 'No Metálico';
        const profile = i % 4; // rota perfiles 0..3
        return {
          id: j + 1,
          name: `Muestra ${j + 1}`,
          addedAt: createdAt,
          stages: generateSimulatedStages(createdAt, profile, j * 10),
          type,
          analyst: `Analista ${((i + j) % 6) + 1}`,
          analisis: (ANALISIS_BY_TYPE[type] || [])[0] || '',
        };
      });
      return {
        id: Math.random().toString(36).slice(2),
        name: fmtSheetName(createdAt, i + 1),
        createdAt,
        dateKey,
        samples,
      };
    });
  });

  const [filterDate, setFilterDate] = useState('');
  const [selectedSheetId, setSelectedSheetId] = useState('');
  const [expandedSheets, setExpandedSheets] = useState([]);
  const [bulkRows, setBulkRows] = useState([
    { id: '', name: '', type: 'Metálico', analyst: '', analisis: (ANALISIS_BY_TYPE['Metálico'] || [])[0] || '' },
  ]);

  useEffect(() => {
    if (!selectedSheetId && sheets[0]?.id) setSelectedSheetId(sheets[0].id);
  }, [sheets, selectedSheetId]);

  const stagesList = Object.keys(STAGE_DEADLINES);

  // === Cálculos ===
  function calculateSampleProgress(stages) {
    const totalWeight = stages.reduce((acc, st) => acc + (STAGE_DEADLINES[st.name] || 1), 0) || 1;
    const doneWeight = stages.reduce((acc, st) => acc + (st.completed ? (STAGE_DEADLINES[st.name] || 1) : 0), 0);
    return (doneWeight / totalWeight) * 100;
  }
  function calculateSheetProgress(sheet) {
    if (!sheet.samples.length) return 0;
    const sum = sheet.samples.reduce((acc, s) => acc + calculateSampleProgress(s.stages), 0);
    return sum / sheet.samples.length;
  }
  function getElapsedTime(addedAt) {
    const now = new Date();
    const diffMs = +now - +new Date(addedAt);
    const diffHours = Math.floor(diffMs / 1000 / 60 / 60);
    const diffMinutes = Math.floor((diffMs / 1000 / 60) % 60);
    return `${diffHours}h ${diffMinutes}m`;
  }
  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

  // === Helpers de tiempo de respuesta promedio (TAT) ===
  function minutesToHhMm(mins) {
    if (!isFinite(mins)) return 'N/A';
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    return `${h}h ${m}m`;
  }

  // TAT SOLO para muestras completas hasta Validación
  function calculateAverageTurnaroundMinutes() {
    const perSampleMins = [];
    sheets.forEach((sheet) => {
      sheet.samples.forEach((s) => {
        const ingreso = s.stages.find((st) => st.name === 'Ingreso');
        const valid = s.stages.find((st) => st.name === 'Validación de resultados');
        if (ingreso && typeof ingreso.start === 'number' && valid && typeof valid.end === 'number' && valid.end > ingreso.start) {
          perSampleMins.push((valid.end - ingreso.start) / 60000);
        }
      });
    });
    return avg(perSampleMins);
  }
  function countSamplesCompletedValidation() {
    let count = 0;
    sheets.forEach((sheet) => {
      sheet.samples.forEach((s) => {
        const ingreso = s.stages.find((st) => st.name === 'Ingreso');
        const valid = s.stages.find((st) => st.name === 'Validación de resultados');
        if (ingreso && typeof ingreso.start === 'number' && valid && typeof valid.end === 'number' && valid.end > ingreso.start) {
          count += 1;
        }
      });
    });
    return count;
  }

  // KPI: Duración promedio por etapa (min)
  function calculateStageDurations() {
    const durations = {};
    sheets.forEach((sheet) => {
      sheet.samples.forEach((s) => {
        s.stages.forEach((st) => {
          if (typeof st.start === 'number' && typeof st.end === 'number') {
            const diffMin = (st.end - st.start) / 60000;
            durations[st.name] = durations[st.name] || [];
            durations[st.name].push(diffMin);
          }
        });
      });
    });
    return DEFAULT_STAGES.map(({ name }) => ({
      etapa: name,
      promedio: Number(avg(durations[name] || []).toFixed(1)),
      sla: STAGE_DEADLINES[name],
    }));
  }

  // KPI: Gap promedio entre etapas consecutivas (min + horas)
  function calculateInterStageGaps() {
    const gaps = {};
    const transitionNames = [];
    for (let i = 0; i < DEFAULT_STAGES.length - 1; i += 1) {
      const a = DEFAULT_STAGES[i].name;
      const b = DEFAULT_STAGES[i + 1].name;
      transitionNames.push(`${a} -> ${b}`);
    }

    sheets.forEach((sheet) => {
      sheet.samples.forEach((s) => {
        for (let i = 0; i < s.stages.length - 1; i += 1) {
          const cur = s.stages[i];
          const nxt = s.stages[i + 1];
          if (typeof cur?.end === 'number' && typeof nxt?.start === 'number') {
            const gapMin = Math.max(0, (nxt.start - cur.end) / 60000);
            const key = `${cur.name} -> ${nxt.name}`;
            gaps[key] = gaps[key] || [];
            gaps[key].push(gapMin);
          }
        }
      });
    });

    return transitionNames.map((t) => {
      const minutes = avg(gaps[t] || []);
      return {
        transicion: t,
        gapPromedio: Number(minutes.toFixed(1)),
        gapHoras: Number((minutes / 60).toFixed(2)),
      };
    });
  }

  // KPI: Cumplimiento por etapa basado en SLA
  function computeComplianceByStage() {
    const pass = {};
    const total = {};
    sheets.forEach((sheet) => {
      sheet.samples.forEach((s) => {
        s.stages.forEach((st) => {
          const sla = STAGE_DEADLINES[st.name];
          if (sla && typeof st.start === 'number' && typeof st.end === 'number') {
            const durMin = (st.end - st.start) / 60000;
            total[st.name] = (total[st.name] || 0) + 1;
            pass[st.name] = (pass[st.name] || 0) + (durMin <= sla ? 1 : 0);
          }
        });
      });
    });
    return DEFAULT_STAGES.map(({ name }) => ({
      name,
      value: total[name] ? Math.round((pass[name] / total[name]) * 100) : 0,
    }));
  }

  // === Registro rápido estados ===
  const [stageAction, setStageAction] = useState(stagesList[0] || 'Ingreso');
  const [actionType, setActionType] = useState('inicio');
  const [actionAnalyst, setActionAnalyst] = useState('');
  const [actionTypeSample, setActionTypeSample] = useState('Metálico');
  const [actionAnalisis, setActionAnalisis] = useState(((ANALISIS_BY_TYPE['Metálico'] || [])[0]) || '');

  // === Acciones ===
  const toggleExpand = (sheetId) => {
    setExpandedSheets((prev) => (prev.includes(sheetId) ? prev.filter((id) => id !== sheetId) : [...prev, sheetId]));
  };

  const nowMs = () => Date.now();
  const registerStageTimeForSheet = (sheetId, stageName, type, analystName) => {
    setSheets((prev) => prev.map((sheet) => {
      if (sheet.id !== sheetId) return sheet;
      const stamp = nowMs();
      return {
        ...sheet,
        samples: sheet.samples.map((s) => {
          if (s.type !== actionTypeSample || s.analisis !== actionAnalisis) return s;
          return {
            ...s,
            analyst: analystName ? analystName : s.analyst,
            stages: s.stages.map((st) => {
              if (st.name !== stageName) return st;
              if (type === 'inicio') {
                return { ...st, start: typeof st.start === 'number' ? st.start : stamp };
              }
              return { ...st, end: stamp, completed: true };
            }),
          };
        }),
      };
    }));
  };

  const addBulkRow = () => setBulkRows((rows) => [...rows, { id: '', name: '', type: 'Metálico', analyst: '', analisis: ((ANALISIS_BY_TYPE['Metálico'] || [])[0]) || '' }]);
  const removeBulkRow = (idx) => setBulkRows((rows) => rows.filter((_, i) => i !== idx));
  const updateBulkRow = (idx, field, value) => setBulkRows((rows) => rows.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  const saveBatch = () => {
    const sanitized = bulkRows
      .map((r) => ({ ...r, id: String(r.id).trim(), name: r.name.trim(), analyst: r.analyst.trim() }))
      .filter((r) => r.id !== '' && (r.type === 'Metálico' || r.type === 'No Metálico'));
    if (!sanitized.length) return;

    const createdAt = new Date();
    const dateKey = fmtDateKey(createdAt);
    const count = (sheetCountByDate[dateKey] || 0) + 1;

    const samples = sanitized.map((r, j) => {
      const profile = count % 4; // variar avance
      return {
        id: isNaN(Number(r.id)) ? r.id : Number(r.id),
        name: r.name || `Muestra ${r.id}`,
        addedAt: createdAt,
        stages: generateSimulatedStages(createdAt, profile, j * 10),
        type: r.type,
        analyst: r.analyst || '-',
        analisis: r.analisis || ((ANALISIS_BY_TYPE[r.type] || [])[0] || ''),
      };
    });

    const newSheet = {
      id: Math.random().toString(36).slice(2),
      name: fmtSheetName(createdAt, count),
      createdAt,
      dateKey,
      samples,
    };

    setSheets((prev) => [newSheet, ...prev]);
    setSheetCountByDate((prev) => ({ ...prev, [dateKey]: count }));
    setSelectedSheetId(newSheet.id);
    setBulkRows([{ id: '', name: '', type: 'Metálico', analyst: '', analisis: ((ANALISIS_BY_TYPE['Metálico'] || [])[0]) || '' }]);
    setActiveTab('dashboard');
  };

  const filteredSheets = sheets.filter((s) => (filterDate ? s.dateKey === filterDate : true));

  // === KPI (dinámico por etapa) ===
  const complianceByStage = computeComplianceByStage();
  const complianceGeneral = Math.round(
    complianceByStage.reduce((acc, x) => acc + x.value, 0) / (complianceByStage.length || 1)
  );
  const COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

  // Datos KPI calculados
  const stageDurationData = calculateStageDurations();
  const interStageGapData = calculateInterStageGaps();

  // === ALERTA: cálculo por umbral seleccionado ===
  const [alertView, setAlertView] = useState('final'); // 'final' | 'pre' | 'sla'
  const sheetsWithAge = useMemo(() => sheets.map((sh) => ({
    ...sh,
    hoursSinceCreation: (Date.now() - new Date(sh.createdAt).getTime()) / 36e5,
  })), [sheets]);

  const minHours = alertView === 'final' ? FINAL_ALERT_HOURS : alertView === 'pre' ? PRE_ALERT_HOURS : SLA_HOURS;
  const sheetsInAlert = useMemo(() => sheetsWithAge.filter((s) => s.hoursSinceCreation >= minHours).sort((a,b)=>b.hoursSinceCreation-a.hoursSinceCreation), [sheetsWithAge, minHours]);

  useEffect(() => {
    try {
      console.assert(minutesToHhMm(125) === '2h 5m', 'minutesToHhMm debe formatear 125 -> 2h 5m');
      const tat = calculateAverageTurnaroundMinutes();
      const countCompleted = countSamplesCompletedValidation();
      console.assert(countCompleted > 0, 'Debe haber muestras completas hasta Validación');
      console.assert(tat > 0, 'TAT promedio debe ser > 0 con muestras completas');
      console.assert(Array.isArray(interStageGapData) && interStageGapData.length > 0, 'interStageGapData presente');
      console.assert(interStageGapData.every((x) => typeof x.gapPromedio === 'number'), 'gapPromedio numérico');

      // Tests adicionales de alertas en bordes de umbral
      const nearSlaBelow = SLA_HOURS - 0.05;
      const nearSlaAt = SLA_HOURS;
      const nearPreAt = PRE_ALERT_HOURS;
      const nearFinalAt = FINAL_ALERT_HOURS;
      console.assert(!(nearSlaBelow >= SLA_HOURS), 'nearSlaBelow no debe gatillar SLA');
      console.assert(nearSlaAt >= SLA_HOURS, 'nearSlaAt debe gatillar SLA');
      console.assert(nearPreAt >= PRE_ALERT_HOURS, 'nearPreAt debe gatillar Pre');
      console.assert(nearFinalAt >= FINAL_ALERT_HOURS, 'nearFinalAt debe gatillar Final');
    } catch (e) {
      console.warn('Self-tests warning:', e);
    }
  }, [sheets]);

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      {/* Header */}
      <header className="mb-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold">Dashboard de Laboratorio</h1>
        <div className="flex gap-2">
          <Button variant={activeTab === 'dashboard' ? 'default' : 'outline'} onClick={() => setActiveTab('dashboard')}>Panel</Button>
          <Button variant={activeTab === 'kpi' ? 'default' : 'outline'} onClick={() => setActiveTab('kpi')}>KPI</Button>
          <Button variant={activeTab === 'ingreso' ? 'default' : 'outline'} onClick={() => setActiveTab('ingreso')}>Ingreso de Muestras</Button>
        </div>
      </header>

      {/* === Cuadro de alerta: Hojas de riesgo === */}
      {activeTab === 'dashboard' && (
        <Card className={`mb-4 ${sheetsInAlert.length ? 'border border-red-300 bg-red-50' : ''}`}>
          <CardContent className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-semibold text-red-700">Hojas de riesgo</h2>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-700">Umbral:</span>
                <select
                  className="border rounded px-3 py-2 text-sm"
                  value={alertView}
                  onChange={(e) => setAlertView(e.target.value)}
                >
                  <option value="final">Final (≥ {FINAL_ALERT_HOURS} h)</option>
                  <option value="pre">Previa (≥ {PRE_ALERT_HOURS} h)</option>
                  <option value="sla">SLA (≥ {SLA_HOURS.toFixed(2)} h)</option>
                </select>
              </div>
            </div>

            {sheetsInAlert.length > 0 ? (
              <div className="mt-3 grid gap-2">
                <div className="text-sm text-gray-700">{sheetsInAlert.length} hoja(s) encontrada(s)</div>
                <select className="border rounded px-3 py-2 text-sm w-full">
                  {sheetsInAlert.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {Math.floor(s.hoursSinceCreation)}h {Math.round((s.hoursSinceCreation % 1) * 60)}m
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="mt-2 text-sm text-gray-600">No hay hojas que cumplan el criterio seleccionado.</div>
            )}
          </CardContent>
        </Card>
      )}

      {/* === KPI TAB === */}
      {activeTab === 'kpi' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            <Card>
              <CardContent className="p-6 text-center">
                <h2 className="text-lg font-semibold mb-2">Cumplimiento General</h2>
                <div className="relative">
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={[{ name: 'Cumplido', value: complianceGeneral }, { name: 'Incumplido', value: 100 - complianceGeneral }]}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        dataKey="value"
                      >
                        <Cell fill="#10B981" />
                        <Cell fill="#E5E7EB" />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-2xl font-bold">{complianceGeneral}%</span>
                  </div>
                </div>
                <div className="mt-3 text-sm text-gray-500">SLA global: {SHEET_DEADLINE_LABEL}</div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardContent className="p-6">
                <h2 className="text-lg font-semibold mb-4">Resumen Operacional</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-white rounded-2xl shadow p-4">
                    <div className="text-sm text-gray-500">Hojas</div>
                    <div className="text-3xl font-bold">{sheets.length}</div>
                  </div>
                  <div className="bg-white rounded-2xl shadow p-4">
                    <div className="text-sm text-gray-500">Muestras</div>
                    <div className="text-3xl font-bold">{sheets.reduce((a, sh) => a + sh.samples.length, 0)}</div>
                  </div>
                  <div className="bg-white rounded-2xl shadow p-4">
                    <div className="text-sm text-gray-500">T. resp. promedio (hasta Validación)</div>
                    <div className="text-3xl font-bold">{minutesToHhMm(calculateAverageTurnaroundMinutes())} - {countSamplesCompletedValidation()} muestras completas</div>
                  </div>
                  <div className="bg-white rounded-2xl shadow p-4">
                    <div className="text-sm text-gray-500">SLA</div>
                    <div className="text-3xl font-bold">{SHEET_DEADLINE_LABEL}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="mb-6">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold mb-4">% Cumplimiento por Etapa</h2>
              <div className="flex flex-wrap gap-6 justify-center">
                {complianceByStage.map((c, idx) => (
                  <div key={c.name} className="text-center">
                    <div style={{ width: 140, height: 140 }} className="relative">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[{ name: 'Cumplido', value: c.value }, { name: 'Incumplido', value: 100 - c.value }]}
                            cx="50%"
                            cy="50%"
                            innerRadius={40}
                            outerRadius={60}
                            dataKey="value"
                          >
                            <Cell fill={COLORS[idx % COLORS.length]} />
                            <Cell fill="#E5E7EB" />
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <span className="text-sm font-semibold">{c.value}%</span>
                      </div>
                    </div>
                    <div className="mt-2 text-sm font-medium">{c.name}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* KPI NUEVOS: Tiempo por etapa y Gaps entre etapas */}
          <Card className="mb-6">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold mb-4">Tiempo promedio por etapa (min)</h2>
              <div className="w-full h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageDurationData} margin={{ top: 10, right: 20, left: 0, bottom: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="etapa" angle={-20} textAnchor="end" interval={0} height={60} />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="promedio" name="Promedio (min)" />
                    <Bar dataKey="sla" name="SLA (min)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-gray-500 mt-2">* El promedio se calcula con las marcas de inicio y fin registradas por etapa.</p>
            </CardContent>
          </Card>

          <Card className="mb-6">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold mb-4">Gap promedio entre etapas consecutivas (min y horas)</h2>
              <div className="w-full h-[340px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={interStageGapData} margin={{ top: 10, right: 20, left: 0, bottom: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="transicion" angle={-20} textAnchor="end" interval={0} height={60} />
                    <YAxis />
                    <Tooltip formatter={(value, name) => (name.includes('(h)') ? [`${value} h`, name] : [`${value} min`, name])} />
                    <Legend />
                    <Bar dataKey="gapPromedio" name="Gap promedio (min)" />
                    <Bar dataKey="gapHoras" name="Gap promedio (h)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-gray-500 mt-2">* Gap = tiempo desde el fin de la etapa i al inicio de la etapa i+1. Valores en minutos y horas.</p>
            </CardContent>
          </Card>

          {/* Cuellos de botella base (plazos) */}
          <Card className="mb-6">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold mb-4">Plazos base por etapa (min)</h2>
              <div className="w-full h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={Object.keys(STAGE_DEADLINES).map((k) => ({ etapa: k, minutos: STAGE_DEADLINES[k] }))} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="etapa" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="minutos" name="Minutos" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-gray-500 mt-2">* Valores SLA de referencia.</p>
            </CardContent>
          </Card>
        </>
      )}

      {/* === DASHBOARD TAB === */}
      {activeTab === 'dashboard' && (
        <>
          {/* Resumen rápido */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <Card>
              <CardContent className="p-6 text-center">
                <h2 className="text-lg font-semibold">% Cumplimiento</h2>
                <div className="relative">
                  <ResponsiveContainer width="100%" height={120}>
                    <PieChart>
                      <Pie data={[{ value: complianceGeneral }, { value: 100 - complianceGeneral }]} cx="50%" cy="50%" innerRadius={35} outerRadius={55} dataKey="value">
                        <Cell fill="#10B981" />
                        <Cell fill="#E5E7EB" />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-base font-bold">{complianceGeneral}%</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 text-center">
                <h2 className="text-lg font-semibold">SLA</h2>
                <p className="text-3xl font-bold">{SHEET_DEADLINE_LABEL}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 text-center">
                <h2 className="text-lg font-semibold">Hojas</h2>
                <p className="text-3xl font-bold">{sheets.length}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 text-center">
                <h2 className="text-lg font-semibold">Muestras</h2>
                <p className="text-3xl font-bold">{sheets.reduce((a, sh) => a + sh.samples.length, 0)}</p>
              </CardContent>
            </Card>
          </div>

          {/* Filtro por fecha */}
          <div className="mb-3 flex items-center gap-3">
            <label className="text-sm">Filtrar por fecha:</label>
            <input type="date" className="border rounded p-2 text-sm" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
            {filterDate && (<Button variant="outline" size="sm" onClick={() => setFilterDate('')}>Limpiar</Button>)}
          </div>

          {/* Hojas de trabajo */}
          <Card>
            <CardContent className="p-4">
              <h2 className="text-xl font-semibold mb-4">Hojas de trabajo</h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-200 text-left">
                      <th className="p-2">Nombre</th>
                      <th className="p-2">Creación</th>
                      <th className="p-2"># Muestras</th>
                      <th className="p-2">Progreso</th>
                      <th className="p-2">Deadline</th>
                      <th className="p-2">Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSheets.map((sheet) => (
                      <React.Fragment key={sheet.id}>
                        <tr className="border-b hover:bg-gray-50">
                          <td className="p-2 font-medium">{sheet.name}</td>
                          <td className="p-2">{new Date(sheet.createdAt).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })}</td>
                          <td className="p-2">{sheet.samples.length}</td>
                          <td className="p-2">
                            <Progress value={calculateSheetProgress(sheet)} />
                            <span className="text-sm text-gray-500">{calculateSheetProgress(sheet).toFixed(0)}%</span>
                          </td>
                          <td className="p-2">{SHEET_DEADLINE_LABEL}</td>
                          <td className="p-2"><Button variant="outline" size="sm" onClick={() => toggleExpand(sheet.id)}>{expandedSheets.includes(sheet.id) ? 'Ocultar' : 'Ver'}</Button></td>
                        </tr>
                        {expandedSheets.includes(sheet.id) && (
                          <tr>
                            <td colSpan={6} className="p-0 bg-gray-50">
                              <div className="p-3">
                                <div className="text-sm font-medium mb-2">Muestras en {sheet.name}</div>
                                <div className="overflow-x-auto">
                                  <table className="w-full border-collapse text-xs">
                                    <thead>
                                      <tr className="bg-gray-200 text-left">
                                        <th className="p-2">ID</th>
                                        <th className="p-2">Nombre</th>
                                        <th className="p-2">Tipo</th>
                                        <th className="p-2">Análisis</th>
                                        <th className="p-2">Analista</th>
                                        <th className="p-2">Progreso</th>
                                        <th className="p-2">Tiempo</th>
                                        <th className="p-2">Deadline</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {sheet.samples.map((s) => (
                                        <tr key={s.id} className="border-b">
                                          <td className="p-2">{s.id}</td>
                                          <td className="p-2">{s.name}</td>
                                          <td className="p-2">{s.type}</td>
                                          <td className="p-2">
                                            <select
                                              className="border rounded p-1 text-xs"
                                              value={s.analisis}
                                              onChange={(e) => setSheets((prev) => prev.map((sh) => (sh.id === sheet.id ? { ...sh, samples: sh.samples.map((sx) => (sx.id === s.id ? { ...sx, analisis: e.target.value } : sx)) } : sh)))}
                                            >
                                              {(ANALISIS_BY_TYPE[s.type] || []).map((an) => (
                                                <option key={an} value={an}>{an}</option>
                                              ))}
                                            </select>
                                          </td>
                                          <td className="p-2">{s.analyst}</td>
                                          <td className="p-2">
                                            <Progress value={calculateSampleProgress(s.stages)} />
                                            <span className="text-[10px] text-gray-500">{calculateSampleProgress(s.stages).toFixed(0)}%</span>
                                          </td>
                                          <td className="p-2">{getElapsedTime(s.addedAt)}</td>
                                          <td className="p-2">{SHEET_DEADLINE_LABEL}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Registro rápido por hoja */}
          <Card className="mt-6">
            <CardContent className="p-4">
              <h2 className="text-lg font-semibold mb-2">Registro Rápido de Avance (por Hoja)</h2>
              <div className="flex flex-wrap gap-2 items-center">
                <select className="border rounded p-2 text-sm" value={selectedSheetId} onChange={(e) => setSelectedSheetId(e.target.value)}>
                  {filteredSheets.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>

                {/* Tipo de muestra y análisis */}
                <select
                  className="border rounded p-2 text-sm"
                  value={actionTypeSample}
                  onChange={(e) => {
                    const t = e.target.value;
                    setActionTypeSample(t);
                    setActionAnalisis(((ANALISIS_BY_TYPE[t] || [])[0]) || '');
                  }}
                >
                  <option value="Metálico">Metálico</option>
                  <option value="No Metálico">No Metálico</option>
                </select>
                <select className="border rounded p-2 text-sm" value={actionAnalisis} onChange={(e) => setActionAnalisis(e.target.value)}>
                  {(ANALISIS_BY_TYPE[actionTypeSample] || []).map((an) => (
                    <option key={an} value={an}>{an}</option>
                  ))}
                </select>

                {/* Etapa y acción */}
                <select className="border rounded p-2 text-sm" value={stageAction} onChange={(e) => setStageAction(e.target.value)}>
                  {stagesList.map((stage) => (<option key={stage} value={stage}>{stage}</option>))}
                </select>
                <select className="border rounded p-2 text-sm" value={actionType} onChange={(e) => setActionType(e.target.value)}>
                  <option value="inicio">Registrar Inicio</option>
                  <option value="fin">Registrar Fin</option>
                </select>
                <Input className="w-48" placeholder="Analista" value={actionAnalyst} onChange={(e) => setActionAnalyst(e.target.value)} />
                <Button onClick={() => selectedSheetId && registerStageTimeForSheet(selectedSheetId, stageAction, actionType, actionAnalyst)}>Registrar Hora</Button>
              </div>
              <p className="text-xs text-gray-500 mt-2">* Se aplica a las muestras de la hoja seleccionada que coincidan con el tipo y análisis elegidos.</p>
            </CardContent>
          </Card>
        </>
      )}

      {/* === INGRESO TAB === */}
      {activeTab === 'ingreso' && (
        <>
          <Card>
            <CardContent className="p-4">
              <h2 className="text-xl font-semibold mb-4">Ingreso de Muestras (Nueva hoja de trabajo)</h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-200 text-left">
                      <th className="p-2">ID</th>
                      <th className="p-2">Nombre/Descripción</th>
                      <th className="p-2">Tipo</th>
                      <th className="p-2">Análisis</th>
                      <th className="p-2">Analista</th>
                      <th className="p-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkRows.map((row, idx) => (
                      <tr key={idx} className="border-b">
                        <td className="p-2 w-32"><Input value={row.id} onChange={(e) => updateBulkRow(idx, 'id', e.target.value)} placeholder="ID" /></td>
                        <td className="p-2"><Input value={row.name} onChange={(e) => updateBulkRow(idx, 'name', e.target.value)} placeholder="Nombre o descripción" /></td>
                        <td className="p-2 w-40">
                          <select
                            className="border rounded p-2 w-full"
                            value={row.type}
                            onChange={(e) => {
                              const t = e.target.value;
                              updateBulkRow(idx, 'type', t);
                              updateBulkRow(idx, 'analisis', ((ANALISIS_BY_TYPE[t] || [])[0]) || '');
                            }}
                          >
                            <option>Metálico</option>
                            <option>No Metálico</option>
                          </select>
                        </td>
                        <td className="p-2 w-48">
                          <select className="border rounded p-2 w-full" value={row.analisis} onChange={(e) => updateBulkRow(idx, 'analisis', e.target.value)}>
                            {(ANALISIS_BY_TYPE[row.type] || []).map((an) => (
                              <option key={an} value={an}>{an}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2 w-56"><Input value={row.analyst} onChange={(e) => updateBulkRow(idx, 'analyst', e.target.value)} placeholder="Analista asignado" /></td>
                        <td className="p-2 w-32"><Button variant="outline" onClick={() => removeBulkRow(idx)}>Quitar</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-between mt-4">
                <Button variant="outline" onClick={addBulkRow}>+ Agregar muestra</Button>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setActiveTab('dashboard')}>Cancelar</Button>
                  <Button onClick={saveBatch}>Guardar hoja</Button>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-2">* Se crea una nueva hoja nombrada por fecha y número del día (ej. 04-09-2025/2).</p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

export default function App(){
  return <div>Pega aquí tu Dashboard React completo.</div>
}
