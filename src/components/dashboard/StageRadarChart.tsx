import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { StagePerformance } from '../../lib/dashboard-types';

interface StageRadarChartProps {
  data: StagePerformance[];
}

export function StageRadarChart({ data }: StageRadarChartProps) {
  if (data.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6">
        <h3 className="text-lg font-semibold text-neutral-900 mb-4">
          Performance por Etapa
        </h3>
        <div className="flex items-center justify-center h-[400px] text-neutral-500">
          Nenhum dado disponível
        </div>
      </div>
    );
  }

  // Prepare data with short labels for radar
  const chartData = data.map((stage) => ({
    stage: `Etapa ${stage.stageNumber}`,
    score: stage.averageScore,
    fullName: stage.stageName,
  }));

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-6">
      <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">
        Performance por Etapa (Score Médio)
      </h3>
      <ResponsiveContainer width="100%" height={400}>
        <RadarChart data={chartData}>
          <PolarGrid stroke="#e5e7eb" />
          <PolarAngleAxis
            dataKey="stage"
            style={{ fontSize: '11px' }}
            stroke="#6b7280"
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 10]}
            style={{ fontSize: '11px' }}
            stroke="#6b7280"
          />
          <Radar
            name="Score"
            dataKey="score"
            stroke="#8b5cf6"
            fill="#8b5cf6"
            fillOpacity={0.6}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
            }}
            formatter={(value: number, name: string, props: any) => [
              `${value.toFixed(1)}/10`,
              props.payload.fullName,
            ]}
          />
        </RadarChart>
      </ResponsiveContainer>
      <div className="mt-4">
        <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
          <span className="inline-block w-3 h-3 rounded-full bg-green-500"></span>
          <span>8-10: Excelente</span>
          <span className="inline-block w-3 h-3 rounded-full bg-yellow-500 ml-3"></span>
          <span>5-7: Bom</span>
          <span className="inline-block w-3 h-3 rounded-full bg-red-500 ml-3"></span>
          <span>0-4: Precisa Melhorar</span>
        </div>
      </div>
    </div>
  );
}
