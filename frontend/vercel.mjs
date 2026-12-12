const renderOrigin = process.env.RENDER_BACKEND_ORIGIN?.trim();
let backend;

try {
  backend = new URL(renderOrigin);
} catch {
  throw new Error('Set RENDER_BACKEND_ORIGIN to the Render service HTTPS origin in Vercel.');
}

if (
  backend.protocol !== 'https:' ||
  backend.username ||
  backend.password ||
  backend.href !== `${backend.origin}/`
) {
  throw new Error('RENDER_BACKEND_ORIGIN must be an HTTPS origin with no credentials or route.');
}

export const config = {
  framework: 'vite',
  installCommand: 'npm ci',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  rewrites: [
    { source: '/api/:path*', destination: `${backend.origin}/api/:path*` },
    { source: '/(.*)', destination: '/index.html' },
  ],
};
