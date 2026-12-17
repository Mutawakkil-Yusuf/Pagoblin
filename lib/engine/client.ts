"use client";

/**
 * Job client: wraps every engine worker with the job contract
 *   { id, input, onProgress(p, label), signal }
 * Workers run one job each and are terminated afterwards, which guarantees
 * WASM memory (Ghostscript) is fully released even after failed trials.
 * Errors are classified so tools can show calm, specific copy.
 */
import * as Comlink from "comlink";
import { protectArgs, repairArgs, unlockArgs } from "./impl/qpdf";
import { toast } from "@/lib/store/toasts";
import type {
  CompressInput,
  CompressOutput,
  FormFillInput,
  FormFillOutput,
  FormInspectInput,
  FormInspectOutput,
  ImageToPdfInput,
  ImageToPdfOutput,
  MergeInput,
  MergeOutput,
  OrganizeInput,
  OrganizeOutput,
  PdfCompareInput,
  PdfCompareOutput,
  PdfData,
  PdfInfoOutput,
  PdfInspectInput,
  PdfInspectOutput,
  PdfMetadataInput,
  PdfMetadataOutput,
  PdfMetadataWriteInput,
  PdfMetadataWriteOutput,
  PdfSanitizeInput,
  PdfSanitizeOutput,
  PdfTextInput,
  PdfTextOutput,
  PdfVerifyInput,
  PdfVerifyOutput,
  PdfToImageInput,
  PdfToImageOutput,
  ProtectInput,
  RedactInput,
  RedactOutput,
  RotateInput,
  RotateOutput,
  SecurityOutput,
  SignPlaceInput,
  SignPlaceOutput,
  SplitInput,
  SplitOutput,
  TextToPdfInput,
  TextToPdfOutput,
  ThumbsInput,
  ThumbsOutput,
  UnlockInput,
  AnnotateInput,
  AnnotateOutput,
  CropInput,
  CropOutput,
  FindTextInput,
  FindTextOutput,
  FinishInput,
  FinishOutput,
  ImposeInput,
  ImposeOutput,
  OutlineInput,
  OutlineOutput,
  RepairInput,
} from "./types";

export class CancelledError extends Error {
  constructor() {
    super("cancelled");
    this.name = "CancelledError";
  }
}

export class EngineError extends Error {
  code: "password" | "oom" | "failed" | "stale";
  constructor(code: "password" | "oom" | "failed" | "stale", detail?: unknown, raw?: Error) {
    super(
      raw && raw.message
        ? raw.message
        : typeof detail === "string"
          ? detail
          : "Something went wrong. Try again.",
    );
    this.code = code;
  }
}

/** The open tab is running chunks from an older build. Offer the only fix. */
function promptReload() {
  toast.action(
    "Bifolium updated. Reload to keep your tools working.",
    { label: "Reload", onClick: () => window.location.reload() },
    60_000,
  );
}

export type JobOptions = {
  onProgress?: (p: number, label?: string) => void;
  /** Aborting asks the worker to stop at its next checkpoint, then terminates it. */
  signal?: AbortSignal;
  /**
   * No-progress watchdog: if the worker emits nothing for this long it is
   * terminated and the job fails. A damaged PDF can spin pdf.js forever in
   * xref recovery; without this the tool (and its Cancel button, whose
   * message the stuck worker never reads) hangs on "0%" indefinitely.
   * Defaults to 180s; quick probe jobs pass a shorter value.
   */
  idleTimeoutMs?: number;
};

export type JobRunner<I, O> = (input: I, opts?: JobOptions) => Promise<O>;

type AnyApi = {
  run: (envelope: unknown, onProgress: (p: number, label?: string) => void) => Promise<unknown>;
  cancel: () => void;
};

/**
 * Spawn a fresh worker per job, terminate after. Each call site passes a
 * factory whose body contains the literal `new Worker(new URL(...))` —
 * webpack needs that literal expression to statically extract the chunk.
 */
