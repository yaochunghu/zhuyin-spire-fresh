import { createEngine } from './engine';
import { mountApp } from './ui/app';
const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing application root');
mountApp(root, createEngine());
