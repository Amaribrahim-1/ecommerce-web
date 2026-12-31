export const DEMO_PASSWORD = 'demo-password';

// Whether the demo API answers instead of the real one.
let active = false;

export const isDemo = () => active;
export const setDemoMode = (value) => {
  active = value;
};
