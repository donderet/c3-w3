require('dotenv').config();
const express = require('express');
const https = require('https');
const fs = require('fs');
const passport = require('passport');
const OpenIDConnectStrategy = require('passport-openidconnect').Strategy;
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

app.use(passport.initialize());
app.use(passport.session());

passport.use('oidc', new OpenIDConnectStrategy({
  issuer: process.env.CASDOOR_ENDPOINT,
  authorizationURL: `${process.env.CASDOOR_ENDPOINT}/login/oauth/authorize`,
  tokenURL: `${process.env.CASDOOR_ENDPOINT}/api/login/oauth/access_token`,
  userInfoURL: `${process.env.CASDOOR_ENDPOINT}/api/userinfo`,
  clientID: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  callbackURL: process.env.REDIRECT_URI,
  scope: 'openid profile email'
}, (issuer, profile, done) => {
  return done(null, profile);
}));

passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((obj, done) => {
  done(null, obj);
});

app.get('/login', passport.authenticate('oidc'));

app.get('/callback',
  passport.authenticate('oidc', { failureRedirect: '/login' }),
  (req, res) => {
    res.cookie('auth_token', req.sessionID, { httpOnly: true, secure: true, sameSite: 'none' });
    res.redirect('https://localhost:5173');
  }
);

app.get('/user-info', (req, res) => {
  if (req.isAuthenticated()) {
    res.json(req.user);
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
});

const PORT = process.env.PORT;
https.createServer(options, app).listen(PORT, () => {
  console.log(`HTTPS Server running at https://localhost:${PORT}`);
});
