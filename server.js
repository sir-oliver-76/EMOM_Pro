import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.static(__dirname));

const STATIC_EXT_RE = /\.(?:webp|png|jpe?g|svg|json|js|css|woff2|mp3)$/i;

app.use((req, res) => {
  if (req.path.startsWith('/assets/') || STATIC_EXT_RE.test(req.path)) {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
