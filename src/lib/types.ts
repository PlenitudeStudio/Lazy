export type Service = "midi" | "soir";
export type Role = "salle" | "plancha" | "wrap";
export type Skill = Role | "ouverture" | "fermeture";

export const ROLES: Role[] = ["salle", "plancha", "wrap"];
export const SKILLS: Skill[] = ["salle", "plancha", "wrap", "ouverture", "fermeture"];

export const ROLE_LABEL: Record<Role, string> = {
  salle: "Salle",
  plancha: "Plancha",
  wrap: "Wrap",
};

export const SKILL_LABEL: Record<Skill, string> = {
  salle: "Salle",
  plancha: "Plancha",
  wrap: "Wrap",
  ouverture: "Ouverture",
  fermeture: "Fermeture",
};

export const WEEKDAY_LABEL = [
  "",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];

export type Employee = {
  id: string;
  first_name: string;
  contract_hours: number;
  skills: Skill[];
  fixed_rest_days: number[];
  respect_fixed_rest: boolean;
  pin_hash?: string | null;
  hours_balance: number;
  is_active: boolean;
  sort_order: number;
  /** Premier jour du contrat (inclus) ; vide = sans limite. */
  contract_start?: string | null;
  /** Dernier jour du contrat (inclus) ; au-delà, le salarié disparaît de l'application. */
  contract_end?: string | null;
};

export type Availability = {
  id: string;
  employee_id: string;
  day: string;
  service: Service | null;
  reason: string | null;
  created_at?: string;
};

export type LeaveStatus = "pending" | "approved" | "rejected";

export type LeaveRequest = {
  id: string;
  employee_id: string;
  start_day: string;
  end_day: string;
  status: LeaveStatus;
  note: string | null;
  created_at?: string;
  decided_at?: string | null;
};

export type DayTemplate = {
  weekday: number;
  service: Service;
  start_time: string;
  end_time: string;
  early_start: string | null;
  is_open: boolean;
};

export type RoleNeed = {
  weekday: number;
  service: Service;
  role: Role;
  quantity: number;
};

export type Settings = {
  id: number;
  restaurant_name: string;
  min_rest_days_per_week: number;
  max_consecutive_days: number;
  prefer_consecutive_rest: boolean;
  enforce_rest_11h: boolean;
  allow_split_shifts: boolean;
  max_split_shifts_week: number;
  min_shift_hours: number;
  max_staff_per_service: number;
  retention_days: number;
};

export type Schedule = {
  id: string;
  week_start: string;
  status: "draft" | "published";
  generated_at: string | null;
  balance_applied: boolean;
  updated_at: string;
};

/**
 * Écart d'heures d'un salarié sur une semaine publiée. Mémorisé pour que le
 * compteur cumulé se reconstitue semaine après semaine, même après la purge
 * automatique des vieux plannings.
 */
export type WeekBalance = {
  id: string;
  employee_id: string;
  week_start: string;
  worked_hours: number;
  contract_hours: number;
  delta_hours: number;
  updated_at: string;
};

export type Shift = {
  id: string;
  schedule_id: string;
  employee_id: string;
  day: string;
  service: Service;
  role: Role;
  start_time: string;
  end_time: string;
  is_opener: boolean;
  is_closer: boolean;
  is_manual: boolean;
  note: string | null;
};

export type Supplier = {
  id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  order_days: number[];
  delivery_days: number[];
  note: string | null;
  is_active: boolean;
};

export type Product = {
  id: string;
  name: string;
  supplier_id: string | null;
  category: string | null;
  unit: string;
  pack_size: number;
  pack_label: string;
  min_quantity: number;
  quantity: number;
  is_active: boolean;
  sort_order: number;
};

export type MovementKind = "reception" | "sortie" | "inventaire" | "correction";

export type StockMovement = {
  id: string;
  product_id: string;
  employee_id: string | null;
  author: string | null;
  kind: MovementKind;
  delta: number;
  resulting: number;
  note: string | null;
  created_at: string;
};

export type SessionUser =
  | { role: "admin"; name: string }
  | { role: "employee"; id: string; name: string };

export type Recipe = {
  id: string;
  name: string;
  category: string | null;
  note: string | null;
  steps: string | null;
  is_active: boolean;
  sort_order: number;
};

export type RecipeItem = {
  id: string;
  recipe_id: string;
  product_id: string;
  quantity: number;
};

export type ProductionPlan = {
  id: string;
  day: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ProductionItem = {
  id: string;
  plan_id: string;
  recipe_id: string;
  times: number;
  status: "todo" | "done";
  done_by: string | null;
  done_at: string | null;
};

export type RestockItem = {
  id: string;
  plan_id: string;
  product_id: string;
  quantity: number;
  status: "todo" | "done";
  done_by: string | null;
  done_at: string | null;
};
