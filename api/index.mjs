import { createRouter } from '../src/http.mjs';
import { publicClient } from '../src/data.mjs';

export default { fetch: createRouter(null, publicClient()) };
