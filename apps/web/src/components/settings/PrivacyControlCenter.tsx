"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Download, Trash2, AlertTriangle, CheckCircle2, Lock, FileText, Info } from 'lucide-react';
import { exportUserData, deleteSelfAccount } from '@/actions/privacy';
import { signOut } from 'next-auth/react';
import { cn } from '@/lib/utils';

export function PrivacyControlCenter() {
    const [exporting, setExporting] = useState(false);
    const [exportSuccess, setExportSuccess] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [confirmText, setConfirmText] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const handleExport = async () => {
        setExporting(true);
        setExportSuccess(false);

        try {
            const res = await exportUserData();
            if (res.success && res.zipBase64) {
                // Zip: readable report (HTML), full JSON and a README. Photos/videos are described, not included.
                const bin = atob(res.zipBase64);
                const bytes = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                const blob = new Blob([bytes], { type: 'application/zip' });
                const url = URL.createObjectURL(blob);
                const downloadAnchor = document.createElement('a');
                downloadAnchor.href = url;
                downloadAnchor.download = res.filename || `zanmi-data-export-${new Date().toISOString().slice(0, 10)}.zip`;
                document.body.appendChild(downloadAnchor);
                downloadAnchor.click();
                document.body.removeChild(downloadAnchor);
                // Safari cancels the download if the blob URL is revoked in the same tick.
                setTimeout(() => URL.revokeObjectURL(url), 60_000);

                setExportSuccess(true);
                setTimeout(() => setExportSuccess(false), 4000);
            } else {
                alert(`Export failed: ${res.error || 'Unknown error'}`);
            }
        } catch (e: any) {
            alert(`Export failed: ${e.message || 'Error executing export'}`);
        } finally {
            setExporting(false);
        }
    };

    const handleDeleteAccount = async () => {
        if (confirmText.toUpperCase() !== 'DELETE') {
            setDeleteError('Please type DELETE in capital letters to confirm.');
            return;
        }

        setDeleting(true);
        setDeleteError(null);

        try {
            const res = await deleteSelfAccount();
            if (res.success) {
                await signOut({ callbackUrl: '/landing' });
            } else {
                setDeleteError(res.error || 'Failed to delete account.');
                setDeleting(false);
            }
        } catch (e: any) {
            setDeleteError(e.message || 'Account deletion failed.');
            setDeleting(false);
        }
    };

    return (
        <section className="space-y-6 pt-6 border-t border-border/20">
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-primary">
                    <Shield size={16} />
                </div>
                <div>
                    <h3 className="font-display font-bold text-lg text-text-primary">Data Protection & Privacy Center</h3>
                    <p className="text-xs text-text-muted">GDPR, CCPA/CPRA & EU AI Act Compliance Controls</p>
                </div>
            </div>

            {/* Jurisdictional Information Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-bg-secondary/30 border border-border/10 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-text-primary">
                        <Lock size={14} className="text-emerald-400" />
                        <span>GDPR Compliant (EU)</span>
                    </div>
                    <p className="text-[11px] text-text-muted leading-relaxed">
                        Full compliance with EU General Data Protection Regulation (Articles 15-22). Right to Access, Portability, and Erasure supported.
                    </p>
                </div>

                <div className="p-4 rounded-2xl bg-bg-secondary/30 border border-border/10 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-text-primary">
                        <FileText size={14} className="text-sky-400" />
                        <span>CCPA / CPRA (California)</span>
                    </div>
                    <p className="text-[11px] text-text-muted leading-relaxed">
                        We do not sell or share personal data to ad networks or third parties. Full Right to Know & Delete enforced.
                    </p>
                </div>

                <div className="p-4 rounded-2xl bg-bg-secondary/30 border border-border/10 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-text-primary">
                        <Info size={14} className="text-purple-400" />
                        <span>EU AI Act Transparency</span>
                    </div>
                    <p className="text-[11px] text-text-muted leading-relaxed">
                        Artificial system disclosure: Zanmi companions generate artificial text, audio, and images. Age 25+ strictly enforced.
                    </p>
                </div>
            </div>

            <p className="text-[11px] text-text-muted leading-relaxed">
                Your export is a .zip with a readable report (open it in any browser), the full data as JSON, and every companion included.
                Photos and videos are temporary: they're kept for 6 months and then deleted, so the export lists their descriptions instead of the files.
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-4">
                {/* Export Data Button */}
                <button
                    onClick={handleExport}
                    disabled={exporting}
                    className="flex-1 flex items-center justify-center gap-2.5 p-4 rounded-2xl bg-bg-secondary/40 hover:bg-bg-secondary/70 border border-border/20 text-text-primary font-bold text-xs transition-all disabled:opacity-50"
                >
                    <Download size={16} className={cn(exporting && "animate-bounce")} />
                    <span>{exporting ? 'Preparing your export…' : exportSuccess ? 'Data downloaded!' : 'Export my data'}</span>
                    {exportSuccess && <CheckCircle2 size={14} className="text-emerald-400" />}
                </button>

                {/* Delete Account Button */}
                <button
                    onClick={() => setDeleteModalOpen(true)}
                    className="flex-1 flex items-center justify-center gap-2.5 p-4 rounded-2xl bg-danger/10 hover:bg-danger/20 border border-danger/30 text-danger font-bold text-xs transition-all"
                >
                    <Trash2 size={16} />
                    <span>Delete Account & Data (GDPR Art. 17)</span>
                </button>
            </div>

            {/* Delete Account Modal */}
            <AnimatePresence>
                {deleteModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="w-full max-w-md bg-bg-secondary border border-danger/40 rounded-[2rem] p-6 space-y-6 shadow-2xl"
                        >
                            <div className="flex items-center gap-3 text-danger">
                                <div className="w-10 h-10 rounded-2xl bg-danger/20 border border-danger/30 flex items-center justify-center">
                                    <AlertTriangle size={20} />
                                </div>
                                <div>
                                    <h4 className="font-display font-bold text-lg text-white">Permanently Delete Account</h4>
                                    <p className="text-xs text-danger/80">Right to Erasure (GDPR Art. 17)</p>
                                </div>
                            </div>

                            <div className="space-y-3 text-xs text-text-muted leading-relaxed bg-black/40 p-4 rounded-2xl border border-white/5">
                                <p className="font-bold text-white">This action cannot be undone.</p>
                                <ul className="list-disc pl-4 space-y-1">
                                    <li>Your account and profile will be wiped immediately.</li>
                                    <li>All companion settings, memories, and photos will be permanently deleted.</li>
                                    <li>All conversation transcripts will be erased from PostgreSQL storage.</li>
                                </ul>
                            </div>

                            {deleteError && (
                                <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs">
                                    {deleteError}
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-[11px] font-bold uppercase tracking-wider text-text-muted block">
                                    Type <span className="text-danger font-black">DELETE</span> to confirm:
                                </label>
                                <input
                                    type="text"
                                    value={confirmText}
                                    onChange={(e) => setConfirmText(e.target.value)}
                                    placeholder="DELETE"
                                    className="w-full bg-black/50 border border-border/30 rounded-xl px-4 py-3 text-xs text-white uppercase font-mono tracking-widest focus:outline-none focus:border-danger/60"
                                />
                            </div>

                            <div className="flex items-center gap-3 pt-2">
                                <button
                                    onClick={() => {
                                        setDeleteModalOpen(false);
                                        setConfirmText('');
                                        setDeleteError(null);
                                    }}
                                    disabled={deleting}
                                    className="flex-1 py-3 px-4 rounded-xl bg-surface hover:bg-surface/80 border border-border/20 text-xs font-bold text-text-primary transition-colors"
                                >
                                    Cancel
                                </button>

                                <button
                                    onClick={handleDeleteAccount}
                                    disabled={deleting || confirmText.toUpperCase() !== 'DELETE'}
                                    className="flex-1 py-3 px-4 rounded-xl bg-danger hover:bg-danger/90 text-white text-xs font-bold transition-all disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center gap-2"
                                >
                                    {deleting ? 'Erasing Data...' : 'Confirm Deletion'}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </section>
    );
}
