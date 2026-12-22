export const DAY = 86400000;
export const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
export const API_URL = `${API_BASE}/api/next-step-ai`;
export const logoUrl = `${import.meta.env.BASE_URL}next-step-logo.webp`;
export const headerLogoUrl = `${import.meta.env.BASE_URL}next-step-logo-header.webp`;
export const labels = ['Tiny', 'Small', 'Medium', 'Large'];
export const mins = [2, 10, 25, 45] as const;
export const barriers = ['Don’t know where to start', 'It’s too big', 'Missing information', 'Low energy', 'Distracted', 'Something more urgent came up'];
