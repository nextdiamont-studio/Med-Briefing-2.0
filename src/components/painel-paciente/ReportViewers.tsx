// ============================================================================
// REPORT VIEWERS — versões completas para o Painel do Paciente
// ============================================================================
// Cada viewer renderiza o `analysisData` de um tipo de relatório em tela cheia.
// Consome os dados mock de gestao-reports.ts.
// ============================================================================

import {
  CheckCircle2, AlertCircle, TrendingUp, AlertTriangle, Lightbulb,
  Target, MessageCircle, ShieldAlert, Sparkles, Clock, Pill, Ban,
  Calendar, ArrowRight, ChevronDown, ChevronUp,
} from 'lucide-react'
import { useState } from 'react'

const DISC_COLOR: Record<string, string> = {
  Dominante: '#EF4444',
  Influente: '#F59E0B',
  Estável: '#10B981',
  Analítico: '#3B82F6',
}

// ============================================================================
// 1. DISC FULL VIEWER (Mapeamento de Perfil)
// ============================================================================
export function DISCFullViewer({ data }: { data: any }) {
  const color = DISC_COLOR[data.perfilDominante] || '#22C55E'

  return (
    <div className="space-y-5">
      {/* Cabeçalho do perfil */}
      <div className="glass p-5 text-center" style={{ borderTopColor: color, borderTopWidth: 3 }}>
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Perfil dominante</p>
        <h3 className="text-[36px] font-bold mt-1" style={{ color }}>{data.perfilDominante}</h3>
        {data.perfilSecundario && (
          <p className="text-[12px] text-[#6B7A7D] mt-1">
            Secundário: <strong>{data.perfilSecundario}</strong>
          </p>
        )}
        <div className="flex items-center justify-center gap-3 mt-3 flex-wrap">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#10B981] bg-[#10B981]/10 px-2.5 py-1 rounded-full">
            Confiança {data.confidenceScore}%
          </span>
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#22C55E] bg-[#22C55E]/10 px-2.5 py-1 rounded-full">
            Estilo {data.estilo}
          </span>
        </div>
      </div>

      {/* Dimensões DISC — barras horizontais */}
      <div className="glass p-5">
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-4">Dimensões DISC</p>
        <div className="space-y-3">
          {(['D', 'I', 'S', 'C'] as const).map((dim) => {
            const labelMap: Record<string, string> = {
              D: 'Dominante', I: 'Influente', S: 'Estável', C: 'Analítico',
            }
            const colorMap: Record<string, string> = {
              D: '#EF4444', I: '#F59E0B', S: '#10B981', C: '#3B82F6',
            }
            const val = data.dimensions[dim]
            return (
              <div key={dim}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[12px] font-semibold text-[#414749]">
                    {dim} · {labelMap[dim]}
                  </span>
                  <span className="text-[12px] font-mono font-bold tabular-nums" style={{ color: colorMap[dim] }}>
                    {val}%
                  </span>
                </div>
                <div className="h-2.5 bg-white/50 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${val}%`, background: colorMap[dim] }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Resumo */}
      <div className="glass p-5">
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Resumo</p>
        <p className="text-[13.5px] text-[#414749] leading-relaxed">{data.resumo}</p>
      </div>

      {/* Forças e desafios em duas colunas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass p-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
            <p className="text-[13px] font-bold text-[#10B981]">Forças</p>
          </div>
          <ul className="space-y-2">
            {data.forcas.map((f: string, i: number) => (
              <li key={i} className="text-[13px] text-[#414749] flex items-start gap-2">
                <span className="text-[#10B981] mt-0.5">•</span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="glass p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
            <p className="text-[13px] font-bold text-[#F59E0B]">Desafios</p>
          </div>
          <ul className="space-y-2">
            {data.desafios.map((d: string, i: number) => (
              <li key={i} className="text-[13px] text-[#414749] flex items-start gap-2">
                <span className="text-[#F59E0B] mt-0.5">•</span>
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Estilo de comunicação */}
      <div className="glass p-5">
        <div className="flex items-center gap-2 mb-2">
          <MessageCircle className="w-4 h-4 text-[#22C55E]" />
          <p className="text-[13px] font-bold text-[#414749]">Estilo de Comunicação</p>
        </div>
        <p className="text-[13px] text-[#414749] leading-relaxed">{data.estiloComunicacao}</p>
      </div>

      {/* Motivadores */}
      <div className="glass p-5">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
          <p className="text-[13px] font-bold text-[#414749]">Motivadores</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.motivadores.map((m: string, i: number) => (
            <span key={i} className="text-[12px] bg-[#8B5CF6]/10 text-[#8B5CF6] px-3 py-1 rounded-full font-medium">
              {m}
            </span>
          ))}
        </div>
      </div>

      {/* Objeções */}
      <div className="glass p-5">
        <div className="flex items-center gap-2 mb-3">
          <ShieldAlert className="w-4 h-4 text-[#EF4444]" />
          <p className="text-[13px] font-bold text-[#414749]">Objeções esperadas</p>
        </div>
        <div className="space-y-3">
          {data.objecoes.map((o: any, i: number) => (
            <div key={i} className="bg-white/50 rounded-[10px] p-3">
              <p className="text-[12.5px] font-bold text-[#EF4444]">{o.titulo}</p>
              <p className="text-[12px] text-[#414749] mt-1">{o.descricao}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Estratégias de venda */}
      <div className="glass p-5">
        <div className="flex items-center gap-2 mb-3">
          <Target className="w-4 h-4 text-[#22C55E]" />
          <p className="text-[13px] font-bold text-[#414749]">Estratégias de Venda</p>
        </div>
        <div className="space-y-4">
          {data.estrategiasVenda.map((e: any, i: number) => (
            <div key={i} className="bg-white/50 rounded-[12px] p-4">
              <p className="text-[13px] font-bold text-[#22C55E] mb-2">
                {i + 1}. {e.titulo}
              </p>
              <ol className="space-y-1.5 ml-1">
                {e.passos.map((p: string, j: number) => (
                  <li key={j} className="text-[12.5px] text-[#414749] flex items-start gap-2">
                    <span className="font-mono text-[11px] text-[#6B7A7D] mt-0.5">{j + 1}.</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>

      {/* Alertas */}
      {data.alertas?.length > 0 && (
        <div className="glass p-5 border-l-4 border-[#EF4444]">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="w-4 h-4 text-[#EF4444]" />
            <p className="text-[13px] font-bold text-[#EF4444]">Alertas</p>
          </div>
          <ul className="space-y-1.5">
            {data.alertas.map((a: string, i: number) => (
              <li key={i} className="text-[13px] text-[#414749] flex items-start gap-2">
                <span className="text-[#EF4444] mt-0.5">⚠</span>
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 2. SPIN FULL VIEWER
// ============================================================================
export function SPINFullViewer({ data }: { data: any }) {
  const URGENCY_COLOR: Record<string, string> = { Baixa: '#10B981', Média: '#F59E0B', Alta: '#EF4444' }

  return (
    <div className="space-y-5">
      {/* Header — estágio + urgência (Score Geral removido por não ser preenchido no banco) */}
      <div className="glass p-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Estágio Atual</p>
            <p className="text-[16px] font-bold text-[#414749] mt-2">{data.estagioAtual}</p>
          </div>
          <div className="text-center border-l border-white/40">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Urgência</p>
            <p className="text-[16px] font-bold mt-2" style={{ color: URGENCY_COLOR[data.urgencia] }}>
              {data.urgencia}
            </p>
          </div>
        </div>
      </div>

      {/* Resumo executivo */}
      <div className="glass p-5">
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Resumo Executivo</p>
        <p className="text-[13.5px] text-[#414749] leading-relaxed">{data.resumoExecutivo}</p>
      </div>

      {/* Dor x Desejo */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass p-5 border-l-4 border-[#EF4444]">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#EF4444] mb-1">Dor Principal</p>
          <p className="text-[13.5px] text-[#414749] leading-relaxed">{data.dorPrincipal}</p>
        </div>
        <div className="glass p-5 border-l-4 border-[#10B981]">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#10B981] mb-1">Desejo / Sonho</p>
          <p className="text-[13.5px] text-[#414749] leading-relaxed">{data.desejoSonho}</p>
        </div>
      </div>

      {/* Medos */}
      {data.medos?.length > 0 && (
        <div className="glass p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="w-4 h-4 text-[#EF4444]" />
            <p className="text-[13px] font-bold text-[#414749]">Medos identificados</p>
          </div>
          <div className="space-y-2">
            {data.medos.map((m: any, i: number) => {
              const intensColor = m.intensidade === 'alta' ? '#EF4444' : m.intensidade === 'média' ? '#F59E0B' : '#10B981'
              return (
                <div key={i} className="flex items-center justify-between bg-white/50 rounded-[10px] p-3">
                  <p className="text-[13px] text-[#414749]">{m.medo}</p>
                  <span
                    className="text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full flex-shrink-0 ml-2"
                    style={{ color: intensColor, background: `${intensColor}1A` }}
                  >
                    {m.intensidade}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Perfil comportamental */}
      <div className="glass p-4 bg-[#8B5CF6]/5">
        <p className="text-[11px] font-mono uppercase tracking-wider text-[#8B5CF6]">Perfil Comportamental Inferido</p>
        <p className="text-[13px] text-[#414749] mt-1">{data.perfilComportamental}</p>
      </div>

      {/* Fases SPIN */}
      <div>
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3 px-1">Fases SPIN</p>
        <div className="space-y-3">
          {data.fases.map((fase: any, i: number) => (
            <SPINPhaseCard key={i} fase={fase} />
          ))}
        </div>
      </div>
    </div>
  )
}

function SPINPhaseCard({ fase }: { fase: any }) {
  const [expanded, setExpanded] = useState(false)
  const PHASE_COLOR: Record<string, string> = {
    'Situação': '#3B82F6',
    'Problema': '#F59E0B',
    'Implicação': '#EF4444',
    'Necessidade': '#10B981',
  }
  const color = PHASE_COLOR[fase.nome] || '#22C55E'

  return (
    <div className="glass overflow-hidden">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full p-4 flex items-center justify-between text-left hover:bg-white/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-[10px] flex items-center justify-center font-bold text-[14px]"
            style={{ background: `${color}1A`, color }}
          >
            {fase.nome.charAt(0)}
          </div>
          <div>
            <p className="text-[14px] font-bold text-[#414749]">{fase.nome}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {expanded ? <ChevronUp className="w-4 h-4 text-[#6B7A7D]" /> : <ChevronDown className="w-4 h-4 text-[#6B7A7D]" />}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-2 space-y-3 border-t border-white/40">
          {fase.insights?.length > 0 && (
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Insights</p>
              <ul className="space-y-1">
                {fase.insights.map((i: string, idx: number) => (
                  <li key={idx} className="text-[12.5px] text-[#414749] flex items-start gap-2">
                    <Lightbulb className="w-3.5 h-3.5 text-[#F59E0B] mt-0.5 flex-shrink-0" />
                    <span>{i}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {fase.falas?.length > 0 && (
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Transcrição-chave</p>
              <div className="space-y-1.5">
                {fase.falas.map((f: any, idx: number) => (
                  <div
                    key={idx}
                    className={`text-[12.5px] rounded-[10px] px-3 py-2 ${
                      f.quem === 'médico' ? 'bg-[#22C55E]/10 text-[#16A34A]' : 'bg-white/60 text-[#414749]'
                    }`}
                  >
                    <span className="text-[10px] font-mono uppercase tracking-wider opacity-70 mr-2">{f.quem}:</span>
                    <span>{f.texto}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {fase.recomendacao && (
            <div className="bg-[#8B5CF6]/10 border-l-2 border-[#8B5CF6] px-3 py-2 rounded-r-[10px]">
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#8B5CF6]">Recomendação</p>
              <p className="text-[12.5px] text-[#414749] mt-1">{fase.recomendacao}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 3. PERFORMANCE FULL VIEWER
// ============================================================================
export function PerformanceFullViewer({ data }: { data: any }) {
  const isWin = data.resultado === 'Venda Realizada'

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="glass p-5">
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Resultado</p>
            <p className={`text-[16px] font-bold mt-2 ${isWin ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
              {data.resultado}
            </p>
          </div>
          <div className="text-center border-x border-white/40">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Score Médio</p>
            <p className="text-[32px] font-bold text-[#22C55E] mt-1">
              {data.scoreMedio}<span className="text-[14px] text-[#6B7A7D]">/10</span>
            </p>
          </div>
          <div className="text-center">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Ticket</p>
            <p className="text-[20px] font-bold text-[#10B981] mt-2 tabular-nums">
              R$ {data.ticketValor.toLocaleString('pt-BR')}
            </p>
          </div>
        </div>
        <div className="mt-3 pt-3 border-t border-white/40 text-center">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D]">
            Perfil DISC do paciente: <strong className="text-[#414749]">{data.perfilDISC}</strong>
          </span>
        </div>
      </div>

      {/* Resumo executivo */}
      <div className="glass p-5">
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Resumo Executivo</p>
        <p className="text-[13.5px] text-[#414749] leading-relaxed">{data.resumoExecutivo}</p>
      </div>

      {/* Pontos fortes e melhorar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-[#10B981]" />
            <p className="text-[13px] font-bold text-[#10B981]">Pontos Fortes</p>
          </div>
          <ul className="space-y-2">
            {data.pontosFortes.map((p: string, i: number) => (
              <li key={i} className="text-[12.5px] text-[#414749] flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] mt-0.5 flex-shrink-0" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="glass p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
            <p className="text-[13px] font-bold text-[#F59E0B]">A melhorar</p>
          </div>
          <ul className="space-y-2">
            {data.pontosMelhorar.map((p: string, i: number) => (
              <li key={i} className="text-[12.5px] text-[#414749] flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-[#F59E0B] mt-0.5 flex-shrink-0" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Domínio da perda */}
      {data.dominioPerda && (
        <div className="glass p-5 border-l-4 border-[#EF4444]">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#EF4444] mb-2">Domínio da Perda</p>
          <div className="space-y-2">
            <p className="text-[12.5px]"><strong>Momento:</strong> {data.dominioPerda.momento}</p>
            <p className="text-[12.5px]"><strong>Causa:</strong> {data.dominioPerda.causa}</p>
            <p className="text-[12.5px]"><strong>Impacto:</strong> {data.dominioPerda.impacto}</p>
          </div>
        </div>
      )}

      {/* Fases */}
      <div>
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3 px-1">Análise por Fase</p>
        <div className="space-y-3">
          {data.fases.map((fase: any, i: number) => (
            <div key={i} className="glass p-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-[13.5px] font-bold text-[#414749]">{fase.nome}</p>
                  <p className="text-[11px] text-[#6B7A7D] font-mono">
                    <Clock className="w-3 h-3 inline mr-1" />
                    {Math.floor(fase.duracaoSegundos / 60)}min {fase.duracaoSegundos % 60}s
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-20 h-1.5 bg-white/60 rounded-full overflow-hidden">
                    <div className="h-full bg-[#22C55E] rounded-full" style={{ width: `${fase.score * 10}%` }} />
                  </div>
                  <span className="text-[12px] font-mono font-bold text-[#22C55E] tabular-nums">{fase.score}</span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                {fase.pontosBons?.length > 0 && (
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#10B981] mb-1">Bons</p>
                    <ul className="space-y-1">
                      {fase.pontosBons.map((p: string, j: number) => (
                        <li key={j} className="text-[11.5px] text-[#414749] flex items-start gap-1.5">
                          <span className="text-[#10B981]">+</span>
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {fase.pontosFracos?.length > 0 && (
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#F59E0B] mb-1">Fracos</p>
                    <ul className="space-y-1">
                      {fase.pontosFracos.map((p: string, j: number) => (
                        <li key={j} className="text-[11.5px] text-[#414749] flex items-start gap-1.5">
                          <span className="text-[#F59E0B]">−</span>
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Script correction */}
      {data.scriptCorrection?.length > 0 && (
        <div className="glass p-5">
          <div className="flex items-center gap-2 mb-3">
            <MessageCircle className="w-4 h-4 text-[#8B5CF6]" />
            <p className="text-[13px] font-bold text-[#414749]">Correção de Script</p>
          </div>
          <div className="space-y-3">
            {data.scriptCorrection.map((s: any, i: number) => (
              <div key={i} className="bg-white/50 rounded-[12px] p-3">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#EF4444] mb-1">Trecho original</p>
                <p className="text-[12.5px] text-[#414749] italic">{s.trecho}</p>
                <div className="my-2 flex items-center gap-2 text-[#22C55E]">
                  <ArrowRight className="w-4 h-4" />
                </div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#10B981] mb-1">Sugestão</p>
                <p className="text-[12.5px] text-[#414749] font-medium">{s.sugestao}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 4. PROTOCOL FULL VIEWER
// ============================================================================
export function ProtocolFullViewer({ data }: { data: any }) {
  const STATUS_COLOR: Record<string, string> = {
    ativo: '#10B981',
    concluído: '#6B7A7D',
    pausado: '#F59E0B',
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="glass p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Protocolo</p>
            <h3 className="text-[18px] font-bold text-[#414749] mt-1">{data.procedimento}</h3>
          </div>
          <span
            className="text-[11px] font-mono uppercase tracking-wider font-bold px-3 py-1 rounded-full"
            style={{ color: STATUS_COLOR[data.status], background: `${STATUS_COLOR[data.status]}1A` }}
          >
            {data.status}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div className="bg-white/50 rounded-[10px] p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Início</p>
            <p className="text-[13px] font-semibold text-[#414749] mt-0.5">
              {new Date(data.dataInicio).toLocaleDateString('pt-BR')}
            </p>
          </div>
          <div className="bg-white/50 rounded-[10px] p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Duração</p>
            <p className="text-[13px] font-semibold text-[#414749] mt-0.5">{data.duracaoEstimada}</p>
          </div>
        </div>
      </div>

      {/* Medicações */}
      <div className="glass p-5">
        <div className="flex items-center gap-2 mb-3">
          <Pill className="w-4 h-4 text-[#22C55E]" />
          <p className="text-[13px] font-bold text-[#414749]">Medicações</p>
        </div>
        <div className="space-y-2">
          {data.medicacoes.map((m: any, i: number) => (
            <div key={i} className="bg-white/50 rounded-[10px] p-3 flex items-start justify-between gap-3 flex-wrap">
              <div>
                <p className="text-[13px] font-bold text-[#414749]">{m.nome}</p>
                <p className="text-[11.5px] text-[#6B7A7D]">{m.posologia}</p>
              </div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#22C55E] bg-[#22C55E]/10 px-2 py-0.5 rounded-full">
                {m.duracao}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Cuidados + Restrições */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass p-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
            <p className="text-[13px] font-bold text-[#10B981]">Cuidados</p>
          </div>
          <ul className="space-y-1.5">
            {data.cuidados.map((c: string, i: number) => (
              <li key={i} className="text-[12.5px] text-[#414749] flex items-start gap-2">
                <span className="text-[#10B981] mt-0.5">✓</span>
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="glass p-5">
          <div className="flex items-center gap-2 mb-3">
            <Ban className="w-4 h-4 text-[#EF4444]" />
            <p className="text-[13px] font-bold text-[#EF4444]">Restrições</p>
          </div>
          <ul className="space-y-1.5">
            {data.restricoes.map((r: string, i: number) => (
              <li key={i} className="text-[12.5px] text-[#414749] flex items-start gap-2">
                <span className="text-[#EF4444] mt-0.5">✗</span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Retornos */}
      <div className="glass p-5">
        <div className="flex items-center gap-2 mb-3">
          <Calendar className="w-4 h-4 text-[#8B5CF6]" />
          <p className="text-[13px] font-bold text-[#414749]">Retornos programados</p>
        </div>
        <div className="space-y-2">
          {data.retornos.map((r: any, i: number) => (
            <div key={i} className="bg-white/50 rounded-[10px] p-3 flex items-center gap-3">
              <div className="w-10 h-10 rounded-[10px] bg-[#8B5CF6]/15 text-[#8B5CF6] flex items-center justify-center flex-shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <p className="text-[12.5px] font-bold text-[#414749]">
                  {new Date(r.quando).toLocaleDateString('pt-BR')}
                </p>
                <p className="text-[12px] text-[#6B7A7D]">{r.objetivo}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sinais de alerta */}
      <div className="glass p-5 border-l-4 border-[#EF4444]">
        <div className="flex items-center gap-2 mb-3">
          <AlertCircle className="w-4 h-4 text-[#EF4444]" />
          <p className="text-[13px] font-bold text-[#EF4444]">Sinais de Alerta — procurar atendimento</p>
        </div>
        <ul className="space-y-1.5">
          {data.sinaisAlerta.map((s: string, i: number) => (
            <li key={i} className="text-[12.5px] text-[#414749] flex items-start gap-2">
              <span className="text-[#EF4444] mt-0.5">⚠</span>
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Observações do médico */}
      {data.observacoesMedico && (
        <div className="glass p-5 bg-[#22C55E]/5">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#22C55E] mb-2">Observações do médico</p>
          <p className="text-[13px] text-[#414749] leading-relaxed">{data.observacoesMedico}</p>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 5. SECRETARY FULL VIEWER
// ============================================================================
export function SecretaryFullViewer({ data }: { data: any }) {
  return (
    <div className="space-y-5">
      <div className="glass p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Origem do contato" value={data.origemContato} />
        <Field label="Motivo da consulta" value={data.motivoConsulta} />
        <Field label="Perfil financeiro" value={data.perfilFinanceiro} />
        {data.npsAnterior !== undefined && (
          <Field label="NPS anterior" value={`${data.npsAnterior}/10`} />
        )}
      </div>

      {data.expectativas?.length > 0 && (
        <div className="glass p-5">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#10B981] mb-2">Expectativas</p>
          <ul className="space-y-1">
            {data.expectativas.map((e: string, i: number) => (
              <li key={i} className="text-[13px] text-[#414749] flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] mt-0.5 flex-shrink-0" />
                <span>{e}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.objecoesPrevistas?.length > 0 && (
        <div className="glass p-5">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#F59E0B] mb-2">Objeções previstas</p>
          <ul className="space-y-1">
            {data.objecoesPrevistas.map((o: string, i: number) => (
              <li key={i} className="text-[13px] text-[#414749] flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-[#F59E0B] mt-0.5 flex-shrink-0" />
                <span>{o}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(data.indicacoes !== undefined) && (
        <div className="glass p-5">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Indicações geradas</p>
          <p className="text-[24px] font-bold text-[#22C55E] tabular-nums">{data.indicacoes}</p>
        </div>
      )}

      <div className="glass p-5">
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Observações</p>
        <p className="text-[13px] text-[#414749] leading-relaxed">{data.observacoes}</p>
      </div>

      {data.pontosAtencao?.length > 0 && (
        <div className="glass p-5 border-l-4 border-[#EC4899]">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#EC4899] mb-2">Pontos de atenção</p>
          <ul className="space-y-1.5">
            {data.pontosAtencao.map((p: string, i: number) => (
              <li key={i} className="text-[13px] text-[#414749] flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#EC4899] mt-0.5 flex-shrink-0" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white/50 rounded-[10px] p-3">
      <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">{label}</p>
      <p className="text-[13px] font-semibold text-[#414749] mt-0.5">{value}</p>
    </div>
  )
}

// ============================================================================
// ROUTER — escolhe o viewer pelo tipo
// ============================================================================
export function ReportFullViewer({ type, data }: { type: string; data: any }) {
  switch (type) {
    case 'patient_profile_mapping': return <DISCFullViewer data={data} />
    case 'briefing_spin':           return <SPINFullViewer data={data} />
    case 'performance_analysis':    return <PerformanceFullViewer data={data} />
    case 'protocol':                return <ProtocolFullViewer data={data} />
    case 'secretary_report':        return <SecretaryFullViewer data={data} />
    default:
      return <div className="glass p-5 text-center text-[#6B7A7D]">Tipo de relatório não suportado.</div>
  }
}
