import courtyard from '../../assets/courtyard.jpg';
import dinner from '../../assets/dinner.jpg';
import gallery from '../../assets/gallery.jpg';
import music from '../../assets/music.jpg';
import theatre from '../../assets/theatre.jpg';

export { courtyard };

export function eventPhoto(category: string) {
  const label = category.toLowerCase();
  if (/music|concert|jazz/i.test(label)) return music;
  if (/food|drink|dinner/i.test(label)) return dinner;
  if (/art|gallery|design|workshop/i.test(label)) return gallery;
  if (/theatre|theater|film|comedy/i.test(label)) return theatre;
  return courtyard;
}
