import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileAudio,
  ImagePlus,
  MessageSquare,
  Mic,
  Send,
  Square,
  X,
} from 'lucide-react';
import {
  AssistantChatMessage,
  AssistantDeleteMovementArgs,
  AssistantEditMovementArgs,
  AssistantFunctionCall,
  AssistantMovementArgs,
  ComputedProduct,
  MovementRecord,
  RegisterMovementResult,
} from '../types/inventory';
import { formatCOP, formatUnits } from '../utils/formatters';
import { toDateInputValue } from '../utils/inventoryEngine';

interface AssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  authToken: string;
  products: ComputedProduct[];
  movements: MovementRecord[];
  messages: AssistantChatMessage[];
  onAppendMessage: (message: AssistantChatMessage) => void;
  onRegisterMovement: (args: AssistantMovementArgs) => RegisterMovementResult;
  onEditMovement: (args: AssistantEditMovementArgs) => RegisterMovementResult;
  onDeleteMovement: (args: AssistantDeleteMovementArgs) => RegisterMovementResult;
}

interface PendingAttachment {
  kind: 'image' | 'audio';
  mimeType: string;
  base64Data: string;
  fileName: string;
  previewUrl: string;
}

const EXAMPLE_PROMPTS = [
  'Entraron 15 cargadores a 25000',
  'Vendí 3 intercomunicadores a 120000 hoy',
  '¿Qué productos tienen stock bajo?',
];

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

function fileToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(blob);
  });
}

