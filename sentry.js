const Sentry = require('@sentry/electron/main');
const fs = require('fs');

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  release: process.env.SENTRY_RELEASE,
  environment: process.env.SENTRY_ENVIRONMENT,
  tracesSampleRate: 1.0,
  debug: true,

  integrations: [
    Sentry.consoleLoggingIntegration({ levels: ['log', 'warn', 'error'] }),
  ],

  beforeSendLog: (log) => {
    const tags = Sentry.getIsolationScope().getScopeData().tags;
    if (tags && 'user.email' in tags) {
      log.attributes['user.email'] = tags['user.email'];
    }
    return log;
  },

  beforeSend(event) {
    const tags = event.tags || {};

    // Persist event to disk when offline; replayed on reconnect
    if (tags.onlineStatus === 'offline') {
      console.log('OFFLINE');
      const sentryEvent = event;
      console.log(sentryEvent.event_id);
      fs.writeFileSync(
        './offlineEvents/' + sentryEvent.event_id + '.json',
        JSON.stringify(sentryEvent),
        (err) => { if (err) throw err; }
      );
    }

    // Custom fingerprinting: group by error type
    if (event.exception) {
      const errorType = event.exception.values?.[0]?.type;
      if (errorType) {
        event.fingerprint = ['{{ default }}', errorType];
      }
    }

    return event;
  },
});

module.exports = Sentry;
