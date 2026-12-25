import { Logger, Module } from '@nestjs/common';
import { FileTripsRepository } from './file-trips.repository';
import { SupabaseTripsRepository } from './supabase-trips.repository';
import { TRIPS_REPOSITORY, type TripsRepository } from './trips.repository';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';

/** The database when it is configured, else a file (fine locally, lost on Render's redeploys). */
function tripsRepository(): TripsRepository {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  const log = new Logger('Trips');
  if (url && key) {
    log.log('Trip logs go to the Supabase table research_trips.');
    return new SupabaseTripsRepository(url, key);
  }
  if (process.env.NODE_ENV === 'production') {
    log.warn('SUPABASE_URL / SUPABASE_SECRET_KEY are not set: trip logs go to a local file, which a redeploy may erase.');
  }
  return new FileTripsRepository();
}

@Module({
  controllers: [TripsController],
  providers: [TripsService, { provide: TRIPS_REPOSITORY, useFactory: tripsRepository }],
})
export class TripsModule {}
