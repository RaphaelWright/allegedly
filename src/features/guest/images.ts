/**
 * Fetch each image once and keep it in this tab's memory only. Every fetch is
 * authorised, so a link that is turned off stops loading straight away.
 */
export function guestImages(token: string) {
  const loaded = new Map<string, Promise<{ url: string }>>();
  return (id: string) => {
    let image = loaded.get(id);
    if (!image) {
      image = fetch("/g/" + token + "/images/" + id).then(async (response) => {
        if (!response.ok) throw new Error("Image unavailable");
        return { url: URL.createObjectURL(await response.blob()) };
      });
      loaded.set(id, image);
      image.catch(() => loaded.delete(id));
    }
    return image;
  };
}