function formatDuration(seconds: number): string {
  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function AssistantDrawer({
  isOpen,
  onClose,
  authToken,
  products,
  movements,
  messages,
  onAppendMessage,
  onRegisterMovement,
  onEditMovement,
  onDeleteMovement,
}: AssistantDrawerProps) {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<PendingAttachment | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 80);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, messages.length, isLoading]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) {
        window.clearInterval(timerIntervalRef.current);
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const clearPendingAttachment = () => {
    setPendingAttachment(null);
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (audioInputRef.current) audioInputRef.current.value = '';
  };

  const handleFileSelect = async (
    e: ChangeEvent<HTMLInputElement>,
    kind: 'image' | 'audio'
  ) => {
    setMediaError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      setMediaError('El archivo supera el límite de 10 MB. Intenta con uno más liviano.');
      e.target.value = '';
      return;
    }

    const mimeType = file.type || (kind === 'image' ? 'image/jpeg' : 'audio/mpeg');

    try {
      const base64Data = await fileToBase64(file);
      const previewUrl = URL.createObjectURL(file);
      setPendingAttachment({
        kind,
        mimeType,
        base64Data,
        fileName: file.name,
        previewUrl,
      });
    } catch {
      setMediaError('No se pudo cargar el archivo seleccionado.');
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    setMediaError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaError(
        'Tu navegador no permite grabación directa. Puedes subir una nota de voz desde el botón de audio.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;

        const cleanMime = preferredMime.split(';')[0];
        const blob = new Blob(recordedChunksRef.current, { type: cleanMime });
        if (blob.size === 0) {
          setMediaError('La grabación quedó vacía. Intenta hablar nuevamente.');
          return;
        }
        if (blob.size > MAX_FILE_BYTES) {
          setMediaError('La nota de voz supera el límite de 10 MB.');
          return;
        }

        try {
          const base64Data = await fileToBase64(blob);
          const previewUrl = URL.createObjectURL(blob);
          const ext = cleanMime === 'audio/mp4' ? 'm4a' : 'webm';
          setPendingAttachment({
            kind: 'audio',
            mimeType: cleanMime,
            base64Data,
            fileName: `nota_de_voz.${ext}`,
            previewUrl,
          });
        } catch {
          setMediaError('No se pudo procesar la nota de voz grabada.');
        }
      };

      recorder.start();
      setRecordingSeconds(0);
      setIsRecording(true);
      timerIntervalRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      setMediaError(
        'No se pudo acceder al micrófono. Revisa los permisos o carga un archivo de audio.'
      );
    }
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if ((!trimmed && !pendingAttachment) || isLoading || isRecording) return;

    const attachmentToSend = pendingAttachment;
    const displayText =
      trimmed ||
      (attachmentToSend?.kind === 'image'
        ? 'Analiza esta imagen para registrar el movimiento de inventario.'
        : 'Transcribe esta nota de voz y extrae el movimiento de inventario.');

    const userMessage: AssistantChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      text: displayText,
      attachmentPreview: attachmentToSend
        ? {
            kind: attachmentToSend.kind,
            fileName: attachmentToSend.fileName,
            url: attachmentToSend.previewUrl,
          }
        : undefined,
    };

    onAppendMessage(userMessage);
    setInput('');
    clearPendingAttachment();
    setMediaError(null);
    setIsLoading(true);

    try {
      const historyPayload = [...messages, userMessage]
        .filter((m) => !m.isError)
        .map((m) => ({
          role: m.role,
          text: m.text,
        }));

      const inventoryPayload = products.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category,
        availableStock: p.availableStock,
        unitPriceCOP: p.unitPriceCOP,
        minStock: p.minStock,
      }));

      const movementsPayload = movements.slice(0, 60).map((m) => ({
        id: m.id,
        type: m.type,
        sku: m.sku,
        productName: m.productName,
        quantity: m.quantity,
        unitPriceCOP: m.unitPriceCOP,
        totalCOP: m.totalCOP,
        date: toDateInputValue(m.dateISO),
        dateLabel: m.dateLabel,
      }));

      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          messages: historyPayload,
          inventory: inventoryPayload,
          movements: movementsPayload,
          attachment: attachmentToSend
            ? {
                kind: attachmentToSend.kind,
                mimeType: attachmentToSend.mimeType,
                data: attachmentToSend.base64Data,
                fileName: attachmentToSend.fileName,
              }
            : undefined,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        code?: number;
        functionCall?: AssistantFunctionCall | null;
      };

      if (!response.ok) {
        const status = response.status || data.code || 500;
        let errorText = 'Ocurrió un inconveniente al consultar el asistente. Intenta de nuevo.';
        if (status === 503) {
          errorText = 'El asistente está muy solicitado en este momento. Intenta en un minuto';
        } else if (status === 429) {
          errorText = 'He alcanzado mi límite de mensajes por ahora. Intenta más tarde';
        } else if (data.error) {
          errorText = data.error;
        }

        onAppendMessage({
          id: `msg-${Date.now()}-err`,
          role: 'assistant',
          text: errorText,
          isError: true,
        });
        return;
      }

      let confirmationData: AssistantChatMessage['confirmation'];
      let assistantText = data.reply ?? 'Movimiento procesado correctamente.';

      if (data.functionCall?.name === 'registerInventoryMovement') {
        const args = data.functionCall.args;
        const result = onRegisterMovement(args);

        if (result.ok) {
          confirmationData = {
            action: 'create',
            movementId: result.movement?.id,
            type: args.type,
            productName: result.movement?.productName ?? args.productName,
            quantity: args.quantity,
            unitPrice: args.unitPrice,
            totalCOP: result.totalCOP ?? args.quantity * args.unitPrice,
            date: args.date,
          };
        } else {
          assistantText = result.summary;
        }
      } else if (data.functionCall?.name === 'editInventoryMovement') {
        const args = data.functionCall.args;
        const result = onEditMovement(args);

        if (result.ok && result.movement) {
          confirmationData = {
            action: 'edit',
            movementId: result.movement.id,
            type: result.movement.type,
            productName: result.movement.productName,
            quantity: result.movement.quantity,
            unitPrice: result.movement.unitPriceCOP,
            totalCOP: result.movement.totalCOP,
            date: toDateInputValue(result.movement.dateISO),
          };
        } else {
          assistantText = result.summary;
        }
      } else if (data.functionCall?.name === 'deleteInventoryMovement') {
        const args = data.functionCall.args;
        const result = onDeleteMovement(args);

        if (result.ok && result.movement) {
          confirmationData = {
            action: 'delete',
            movementId: result.movement.id,
            type: result.movement.type,
            productName: result.movement.productName,
            quantity: result.movement.quantity,
            unitPrice: result.movement.unitPriceCOP,
            totalCOP: result.movement.totalCOP,
            date: toDateInputValue(result.movement.dateISO),
          };
        } else {
          assistantText = result.summary;
        }
      }

      onAppendMessage({
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        text: assistantText,
        confirmation: confirmationData,
      });
    } catch {
      onAppendMessage({
        id: `msg-${Date.now()}-neterr`,
        role: 'assistant',
        text: 'No se pudo conectar con el servidor del asistente. Verifica tu conexión e intenta de nuevo.',
        isError: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  if (!isOpen) return null;

  const canSend = !isLoading && !isRecording && (input.trim().length > 0 || pendingAttachment !== null);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Asistente de inventario"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/30 dark:bg-black/60 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col h-full">
        {/* Header */}
        <header className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                Asistente de inventario
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Texto, foto de factura o nota de voz
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar asistente"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-slate-50/70 dark:bg-slate-950/60">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-2`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed space-y-2 ${
                    isUser
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : msg.isError
                      ? 'bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200 border border-red-200 dark:border-red-800/70'
                      : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {msg.attachmentPreview && (
                    <div className="space-y-1.5">
                      {msg.attachmentPreview.kind === 'image' && msg.attachmentPreview.url ? (
                        <img
                          src={msg.attachmentPreview.url}
                          alt={msg.attachmentPreview.fileName}
                          referrerPolicy="no-referrer"
                          className="max-h-40 w-auto rounded-lg border border-white/15 object-cover"
                        />
                      ) : msg.attachmentPreview.kind === 'audio' && msg.attachmentPreview.url ? (
                        <div className="bg-slate-800/80 dark:bg-slate-950/50 rounded-lg p-2 space-y-1">
                          <p className="text-[11px] text-slate-200 flex items-center gap-1.5 truncate">
                            <FileAudio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{msg.attachmentPreview.fileName}</span>
                          </p>
                          <audio
                            controls
                            src={msg.attachmentPreview.url}
                            className="w-full h-8"
                          />
                        </div>
                      ) : null}
                    </div>
                  )}

                  {msg.isError && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Aviso del asistente</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                </div>

                {/* Visual confirmation card with green checkmark for function calls */}
                {msg.confirmation && (
                  <div className="max-w-[88%] w-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {msg.confirmation.action === 'edit'
                          ? `Movimiento ${msg.confirmation.movementId ?? ''} actualizado`
                          : msg.confirmation.action === 'delete'
                          ? `Movimiento ${msg.confirmation.movementId ?? ''} eliminado`
                          : msg.confirmation.type === 'entrada'
                          ? 'Entrada registrada en bodega'
                          : 'Salida registrada en bodega'}
                      </span>
                    </div>
                    <div className="text-xs text-emerald-950 dark:text-emerald-100 space-y-1">
                      <p className="font-medium">{msg.confirmation.productName}</p>
                      <p className="font-mono tabular-nums text-emerald-800 dark:text-emerald-200">
                        {msg.confirmation.type === 'entrada' ? '+' : '−'}
                        {formatUnits(msg.confirmation.quantity)} uds ·{' '}
                        {formatCOP(msg.confirmation.unitPrice)} c/u · Total:{' '}
                        <strong>{formatCOP(msg.confirmation.totalCOP)}</strong>
                      </p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                        Fecha: {msg.confirmation.date}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Loading indicator */}
          {isLoading && (
            <div className="flex items-start">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span className="inline-flex gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 animate-bounce [animation-delay:0ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 animate-bounce [animation-delay:120ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 animate-bounce [animation-delay:240ms]" />
                </span>
                <span>escribiendo...</span>
              </div>
            </div>
          )}

          {/* Example Prompts when conversation is fresh */}
          {messages.length <= 1 && !isLoading && (
            <div className="pt-2 space-y-2">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Prueba escribiendo o adjuntando una factura / nota de voz:
              </p>
              <div className="flex flex-col gap-1.5 items-start">
                {EXAMPLE_PROMPTS.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => void sendMessage(example)}
                    className="text-left text-xs px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    “{example}”
                  </button>
                ))}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Footer: Media Errors + Pending Attachment Preview + Input Bar */}
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          {mediaError && (
            <div className="px-4 pt-3">
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 px-3 py-2 text-xs text-red-800 dark:text-red-200"
              >
                <AlertCircle
                  className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="flex-1">{mediaError}</span>
                <button
                  type="button"
                  onClick={() => setMediaError(null)}
                  aria-label="Cerrar error de archivo"
                  className="text-red-700 dark:text-red-400 hover:text-red-900 dark:hover:text-red-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {isRecording && (
            <div className="px-4 pt-3">
              <div className="flex items-center justify-between gap-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 px-3.5 py-2.5 text-xs text-red-900 dark:text-red-200">
                <div className="flex items-center gap-2 font-medium">
                  <Mic className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
                  <span>Grabando nota de voz...</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatDuration(recordingSeconds)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white font-medium cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                  <span>Detener</span>
                </button>
              </div>
            </div>
          )}

          {pendingAttachment && !isRecording && (
            <div className="px-4 pt-3">
              <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {pendingAttachment.kind === 'image' ? (
                    <img
                      src={pendingAttachment.previewUrl}
                      alt={pendingAttachment.fileName}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <span className="w-9 h-9 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <FileAudio className="w-4 h-4" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                      {pendingAttachment.fileName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {pendingAttachment.kind === 'image'
                        ? 'Imagen lista para analizar'
                        : 'Audio listo para transcribir'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={clearPendingAttachment}
                  aria-label="Quitar archivo adjunto"
                  className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="p-3.5 sm:p-4 space-y-2.5">
            {/* Hidden File Inputs */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => void handleFileSelect(e, 'image')}
              className="hidden"
              aria-hidden="true"
            />
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => void handleFileSelect(e, 'audio')}
              className="hidden"
              aria-hidden="true"
            />

            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isLoading || isRecording}
                placeholder={
                  pendingAttachment
                    ? 'Agrega una nota opcional o envía el archivo...'
                    : 'Escribe o adjunta factura / voz...'
                }
                aria-label="Escribe tu mensaje para el asistente"
                className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:opacity-60 transition-colors"
              />

              <button
                type="submit"
                disabled={!canSend}
                aria-label="Enviar mensaje"
                className="h-10 w-10 inline-flex items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Multimodal Attachment Buttons */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  disabled={isLoading || isRecording}
                  title="Subir foto de factura, remisión o recibo"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" aria-hidden="true" />
                  <span>Imagen</span>
                </button>

                <button
                  type="button"
                  onClick={() => (isRecording ? stopRecording() : void startRecording())}
                  disabled={isLoading}
                  title="Grabar nota de voz con el micrófono"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                    isRecording
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isRecording ? 'Detener' : 'Grabar voz'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  disabled={isLoading || isRecording}
                  title="Cargar archivo de audio o nota de voz"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FileAudio className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" aria-hidden="true" />
                  <span>Audio</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </aside>
    </div>
  );
}
