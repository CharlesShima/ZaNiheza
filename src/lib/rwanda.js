// Rwanda's 5 provinces and 30 districts, with well-known areas as suggestions (hosts can type their own).
// "town" is the name travelers and matching use: all 3 Kigali districts count as Kigali.
export const PROVINCES = [
  { name: 'City of Kigali', districts: [
    { name: 'Gasabo', town: 'Kigali', areas: ['Kimironko', 'Remera', 'Kacyiru', 'Kibagabaga', 'Kimihurura', 'Gisozi'] },
    { name: 'Kicukiro', town: 'Kigali', areas: ['Kicukiro', 'Gikondo', 'Kanombe', 'Niboye'] },
    { name: 'Nyarugenge', town: 'Kigali', areas: ['City centre', 'Nyamirambo', 'Biryogo', 'Kiyovu'] },
  ] },
  { name: 'Northern Province', districts: [
    { name: 'Musanze', town: 'Musanze', areas: ['Musanze town', 'Kinigi (Volcanoes National Park)'] },
    { name: 'Burera', town: 'Burera', areas: ['Lake Burera', 'Lake Ruhondo'] },
    { name: 'Gicumbi', town: 'Gicumbi', areas: ['Byumba'] },
    { name: 'Gakenke', town: 'Gakenke', areas: [] },
    { name: 'Rulindo', town: 'Rulindo', areas: [] },
  ] },
  { name: 'Southern Province', districts: [
    { name: 'Huye', town: 'Huye', areas: ['Huye town (Butare)'] },
    { name: 'Nyanza', town: 'Nyanza', areas: ['Nyanza town'] },
    { name: 'Muhanga', town: 'Muhanga', areas: ['Muhanga town (Gitarama)'] },
    { name: 'Nyamagabe', town: 'Nyamagabe', areas: ['Nyamagabe town (Gikongoro)'] },
    { name: 'Nyaruguru', town: 'Nyaruguru', areas: ['Kibeho'] },
    { name: 'Ruhango', town: 'Ruhango', areas: [] },
    { name: 'Kamonyi', town: 'Kamonyi', areas: [] },
    { name: 'Gisagara', town: 'Gisagara', areas: [] },
  ] },
  { name: 'Eastern Province', districts: [
    { name: 'Kayonza', town: 'Kayonza', areas: ['Kayonza town'] },
    { name: 'Rwamagana', town: 'Rwamagana', areas: ['Lake Muhazi'] },
    { name: 'Nyagatare', town: 'Nyagatare', areas: [] },
    { name: 'Gatsibo', town: 'Gatsibo', areas: [] },
    { name: 'Bugesera', town: 'Bugesera', areas: ['Nyamata'] },
    { name: 'Ngoma', town: 'Ngoma', areas: ['Kibungo'] },
    { name: 'Kirehe', town: 'Kirehe', areas: ['Rusumo'] },
  ] },
  { name: 'Western Province', districts: [
    { name: 'Rubavu', town: 'Rubavu', areas: ['Gisenyi town', 'Lake Kivu shore'] },
    { name: 'Karongi', town: 'Karongi', areas: ['Kibuye'] },
    { name: 'Rusizi', town: 'Rusizi', areas: ['Kamembe'] },
    { name: 'Nyamasheke', town: 'Nyamasheke', areas: [] },
    { name: 'Nyabihu', town: 'Nyabihu', areas: [] },
    { name: 'Rutsiro', town: 'Rutsiro', areas: [] },
    { name: 'Ngororero', town: 'Ngororero', areas: [] },
  ] },
];

// Where ZaNiheza vets hosts first. Everyone else joins the waitlist.
export const LAUNCH_DISTRICTS = ['Gasabo', 'Kicukiro', 'Nyarugenge', 'Musanze', 'Nyanza', 'Huye', 'Rubavu'];

export const ALL_DISTRICTS = PROVINCES.flatMap((p) => p.districts.map((d) => ({ ...d, province: p.name })));
export const findDistrict = (name) => ALL_DISTRICTS.find((d) => d.name === name);
export const isLaunchDistrict = (name) => LAUNCH_DISTRICTS.includes(name);

// "Kinigi, Musanze" / "Kimironko, Kigali" / "Musanze"
export function hostPlace(h) {
  if (!h) return '';
  const area = (h.area || '').replace(/\s*\(.*\)$/, '');
  const town = h.town || h.district || '';
  return area && area.toLowerCase() !== town.toLowerCase() && !area.toLowerCase().startsWith(town.toLowerCase()) ? `${area}, ${town}` : town;
}
