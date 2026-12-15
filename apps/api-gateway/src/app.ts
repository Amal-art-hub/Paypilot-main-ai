import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.routes';
import proxyRouter from './routes/proxy.routes';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/health', healthRouter);
app.use('/api', proxyRouter);

export default app;
