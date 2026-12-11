// Checks that MongoDB is reachable and creates the app's indexes. Usage: npm run db:check
import { workflowDb, closeWorkflowDb } from './workflow.mjs';

try {
  const db = await workflowDb();
  console.log(`MongoDB is reachable. Database: ${db.databaseName}. Indexes are in place.`);
  for (const name of ['users', 'sessions', 'consultations', 'listings']) {
    console.log(`  ${name}: ${await db.collection(name).estimatedDocumentCount()} documents`);
  }
} catch (error) {
  console.error('Could not reach MongoDB:', error instanceof Error ? error.message : 'Unknown error');
  console.error('Start the MongoDB Windows service, or run "npm run db:up" if you use Docker.');
  process.exitCode = 1;
} finally {
  await closeWorkflowDb();
}
