"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibleDialog } from "@/components/accessible-dialog";
import { useToast } from "@/components/toast-provider";
import { DraftRecoveryNotice } from "@/components/draft-recovery-notice";
import { useEditorDraft, useUnsavedChanges } from "@/components/use-editor-draft";
import { PolicyMarkdown } from "@/components/policy-markdown";
import {
  hasMeaningfulPolicyContent,
  POLICY_DOCUMENTS,
  type PolicyDocumentKey,
  type StoredPolicyDocument,
} from "@/lib/policy-definitions";

type PolicyDocumentsResponse = {
  canEditPolicies: boolean;
  storageAvailable: boolean;
  documents: Record<PolicyDocumentKey, StoredPolicyDocument>;
};

type PolicyEditorProps = {
  enabled: boolean;
};

type ActiveStage = "closed" | "selection" | "loading" | "editor";
type WorkspaceView = "split" | "source" | "preview";
type SplitRatio = "source-wide" | "balanced" | "preview-wide";

type SelectionState = {
  stage: ActiveStage;
  documentKey: PolicyDocumentKey | null;
};

const secondaryButton = "directory-action justify-center text-sm";
const primaryButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-deepforest-700 px-4 text-sm font-semibold text-white transition-colors enabled:hover:bg-deepforest-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deepforest-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-deepforest-200 dark:text-deepforest-900 dark:enabled:hover:bg-deepforest-100";

const MARKDOWN_SNIPPETS = {
  heading1: { label: "H1", snippet: "# Heading 1\n" },
  heading2: { label: "H2", snippet: "## Heading 2\n" },
  heading3: { label: "H3", snippet: "### Heading 3\n" },
  bold: { label: "Bold", snippet: "**bold text**" },
  italic: { label: "Italic", snippet: "*italic text*" },
  bullet: { label: "List", snippet: "- First item\n- Second item\n" },
  ordered: { label: "Numbered", snippet: "1. First item\n2. Second item\n" },
  link: { label: "Link", snippet: "[Link text](https://example.com)" },
  quote: { label: "Quote", snippet: "> A quote or citation\n" },
  code: { label: "Code", snippet: "```\nconst example = true;\n```" },
  table: {
    label: "Table",
    snippet: "| Column 1 | Column 2 |\n| --- | --- |\n| Cell 1 | Cell 2 |\n",
  },
  callout: {
    label: "Callout",
    snippet: "> [!NOTE]\n> Callout title or summary.\n> Additional detail goes here.\n",
  },
} as const;

function normalizeMarkdown(markdown: string): string {
  return markdown.replace(/\r\n/g, "\n").trim();
}

function getMeaningfulMarkdown(markdown: string): boolean {
  return hasMeaningfulPolicyContent(normalizeMarkdown(markdown));
}

function buildInsertResult(current: string, start: number, end: number, insert: string, selectionOffset?: [number, number]) {
  const nextValue = `${current.slice(0, start)}${insert}${current.slice(end)}`;
  const cursorStart = start + (selectionOffset?.[0] ?? insert.length);
  const cursorEnd = start + (selectionOffset?.[1] ?? insert.length);
  return { nextValue, cursorStart, cursorEnd };
}

