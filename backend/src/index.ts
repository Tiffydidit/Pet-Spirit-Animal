import { createApplication } from "@specific-dev/framework";
import * as schema from './db/schema/schema.js';
import { registerUsersInitRoutes } from './routes/users-init.js';
import { registerBirthInfoRoutes } from './routes/birth-info.js';
import { registerMBTIRoutes } from './routes/mbti.js';
import { registerSpiritAnimalRoutes } from './routes/spirit-animal-new.js';

// Create application with schema for full database type support
export const app = await createApplication(schema);

// Export App type for use in route files
export type App = typeof app;

// Register routes
registerUsersInitRoutes(app, app.fastify);
registerBirthInfoRoutes(app, app.fastify);
registerMBTIRoutes(app, app.fastify);
registerSpiritAnimalRoutes(app, app.fastify);

await app.run();
app.logger.info('Application running');
