import { useState } from 'react';
import {
  User,
  Calendar,
  Syringe,
  Package,
  DollarSign,
  Clock,
  FileText,
  ClipboardList,
  FileDown,
  Loader2,
  AlertTriangle,
  Zap,
  FileEdit,
} from 'lucide-react';
import type { ProtocolData } from '../../lib/protocol-types';
import { NOTE_CATEGORY_LABELS, NOTE_CATEGORY_COLORS } from '../../lib/protocol-types';
import { exportProtocolToPDF } from '../../lib/pdf-export-service';

interface ProtocolViewerProps {
  protocol: ProtocolData;
  createdAt?: string;
  onBack: () => void;
}

export function ProtocolViewer({ protocol, createdAt, onBack }: ProtocolViewerProps) {
  const isControl = protocol.mode === 'control';
  const [isExporting, setIsExporting] = useState(false);

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      await exportProtocolToPDF(protocol);
    } catch (error) {
      console.error('Erro ao exportar PDF:', error);
      alert('Erro ao exportar PDF. Tente novamente.');
    } finally {
      setIsExporting(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateString));
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6 print:hidden">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="px-3 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors text-sm"
          >
            ← Voltar
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              Protocolo - {protocol.pacienteNome}
              {isControl ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full text-xs font-medium">
                  <FileEdit className="w-3 h-3" />
                  Control
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 rounded-full text-xs font-medium">
                  <Zap className="w-3 h-3" />
                  Flash
                </span>
              )}
            </h2>
            {createdAt && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Criado em {formatDate(createdAt)}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-3 py-1.5 rounded-full text-xs font-medium ${
            protocol.status === 'finalizado'
              ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
              : 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
          }`}>
            {protocol.status === 'finalizado' ? 'Finalizado' : 'Rascunho'}
          </span>
          <button
            onClick={handleExportPDF}
            disabled={isExporting}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg transition-colors text-sm"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Gerando...
              </>
            ) : (
              <>
                <FileDown className="w-4 h-4" />
                Exportar PDF
              </>
            )}
          </button>
        </div>
      </div>

      {/* ============================================ */}
      {/* CONTROL MODE - Documento completo */}
      {/* ============================================ */}
      {isControl ? (
        <>
          {/* Dados do Paciente */}
          <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5 mb-4">
            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
              <User className="w-4 h-4" />
              Dados do Paciente
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Nome</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{protocol.pacienteNome}</p>
              </div>
              {protocol.pacienteIdade && (
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Idade</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{protocol.pacienteIdade} anos</p>
                </div>
              )}
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Data da Consulta</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatDate(protocol.dataConsulta)}
                </p>
              </div>
            </div>
          </div>

          {/* Documento Completo */}
          <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-6 sm:p-8 mb-6">
            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Protocolo Completo
            </h3>
            <div
              className="text-[15px] leading-relaxed text-gray-900 dark:text-white whitespace-pre-wrap"
              style={{ fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif" }}
            >
              {protocol.documentoCompleto || <span className="text-gray-400 italic">Documento vazio</span>}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* ============================================ */}
          {/* FLASH MODE - Campos estruturados */}
          {/* ============================================ */}

          {/* Dados do Paciente */}
          <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5 mb-4">
            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
              <User className="w-4 h-4" />
              Dados do Paciente
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Nome</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{protocol.pacienteNome}</p>
              </div>
              {protocol.pacienteIdade && (
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Idade</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{protocol.pacienteIdade} anos</p>
                </div>
              )}
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Data da Consulta</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatDate(protocol.dataConsulta)}
                </p>
              </div>
            </div>
            {protocol.queixaPrincipal && (
              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-neutral-700">
                <p className="text-xs text-gray-500 dark:text-gray-400">Queixa Principal</p>
                <p className="text-sm text-gray-900 dark:text-white mt-1">{protocol.queixaPrincipal}</p>
              </div>
            )}
          </div>

          {/* Protocolo e Valor */}
          {(protocol.protocoloRecomendado || protocol.valorTotal || protocol.condicoesEspeciais || protocol.proximoRetorno) && (
            <div className="bg-gradient-to-r from-primary-50 to-teal-50 dark:from-primary-900/20 dark:to-teal-900/20 rounded-xl shadow-sm border border-primary-200 dark:border-primary-700 p-5 mb-4">
              <h3 className="text-sm font-semibold text-primary-700 dark:text-primary-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                <ClipboardList className="w-4 h-4" />
                Protocolo Recomendado
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {protocol.protocoloRecomendado && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-primary-600 dark:text-primary-400">Protocolo</p>
                    <p className="text-lg font-semibold text-primary-800 dark:text-primary-300">{protocol.protocoloRecomendado}</p>
                  </div>
                )}
                {protocol.valorTotal && (
                  <div>
                    <p className="text-xs text-primary-600 dark:text-primary-400 flex items-center gap-1">
                      <DollarSign className="w-3 h-3" />
                      Valor Total
                    </p>
                    <p className="text-lg font-bold text-primary-800 dark:text-primary-300">{protocol.valorTotal}</p>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
                {protocol.condicoesEspeciais && (
                  <div>
                    <p className="text-xs text-primary-600 dark:text-primary-400">Condições Especiais</p>
                    <p className="text-sm text-primary-800 dark:text-primary-300">{protocol.condicoesEspeciais}</p>
                  </div>
                )}
                {protocol.proximoRetorno && (
                  <div>
                    <p className="text-xs text-primary-600 dark:text-primary-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Próximo Retorno
                    </p>
                    <p className="text-sm text-primary-800 dark:text-primary-300">{protocol.proximoRetorno}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Procedimentos e Produtos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            {protocol.procedimentosPlanejados.length > 0 && (
              <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5">
                <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Syringe className="w-4 h-4" />
                  Procedimentos Planejados
                </h3>
                <ul className="space-y-1.5">
                  {protocol.procedimentosPlanejados.map((proc, i) => (
                    <li key={i} className="flex items-center gap-2 px-3 py-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-sm text-blue-800 dark:text-blue-300">
                      <Syringe className="w-3.5 h-3.5 flex-shrink-0" />
                      {proc}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {protocol.produtosRecomendados.length > 0 && (
              <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5">
                <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  Produtos Recomendados
                </h3>
                <ul className="space-y-1.5">
                  {protocol.produtosRecomendados.map((prod, i) => (
                    <li key={i} className="flex items-center gap-2 px-3 py-2 bg-green-50 dark:bg-green-900/20 rounded-lg text-sm text-green-800 dark:text-green-300">
                      <Package className="w-3.5 h-3.5 flex-shrink-0" />
                      {prod}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Anotações da Sessão */}
          {protocol.anotacoes.length > 0 && (
            <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5 mb-4">
              <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Anotações da Sessão
              </h3>
              <div className="space-y-2">
                {protocol.anotacoes.map(note => {
                  const colors = NOTE_CATEGORY_COLORS[note.category];
                  return (
                    <div key={note.id} className={`p-3 rounded-lg border ${colors.bg} ${colors.border}`}>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`text-xs font-medium ${colors.text}`}>
                          {NOTE_CATEGORY_LABELS[note.category]}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(note.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-sm text-gray-800 dark:text-gray-200">{note.content}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Observações e Orientações */}
          {(protocol.observacoesClinicas || protocol.orientacoesProcedimento) && (
            <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5 mb-4">
              <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">
                Observações & Orientações
              </h3>
              {protocol.observacoesClinicas && (
                <div className="mb-4">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Observações Clínicas</p>
                  <p className="text-sm text-gray-900 dark:text-white whitespace-pre-wrap">{protocol.observacoesClinicas}</p>
                </div>
              )}
              {protocol.orientacoesProcedimento && (
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Orientações Pré/Pós-Procedimento</p>
                  <p className="text-sm text-gray-900 dark:text-white whitespace-pre-wrap">{protocol.orientacoesProcedimento}</p>
                </div>
              )}
            </div>
          )}

          {/* Resumo para Secretária */}
          {protocol.resumoParaSecretaria && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-xl shadow-sm border border-amber-200 dark:border-amber-700 p-5 mb-6">
              <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Resumo para Secretária
              </h3>
              <p className="text-sm text-amber-800 dark:text-amber-300 whitespace-pre-wrap">{protocol.resumoParaSecretaria}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
