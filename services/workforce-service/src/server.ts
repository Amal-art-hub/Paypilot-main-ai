import 'dotenv/config';
import app from './app';

const PORT = Number(process.env.PORT) || 4002;

app.listen(PORT, () => {
  console.log('[workforce-service] running on http://localhost:' + PORT);
});
