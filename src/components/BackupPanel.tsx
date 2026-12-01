import { useRef, useState } from "react";
import { strings } from "../i18n";
import { todayYmd } from "../lib/dates";
import { knownPlaceIds } from "../lib/catalog";
import { mergeVisits, parseTransfer, serializeVisits, type ParseResult } from "../lib/transfer";
import { useVisits } from "../visits/useVisits";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

type OkParse = Extract<ParseResult, { ok: true }>;

function describeError(result: Extract<ParseResult, { ok: false }>): string {
  switch (result.code) {
    case "not-json":
      return strings.errors.notJson;
    case "not-object":
      return strings.errors.notObject;
    case "wrong-app":
      return strings.errors.wrongApp;
    case "wrong-version":
      return strings.errors.wrongVersion(result.detail ?? "?");
    case "visits-not-array":
      return strings.errors.visitsNotArray;
    case "invalid-record":
      return strings.errors.invalidRecord(result.detail ?? "");
    case "invalid-date":
      return strings.errors.invalidDate(result.detail ?? "");
    case "note-too-long":
      return strings.errors.noteTooLong(result.detail ?? "");
    case "category-mismatch":
      return strings.errors.categoryMismatch(result.detail ?? "");
    case "too-big":
      return strings.errors.tooBig;
  }
}

export function BackupPanel({ showReset = false }: { showReset?: boolean }) {
  const { visits, replaceWith, clear } = useVisits();
  const fileRef = useRef<HTMLInputElement>(null);
  const pending = useRef<OkParse | null>(null);
  const [replace, setReplace] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [message, setMessage] = useState("");

  async function exportBackup() {
    const json = serializeVisits(Object.values(visits), new Date().toISOString());
    const filename = `waymark-${todayYmd()}.json`;
    const file = new File([json], filename, { type: "application/json" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: strings.appName });
        setMessage(strings.backup.exported);
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    setMessage(strings.backup.exported);
  }

  async function applyImport(parsed: OkParse, mode: "merge" | "replace") {
    const next = mergeVisits(Object.values(visits), parsed.visits, mode);
    await replaceWith(next);
    const skipped = parsed.skippedUnknown.length
      ? ` ${strings.backup.skipped(parsed.skippedUnknown.length)}`
      : "";
    setMessage(`${strings.backup.imported(parsed.visits.length)}${skipped}`);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseTransfer(text, knownPlaceIds);
      if (!parsed.ok) {
        setMessage(describeError(parsed));
        return;
      }
      if (replace) {
        pending.current = parsed;
        setConfirmReplace(true);
        return;
      }
      await applyImport(parsed, "merge");
    } catch {
      setMessage(strings.errors.readFailed);
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <h2 className="font-display text-2xl">{strings.backup.title}</h2>
      <p className="text-sm text-muted-foreground">{strings.backup.mergeHelp}</p>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-5 accent-[#1e4a38]"
          checked={replace}
          onChange={(event) => setReplace(event.target.checked)}
        />
        <span>{strings.backup.replaceLabel}</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="h-11" onClick={() => void exportBackup()}>
          {strings.backup.export}
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={() => fileRef.current?.click()}>
          {strings.backup.import}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label={strings.backup.chooseFile}
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      </div>
      {message ? (
        <p className="text-sm" role="status">
          {message}
        </p>
      ) : null}
      {showReset ? (
        <Button type="button" variant="destructive" className="h-11" onClick={() => setConfirmReset(true)}>
          {strings.backup.reset}
        </Button>
      ) : null}

      <Dialog open={confirmReplace} onOpenChange={setConfirmReplace}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{strings.backup.replaceTitle}</DialogTitle>
            <DialogDescription>{strings.backup.replaceBody}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmReplace(false)}>
              {strings.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                const parsed = pending.current;
                setConfirmReplace(false);
                if (parsed) void applyImport(parsed, "replace");
              }}
            >
              {strings.backup.replaceAction}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{strings.backup.resetTitle}</DialogTitle>
            <DialogDescription>{strings.backup.resetBody}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmReset(false)}>
              {strings.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setConfirmReset(false);
                void clear().then(() => setMessage(strings.backup.resetDone));
              }}
            >
              {strings.backup.resetAction}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
