import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.routes';
import departmentRouter from './routes/department.routes';
import designationRouter from './routes/designation.routes';
import leaveRouter from './routes/leave.routes';
import workforceRouter from './routes/workforce.routes';
import { errorHandler } from './middlewares/error.middleware';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/health', healthRouter);
app.use('/departments', departmentRouter);
app.use('/designations', designationRouter);
app.use('/leaves', leaveRouter);
app.use('/', workforceRouter);

app.use(errorHandler);

export default app;
