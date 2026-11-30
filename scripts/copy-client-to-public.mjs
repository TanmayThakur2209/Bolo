import { cpSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const clientBuild = resolve('dist/client');
const publicDirectory = resolve('public');

mkdirSync(publicDirectory, { recursive: true });
cpSync(clientBuild, publicDirectory, { recursive: true });
