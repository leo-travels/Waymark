import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { strings } from "../i18n";
import { clearVisits, deleteVisit, loadVisits, replaceAllVisits, saveVisit } from "../lib/storage";
import type { VisitRecord } from "../lib/types";
import { VisitContext } from "./context";

export function VisitProvider({ children }: { children: ReactNode }) {
  const [visits, setVisits] = useState<Record<string, VisitRecord>>({});
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    loadVisits()
      .then((records) => {
        if (cancelled) return;
        setVisits(Object.fromEntries(records.map((record) => [record.placeId, record])));
        setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setError(strings.errors.loadFailed);
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(task, task);
    queue.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);

  const upsert = useCallback(
    (record: VisitRecord) =>
      enqueue(async () => {
        await saveVisit(record);
        setVisits((current) => ({ ...current, [record.placeId]: record }));
        setError(null);
      }).catch((reason: unknown) => {
        setError(strings.errors.saveFailed);
        throw reason;
      }),
    [enqueue],
  );

  const remove = useCallback(
    (placeId: string) =>
      enqueue(async () => {
        await deleteVisit(placeId);
        setVisits((current) => {
          const next = { ...current };
          delete next[placeId];
          return next;
        });
        setError(null);
      }).catch((reason: unknown) => {
        setError(strings.errors.saveFailed);
        throw reason;
      }),
    [enqueue],
  );

  const replaceWith = useCallback(
    (records: VisitRecord[]) =>
      enqueue(async () => {
        await replaceAllVisits(records);
        setVisits(Object.fromEntries(records.map((record) => [record.placeId, record])));
        setError(null);
      }).catch((reason: unknown) => {
        setError(strings.errors.saveFailed);
        throw reason;
      }),
    [enqueue],
  );

  const clear = useCallback(
    () =>
      enqueue(async () => {
        await clearVisits();
        setVisits({});
        setError(null);
      }).catch((reason: unknown) => {
        setError(strings.errors.saveFailed);
        throw reason;
      }),
    [enqueue],
  );

  const value = useMemo(
    () => ({ ready, error, visits, upsert, remove, replaceWith, clear }),
    [ready, error, visits, upsert, remove, replaceWith, clear],
  );

  return <VisitContext value={value}>{children}</VisitContext>;
}
