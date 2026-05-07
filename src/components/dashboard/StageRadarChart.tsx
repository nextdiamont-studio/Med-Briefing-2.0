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
      <div className="bg-white rounded-xl shadow-sm border border-[#E0F7FB] p-6">
        <h3 className="text-lg font-semibold text-[#414749] mb-4">
          Performance por Etapa
        </h3>
        <div className="flex items-center justify-center h-[400px] text-[#6B7A7D]">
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
    <div className="bg-white rounded-xl shadow-sm border border-[#E0F7FB] p-6">
      <h3 className="text-lg font-semibold text-[#414749] mb-4">
        Performance por Etapa (Score Médio)
      </h3>
      <ResponsiveContainer width="100%" height={400}>
        <RadarChart data={chartData}>
          <PolarGrid stroke="#E0F7FB" />
          <PolarAngleAxis
            dataKey="stage"
            style={{ fontSize: '11px' }}
            stroke="#6B7A7D"
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 10]}
            style={{ fontSize: '11px' }}
            stroke="#6B7A7D"
          />
          <Radar
            name="Score"
            dataKey="score"
            stroke="#1AB4D7"
            fill="#1AB4D7"
            fillOpacity={0.6}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #E0F7FB',
              borderRadius: '14px',
              boxShadow: '0 4px 6px rgba(65,71,73,0.07)',
            }}
            formatter={(value: number, name: string, props: any) => [
              `${value.toFixed(1)}/10`,
              props.payload.fullName,
            ]}
          />
        </RadarChart>
      </ResponsiveContainer>
      <div className="mt-4">
        <div className="flex items-center gap-2 text-xs text-[#6B7A7D]">
          <span className="inline-block w-3 h-3 rounded-full bg-[#22C55E]"></span>
          <span>8-10: Excelente</span>
          <span className="inline-block w-3 h-3 rounded-full bg-[#F59E0B] ml-3"></span>
          <span>5-7: Bom</span>
          <span className="inline-block w-3 h-3 rounded-full bg-[#EF4444] ml-3"></span>
          <span>0-4: Precisa Melhorar</span>
        </div>
      </div>
    </div>
  );
}
