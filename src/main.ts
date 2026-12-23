import { createEngine } from './engine';
import { loadSave } from './platform/save';
import { browserStorage } from './platform/storage';
import { mountApp } from './ui/app';
const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing application root');
const save = loadSave(browserStorage());
mountApp(root, createEngine(save ? { save } : {}));
