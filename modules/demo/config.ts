// K-038: the demo mode is an add-on over the product, switched by ONE server setting. On for the Kiroween period:
// DEMO_MODE_ENABLED=true (or not set). DEMO_MODE_ENABLED=false removes the demo house, the prepared data and the automatic
// filling: no buttons on the page, and the server refuses to create demo objects or to use prepared data.
// Everything of the demo lives in modules/demo/ so it can be deleted after the contest without reworking the product.
export function demoEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.DEMO_MODE_ENABLED ?? 'true').trim().toLowerCase() !== 'false';
}
