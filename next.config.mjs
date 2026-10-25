/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // l'en-tête révèle la technologie employée, sans utilité pour les visiteurs
  poweredByHeader: false,
  experimental: {
    // une page déjà ouverte se réaffiche instantanément pendant 30 s quand on
    // revient dessus (toute modification enregistrée la rafraîchit aussitôt)
    staleTimes: { dynamic: 30 },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
