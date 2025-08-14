/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['@exotic/risk-engine', '@exotic/shared-schemas']
  },
  webpack: (config, { dev, isServer }) => {
    // Handle Web Workers
    config.module.rules.push({
      test: /\.worker\.(js|ts)$/,
      use: {
        loader: 'worker-loader',
        options: {
          name: 'static/[hash].worker.js',
          publicPath: '/_next/'
        }
      }
    });

    // Handle WASM files if needed for future numerical libraries
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true
    };

    // Optimize for risk computation libraries
    if (!dev && !isServer) {
      config.optimization.splitChunks = {
        ...config.optimization.splitChunks,
        cacheGroups: {
          ...config.optimization.splitChunks.cacheGroups,
          riskEngine: {
            test: /[\\/]node_modules[\\/]@exotic[\\/]risk-engine/,
            name: 'risk-engine',
            chunks: 'all',
            priority: 30
          },
          numerical: {
            test: /[\\/]node_modules[\\/](d3-array|simple-statistics)[\\/]/,
            name: 'numerical',
            chunks: 'all',
            priority: 25
          }
        }
      };
    }

    return config;
  },
  
  // Enable static exports for PDF generation
  images: {
    unoptimized: true
  },
  
  // Performance optimizations
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production'
  },
  
  // Environment variables
  env: {
    NEXT_PUBLIC_APP_NAME: 'Exotic Risk Management',
    NEXT_PUBLIC_APP_VERSION: '1.0.0'
  }
};

module.exports = nextConfig;

