export const DEMO_PASSWORD = 'demo-password';

// What the demo API answers: 'all' of it, a list of the parts that the real API
// does not have yet (see PARTS in real-api-parts.js), or null for nothing.
let mode = null;

export const isDemo = () => mode === 'all';
export const hasDemo = (part) => isDemo() || Boolean(mode?.includes(part));
export const setDemoMode = (value) => {
  mode = value;
};
