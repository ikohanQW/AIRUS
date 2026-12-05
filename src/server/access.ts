export const permissions = ["content", "media", "settings", "crm", "export", "erase", "users", "audit"] as const;
export type PermissionKey = typeof permissions[number];
export const roleRules: Record<string, {label: string; permissions: readonly PermissionKey[]}> = {
  super: { label: "Суперадминистратор", permissions },
  admin: { label: "Администратор", permissions: ["content","media","crm","export"] },
  editor: { label: "Контент-менеджер", permissions: ["content","media"] },
  manager: { label: "Менеджер", permissions: ["crm"] },
};
