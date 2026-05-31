const puppeteer = require('puppeteer');
const path = require('path');

(async () => {
  const browser = await puppeteer.launch({ headless: "new" });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  
  // Login as guest
  await page.goto('http://localhost:3000');
  await page.setCookie({
    name: 'local_user_session',
    value: encodeURIComponent(JSON.stringify({ uid: "guest123", email: "guest@inacap.cl", displayName: "Invitado Temporal" })),
    domain: 'localhost', path: '/',
  });
  await page.evaluate(() => {
    localStorage.setItem('local_user_session', JSON.stringify({ uid: "guest123", email: "guest@inacap.cl", displayName: "Invitado Temporal" }));
  });
  
  // Navigate to herramientas (where memorias live)
  await page.goto('http://localhost:3000/dashboard/herramientas', { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: path.join(__dirname, 'screenshot-herramientas.png'), fullPage: false });
  console.log("Saved screenshot-herramientas.png");
  
  await browser.close();
})();
