import { createApplication } from "@specific-dev/framework";
import * as schema from './db/schema/schema.js';
import { registerUsersRoutes } from './routes/users.js';
import { registerBirthChartRoutes } from './routes/birth-chart.js';
import { registerMBTIRoutes } from './routes/mbti.js';
import { registerSpiritAnimalRoutes } from './routes/spirit-animal.js';
import { registerPetsRoutes } from './routes/pets.js';
import { registerStatusRoutes } from './routes/status.js';

// Create application with schema for full database type support
export const app = await createApplication(schema);

// Export App type for use in route files
export type App = typeof app;

// Register routes
registerUsersRoutes(app, app.fastify);
registerBirthChartRoutes(app, app.fastify);
registerMBTIRoutes(app, app.fastify);
registerSpiritAnimalRoutes(app, app.fastify);
registerPetsRoutes(app, app.fastify);
registerStatusRoutes(app, app.fastify);

await app.run();
app.logger.info('Application running');
