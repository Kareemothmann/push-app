// server.js
const express = require('express');
const webpush = require('web-push');
const path = require('path');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
const port = process.env.PORT || 3000;

// Admin IPs allowed to send notifications. Localhost is always allowed.
// Add more as a comma-separated list in the ADMIN_IPS environment variable,
// e.g. ADMIN_IPS="203.0.113.5,198.51.100.7"
const allowedAdminIPs = [
  '::1',
  '127.0.0.1',
  ...(process.env.ADMIN_IPS || '').split(',').map(ip => ip.trim()).filter(Boolean)
];

// VAPID keys are read from environment variables, never from the code.
// Generate a pair once with: npx web-push generate-vapid-keys
const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:you@example.com';

if (!vapidPublicKey || !vapidPrivateKey) {
  console.error('Missing VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY environment variable.');
  process.exit(1);
}

let subscriptions = [];

webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

// Enable CORS for all origins (adjust in production!)
app.use(cors({
  origin: '*'
}));

app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/vapidPublicKey', (req, res) => {
  res.send(vapidPublicKey);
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