export function PolicyEditor({ enabled }: PolicyEditorProps) {
  const [selection, setSelection] = useState<SelectionState>({ stage: "closed", documentKey: null });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [availableDocuments, setAvailableDocuments] = useState<Record<PolicyDocumentKey, StoredPolicyDocument> | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<StoredPolicyDocument | null>(null);
  const [markdown, setMarkdown] = useState("");
  const [originalMarkdown, setOriginalMarkdown] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [originalEffectiveDate, setOriginalEffectiveDate] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>("split");
  const [splitRatio, setSplitRatio] = useState<SplitRatio>("balanced");
  const loadingRequest = useRef<AbortController | null>(null);
  const stageHeading = useRef<HTMLHeadingElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const { toast } = useToast();

  useEffect(() => () => loadingRequest.current?.abort(), []);

  const isDirty = useMemo(() => normalizeMarkdown(markdown) !== normalizeMarkdown(originalMarkdown) || effectiveDate.trim() !== originalEffectiveDate.trim(), [markdown, originalMarkdown, effectiveDate, originalEffectiveDate]);
  const draft = useEditorDraft({
    name: "policy:" + (selection.documentKey ?? ""), active: enabled && selection.stage === "editor",
    value: { markdown, effectiveDate }, dirty: isDirty,
    validate: (value): value is { markdown: string; effectiveDate: string } => Boolean(value && typeof value === "object" && typeof (value as Record<string, unknown>).markdown === "string" && typeof (value as Record<string, unknown>).effectiveDate === "string"),
  });
  useUnsavedChanges(enabled && selection.stage === "editor" && isDirty);
  const canSave = storageAvailable && !isSaving && getMeaningfulMarkdown(markdown) && Boolean(effectiveDate.trim()) && effectiveDate.trim().length <= 200;
  const workspaceGridClass = workspaceView !== "split"
    ? "grid-cols-1"
    : splitRatio === "source-wide"
      ? "grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      : splitRatio === "preview-wide"
        ? "grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        : "grid-cols-1 lg:grid-cols-2";

  useEffect(() => {
    if (selection.stage !== "selection") return;
    const controller = new AbortController();

    async function loadDocuments() {
      try {
        const response = await fetch("/api/admin/policies", { signal: controller.signal });
        if (!response.ok) {
          throw new Error(await response.text());
        }

        const data = (await response.json()) as PolicyDocumentsResponse;
        if (controller.signal.aborted) return;

        setStorageAvailable(Boolean(data.storageAvailable));
        setAvailableDocuments(data.documents);
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = (error as Error).message || "Unable to load policy documents.";
        setFetchError(message);
      }
    }

    void loadDocuments();

    return () => controller.abort();
  }, [selection.stage]);

  useEffect(() => {
    if (selection.stage !== "loading" && selection.stage !== "editor") return;
    const frame = requestAnimationFrame(() => stageHeading.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [selection.stage]);

  async function openPolicyEditor(key: PolicyDocumentKey) {
    loadingRequest.current?.abort();
    const controller = new AbortController();
    loadingRequest.current = controller;
    setSelection({ stage: "loading", documentKey: key });
    setFetchError(null);

    try {
      const response = await fetch("/api/admin/policies", { signal: controller.signal });
      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = (await response.json()) as PolicyDocumentsResponse;
      if (controller.signal.aborted) return;
      setAvailableDocuments(data.documents);
      const document = data.documents[key];

      if (!document) {
        throw new Error("Policy document not found.");
      }

      setStorageAvailable(Boolean(data.storageAvailable));
      setSelectedDocument(document);
      setMarkdown(document.markdown);
      setOriginalMarkdown(document.markdown);
      setEffectiveDate(document.effectiveDate);
      setOriginalEffectiveDate(document.effectiveDate);
      setSelection({ stage: "editor", documentKey: key });
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = (error as Error).message || "Unable to load policy document.";
      setFetchError(message);
      setSelection({ stage: "selection", documentKey: null });
      toast({ title: "Unable to open policy editor", description: message, variant: "error" });
    } finally {
      if (loadingRequest.current === controller) loadingRequest.current = null;
    }
  }

  function closeSelectionDialog() {
    loadingRequest.current?.abort();
    setSelection({ stage: "closed", documentKey: null });
    setFetchError(null);
  }

  function requestCloseEditor() {
    if (isSaving) return;
    if (isDirty) {
      setConfirmOpen(true);
      return;
    }

    resetEditorState();
  }

  function resetEditorState() {
    setSelection({ stage: "closed", documentKey: null });
    setSelectedDocument(null);
    setMarkdown("");
    setOriginalMarkdown("");
    setEffectiveDate("");
    setOriginalEffectiveDate("");
    setIsSaving(false);
    setFetchError(null);
    setConfirmOpen(false);
    setIsFullscreen(false);
    setWorkspaceView("split");
    setSplitRatio("balanced");
  }

  function insertSnippet(snippet: string, selectionOffset?: [number, number]) {
    const input = textareaRef.current;
    if (!input) {
      setMarkdown((current) => `${current}${snippet}`);
      return;
    }

    const start = input.selectionStart ?? markdown.length;
    const end = input.selectionEnd ?? markdown.length;
    const { nextValue, cursorStart, cursorEnd } = buildInsertResult(markdown, start, end, snippet, selectionOffset);
    setMarkdown(nextValue);

    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(cursorStart, cursorEnd);
    });
  }

  function wrapSelection(before: string, after = before, placeholder = "text") {
    const input = textareaRef.current;
    if (!input) {
      setMarkdown((current) => `${current}${before}${placeholder}${after}`);
      return;
    }

    const start = input.selectionStart ?? markdown.length;
    const end = input.selectionEnd ?? markdown.length;
    const selected = markdown.slice(start, end) || placeholder;
    const insert = `${before}${selected}${after}`;
    const { nextValue, cursorStart, cursorEnd } = buildInsertResult(markdown, start, end, insert, [
      before.length,
      before.length + selected.length,
    ]);
    setMarkdown(nextValue);

    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(cursorStart, cursorEnd);
    });
  }

  async function saveDocument() {
    if (isSaving) return;
    if (!selectedDocument) {
      return;
    }

    if (!storageAvailable) {
      toast({
        title: "Storage unavailable",
        description: "Database storage is required before policy changes can be saved.",
        variant: "error",
      });
      return;
    }

    if (!getMeaningfulMarkdown(markdown)) {
      toast({
        title: "Policy content is empty",
        description: "Add text before saving this document.",
        variant: "error",
      });
      return;
    }

    if (!effectiveDate.trim() || effectiveDate.trim().length > 200) {
      toast({ title: "Enter an effective date", description: "Use between 1 and 200 characters.", variant: "error" });
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch("/api/admin/policies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentKey: selectedDocument.key, markdown, effectiveDate: effectiveDate.trim() }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = (await response.json()) as { document?: StoredPolicyDocument };
      const savedDocument = data.document ?? selectedDocument;
      setSelectedDocument(savedDocument);
      setOriginalMarkdown(markdown);
      toast({
        title: `${savedDocument.label} saved`,
        description: "The updated policy content is now live.",
        variant: "success",
      });
      draft.clear();
      resetEditorState();
    } catch (error) {
      const message = (error as Error).message || "Unable to save policy document.";
      toast({ title: "Unable to save policy document", description: message, variant: "error" });
    } finally {
      setIsSaving(false);
    }
  }

  function confirmDiscard() {
    draft.clear();
    resetEditorState();
  }

  if (!enabled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setSelection({ stage: "selection", documentKey: null })}
        className={primaryButton}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 3h9l3 3v15H6z"/><path d="M14 3v4h4M9 11h6M9 15h6"/></svg>
        Open policy editor
      </button>

      <AccessibleDialog
        open={selection.stage !== "closed"}
        onClose={selection.stage === "editor" ? requestCloseEditor : closeSelectionDialog}
        ariaLabel={selection.stage === "editor" ? `Edit ${selectedDocument?.label ?? "policy"}` : selection.stage === "loading" ? "Loading policy editor" : "Choose a policy document to edit"}
        animated={false}
        onKeyDown={event => {
          if (event.key === "Escape" && isFullscreen) {
            event.preventDefault();
            setIsFullscreen(false);
          }
        }}
        backdropClassName="bg-slate-950/65"
        zIndexClassName={isFullscreen ? "z-[140] !px-0" : "z-[140]"}
        panelClassName={selection.stage === "editor"
          ? isFullscreen
            ? "flex h-dvh w-full flex-col overflow-hidden bg-white"
            : "panel flex h-[calc(100dvh-2rem)] w-full max-w-7xl flex-col overflow-hidden"
          : "panel max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto"}
      >
        {selection.stage === "selection" && (
          <>
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-5 dark:border-slate-800 sm:px-6">
              <div>
                <h3 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">Choose a document</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Open a policy to edit its source and preview the published layout.</p>
              </div>
              <button
                type="button"
                onClick={closeSelectionDialog}
                className={`${secondaryButton} w-11`}
                aria-label="Close policy selection"
              >
                ×
              </button>
            </div>

            <ul className="m-5 divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800 sm:m-6">
              {(Object.keys(POLICY_DOCUMENTS) as PolicyDocumentKey[]).map((key) => {
                const definition = POLICY_DOCUMENTS[key];
                const document = availableDocuments?.[key];
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => void openPolicyEditor(key)}
                      className="flex w-full items-center justify-between gap-3 rounded-md px-4 py-4 text-left transition-colors hover:bg-deepforest-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-deepforest-500 dark:hover:bg-slate-800"
                    >
                      <span className="min-w-0 space-y-1">
                        <span className="block font-semibold text-deepforest-800 dark:text-deepforest-100">{definition.title}</span>
                        <span className="block text-xs leading-5 text-slate-600 dark:text-slate-300">
                          {document?.updatedAt
                            ? `Last updated ${new Date(document.updatedAt).toLocaleDateString()}`
                            : document ? "No saved revision yet" : definition.route}
                        </span>
                      </span>
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-deepforest-700 dark:text-deepforest-200" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>
                    </button>
                  </li>
                );
              })}
            </ul>

            {fetchError ? (
              <div role="alert" className="mx-5 mb-5 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-100 sm:mx-6 sm:mb-6">
                {fetchError}
              </div>
            ) : null}
          </>
        )}

        {selection.stage === "loading" && selection.documentKey && (
          <div className="space-y-5 px-5 py-6 sm:px-6">
            <h3 ref={stageHeading} tabIndex={-1} className="policy-stage-heading font-serif text-2xl font-semibold tracking-tight">Opening {POLICY_DOCUMENTS[selection.documentKey].label}</h3>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
                <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border-2 border-deepforest-200 border-t-deepforest-700 motion-safe:animate-spin dark:border-deepforest-700 dark:border-t-deepforest-200" />
                Loading the policy editor…
              </p>
              <button type="button" onClick={closeSelectionDialog} className={secondaryButton}>Cancel</button>
            </div>
          </div>
        )}

        {selection.stage === "editor" && selectedDocument && (
          <>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 dark:border-slate-800 sm:px-6">
              <div>
                <h3 ref={stageHeading} tabIndex={-1} className="policy-stage-heading font-serif text-2xl font-semibold tracking-tight sm:text-3xl">{selectedDocument.title}</h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Saving publishes changes to the public policy.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFullscreen((current) => !current)}
                  className={secondaryButton}
                  aria-label={isFullscreen ? "Exit full screen" : "Open full screen"}
                  aria-pressed={isFullscreen}
                  title={isFullscreen ? "Exit full screen" : "Open full screen"}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {isFullscreen ? <><path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"/></> : <><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/></>}
                  </svg>
                  <span className="hidden sm:inline">{isFullscreen ? "Exit full screen" : "Full screen"}</span>
                </button>
                <button
                  type="button"
                  onClick={requestCloseEditor}
                  disabled={isSaving}
                  className={`${secondaryButton} disabled:opacity-50`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void saveDocument()}
                  disabled={!canSave}
                  className={primaryButton}
                >
                  {isSaving ? (
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 motion-safe:animate-spin" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 12a9 9 0 1 1-3.3-6.9" />
                    </svg>
                  ) : null}
                  {isSaving ? "Saving…" : "Save"}
                </button>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              {draft.recovered && <div className="shrink-0 px-5 pt-3"><DraftRecoveryNotice onRestore={() => { if (isDirty && !window.confirm("Replace your current edits with the recovered draft?")) return; const recovered = draft.recovered; if (recovered) { setMarkdown(recovered.markdown); setEffectiveDate(recovered.effectiveDate); draft.clear(); } }} onDiscard={draft.clear} /></div>}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
                <div role="group" className="flex flex-wrap items-center gap-2" aria-label="Markdown formatting tools">
                  {Object.entries(MARKDOWN_SNIPPETS).map(([key, value]) => (
                    <button
                      key={key}
                      disabled={isSaving}
                      type="button"
                      onClick={() => {
                        switch (key) {
                          case "bold":
                            wrapSelection("**");
                            break;
                          case "italic":
                            wrapSelection("*");
                            break;
                          case "link":
                            wrapSelection("[", "](https://example.com)", "Link text");
                            break;
                          case "quote":
                            insertSnippet(`${value.snippet}`);
                            break;
                          default:
                            insertSnippet(`${value.snippet}\n`);
                            break;
                        }
                      }}
                      className="min-h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-deepforest-500 hover:text-deepforest-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-deepforest-500 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:border-deepforest-300 dark:hover:text-deepforest-100"
                      title={value.label}
                    >
                      {value.label}
                    </button>
                  ))}
                </div>
                <div role="group" className="flex flex-wrap items-center gap-2" aria-label="Workspace controls">
                  <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700">
                    {([['source', 'Write'], ['split', 'Split'], ['preview', 'Preview']] as const).map(([value, label]) => (
                      <button key={value} type="button" onClick={() => setWorkspaceView(value)} aria-pressed={workspaceView === value} className={`min-h-9 rounded px-3 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-deepforest-500 ${workspaceView === value ? "bg-deepforest-50 text-deepforest-800 dark:bg-deepforest-200 dark:text-deepforest-900" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}>{label}</button>
                    ))}
                  </div>
                  {workspaceView === "split" && (
                    <select value={splitRatio} onChange={(event) => setSplitRatio(event.target.value as SplitRatio)} aria-label="Adjust editor pane sizes" className="hidden min-h-10 rounded-md border border-slate-200 bg-white pl-3 text-xs font-semibold text-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-deepforest-500 dark:border-slate-700 dark:text-slate-300 lg:block">
                      <option value="source-wide">More writing space</option>
                      <option value="balanced">Equal panes</option>
                      <option value="preview-wide">Larger preview</option>
                    </select>
                  )}
                </div>
              </div>

              <div className="shrink-0 border-b border-slate-200 px-4 py-3 dark:border-slate-800 sm:px-6">
                <label htmlFor="policy-effective-date" className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Effective date</label>
                <input disabled={isSaving} id="policy-effective-date" type="text" value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value)} maxLength={200} required aria-describedby="policy-effective-date-help" className="mt-1 min-h-10 w-full max-w-md rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
                <p id="policy-effective-date-help" className="mt-1 text-xs text-slate-600 dark:text-slate-300">Shown below Last updated on the public policy. For example: March 10, 2026.</p>
              </div>
              <div className={`grid min-h-64 flex-1 auto-rows-max lg:auto-rows-fr ${workspaceGridClass}`}>
                {workspaceView !== "preview" && <div className={`flex min-h-0 min-w-0 flex-col bg-slate-50 dark:bg-slate-900 ${workspaceView === "split" ? "border-b border-slate-200 dark:border-slate-800 lg:border-b-0 lg:border-r" : ""}`}>
                  <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                    <label htmlFor="policy-markdown-source" className="text-sm font-semibold">Markdown source</label>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{markdown.trim().split(/\n+/).length} lines</p>
                  </div>
                  <textarea
                    disabled={isSaving}
                    id="policy-markdown-source"
                    ref={textareaRef}
                    value={markdown}
                    onChange={(event) => setMarkdown(event.target.value)}
                    spellCheck
                    className="min-h-64 flex-1 resize-none bg-transparent p-5 font-mono text-sm leading-6 text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-deepforest-500 placeholder:text-slate-400 dark:text-slate-100 lg:min-h-0"
                    placeholder="Write the policy in Markdown..."
                  />
                </div>}

                {workspaceView !== "source" && <div className="flex min-h-0 min-w-0 flex-col">
                  <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                    <p className="text-sm font-semibold">Live preview</p>
                  </div>
                  <div className="max-h-[30rem] min-h-64 flex-1 overflow-auto px-5 py-6 sm:px-8 lg:max-h-none lg:min-h-0">
                    <article className="mx-auto max-w-3xl space-y-5 [overflow-wrap:anywhere]">
                      <p className="text-sm text-slate-600 dark:text-slate-300">Last updated: {selectedDocument.updatedAt ? new Date(selectedDocument.updatedAt).toLocaleDateString() : "Default copy"}</p>
                      <p className="text-sm font-bold"><strong>Effective date: {effectiveDate}</strong></p>
                      <PolicyMarkdown markdown={markdown} className="space-y-4" />
                    </article>
                  </div>
                </div>}
              </div>

            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300 sm:px-6">
              <div className="flex flex-wrap items-center gap-3">
                {!storageAvailable && <span className="text-amber-800 dark:text-amber-300">Publishing unavailable</span>}
                {selectedDocument.updatedAt ? <span>Last saved: {new Date(selectedDocument.updatedAt).toLocaleString()}</span> : <span>Using default content</span>}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span role="status">{draft.storageFailed ? "Draft recovery unavailable in this browser" : isDirty ? "Unsaved edits · Draft kept in this tab" : "No unsaved changes"}</span>
                {!getMeaningfulMarkdown(markdown) ? <span className="text-rose-600 dark:text-rose-400">Document cannot be empty</span> : null}
              </div>
            </div>
          </>
        )}
      </AccessibleDialog>
      <AccessibleDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        ariaLabel="Discard unsaved policy changes"
        role="alertdialog"
        animated={false}
        zIndexClassName="z-[150]"
        backdropClassName="bg-slate-950/65"
        panelClassName="panel w-full max-w-md p-5 sm:p-6"
      >
        <h3 className="font-serif text-2xl font-semibold tracking-tight">Discard unsaved changes?</h3>
        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
          Closing now will discard your content and effective date changes for this policy document.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            data-dialog-autofocus
            onClick={() => setConfirmOpen(false)}
            className={secondaryButton}
          >
            Keep editing
          </button>
          <button
            type="button"
            onClick={confirmDiscard}
            className="min-h-11 rounded-md bg-rose-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-rose-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
          >
            Discard changes
          </button>
        </div>
      </AccessibleDialog>
    </>
  );
}
