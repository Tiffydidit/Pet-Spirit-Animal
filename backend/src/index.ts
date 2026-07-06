import { createApplication } from "@specific-dev/framework";
import { username } from "better-auth/plugins";
import * as appSchema from './db/schema/schema.js';
import * as authSchema from './db/schema/auth-schema.js';
import { registerUsersInitRoutes } from './routes/users-init.js';
import { registerUsersProfileRoutes } from './routes/users-profile.js';
import { registerBirthInfoRoutes } from './routes/birth-info.js';
import { registerMBTIRoutes } from './routes/mbti.js';
import { registerSpiritAnimalRoutes } from './routes/spirit-animal-new.js';
import { registerAuthUtilsRoutes } from './routes/auth-utils.js';

// Combine app and auth schemas
const schema = { ...appSchema, ...authSchema };

// Create application with schema for full database type support
export const app = await createApplication(schema);

// Export App type for use in route files
export type App = typeof app;

// Enable Better Auth with email/password and username plugin
app.withAuth({
  plugins: [
    username(),
  ],
});

// Register routes
registerUsersInitRoutes(app, app.fastify);
registerUsersProfileRoutes(app, app.fastify);
registerBirthInfoRoutes(app, app.fastify);
registerMBTIRoutes(app, app.fastify);
registerSpiritAnimalRoutes(app, app.fastify);
registerAuthUtilsRoutes(app, app.fastify);

await app.run();
app.logger.info('Application running');
