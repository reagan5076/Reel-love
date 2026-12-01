import { useColorScheme } from 'react-native';

const light = {
  bg: '#FFFFFF', card: '#F6F1EE', line: '#EAE2DD', ink: '#1D1219', mute: '#6D5F67',
  red: '#E1373D', teal: '#0E7C70', sun: '#D99A00', grey: '#9A8F95', me: '#2D62D4', partner: '#C02F79',
};
const dark: typeof light = {
  bg: '#140D12', card: '#22171F', line: '#35252F', ink: '#F7EEF2', mute: '#B9A7B1',
  red: '#F0484E', teal: '#3CC4B4', sun: '#FFC93D', grey: '#7B6D75', me: '#86A9FF', partner: '#FF86C2',
};
export type Theme = typeof light;
export function useT(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
export const font = { black: '900' as const, bold: '700' as const, semi: '600' as const };
