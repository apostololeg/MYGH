import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const APP_PATH = fs.realpathSync(process.cwd());

function resolvePath(relativePath) {
  return path.resolve(APP_PATH, relativePath);
}

export default {
  root: APP_PATH,
  config: resolvePath('config'),
  src: resolvePath('client/src'),
  build: resolvePath('client/build'),
  assets: resolvePath('client/assets'),
  modules: resolvePath('node_modules'),
};

