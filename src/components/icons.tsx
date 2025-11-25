/**
 * icons.tsx
 * Componentes de ícones customizados baseados em lucide-react
 * Usados no RecordingInterface e outros componentes
 */

import { LucideProps } from 'lucide-react';
import {
  Mic,
  Trash2,
  Brain,
  FileText,
  Square,
  Loader2,
  Clipboard,
  Download,
} from 'lucide-react';

// Re-exporta ícones do lucide-react com nomes amigáveis
export const MicrophoneIcon = (props: LucideProps) => <Mic {...props} />;
export const TrashIcon = (props: LucideProps) => <Trash2 {...props} />;
export const BrainIcon = (props: LucideProps) => <Brain {...props} />;
export const FileTextIcon = (props: LucideProps) => <FileText {...props} />;
export const StopIcon = (props: LucideProps) => <Square {...props} />;
export const LoaderIcon = (props: LucideProps) => <Loader2 {...props} />;
export const ClipboardIcon = (props: LucideProps) => <Clipboard {...props} />;
export const ArrowDownTrayIcon = (props: LucideProps) => <Download {...props} />;
