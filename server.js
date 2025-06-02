// server.js
const express = require('express');
const webpush = require('web-push');
const path = require('path');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
const port = process.env.PORT || 3000;

// Allowed admin IPs for login (adjust your IPs here)
const allowedAdminIPs = ['197.134.207.117','66.241.125.99', '::1', '127.0.0.1'];

let subscriptions = [];

// Generate your VAPID keys once and replace here for stability
const vapidKeys = {
  publicKey: 'BLb5tET_oKSCeBMrGi7uY5QZ5HPdkMRyoiklkk5U9EfuHAiCMu18D87F9mFGWHOIWO_5WA6v_MeGeNrRcTNYJ40',
  privateKey: 'rHQbr3VElMlJriWFYMFp9bNxe8Mlh24jZlsCwt8pOf0'
};

webpush.setVapidDetails(
  'mailto:you@example.com',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

// Enable CORS for all origins (adjust in production!)
app.use(cors({
  origin: '*'
}));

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
    subscriptions.map(sub => webpush.sendNotification(sub, payload).catch(e => {
      // Remove invalid subscriptions
      subscriptions = subscriptions.filter(s => s !== sub);
    }))
  )
    .then(() => res.status(200).json({ message: 'Notifications sent' }))
    .catch(err => {
      console.error(err);
      res.sendStatus(500);
    });
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
