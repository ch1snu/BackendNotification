const express = require('express');
const webpush = require('web-push');
const cors = require('cors');

const { PUBLIC_KEY, PRIVATE_KEY, EMAIL, API_KEY, FRONTEND_URL } = process.env;
webpush.setVapidDetails(EMAIL, PUBLIC_KEY, PRIVATE_KEY);

const app = express();
app.use(cors({ origin: FRONTEND_URL }));
app.use(express.json());

let subscriptions = [];

app.post('/api/subscribe', (req, res) => {
  subscriptions.push(req.body);
  res.sendStatus(201);
});

app.post('/api/send', async (req, res) => {
  if (!API_KEY || req.get('x-api-key') !== API_KEY) {
    return res.sendStatus(401);
  }

  const { title, body } = req.body;
  const message = JSON.stringify({ title, body });
  let sent = 0;

  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(sub, message);
      sent++;
    } catch (err) {
      console.log('ส่งไม่สำเร็จ', err.statusCode);
    }
  }

  res.json({ sent });
});

app.listen(process.env.PORT || 3000);