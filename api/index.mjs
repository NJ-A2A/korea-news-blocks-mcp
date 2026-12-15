import { createRouter } from '../src/http.mjs';
import { load } from '../src/data.mjs';

export default { fetch: createRouter(load) };
