const express = require('express');
const webpush = require('web-push');
const cors = require('cors');
const { MongoClient } = require('mongodb');

const { PUBLIC_KEY, PRIVATE_KEY, EMAIL, API_KEY, FRONTEND_URL, MONGODB_URI } = process.env;
webpush.setVapidDetails(EMAIL, PUBLIC_KEY, PRIVATE_KEY);

const app = express();
app.use(cors({ origin: FRONTEND_URL }));
app.use(express.json());

let subscriptions; // collection ในฐานข้อมูล

// ตอนสมัคร: ถ้ามี endpoint นี้แล้วให้อัปเดต ถ้ายังไม่มีให้เพิ่ม
app.post('/api/subscribe', async (req, res) => {
  const sub = req.body;
  if (typeof sub?.endpoint !== 'string' || !sub.keys) {
    return res.sendStatus(400);
  }

  await subscriptions.replaceOne(
    { _id: sub.endpoint },
    { _id: sub.endpoint, ...sub },
    { upsert: true }
  );
  res.sendStatus(201);
});

app.post('/api/send', async (req, res) => {
  if (!API_KEY || req.get('x-api-key') !== API_KEY) {
    return res.sendStatus(401);
  }

  const { title, body } = req.body;
  const message = JSON.stringify({ title, body });
  let sent = 0;

  // ดึงรายชื่อทั้งหมดมาวน
  const list = await subscriptions.find().toArray();

  for (const sub of list) {
    try {
      await webpush.sendNotification(sub, message);
      sent++;
    } catch (err) {
      console.log('ส่งไม่สำเร็จ', err.statusCode);
      // subscription ใช้ไม่ได้แล้ว ให้ลบทิ้ง
      if (err.statusCode === 404 || err.statusCode === 410) {
        await subscriptions.deleteOne({ _id: sub._id });
      }
    }
  }

  res.json({ sent });
});

// ต่อฐานข้อมูลให้ได้ก่อน แล้วค่อยเปิด server
async function start() {
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  subscriptions = client.db('notification').collection('subscriptions');
  app.listen(process.env.PORT || 3000, () => console.log('server พร้อมแล้ว'));
}

start();