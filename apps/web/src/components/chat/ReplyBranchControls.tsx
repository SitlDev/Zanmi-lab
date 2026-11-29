"use client";

import React from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useChatStore } from '@/hooks/useChatStore';
import { branchPosition, canBranch, lastUserIndex } from '@/lib/reply-branches';

/** "↻ New reply  ‹ 2/3 ›" under the latest companion reply. Hidden while typing or for photo/video replies. */
export function ReplyBranchControls() {
    const messages = useChatStore((s) => s.messages);
    const isTyping = useChatStore((s) => s.isTyping);
    const branches = useChatStore((s) => s.branches);

    if (isTyping || !canBranch(messages)) return null;
    const ui = lastUserIndex(messages);
    const branch = branches[messages[ui].id];
    const { index, total } = branchPosition(branch);

    const btn = 'p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-surface disabled:opacity-30 disabled:hover:bg-transparent';
    return (
        <div className="flex items-center gap-1 pl-1 sm:pl-16 -mt-3 text-xs text-text-muted select-none">
            <button className={`${btn} flex items-center gap-1`} onClick={() => useChatStore.getState().regenerateLastReply()} title="Get a different reply">
                <RefreshCw size={13} /> <span>New reply</span>
            </button>
            {total > 1 && (
                <>
                    <button className={btn} aria-label="Previous reply" disabled={index <= 0}
                        onClick={() => useChatStore.getState().showReplyVersion(index - 1)}><ChevronLeft size={14} /></button>
                    <span className="tabular-nums">{index + 1}/{total}</span>
                    <button className={btn} aria-label="Next reply" disabled={index >= total - 1}
                        onClick={() => useChatStore.getState().showReplyVersion(index + 1)}><ChevronRight size={14} /></button>
                </>
            )}
        </div>
    );
}
