/**
 * The one place screens get the Class 5 API from.
 * When FastAPI routes exist, swap createMockApi() for the real client here.
 */
import { createMockApi } from './mockApi';
import type { Class5Api } from './types';

export const class5Api: Class5Api = createMockApi();

export * from './types';
