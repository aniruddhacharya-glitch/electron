require('dotenv').config();
const { execFileSync } = require('child_process');
const { sentryWebpackPlugin } = require('@sentry/webpack-plugin');
const sentryCli = require('@sentry/cli');

const { SENTRY_ORG, SENTRY_PROJECT, SENTRY_AUTH_TOKEN, SENTRY_RELEASE } = process.env;

// Uploads dist/ for release-based matching once webpack has written it.
// @sentry/electron's normalizePathsIntegration converts file:// paths to app:///
// before events reach Sentry, so debug IDs (which are keyed by the raw file:// path)
// never match. Frames arrive as app:///dist/main.js, so upload under that prefix.
// --no-rewrite keeps the CLI from injecting debug IDs into the built files.
class UploadSourceMapsPlugin {
  apply(compiler) {
    compiler.hooks.afterEmit.tap('UploadSourceMapsPlugin', () => {
      if (!SENTRY_AUTH_TOKEN) return;
      execFileSync(process.execPath, [
        sentryCli.getPath(), 'sourcemap', 'upload', `${SENTRY_ORG}/${SENTRY_PROJECT}`, './dist',
        '--release', SENTRY_RELEASE, '--url-prefix', 'app:///dist/', '--ext', '.js,.map', '--no-rewrite',
      ], { stdio: 'inherit', env: { ...process.env, SENTRY_FORCE_ENV_TOKEN: '1' } });
    });
  }
}

module.exports = {
  entry: './src/index.js',
  target: 'electron-renderer',
  resolve: {
    fallback: { fs: false, path: false },
  },
  devtool: 'hidden-source-map',
  plugins: [
    // Creates the release and associates commits. Source maps are uploaded by the plugin below.
    sentryWebpackPlugin({
      org: SENTRY_ORG,
      project: SENTRY_PROJECT,
      authToken: SENTRY_AUTH_TOKEN,
      sourcemaps: { upload: false, injectDebugIds: false },
      release: { name: SENTRY_RELEASE },
    }),
    new UploadSourceMapsPlugin(),
  ],
};
