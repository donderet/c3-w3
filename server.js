require('dotenv').config();
const express = require('express');
const https = require('https');
const fs = require('fs');
const crypto = require('crypto');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const cors = require('cors');

const app = express();

const options = {
  key: fs.readFileSync('key.pem'),
  cert: fs.readFileSync('cert.pem'),
  minVersion: 'TLSv1.2',
  maxVersion: 'TLSv1.2',
  ciphers: 'AES128-SHA:AES256-SHA:RSA-AES128-GCM-SHA256',
  honorCipherOrder: true
};

app.use(cors({
  origin: 'https://localhost:5173',
  credentials: true
}));
app.use(cookieParser());
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: true,
  cookie: {
    secure: true,
    sameSite: 'none'
  }
}));

app.get('/login', (req, res) => {
  const authUrl = `${process.env.CASDOOR_ENDPOINT}/login/oauth/authorize?` +
    new URLSearchParams({
      client_id: process.env.CLIENT_ID,
      response_type: 'code',
      redirect_uri: process.env.REDIRECT_URI,
      scope: 'openid profile email',
      state: 'state_placeholder'
    }).toString();
  res.redirect(authUrl);
});

app.get('/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) return res.status(400).json({ error: 'No code provided' });

  try {
    const tokenResponse = await fetch(`${process.env.CASDOOR_ENDPOINT}/api/login/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env.CLIENT_ID,
        client_secret: process.env.CLIENT_SECRET,
        code: code,
        redirect_uri: process.env.REDIRECT_URI
      })
    });

    const tokens = await tokenResponse.json();
    if (tokens.error) {
      return res.status(400).json(tokens);
    }

    const [headerB64, payloadB64, signatureB64] = tokens.id_token.split('.');
    const jwksRes = await fetch(`${process.env.CASDOOR_ENDPOINT}/.well-known/jwks`);
    const { keys } = await jwksRes.json();

    const publicKey = crypto.createPublicKey({ key: keys[0], format: 'jwk' });
    const verify = crypto.createVerify('RSA-SHA256');
    verify.update(`${headerB64}.${payloadB64}`);

    if (!verify.verify(publicKey, signatureB64, 'base64url')) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    const claims = JSON.parse(Buffer.from(payloadB64, 'base64url').toString());
    if (claims.exp < Date.now() / 1000) return res.status(401).json({ error: 'Expired' });

    req.session.user = claims;
    res.cookie('auth_token', req.sessionID, { httpOnly: true, secure: true, sameSite: 'none' });
    res.redirect('https://localhost:5173');
  } catch (error) {
    console.error('Auth error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

app.get('/user-info', (req, res) => {
  if (req.session.user) {
    res.json(req.session.user);
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
});

const PORT = process.env.PORT;
https.createServer(options, app).listen(PORT, () => {
  console.log(`HTTPS Server running at https://localhost:${PORT}`);
});