function makeJobRunner<I, O>(makeWorker: () => Worker, kind: string): JobRunner<I, O> {
  return async (input, { onProgress, signal, idleTimeoutMs } = {}) => {
    const worker = makeWorker();
    if (signal?.aborted) {
      try {
        worker.terminate();
      } catch {
        /* ignore */
      }
      throw new CancelledError();
    }
    const api = Comlink.wrap<Comlink.Remote<AnyApi>>(worker);
    // A missing worker chunk (an old page left open across a deploy) or a
    // worker that dies before Comlink is ready would otherwise leave the job
    // pending forever. Fail fast and say what to do about it.
    let settled = false;
    let rejectEarly: ((e: Error) => void) | null = null;
    const earlyFailure = new Promise<never>((_, reject) => {
      rejectEarly = (e) => {
        if (!settled) reject(e);
      };
    });
    earlyFailure.catch(() => {});
    const staleError = () =>
      new EngineError("stale", "Bifolium updated in the background. Reload the page to keep going.");
    const onWorkerError = (event: ErrorEvent) => {
      const detail = event.message || "";
      if (/load|fetch|import|404|mime/i.test(detail)) rejectEarly?.(staleError());
      else rejectEarly?.(new EngineError("failed", detail || "The tool did not start. Try again."));
    };
    const onMessageError = () => rejectEarly?.(staleError());
    worker.addEventListener("error", onWorkerError);
    worker.addEventListener("messageerror", onMessageError);
    // No-progress watchdog (see JobOptions.idleTimeoutMs). Terminating the
    // worker is the only way out of a synchronous infinite loop in there.
    const idleMs = idleTimeoutMs ?? 180_000;
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    const armWatchdog = () => {
      if (watchdog) clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        try {
          worker.terminate();
        } catch {
          /* ignore */
        }
        rejectEarly?.(
          new EngineError("failed", "That took too long. The file may be damaged, or too large for this device."),
        );
      }, idleMs);
    };
    armWatchdog();
    const progressProxy = Comlink.proxy((p: number, label?: string) => {
      armWatchdog();
      onProgress?.(p, label);
    });
    const askCancel = () => {
      try {
        void Promise.resolve(api.cancel()).catch(() => {});
      } catch {
        /* worker may already be gone */
      }
    };
    signal?.addEventListener("abort", askCancel, { once: true });
    try {
      const result = (await Promise.race([api.run({ kind, input }, progressProxy), earlyFailure])) as O;
      if (signal?.aborted) throw new CancelledError();
      return result;
    } catch (err) {
      const raw = err instanceof Error ? err : undefined;
      const msg = raw ? raw.message : String(err);
      if (signal?.aborted) throw new CancelledError();
      console.error("[pagoblin job failed]", kind, err);
      if (raw?.name === "CancelledError" || msg.includes("canceled by job")) throw new CancelledError();
      if (err instanceof EngineError && err.code === "stale") {
        promptReload();
        throw err;
      }
      // Comlink stacks arrive as string "Error: <msg>" sometimes.
      if (/password|encrypt/i.test(msg)) throw new EngineError("password", undefined, raw);
      if (/out of memory|Array buffer allocation|RangeError|allocation/i.test(msg)) throw new EngineError("oom", undefined, raw);
      throw new EngineError("failed", undefined, raw);
    } finally {
      settled = true;
      if (watchdog) clearTimeout(watchdog);
      signal?.removeEventListener("abort", askCancel);
      worker.removeEventListener("error", onWorkerError);
      worker.removeEventListener("messageerror", onMessageError);
      try {
        worker.terminate();
      } catch {
        /* ignore */
      }
    }
  };
}

