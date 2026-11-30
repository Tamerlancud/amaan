/**
 * Role-based access control matrix (mirrors the table in the project brief).
 * Enforced on the backend by api-gateway/src/auth/rbac.ts.
 * "Own" scoping (own incidents, own child) is checked in the services.
 */
export const ROLES = ['TEACHER', 'SECURITY', 'ADMIN', 'PARENT'] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'RECEIVE_ALERTS', // teacher: own zones, security: urgent only, admin: all
  'VIEW_INCIDENTS', // teacher/security: own incidents, admin: all
  'CONFIRM_INCIDENT', // confirm / dismiss
  'EDIT_REPORT', // teacher: own incidents, admin: any
  'APPROVE_REPORT',
  'TAG_STUDENT',
  'NOTIFY_PARENT',
  'VIEW_DASHBOARD',
  'MANAGE_SETTINGS', // zones, cameras, duty roster
  'VIEW_CLIP', // teacher/security: own incidents, admin: all, parent: never
  'VIEW_AUDIT_LOG',
  'VIEW_OWN_CHILD_NOTIFICATIONS',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  TEACHER: ['RECEIVE_ALERTS', 'VIEW_INCIDENTS', 'CONFIRM_INCIDENT', 'EDIT_REPORT', 'VIEW_CLIP'],
  SECURITY: ['RECEIVE_ALERTS', 'VIEW_INCIDENTS', 'CONFIRM_INCIDENT', 'VIEW_CLIP'],
  ADMIN: [
    'RECEIVE_ALERTS',
    'VIEW_INCIDENTS',
    'CONFIRM_INCIDENT',
    'EDIT_REPORT',
    'APPROVE_REPORT',
    'TAG_STUDENT',
    'NOTIFY_PARENT',
    'VIEW_DASHBOARD',
    'MANAGE_SETTINGS',
    'VIEW_CLIP',
    'VIEW_AUDIT_LOG',
  ],
  PARENT: ['VIEW_OWN_CHILD_NOTIFICATIONS'],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export interface AuthUser {
  id: number;
  username: string;
  name: string;
  role: Role;
}
