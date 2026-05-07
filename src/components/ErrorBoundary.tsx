import React from 'react';
import { AlertTriangle } from 'lucide-react';

const serializeError = (error: any) => {
  if (error instanceof Error) {
    return error.message + '\n' + error.stack;
  }
  return JSON.stringify(error, null, 2);
};

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: any }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F0F8FA] flex items-center justify-center p-5">
          <div className="bg-white rounded-[24px] shadow-sm border border-[#E0F7FB] p-8 max-w-[480px] w-full">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-[14px] bg-[#FEE2E2] flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-6 h-6 text-[#EF4444]" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="text-[18px] font-bold text-[#414749]">Algo deu errado</h2>
                <p className="text-[13px] text-[#6B7A7D] mt-0.5">Ocorreu um erro inesperado</p>
              </div>
            </div>
            <pre className="mt-4 p-3 bg-[#F0F8FA] border border-[#E0F7FB] rounded-[14px] text-[11.5px] font-mono text-[#414749] overflow-auto max-h-[300px] whitespace-pre-wrap break-words">
              {serializeError(this.state.error)}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 bg-[#1AB4D7] hover:bg-[#0D8FAD] text-white font-semibold text-[14px] py-3 px-4 rounded-[14px] transition-colors"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
