import table from './roles.json';
import type { Theme } from '../types';
export const ROLE_TABLE = table;
export type RoleId = typeof table.roles[number]['id'];
export function applyTheme(element: HTMLElement, theme: Theme): void {
  element.dataset.theme = theme;
  for (const role of table.roles) element.style.setProperty(role.css, role[theme]);
}
