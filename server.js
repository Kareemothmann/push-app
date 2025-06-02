// server.js
const express = require('express');
const webpush = require('web-push');
const path = require('path');
const bodyParser = require('body-parser');

const app = express();
const port = 3000;

// Replace with your public IP or localhost
const allowedAdminIPs = ['197.134.207.117', '::1', '127.0.0.1'];

let subscriptions = [];

// Replace with your own keys (generate with web-push)
const vapidKeys = webpush.generateVAPIDKeys();

webpush.setVapidDetails(
  'mailto:nkh37533@gmail.com',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/vapidPublicKey', (req, res) => {
  res.send(vapidKeys.publicKey);
});

app.post('/subscribe', (req, res) => {
  const sub = req.body;
  subscriptions.push(sub);
  res.status(201).json({});
});

app.post('/sendNotification', (req, res) => {
  const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  if (!allowedAdminIPs.includes(ip)) {
    return res.status(403).json({ message: 'Forbidden: IP not authorized' });
  }

  const { title, body } = req.body;
  const payload = JSON.stringify({ title, body });

  Promise.all(
    subscriptions.map(sub => webpush.sendNotification(sub, payload))
  )
    .then(() => res.status(200).json({ message: 'Notifications sent' }))
    .catch(err => {
      console.error(err);
      res.sendStatus(500);
    });
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
  console.log(`VAPID Public Key:\n${vapidKeys.publicKey}`);
});
