export const DEMO_PASSWORD = 'demo-password';

// What the demo API answers: 'all' of it, only the 'orders' that the real API
// does not have yet, or null for nothing.
let mode = null;

export const isDemo = () => mode === 'all';
export const hasDemoOrders = () => mode !== null;
export const setDemoMode = (value) => {
  mode = value;
};
