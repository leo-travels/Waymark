import { createContext } from "react";
import type { VisitRecord } from "../lib/types";

export type VisitContextValue = {
  ready: boolean;
  error: string | null;
  visits: Record<string, VisitRecord>;
  upsert: (record: VisitRecord) => Promise<void>;
  remove: (placeId: string) => Promise<void>;
  replaceWith: (records: VisitRecord[]) => Promise<void>;
  clear: () => Promise<void>;
};

export const VisitContext = createContext<VisitContextValue | null>(null);
