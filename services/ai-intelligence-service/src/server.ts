import 'dotenv/config';
import app from './app';

const PORT = Number(process.env.PORT) || 4004;

app.listen(PORT, () => {
  console.log('[ai-intelligence-service] running on http://localhost:' + PORT);
});
