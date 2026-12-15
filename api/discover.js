import { discoverRequest } from "./discover.mjs";
export default (request) => discoverRequest(request, process.env);
