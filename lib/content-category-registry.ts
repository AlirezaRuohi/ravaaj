export type CategoryScope = "products" | "needs" | "hamrahi";

export type ManagedContentCategory = {
  id: string;
  title: string;
  description: string;
  image: string | null;
  scopes: CategoryScope[];
  active: boolean;
  sortOrder: number;
};
