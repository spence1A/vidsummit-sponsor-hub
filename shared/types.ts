// Shared types used by both client and server

export type UserRole = "admin" | "staff" | "user";

export type DeliverableInputType =
  | "file_upload"
  | "text"
  | "link"
  | "list"
  | "external_form"
  | "acknowledgment"
  | "pass_list";

export type DeliverableStatus =
  | "not_started"
  | "submitted"
  | "approved"
  | "needs_revision";

export type PresetCategory = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "custom";

export const PRESET_CATEGORY_LABELS: Record<PresetCategory, string> = {
  A: "Headline / Title-Level",
  B: "Premium Hospitality",
  C: "Speaking",
  D: "Activation Space / Booth",
  E: "Advertising & Digital",
  F: "Swag & Physical Branding",
  G: "Passes & Tickets",
  custom: "Custom Component",
};

export interface VenueConstraints {
  noFreightElevator: boolean;
  elevatorDoorW: string;
  elevatorDoorH: string;
  elevatorCarW: string;
  elevatorCarD: string;
  elevatorCarH: string;
}

export interface FloorInfo {
  floor: number;
  name: string;
  description: string;
}

export interface ContactInfo {
  name?: string;
  email?: string;
  phone?: string;
  title?: string;
}

export interface SocialHandles {
  twitter?: string;
  instagram?: string;
  linkedin?: string;
  youtube?: string;
  tiktok?: string;
  facebook?: string;
}

export interface SubTask {
  label: string;
  completed: boolean;
}

export interface LockCondition {
  stageId: number;
  stageName?: string;
}

export interface ValidationRule {
  rule: string;
  passed: boolean;
  message: string;
}

export interface FileUploadConfig {
  accept?: string[];       // e.g. ["image/png", "image/jpeg"]
  maxSizeMb?: number;
  minPpi?: number;         // for logos: 300
  requireAspectRatio?: string; // e.g. "16:9" for ad rolls
  maxDurationSeconds?: number; // for ad rolls
  namingConvention?: string;   // template like "{COMPANY}_{POC}_{VERSION}"
  namingExample?: string;
}

export interface PassListRow {
  name: string;
  email: string;
  title?: string;
  passType: "VIP" | "GA" | "Replay";
}

export interface BoothCoordinates {
  type: "rect" | "polygon";
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  points?: [number, number][];
}

export interface NotificationConfig {
  reminderDaysBefore: number[];
  overdueEnabled: boolean;
  weeklyDigestEnabled: boolean;
}

// Resolved deadline: computed from anchor + offset
export interface ResolvedDeadline {
  anchorName: string;
  anchorDate: string;
  offsetDays: number;
  resolvedDate: string; // ISO date string
  label: string;        // human-readable
}
