const { initializeApp, cert } = require('firebase-admin/app');
const { getSecurityRules } = require('firebase-admin/security-rules');
const fs = require('fs');
require('dotenv').config({path: '.env.local'});

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') : undefined;

const app = initializeApp({
  credential: cert({
    projectId: projectId,
    clientEmail: clientEmail,
    privateKey: privateKey
  })
});

async function deploy() {
  const rulesSource = fs.readFileSync('firestore.rules', 'utf8');
  try {
    await getSecurityRules(app).releaseFirestoreRulesetFromSource(rulesSource);
    console.log('Deployed rules!');
  } catch (err) {
    console.error('ERROR:', err.message);
  }
}

deploy().catch(console.error);
