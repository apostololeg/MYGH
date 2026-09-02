import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import session from "express-session";

const dataPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../data/sessions.json",
);

function isExpired(sess) {
  const expires = sess?.cookie?.expires;
  if (!expires) return false;
  return new Date(expires).getTime() <= Date.now();
}

function revive(sess) {
  if (sess?.cookie?.expires) {
    sess.cookie.expires = new Date(sess.cookie.expires);
  }
  return sess;
}

function loadSessions() {
  try {
    const parsed = JSON.parse(readFileSync(dataPath, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return new Map();
    }

    const map = new Map();
    for (const [sid, sess] of Object.entries(parsed)) {
      if (!sid || !sess || typeof sess !== "object" || isExpired(sess))
        continue;
      map.set(sid, sess);
    }
    return map;
  } catch {
    return new Map();
  }
}

export class FileSessionStore extends session.Store {
  constructor() {
    super();
    this.sessions = loadSessions();
  }

  persist() {
    const obj = {};
    for (const [sid, sess] of this.sessions.entries()) {
      if (isExpired(sess)) {
        this.sessions.delete(sid);
        continue;
      }
      obj[sid] = sess;
    }
    mkdirSync(dirname(dataPath), { recursive: true });
    writeFileSync(dataPath, JSON.stringify(obj));
  }

  get(sid, callback) {
    try {
      const sess = this.sessions.get(sid);
      if (!sess || isExpired(sess)) {
        if (sess) {
          this.sessions.delete(sid);
          this.persist();
        }
        return callback(null, null);
      }
      callback(null, revive(structuredClone(sess)));
    } catch (err) {
      callback(err);
    }
  }

  set(sid, sess, callback) {
    try {
      this.sessions.set(sid, sess);
      this.persist();
      callback?.(null);
    } catch (err) {
      callback?.(err);
    }
  }

  destroy(sid, callback) {
    try {
      this.sessions.delete(sid);
      this.persist();
      callback?.(null);
    } catch (err) {
      callback?.(err);
    }
  }

  touch(sid, sess, callback) {
    this.set(sid, sess, callback);
  }
}
