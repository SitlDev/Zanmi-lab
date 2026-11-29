

/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    transpilePackages: ["@zanmi/core", "@zanmi/db", "@zanmi/ui"],
    output: "standalone",
    typescript: {
        ignoreBuildErrors: true,
    },
    experimental: {
        serverActions: {
            bodySizeLimit: '10mb'
        },
        instrumentationHook: true,
    },
    async rewrites() {
        return { beforeFiles: [], afterFiles: [], fallback: [] };
    },
};

export default nextConfig;
