import 'dotenv/config';

import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import solicitacoesRoutes from './routes/solicitacoesRoutes.js';
import authRoutes from './routes/authRoutes.js';
import requireJson from './middlewares/requireJson.js';
import errorHandler from './middlewares/errorHandler.js';
import usersRoutes from './routes/usersRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const LOG_LEVEL = process.env.LOG_LEVEL || 'debug';
const CORS_ORIGIN = process.env.CORS_ORIGIN || `http://localhost:${PORT}`;

app.use(morgan(LOG_LEVEL === 'debug' ? 'dev' : 'tiny'));
app.use(express.json());
app.use(cors({ origin: CORS_ORIGIN }));
app.use(requireJson);

app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/uploads', express.static(path.join(__dirname, '..', 'public', 'uploads')));

app.use('/auth', authRoutes);
app.use('/solicitacoes', solicitacoesRoutes);
app.use('/api/users', usersRoutes);
app.use('/admin', adminRoutes);
app.use(errorHandler);

export default app;
