import express from 'express';
import { createApp } from './server/index.js';

const app = express();
createApp(app);

export default app;
