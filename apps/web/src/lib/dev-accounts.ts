import type { UserRole } from "@pharos/shared";

export interface DevAccount {
  email: string;
  label: string;
  role: UserRole;
  description: string;
}

export const DEV_ACCOUNTS: DevAccount[] = [
  {
    email: "admin@pharos.demo",
    label: "Administrator",
    role: "admin",
    description: "Full org access, all buildings",
  },
  {
    email: "linemanager@pharos.demo",
    label: "Line Manager",
    role: "line_manager",
    description: "Oversees team buildings",
  },
  {
    email: "manager.riverside@pharos.demo",
    label: "Block Manager",
    role: "block_manager",
    description: "Riverside House — monitor & inspect",
  },
  {
    email: "assistant.riverside@pharos.demo",
    label: "Block Assistant",
    role: "block_management_assistant",
    description: "Riverside House — monitoring",
  },
  {
    email: "inspector@pharos.demo",
    label: "Inspector",
    role: "inspector",
    description: "Riverside House — field testing",
  },
  {
    email: "concierge@pharos.demo",
    label: "Onsite Concierge",
    role: "onsite_staff",
    description: "Riverside House — in-house testing",
  },
  {
    email: "auditor@pharos.demo",
    label: "Third Party",
    role: "third_party",
    description: "Cardiff Bay — external testing",
  },
  {
    email: "manager.cardiff@pharos.demo",
    label: "Block Manager (Wales)",
    role: "block_manager",
    description: "Cardiff Bay — monitor & inspect",
  },
];

export function isDevLoginEnabled() {
  return (
    process.env.NODE_ENV === "development" ||
    process.env.ENABLE_DEV_LOGIN === "true"
  );
}
