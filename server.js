const express = require('express');
const axios = require('axios');

const app = express();
const BOT_TOKEN = '8530986545:AAHKdtTAk2v67gUcz0YMZun24BP9XGqirtU';
const PORT = process.env.PORT || 3000;

// Health check
app.get('/', (req, res) => {
  res.json({ status: 'SoulSync Telegram Proxy Running ✅' });
});

// Stream video by file_id
// GET /stream/:file_id
app.get('/stream/:fileId', async (req, res) => {
  const { fileId } = req.params;

  try {
    // Step 1: Get file path from Telegram
    const fileRes = await axios.get(
      `https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${fileId}`
    );

    if (!fileRes.data.ok) {
      return res.status(404).json({ error: 'File not found' });
    }

    const filePath = fileRes.data.result.file_path;
    const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`;

    // Step 2: Stream file to client with range support
    const range = req.headers.range;

    if (range) {
      // Handle range requests for video seeking
      const headRes = await axios.head(fileUrl);
      const fileSize = parseInt(headRes.headers['content-length'], 10);
      const contentType = headRes.headers['content-type'] || 'video/mp4';

      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*',
      });

      const streamRes = await axios.get(fileUrl, {
        responseType: 'stream',
        headers: { Range: `bytes=${start}-${end}` },
      });

      streamRes.data.pipe(res);
    } else {
      // No range — stream full file
      const streamRes = await axios.get(fileUrl, { responseType: 'stream' });
      const contentType = streamRes.headers['content-type'] || 'video/mp4';
      const contentLength = streamRes.headers['content-length'];

      res.setHeader('Content-Type', contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (contentLength) res.setHeader('Content-Length', contentLength);

      streamRes.data.pipe(res);
    }
  } catch (err) {
    console.error('Stream error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Get direct URL for a file_id
// GET /url/:file_id
app.get('/url/:fileId', async (req, res) => {
  const { fileId } = req.params;
  try {
    const fileRes = await axios.get(
      `https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${fileId}`
    );
    if (!fileRes.data.ok) {
      return res.status(404).json({ error: 'File not found' });
    }
    const filePath = fileRes.data.result.file_path;
    const url = `https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`;
    res.json({ url, filePath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`✅ SoulSync Telegram Proxy running on port ${PORT}`);
});
