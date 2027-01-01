export type Version = {
  id: string;
  gift: string;
  number: number;
  created: string;
  title: string;
  filename: string;
  notes: string;
  size: number;
  compressed: number;
  count: number;
  images: number;
  scripts: number;
  styles: number;
  warnings: string[];
  active: boolean;
};
export type Report = {
  versions: Version[];
  used: number;
  pending: number;
  previous: number;
  quota: number;
  limit: number;
  max: number;
};
