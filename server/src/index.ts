import app from './app.js';

const port = Number(process.env.API_PORT) || 4000;
app.listen(port, () => console.log(`Hivelet API on http://localhost:${port}`));
