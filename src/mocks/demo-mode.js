export const DEMO_PASSWORD = 'demo-password';

let active = false;

export const isDemo = () => active;
export const setDemo = (value) => {
  active = value;
};
