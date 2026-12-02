const { RADICALE } = require('./radicale');

// Fails fast with a clear hint if the stack is not running.
module.exports = async (config) => {
  const app = config.projects[0].use.baseURL;
  for (const [name, url] of [
    ['Radicale', `${RADICALE}/.web/`],
    ['CalView', `${app}/config.js`],
  ]) {
    let ok = false;
    for (let i = 0; i < 30 && !ok; i++) {
      ok = await fetch(url).then((r) => r.ok, () => false);
      if (!ok) await new Promise((r) => setTimeout(r, 1000));
    }
    if (!ok) throw new Error(`${name} not reachable at ${url}. Run: docker compose -f e2e/docker-compose.yml up --build -d`);
  }
};