const mkMerge = (): Worker => new Worker(new URL("./workers/merge.worker.ts", import.meta.url), { type: "module" });
const mkSplit = (): Worker => new Worker(new URL("./workers/split.worker.ts", import.meta.url), { type: "module" });
const mkCompress = (): Worker => new Worker(new URL("./workers/compress.worker.ts", import.meta.url), { type: "module" });
const mkConvert = (): Worker => new Worker(new URL("./workers/convert.worker.ts", import.meta.url), { type: "module" });
const mkPdfTool = (): Worker => new Worker(new URL("./workers/pdf-tool.worker.ts", import.meta.url), { type: "module" });
const mkThumbs = (): Worker => new Worker(new URL("./workers/thumbs.worker.ts", import.meta.url), { type: "module" });
const mkOrganize = (): Worker => new Worker(new URL("./workers/organize.worker.ts", import.meta.url), { type: "module" });
const mkMetadata = (): Worker => new Worker(new URL("./workers/metadata.worker.ts", import.meta.url), { type: "module" });
const mkPdfText = (): Worker => new Worker(new URL("./workers/pdf-text.worker.ts", import.meta.url), { type: "module" });
const mkRedact = (): Worker => new Worker(new URL("./workers/redact.worker.ts", import.meta.url), { type: "module" });
const mkForms = (): Worker => new Worker(new URL("./workers/forms.worker.ts", import.meta.url), { type: "module" });
const mkVerify = (): Worker => new Worker(new URL("./workers/verify.worker.ts", import.meta.url), { type: "module" });

const mk = {
  merge: mkMerge,
  split: mkSplit,
  compress: mkCompress,
  convert: mkConvert,
  pdfTool: mkPdfTool,
  thumbs: mkThumbs,
  organize: mkOrganize,
  metadata: mkMetadata,
  pdfText: mkPdfText,
  redact: mkRedact,
  forms: mkForms,
  verify: mkVerify,
};
export const WORKERS = Object.keys(mk);

export const runMerge = makeJobRunner<MergeInput, MergeOutput>(mkMerge, "merge");
export const runSplit = makeJobRunner<SplitInput, SplitOutput>(mkSplit, "split");
export const runCompress = makeJobRunner<CompressInput, CompressOutput>(mkCompress, "compress");
export const runPdfToImage = makeJobRunner<PdfToImageInput, PdfToImageOutput>(mkConvert, "pdf-to-image");
export const runImageToPdf = makeJobRunner<ImageToPdfInput, ImageToPdfOutput>(mkConvert, "image-to-pdf");
export const runTextToPdf = makeJobRunner<TextToPdfInput, TextToPdfOutput>(mkConvert, "text-to-pdf");
export const runRotate = makeJobRunner<RotateInput, RotateOutput>(mkPdfTool, "rotate");
export const runSignPlace = makeJobRunner<SignPlaceInput, SignPlaceOutput>(mkPdfTool, "sign");
export const runPdfInfo = makeJobRunner<{ file: PdfData }, PdfInfoOutput>(mkThumbs, "info");
export const runThumbs = makeJobRunner<ThumbsInput, ThumbsOutput>(mkThumbs, "thumbs");
export const runOrganize = makeJobRunner<OrganizeInput, OrganizeOutput>(mkOrganize, "organize");
export const runMetadataRead = makeJobRunner<PdfMetadataInput, PdfMetadataOutput>(mkMetadata, "read");
export const runSanitizeInspect = makeJobRunner<PdfInspectInput, PdfInspectOutput>(mkMetadata, "inspect");
export const runMetadataWrite = makeJobRunner<PdfMetadataWriteInput, PdfMetadataWriteOutput>(mkMetadata, "write");
export const runSanitize = makeJobRunner<PdfSanitizeInput, PdfSanitizeOutput>(mkMetadata, "sanitize");
export const runPdfText = makeJobRunner<PdfTextInput, PdfTextOutput>(mkPdfText, "extract");
export const runRedact = makeJobRunner<RedactInput, RedactOutput>(mkRedact, "redact");
export const runFormInspect = makeJobRunner<FormInspectInput, FormInspectOutput>(mkForms, "inspect");
export const runFormFill = makeJobRunner<FormFillInput, FormFillOutput>(mkForms, "fill");
export const runVerify = makeJobRunner<PdfVerifyInput, PdfVerifyOutput>(mkVerify, "verify");
export const runCompare = makeJobRunner<PdfCompareInput, PdfCompareOutput>(mkVerify, "compare");
export const runFinish = makeJobRunner<FinishInput, FinishOutput>(mkPdfTool, "finish");
export const runCrop = makeJobRunner<CropInput, CropOutput>(mkPdfTool, "crop");
export const runImpose = makeJobRunner<ImposeInput, ImposeOutput>(mkPdfTool, "impose");
export const runAnnotate = makeJobRunner<AnnotateInput, AnnotateOutput>(mkPdfTool, "annotate");
export const runOutline = makeJobRunner<OutlineInput, OutlineOutput>(mkThumbs, "outline");
export const runFindText = makeJobRunner<FindTextInput, FindTextOutput>(mkThumbs, "find");

