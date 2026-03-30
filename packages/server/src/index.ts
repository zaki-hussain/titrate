import Fastify from 'fastify';
import { config } from './config.js';

const fastify = Fastify({
  logger: {
    level: config.logLevel,
    transport:
      process.env.NODE_ENV !== 'production'
        ? {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'HH:MM:ss Z',
              ignore: 'pid,hostname',
            },
          }
        : undefined,
  },
});

// Health check route
fastify.get('/health', async () => {
  return { status: 'ok' };
});

async function start() {
  try {
    await fastify.listen({ port: config.port, host: '0.0.0.0' });
    fastify.log.info(`Server started on port ${config.port}`);
    fastify.log.info(`Data directory: ${config.dataDir}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
