export function getSessionId(): string | null {
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === 'connect.sid') {
      return decodeURIComponent(value);
    }
  }
  return null;
}