/* ---------- qpdf (protect / unlock) ---------- */
type QpdfReply = {
  ok: boolean;
  bytes?: Uint8Array;
  error?: string;
  progress?: boolean;
  label?: string;
  report?: string[];
};

type QpdfRequest = { mode: "protect" | "unlock" | "repair"; input: PdfData; args: string[] };

function bytesToBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}

/** qpdf runs in a small classic worker (public/qpdf-worker.js) so its WASM memory is released after each job. */
function runQpdf(request: QpdfRequest, opts: JobOptions = {}): Promise<SecurityOutput> {
  return new Promise((resolve, reject) => {
    const worker = new Worker("/qpdf-worker.js");
    let settled = false;
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    const armWatchdog = () => {
      if (watchdog) clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        finish(() =>
          reject(new EngineError("failed", "That took too long. The file may be damaged, or too large for this device.")),
        );
      }, opts.idleTimeoutMs ?? 180_000);
    };
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      if (watchdog) clearTimeout(watchdog);
      opts.signal?.removeEventListener("abort", onAbort);
      try {
        worker.terminate();
      } catch {
        /* ignore */
      }
      fn();
    };
    const onAbort = () => finish(() => reject(new CancelledError()));
    if (opts.signal?.aborted) {
      finish(() => reject(new CancelledError()));
      return;
    }
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    armWatchdog();
    worker.onmessage = (e: MessageEvent<QpdfReply>) => {
      const data = e.data;
      if (data.progress) {
        armWatchdog();
        opts.onProgress?.(data.label === "Done" ? 1 : 0.5, data.label);
        return;
      }
      if (!data.ok || !data.bytes) {
        const msg = data.error || "qpdf failed";
        console.error("[pagoblin qpdf failed]", msg);
        const err = /invalid password/i.test(msg)
          ? new EngineError("password", "That password did not open this PDF.")
          : new EngineError("failed", "The security tool could not finish this file.");
        finish(() => reject(err));
        return;
      }
      const blob = bytesToBlob(data.bytes);
      finish(() => resolve({ blob, encrypted: request.mode === "protect", report: data.report }));
    };
    worker.onerror = (e) => {
      finish(() => reject(new EngineError("failed", e.message || "The security tool failed to start.")));
    };
    worker.postMessage(request);
  });
}

export function runProtect(input: ProtectInput, opts?: JobOptions): Promise<SecurityOutput> {
  return runQpdf(
    {
      mode: "protect",
      input: input.file,
      args: protectArgs({
        userPassword: input.userPassword,
        ownerPassword: input.ownerPassword,
        keyLength: input.keyLength,
        permissions: input.permissions,
      }),
    },
    opts,
  );
}

export function runUnlock(input: UnlockInput, opts?: JobOptions): Promise<SecurityOutput> {
  return runQpdf({ mode: "unlock", input: input.file, args: unlockArgs(input.password) }, opts);
}

export function runRepair(input: RepairInput, opts?: JobOptions): Promise<SecurityOutput> {
  return runQpdf({ mode: "repair", input: input.file, args: repairArgs(input.password || undefined) }, opts);
}

/** Read a page count in a worker, without copying the file on the main thread. */
export async function readPageCount(file: File): Promise<{ pageCount: number | null; encrypted: boolean }> {
  try {
    // Hand the worker the File itself: it reads the bytes on its own thread,
    // so a 100 MB document is not copied on the main thread first.
    const info = await runPdfInfo({ file }, { idleTimeoutMs: 30_000 });
    return { pageCount: info.pageCount || null, encrypted: info.encrypted };
  } catch (e) {
    if (e instanceof EngineError && e.code === "password") return { pageCount: 0, encrypted: true };
    if (e instanceof EngineError && e.code === "oom") return { pageCount: null, encrypted: false };
    throw e;
  }
}
