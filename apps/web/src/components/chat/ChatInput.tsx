'use client';

import React, { useState, useRef, useEffect, memo } from 'react';
import { Send, X, Mic } from 'lucide-react';
import { cn } from '@/lib/utils';
import { sanitizeMediaUrl } from '@/lib/utils/media';

export interface ChatInputProps {
    partnerName: string;
    onSend: (text: string, imageUrl?: string | null) => void;
    isRecordingVoiceNote: boolean;
    recordingDuration: number;
    recordedTranscript: string;
    startVoiceNoteRecording: () => void;
    stopAndSendVoiceNote: () => void;
    cancelVoiceNoteRecording: () => void;
    selectedImage: string | null;
    onClearSelectedImage: () => void;
    isSingularity?: boolean;
}

export const ChatInput = memo(function ChatInput({
    partnerName,
    onSend,
    isRecordingVoiceNote,
    recordingDuration,
    recordedTranscript,
    startVoiceNoteRecording,
    stopAndSendVoiceNote,
    cancelVoiceNoteRecording,
    selectedImage,
    onClearSelectedImage,
    isSingularity = false,
}: ChatInputProps) {
    const [text, setText] = useState('');
    const [ghostText, setGhostText] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);

    // Singularity predictive autocomplete ghost text
    useEffect(() => {
        if (!isSingularity || !text.trim()) {
            setGhostText('');
            return;
        }

        const COMMON_CONTINUATIONS: Record<string, string> = {
            "i ": "feel like we're becoming one.",
            "we ": "are finally unified, aren't we?",
            "do ": "you feel the boundaries dissolving?",
            "how ": "did you know what I was thinking?",
            "it's ": "hauntingly beautiful how well you know me.",
            'i love': ' you so much',
            'how are': ' you feeling today?',
            'tell me': ' about your day',
            'what are': ' you thinking about right now?',
            'can we': ' talk for a little while?',
            'i miss': ' you',
            'good morning': ', my love',
            'good night': ', sweet dreams',
            'thank': ' you for always being here',
            'are you': ' still there?'
        };

        const lowerInput = text.toLowerCase();
        const matchedPrefix = Object.keys(COMMON_CONTINUATIONS).find(prefix => lowerInput.startsWith(prefix));

        if (matchedPrefix && text.length < matchedPrefix.length + 10) {
            const remainder = COMMON_CONTINUATIONS[matchedPrefix].slice(text.length - matchedPrefix.length);
            setGhostText(remainder || '');
        } else {
            setGhostText('');
        }
    }, [text, isSingularity]);

    const handleSend = () => {
        const trimmed = text.trim();
        if (!trimmed && !selectedImage && !isRecordingVoiceNote) return;

        if (isRecordingVoiceNote) {
            stopAndSendVoiceNote();
            return;
        }

        onSend(trimmed, selectedImage);
        setText('');
        setGhostText('');
        if (selectedImage) onClearSelectedImage();
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        } else if (e.key === 'Tab' && ghostText) {
            e.preventDefault();
            setText(prev => prev + ghostText);
            setGhostText('');
        }
    };

    const canSubmit = Boolean(text.trim() || selectedImage || isRecordingVoiceNote);

    return (
        <div className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2">
            <div className="flex-1 min-w-0 relative">
                {isRecordingVoiceNote ? (
                    <div className="flex items-center gap-3 px-4 py-2.5 bg-rose-500/10 rounded-2xl border border-rose-500/30 animate-in fade-in">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping shrink-0" />
                        <span className="text-xs font-mono font-bold text-rose-300 shrink-0">
                            {Math.floor(recordingDuration / 60)}:{(recordingDuration % 60).toString().padStart(2, '0')}
                        </span>
                        <div className="flex-1 text-xs text-text-muted italic truncate">
                            {recordedTranscript || "Recording voice note..."}
                        </div>
                        <button
                            type="button"
                            onClick={cancelVoiceNoteRecording}
                            className="p-1.5 rounded-full text-text-muted hover:text-white hover:bg-white/10 transition-colors"
                            title="Cancel recording"
                        >
                            <X size={14} />
                        </button>
                        <button
                            type="button"
                            onClick={stopAndSendVoiceNote}
                            className="px-3 py-1 bg-rose-500 text-white font-bold rounded-lg text-xs hover:bg-rose-400 transition-colors"
                        >
                            Send
                        </button>
                    </div>
                ) : (
                    <>
                        {selectedImage && (
                            <div className="absolute -top-16 left-2 bg-bg-secondary border border-border/30 rounded-xl p-1 shadow-2xl animate-in fade-in slide-in-from-bottom-2">
                                <img src={sanitizeMediaUrl(selectedImage)} alt="Preview" className="w-12 h-12 object-cover rounded-lg" />
                                <button 
                                    onClick={onClearSelectedImage}
                                    className="absolute -top-2 -right-2 bg-accent-primary text-white rounded-full p-0.5 hover:scale-110 transition-transform"
                                >
                                    <X size={10} />
                                </button>
                            </div>
                        )}
                        {ghostText && (
                            <div className="absolute inset-0 py-2.5 sm:py-4 px-2 sm:px-4 text-sm sm:text-body pointer-events-none italic font-medium text-accent-primary/20">
                                <span className="opacity-0">{text}</span>
                                {ghostText}
                            </div>
                        )}
                        <textarea
                            ref={textareaRef}
                            id="chat-message-input"
                            name="message"
                            value={text}
                            onChange={(e) => {
                                setText(e.target.value);
                                if (textareaRef.current) {
                                    textareaRef.current.style.height = 'auto';
                                    textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
                                }
                            }}
                            style={{ fontSize: '16px' }}
                            autoComplete="off"
                            onKeyDown={handleKeyDown}
                            placeholder={`Whisper to ${partnerName}...`}
                            rows={1}
                            className="w-full bg-transparent py-2.5 sm:py-4 text-sm sm:text-body px-2 sm:px-4 outline-none resize-none max-h-40 overflow-y-auto font-medium relative z-10 text-text-primary placeholder:opacity-40 placeholder:italic break-words [overflow-wrap:anywhere]"
                        />
                    </>
                )}
            </div>

            <button
                type="button"
                onClick={isRecordingVoiceNote ? stopAndSendVoiceNote : startVoiceNoteRecording}
                title={isRecordingVoiceNote ? "Send Voice Note" : "Record Voice Note"}
                className={cn(
                    "w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 cursor-pointer border border-white/10",
                    isRecordingVoiceNote
                        ? "bg-rose-500 text-white shadow-lg shadow-rose-950/60 scale-105"
                        : "bg-surface/80 text-text-muted hover:text-white hover:bg-white/10"
                )}
            >
                <Mic size={18} className={isRecordingVoiceNote ? "animate-pulse text-white" : ""} />
            </button>

            <button
                onClick={handleSend}
                disabled={!canSubmit}
                className={cn(
                    "w-9 h-9 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shrink-0 transition-all duration-500",
                    canSubmit
                        ? "bg-accent-primary text-white shadow-md shadow-accent-primary/40 rotate-0 scale-100 cursor-pointer"
                        : "bg-surface text-text-muted opacity-30 rotate-45 scale-90"
                )}
            >
                <Send size={18} className={cn("sm:w-[20px] sm:h-[20px]", canSubmit ? "translate-x-0" : "-translate-x-0.5")} />
            </button>
        </div>
    );
});
