import 'dotenv/config';
import app from './app';

const PORT = Number(process.env.PORT) || 4001;

app.listen(PORT, () => {
  console.log('[identity-service] running on http://localhost:' + PORT);
});
