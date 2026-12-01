export type Category = "state" | "park" | "city" | "byway";

export type Designation = "all-american-road" | "national-scenic-byway";

export type VisitRecord = {
  placeId: string;
  category: Category;
  visited: boolean;
  visitedOn: string | null;
  note: string;
  updatedAt: string;
};

export type VisitMap = Readonly<Record<string, { visited: boolean } | undefined>>;
