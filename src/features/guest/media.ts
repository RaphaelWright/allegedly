/**
 * Fetch each image or voice note once and keep it in this tab's memory only.
 * Every fetch is authorised, so a link that is turned off stops loading
 * straight away.
 */
export function guestMedia(token: string) {
  const loaded = new Map<string, Promise<{ url: string }>>();
  return (id: string) => {
    let file = loaded.get(id);
    if (!file) {
      file = fetch("/g/" + token + "/media/" + id).then(async (response) => {
        if (!response.ok) throw new Error("Media unavailable");
        return { url: URL.createObjectURL(await response.blob()) };
      });
      loaded.set(id, file);
      file.catch(() => loaded.delete(id));
    }
    return file;
  };
}
