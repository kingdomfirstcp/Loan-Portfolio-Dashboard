import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, RefreshCw, Trash2, X } from 'lucide-react';
import {
  BranchName,
  DataQualityWarning,
  PRODUCT_ORDER,
  ProductCategory,
  UnresolvedSheetPrompt,
} from '../types/portfolio';
import { DEFAULT_OFFICER_BRANCHES, officerKey } from '../lib/portfolioAnalytics';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  branchMap: Record<string, BranchName>;
  officersInData: string[];
  onSave: (nextMap: Record<string, BranchName>) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  branchMap,
  officersInData,
  onSave,
}) => {
  const allKeys = Array.from(
    new Set([
      ...Object.keys(DEFAULT_OFFICER_BRANCHES),
      ...Object.keys(branchMap),
      ...officersInData.map(officerKey).filter(Boolean),
    ])
  ).sort();

  const [draft, setDraft] = useState<Record<string, BranchName>>(() => {
    const init: Record<string, BranchName> = {};
    for (const k of allKeys) {
      init[k] = branchMap[k] || 'Unassigned';
    }
    return init;
  });

  if (!open) return null;

  const displayName = (key: string) => {
    const match = officersInData.find((name) => officerKey(name) === key);
    if (match) return match;
    return `${key.charAt(0).toUpperCase()}${key.slice(1)} (preset)`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-lg rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Officer-to-Branch Attribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Saved locally in your browser. Controls Blantyre and Lilongwe rollups across all pages.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[60vh] overflow-y-auto space-y-3">
          {allKeys.map((key) => (
            <div
              key={key}
              className="flex items-center justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0"
            >
              <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {displayName(key)}
              </div>
              <select
                value={draft[key] || branchMap[key] || 'Unassigned'}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    [key]: e.target.value as BranchName,
                  }))
                }
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="Blantyre">Blantyre</option>
                <option value="Lilongwe">Lilongwe</option>
                <option value="Unassigned">Unassigned</option>
              </select>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={() => setDraft({ ...DEFAULT_OFFICER_BRANCHES })}
            className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
          >
            Restore Defaults
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave({ ...branchMap, ...draft });
                onClose();
              }}
              className="px-3.5 py-1.5 rounded-md bg-[#521878] hover:bg-[#642091] text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              Save Mapping
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ProductAssignmentModalProps {
  prompts: UnresolvedSheetPrompt[];
  onApply: (resolved: UnresolvedSheetPrompt[]) => void;
  onCancel: () => void;
}

export const ProductAssignmentModal: React.FC<ProductAssignmentModalProps> = ({
  prompts,
  onApply,
  onCancel,
}) => {
  const [items, setItems] = useState<UnresolvedSheetPrompt[]>(prompts);

  if (!prompts.length) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-xl rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Assign Product to Unclassified Sheets
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            These uploaded worksheets had no product column and their file/sheet names did not match a standard product.
          </p>
        </div>
        <div className="p-5 max-h-[60vh] overflow-y-auto space-y-3">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
            >
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {item.fileName} — {item.sheetName}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {item.rowCount.toLocaleString()} rows
                </div>
              </div>
              <select
                value={item.selectedProduct}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...item, selectedProduct: e.target.value as ProductCategory };
                  setItems(next);
                }}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
              >
                {PRODUCT_ORDER.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Cancel Import
          </button>
          <button
            type="button"
            onClick={() => onApply(items)}
            className="px-3.5 py-1.5 rounded-md bg-[#521878] hover:bg-[#642091] text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            Complete Import
          </button>
        </div>
      </div>
    </div>
  );
};

interface DataQualityDrawerProps {
  open: boolean;
  onClose: () => void;
  warnings: DataQualityWarning[];
  parseNotes: string[];
  filesLoaded: string[];
  cachedAt?: string | null;
  onRemoveFile?: (fileName: string) => void;
  onClearAndRefresh?: () => void;
}

export const DataQualityDrawer: React.FC<DataQualityDrawerProps> = ({
  open,
  onClose,
  warnings,
  parseNotes,
  filesLoaded,
  cachedAt,
  onRemoveFile,
  onClearAndRefresh,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Data Quality & Ingestion Audit
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Local browser validation and cross-report reconciliation notes
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close data quality drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex-1 overflow-y-auto space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Loaded Sources ({filesLoaded.length})
              </div>
              {onClearAndRefresh && filesLoaded.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onClearAndRefresh();
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-[11px] font-medium whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  Clear All &amp; Refresh
                </button>
              )}
            </div>
            {cachedAt && (
              <div className="mb-2 text-[11px] text-emerald-700 dark:text-emerald-400">
                Cached locally in browser ({new Date(cachedAt).toLocaleString()}) — click trash or Clear All &amp; Refresh after review.
              </div>
            )}
            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 font-mono">
              {filesLoaded.map((f) => (
                <li
                  key={f}
                  className="flex items-center justify-between gap-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{f}</span>
                  </div>
                  {onRemoveFile && (
                    <button
                      type="button"
                      onClick={() => onRemoveFile(f)}
                      className="p-1 rounded-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shrink-0"
                      title={`Delete ${f}`}
                      aria-label={`Delete ${f}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {parseNotes.length > 0 && (
              <div className="mt-2.5 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                {parseNotes.map((n, i) => (
                  <div key={i}>{n}</div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Audit Findings ({warnings.length})
            </div>
            {warnings.length === 0 ? (
              <div className="text-sm text-emerald-700 dark:text-emerald-400">
                No reconciliation gaps or attribution warnings detected.
              </div>
            ) : (
              <div className="space-y-3">
                {warnings.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/70 dark:bg-slate-950/40"
                  >
                    <div className="flex items-start gap-2">
                      {w.severity === 'warning' || w.severity === 'critical' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      ) : (
                        <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {w.title}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                          {w.detail}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
