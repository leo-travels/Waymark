import { useState } from "react";
import { strings } from "../i18n";
import { placeSubtitle, type Place } from "../lib/catalog";
import { todayYmd } from "../lib/dates";
import { NOTE_LIMIT } from "../lib/transfer";
import type { VisitRecord } from "../lib/types";
import { useVisits } from "../visits/useVisits";
import { ParkMiniMap } from "./ParkMiniMap";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "./ui/sheet";
import { Textarea } from "./ui/textarea";

type Draft = { visited: boolean; date: string; note: string };

export function PlaceSheet({
  place,
  onClose,
}: {
  place: Place | null;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={place !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto rounded-t-3xl px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <SheetHeader className="pr-10 text-left">
          <SheetTitle className="font-display text-3xl leading-tight">{place?.name ?? strings.appName}</SheetTitle>
          <SheetDescription>{place ? placeSubtitle(place) : ""}</SheetDescription>
        </SheetHeader>
        {place ? <PlaceEditor key={place.id} place={place} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function PlaceEditor({ place }: { place: Place }) {
  const { visits, upsert, remove } = useVisits();
  const existing = visits[place.id];
  const [visited, setVisited] = useState(existing?.visited ?? false);
  const [date, setDate] = useState(existing?.visitedOn ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function persist(next: Draft) {
    const trimmed = next.note.trim();
    setVisited(next.visited);
    setDate(next.date);
    setNote(trimmed);
    const visitedOn = next.date || null;
    setStatus("saving");
    try {
      if (!next.visited && !visitedOn && !trimmed) {
        await remove(place.id);
      } else {
        const record: VisitRecord = {
          placeId: place.id,
          category: place.category,
          visited: next.visited,
          visitedOn,
          note: trimmed,
          updatedAt: new Date().toISOString(),
        };
        await upsert(record);
      }
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  const lat = place.lat;
  const lon = place.lon;
  const showLocator = place.category === "park" && lat !== undefined && lon !== undefined;

  return (
    <div className="space-y-5">
      {showLocator ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{strings.place.locator}</p>
          <ParkMiniMap lat={lat} lon={lon} />
        </div>
      ) : null}
      <Button
        type="button"
        className="h-12 w-full text-base"
        variant={visited ? "secondary" : "default"}
        aria-pressed={visited}
        onClick={() => void persist({ visited: !visited, date, note })}
      >
        {visited ? strings.place.unmark : strings.place.mark}
      </Button>
      <div className="space-y-2">
        <Label htmlFor="visit-date">{strings.place.date}</Label>
        <Input
          id="visit-date"
          type="date"
          value={date}
          max="2100-12-31"
          min="1700-01-01"
          onChange={(event) => void persist({ visited, date: event.target.value, note })}
          className="h-12 bg-card px-3"
        />
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11" onClick={() => void persist({ visited, date: todayYmd(), note })}>
            {strings.place.today}
          </Button>
          <Button type="button" variant="outline" className="h-11" onClick={() => void persist({ visited, date: "", note })} disabled={!date}>
            {strings.place.clearDate}
          </Button>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="visit-note">{strings.place.note}</Label>
        <Textarea
          id="visit-note"
          value={note}
          maxLength={NOTE_LIMIT}
          onChange={(event) => setNote(event.target.value)}
          onBlur={(event) => void persist({ visited, date, note: event.target.value })}
          placeholder={strings.place.noteHint}
          className="min-h-28 bg-card text-base"
        />
        <p className="text-right text-xs text-muted-foreground">{strings.place.characters(note.length, NOTE_LIMIT)}</p>
      </div>
      <p className="text-sm text-muted-foreground" role="status">
        {status === "saving" ? strings.saving : null}
        {status === "saved" ? strings.saved : null}
        {status === "error" ? strings.couldNotSave : null}
      </p>
    </div>
  );
}
