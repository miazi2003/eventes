// Local category photos are the fallback when an event has no usable image link.
export function getEventImage(category: string) {
  const name = category.toLowerCase();
  if (/sport|football|soccer|basketball|rugby|cricket/.test(name)) {
    return "/images/stadium.jpg";
  }
  if (/music|concert|gig/.test(name)) {
    return "/images/singer.jpg";
  }
  if (/festival|party/.test(name)) {
    return "/images/festival.jpg";
  }
  return "/images/concert-crowd.jpg";
}
