import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.routes';
import payrollRouter from './routes/payroll.routes';
import { errorHandler } from './middlewares/error.middleware';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/health', healthRouter);
app.use('/', payrollRouter);

app.use(errorHandler);

export default app;
