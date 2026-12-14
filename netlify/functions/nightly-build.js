// Start elke nacht een nieuwe build, zodat wijzigingen in de Google Sheet van de
// wijnquiz vanzelf live komen. Het tijdstip staat in netlify.toml.
// Nodig: omgevingsvariabele BUILD_HOOK_URL in Netlify (Site configuration >
// Environment variables), met de link van een build hook.
exports.handler = async () => {
  const hook = process.env.BUILD_HOOK_URL;
  if (!hook) { console.log('nightly-build: BUILD_HOOK_URL ontbreekt'); return { statusCode: 200 }; }
  const r = await fetch(hook, { method: 'POST' });
  console.log('nightly-build: build gestart, status ' + r.status);
  return { statusCode: 200 };
};
