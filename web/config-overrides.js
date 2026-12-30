const webpack = require('webpack');

module.exports = function override(config, env) {
    // Add polyfills
    config.resolve.fallback = {
        ...config.resolve.fallback,
        "crypto": require.resolve("crypto-browserify"),
        "stream": require.resolve("stream-browserify"),
        "os": require.resolve("os-browserify/browser"),
        "https": require.resolve("https-browserify"),
        "querystring": require.resolve("querystring-es3"),
        "net": require.resolve("net-browserify"),
        "tls": require.resolve("tls-browserify"),
        "fs": false,
        "path": require.resolve("path-browserify"),
        "zlib": require.resolve("browserify-zlib"),
        "http": require.resolve("stream-http"),
        "buffer": require.resolve("buffer/"),
        "util": require.resolve("util/"),
        "assert": require.resolve("assert/"),
        "url": require.resolve("url/"),
        "process": require.resolve("process/browser.js"),
        "constants": require.resolve("constants-browserify"),
        "domain": require.resolve("domain-browser"),
        "events": require.resolve("events/"),
        "string_decoder": require.resolve("string_decoder/"),
        "timers": require.resolve("timers-browserify"),
        "vm": require.resolve("vm-browserify")
    };

    // Add aliases
    config.resolve.alias = {
        ...config.resolve.alias,
        'process/browser': require.resolve('process/browser.js')
    };

    // Add plugins
    config.plugins = [
        ...config.plugins,
        new webpack.ProvidePlugin({
            Buffer: ['buffer', 'Buffer'],
            process: 'process/browser.js'
        }),
        new webpack.DefinePlugin({
            'process.env': JSON.stringify(process.env)
        }),
        new webpack.NormalModuleReplacementPlugin(/node:/, (resource) => {
            const mod = resource.request.replace(/^node:/, '');
            switch (mod) {
                case 'buffer':
                    resource.request = 'buffer';
                    break;
                case 'stream':
                    resource.request = 'stream-browserify';
                    break;
                case 'crypto':
                    resource.request = 'crypto-browserify';
                    break;
                default:
                    break;
            }
        })
    ];

    // Proxy configuration is handled by setupProxy.js

    // Ignore specific modules that are causing issues
    config.ignoreWarnings = [
        { module: /node_modules\/https-proxy-agent/ },
        { module: /node_modules\/jsonwebtoken/ },
        { module: /node_modules\/jwa/ },
        { module: /node_modules\/jws/ },
        { module: /node_modules\/scmp/ },
        { module: /node_modules\/twilio/ }
    ];

    return config;
}; 